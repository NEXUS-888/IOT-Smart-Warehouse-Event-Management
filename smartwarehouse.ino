/*
 * ============================================================
 *  ESP32 Smart Warehouse Node — Sensors + LEDs + BLE Scanner
 * ============================================================
 *  Combines:
 *   - DHT11 (Temp/Humidity), Ultrasonic (x2), LED control
 *   - BLE device scanning -> MQTT JSON publish
 *
 *  PIR motion sensor has been removed from this version.
 *
 *  Libraries required (Arduino Library Manager):
 *    - PubSubClient   (Nick O'Leary)
 *    - DHT sensor library (Adafruit) + Adafruit Unified Sensor
 *    - ArduinoJson    (Benoît Blanchon, v6 or v7)
 *    - ESP32 BLE Arduino (built-in with ESP32 board package)
 * ============================================================
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include "DHT.h"
#include <BLEDevice.h>
#include <BLEUtils.h>
#include <BLEScan.h>
#include <BLEAdvertisedDevice.h>

// ======================================================
//                  WiFi Credentials
// ======================================================
const char* ssid = "sai";
const char* password = "12345678";

// ======================================================
//                  MQTT Broker Settings
// ======================================================
const char* mqtt_server = "broker.emqx.io";
const int mqttPort = 1883;
const char* mqtt_User = "admin";
const char* mqtt_Password = "public";

// Publish Topics
const char* pubTempTopic     = "bkl/Sensor/Temperature";
const char* pubHumidTopic    = "bkl/Sensor/Humidity";
const char* pubDistanceTopic  = "bkl/Sensor/US1";
const char* pubDistance2Topic = "bkl/Sensor/US2";
const char* pubBLETopic      = "bkl/BLE/scan";

// Subscribe Topic
const char* subtopic = "bkl/LED";

// ======================================================
//                  GPIO Pin Definitions
// ======================================================

// LEDs
const int redLED = 26;
const int gLED = 27;

// DHT11
#define DHTPIN 32
#define DHTTYPE DHT11

// Ultrasonic Sensor 1
const int trigPin = 18;
const int echoPin = 33;

// Ultrasonic Sensor 2
const int trigPin2 = 23;
const int echoPin2 = 19;

// ======================================================
//                  BLE Scan Settings
// ======================================================
const int SCAN_DURATION_SEC = 3;   // How long each BLE scan lasts (seconds)
const int SCAN_INTERVAL_SEC = 3;   // Delay between scans (seconds)
const int MAX_DEVICES       = 10;  // Max devices to include (strongest by RSSI)

BLEScan* pBLEScan = nullptr;
unsigned long lastBLEScanMillis = 0;

struct BLEDeviceInfo {
  String mac;
  String name;
  int    rssi;
};

// ======================================================
//                  Global Objects
// ======================================================

WiFiClient espClient;
PubSubClient client(espClient);
DHT dht(DHTPIN, DHTTYPE);

// Timing
unsigned long lastSensorRead = 0;
unsigned long lastStatusPrint = 0;

const long sensorInterval = 5000;
const long statusPrintInterval = 10000;

bool wifiConnected = false;
bool mqttConnected = false;

// ======================================================
//                  WiFi Connection
// ======================================================

void setup_wifi() {

  Serial.println("\n[INFO] Connecting to WiFi...");

  WiFi.begin(ssid, password);

  int attempt = 0;

  while (WiFi.status() != WL_CONNECTED && attempt < 20) {

    delay(500);
    Serial.print(".");
    attempt++;

  }

  if (WiFi.status() == WL_CONNECTED) {

    Serial.println("\n✅ WiFi Connected");
    Serial.print("IP Address: ");
    Serial.println(WiFi.localIP());

    wifiConnected = true;

  } else {

    Serial.println("\n❌ WiFi Connection Failed");
    wifiConnected = false;

  }

}

// ======================================================
//                  MQTT Reconnect
// ======================================================

void reconnect() {

  while (!client.connected()) {

    Serial.println("\nConnecting to MQTT...");

    String clientId = "ESP32Client-";
    clientId += WiFi.macAddress();

    if (client.connect(clientId.c_str(), mqtt_User, mqtt_Password)) {

      Serial.println("✅ MQTT Connected");

      client.subscribe(subtopic);

      Serial.print("Subscribed to : ");
      Serial.println(subtopic);

      mqttConnected = true;

    } else {

      Serial.print("Failed. Error Code : ");
      Serial.println(client.state());

      mqttConnected = false;

      delay(2000);

    }

  }

}

// ======================================================
//                  LED Control
// ======================================================

void controlLED(String msg) {
  msg.trim(); // Strip any whitespace/newlines from raw MQTT string

  if (msg == "on1" || msg == "on4") {
    digitalWrite(redLED, HIGH);
    digitalWrite(gLED, LOW);
    Serial.println("🚨 RED ALERT LED ON | GREEN LED OFF");
  }
  else if (msg == "off1" || msg == "off4") {
    digitalWrite(redLED, LOW);
    Serial.println("Red LED OFF");
  }
  else if (msg == "on2" || msg == "on3") {
    digitalWrite(gLED, HIGH);
    digitalWrite(redLED, LOW);
    Serial.println("✅ GREEN SAFE LED ON | RED LED OFF");
  }
  else if (msg == "off2" || msg == "off3") {
    digitalWrite(gLED, LOW);
    Serial.println("Green LED OFF");
  }
  else {
    Serial.print("Unknown Command: ");
    Serial.println(msg);
  }
}

// ======================================================
//                  MQTT Callback
// ======================================================

void callback(char* topic, byte* payload, unsigned int length) {

  String message = "";

  for (int i = 0; i < length; i++) {

    message += (char)payload[i];

  }

  Serial.print("\nReceived : ");
  Serial.print(topic);
  Serial.print(" -> ");
  Serial.println(message);

  controlLED(message);

}

// ======================================================
//             Ultrasonic Distance Function
// ======================================================

float getDistance(int trig, int echo) {

  digitalWrite(trig, LOW);
  delayMicroseconds(2);

  digitalWrite(trig, HIGH);
  delayMicroseconds(10);

  digitalWrite(trig, LOW);

  long duration = pulseIn(echo, HIGH, 30000);

  if (duration == 0)
    return -1;

  float distance = duration * 0.0343 / 2;

  return distance;

}

// ======================================================
//            Publish Sensor Data
// ======================================================

void publishSensorData() {

  if (millis() - lastSensorRead >= sensorInterval) {

    lastSensorRead = millis();

    float temperature = dht.readTemperature();
    float humidity = dht.readHumidity();
    float distance = getDistance(trigPin, echoPin);
    float distance2 = getDistance(trigPin2, echoPin2);

    // Temperature
    if (!isnan(temperature)) {

      char tempString[10];
      dtostrf(temperature, 6, 2, tempString);

      client.publish(pubTempTopic, tempString);

      Serial.print("Temperature : ");
      Serial.println(tempString);

    }

    // Humidity
    if (!isnan(humidity)) {

      char humidString[10];
      dtostrf(humidity, 6, 2, humidString);

      client.publish(pubHumidTopic, humidString);

      Serial.print("Humidity : ");
      Serial.println(humidString);

    }

    // Distance (Sensor 1)
    if (distance >= 0) {

      char distanceString[10];
      dtostrf(distance, 6, 2, distanceString);

      client.publish(pubDistanceTopic, distanceString);

      Serial.print("Distance (US1) : ");
      Serial.print(distanceString);
      Serial.println(" cm");

    }

    // Distance (Sensor 2)
    if (distance2 >= 0) {

      char distance2String[10];
      dtostrf(distance2, 6, 2, distance2String);

      client.publish(pubDistance2Topic, distance2String);

      Serial.print("Distance (US2) : ");
      Serial.print(distance2String);
      Serial.println(" cm");

    }

  }

}

// ======================================================
//              BLE Helpers
// ======================================================

String macToUpper(const String& mac) {
  String upper = mac;
  upper.toUpperCase();
  return upper;
}

// Selection sort by RSSI (strongest first); fine for small N
void sortByRSSI(BLEDeviceInfo* arr, int count) {
  for (int i = 0; i < count - 1; i++) {
    int best = i;
    for (int j = i + 1; j < count; j++) {
      if (arr[j].rssi > arr[best].rssi) {
        best = j;
      }
    }
    if (best != i) {
      BLEDeviceInfo tmp = arr[i];
      arr[i]   = arr[best];
      arr[best] = tmp;
    }
  }
}

// ======================================================
//         Perform BLE Scan and Publish via MQTT
// ======================================================

void scanAndPublishBLE() {

  Serial.println("[BLE] Starting scan...");

  // Blocking scan for SCAN_DURATION_SEC seconds.
  // 'false' = do not clear previous results before this scan
  BLEScanResults* results = pBLEScan->start(SCAN_DURATION_SEC, false);
  int totalFound = results->getCount();
  Serial.printf("[BLE] Scan complete — %d device(s) found.\n", totalFound);

  int count = totalFound;
  BLEDeviceInfo* devices = new BLEDeviceInfo[count];

  for (int i = 0; i < count; i++) {
    BLEAdvertisedDevice dev = results->getDevice(i);
    devices[i].mac  = macToUpper(String(dev.getAddress().toString().c_str()));
    devices[i].name = dev.haveName() ? String(dev.getName().c_str()) : "";
    devices[i].rssi = dev.getRSSI();
  }

  sortByRSSI(devices, count);
  int publishCount = (count > MAX_DEVICES) ? MAX_DEVICES : count;

  JsonDocument doc;
  JsonArray devArray = doc["devices"].to<JsonArray>();

  for (int i = 0; i < publishCount; i++) {
    JsonObject obj = devArray.add<JsonObject>();
    obj["mac"]  = devices[i].mac;
    obj["name"] = devices[i].name;
    obj["rssi"] = devices[i].rssi;
  }

  doc["scanTime"] = SCAN_DURATION_SEC;

  char jsonBuffer[2048];
  size_t len = serializeJson(doc, jsonBuffer, sizeof(jsonBuffer));

  if (client.connected()) {
    bool ok = client.publish(pubBLETopic, jsonBuffer);
    if (ok) {
      Serial.printf("[MQTT] Published %d BLE device(s) (%d bytes) to %s\n",
                     publishCount, (int)len, pubBLETopic);
    } else {
      Serial.println("[MQTT] BLE Publish FAILED.");
    }
  } else {
    Serial.println("[MQTT] Not connected — skipping BLE publish.");
  }

  delete[] devices;
  pBLEScan->clearResults();

}

// ======================================================
//              Print Status
// ======================================================

void printStatus() {

  if (millis() - lastStatusPrint >= statusPrintInterval) {

    lastStatusPrint = millis();

    Serial.println("\n==============================");

    Serial.print("WiFi : ");

    if (WiFi.status() == WL_CONNECTED)
      Serial.println("Connected");
    else
      Serial.println("Disconnected");

    Serial.print("MQTT : ");

    if (client.connected())
      Serial.println("Connected");
    else
      Serial.println("Disconnected");

    Serial.println("==============================");

  }

}

// ======================================================
//                  Setup
// ======================================================

void setup() {

  Serial.begin(115200);

  Serial.println("\nESP32 Smart Warehouse Node Starting...");

  // LEDs Pin Setup & Startup Self-Test Flash
  pinMode(redLED, OUTPUT);
  pinMode(gLED, OUTPUT);
  
  // Quick 500ms hardware self-test flash on bootup
  digitalWrite(redLED, HIGH);
  digitalWrite(gLED, HIGH);
  delay(500);
  digitalWrite(redLED, LOW);
  digitalWrite(gLED, LOW);
  delay(200);

  // Ultrasonic Sensor Pin Setup
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);

  pinMode(trigPin2, OUTPUT);
  pinMode(echoPin2, INPUT);

  // DHT
  dht.begin();

  // WiFi
  setup_wifi();

  // MQTT
  client.setServer(mqtt_server, mqttPort);
  client.setCallback(callback);
  client.setBufferSize(2048);  // allow larger BLE JSON payloads

  // BLE
  BLEDevice::init("ESP32_Smart_Warehouse_Node");
  pBLEScan = BLEDevice::getScan();
  pBLEScan->setActiveScan(true);   // Active scan gets device names
  pBLEScan->setInterval(100);      // Scan interval in ms
  pBLEScan->setWindow(99);         // Scan window in ms (must be <= interval)

}

// ======================================================
//                  Loop
// ======================================================

void loop() {

  if (WiFi.status() != WL_CONNECTED) {

    Serial.println("WiFi Disconnected. Reconnecting...");
    setup_wifi();

  }

  if (!client.connected()) {

    reconnect();

  }

  client.loop();

  publishSensorData();

  // Non-blocking BLE scan interval using millis()
  unsigned long now = millis();
  if (now - lastBLEScanMillis >= (unsigned long)SCAN_INTERVAL_SEC * 1000) {

    lastBLEScanMillis = now;

    if (client.connected()) {
      scanAndPublishBLE();
    } else {
      Serial.println("[Loop] MQTT not connected — skipping BLE scan.");
    }

  }

  printStatus();

}
