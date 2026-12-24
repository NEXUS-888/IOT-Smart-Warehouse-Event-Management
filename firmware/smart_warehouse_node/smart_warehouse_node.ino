/*
 * Smart Warehouse Node (ESP32 / Bharat Pi)
 *
 * Publishes climate, shelf distance and nearby BLE badges over MQTT and drives
 * the red/green status LEDs from the commands sent by the Node-RED engine.
 *
 *   publishes   bkl/Sensor/Temperature  bkl/Sensor/Humidity
 *               bkl/Sensor/US1          bkl/Sensor/US2       bkl/BLE/scan (JSON)
 *   subscribes  bkl/LED                 on1 = red alert, on2 = green safe,
 *                                       check = both, a badge is being checked
 *
 * loop() does not wait for Wi-Fi or for a BLE scan, so an alert reaches the LED while the
 * node is scanning or while a sensor is unplugged.
 *
 * Wi-Fi: without a saved network that works, the board opens its own Wi-Fi with a setup
 *        page for a phone (wifi_setup.cpp). Holding BOOT for 3 s opens it again.
 *
 * Setup: copy secrets.example.h to secrets.h, then select
 *        Tools > Partition Scheme > Huge APP (Wi-Fi + BLE exceed the default size).
 * Libraries: PubSubClient, ArduinoJson 7, DHT sensor library, Adafruit Unified Sensor.
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHT.h>
#include <BLEDevice.h>
#include <BLEScan.h>
#include <BLEAdvertisedDevice.h>

#if __has_include("secrets.h")
#include "secrets.h"
#else
#error "Copy secrets.example.h to secrets.h and choose a setup password."
#endif
#include "wifi_setup.h"

// ---------------------------------------------------------------- pins
const int PIN_LED_RED   = 26;
const int PIN_LED_GREEN = 27;
const int PIN_DHT       = 32;
const int PIN_TRIG_1    = 18;  // Shelf 1
const int PIN_ECHO_1    = 33;
const int PIN_TRIG_2    = 23;  // Shelf 2
const int PIN_ECHO_2    = 19;
const int PIN_BOOT      = 0;   // BOOT button

// ---------------------------------------------------------------- topics
const char* TOPIC_TEMPERATURE = "bkl/Sensor/Temperature";
const char* TOPIC_HUMIDITY    = "bkl/Sensor/Humidity";
const char* TOPIC_SHELF_1     = "bkl/Sensor/US1";
const char* TOPIC_SHELF_2     = "bkl/Sensor/US2";
const char* TOPIC_BLE         = "bkl/BLE/scan";
const char* TOPIC_LED         = "bkl/LED";

// ---------------------------------------------------------------- timing (ms unless noted)
const unsigned long SHELF_INTERVAL   = 1000;   // the engine wants two equal readings before it believes a movement
const unsigned long CLIMATE_INTERVAL = 5000;   // the DHT11 needs at least 1 s between reads
const unsigned long BLE_PAUSE        = 1000;   // gap between two scans
const unsigned long WIFI_RETRY       = 10000;
const unsigned long MQTT_RETRY       = 3000;
const unsigned long STATUS_INTERVAL  = 10000;
const unsigned long JOIN_TIME        = 15000;  // per saved network after a start
const unsigned long BUTTON_HOLD      = 3000;
const uint32_t      BLE_SCAN_SECONDS = 3;
const int           BLE_MAX_DEVICES  = 10;     // strongest signals only

SavedNetworks networks;  // newest first, entered with a phone

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);
DHT dht(PIN_DHT, DHT11);
BLEScan* bleScan = nullptr;

size_t networkIndex = 0;
unsigned long lastWifiAttempt = 0, lastMqttAttempt = 0;
unsigned long lastShelfRead = 0, lastClimateRead = 0, lastStatus = 0, lastScanEnd = 0;
unsigned long buttonSince = 0;
bool scanRunning = false;
volatile bool scanFinished = false;  // set by the BLE task, consumed by loop()

// ---------------------------------------------------------------- LEDs
void setAlert(bool alert) {
  digitalWrite(PIN_LED_RED, alert ? HIGH : LOW);
  digitalWrite(PIN_LED_GREEN, alert ? LOW : HIGH);
}

void setBothLeds(bool on) {
  digitalWrite(PIN_LED_RED, on);
  digitalWrite(PIN_LED_GREEN, on);
}

void handleLedCommand(String command) {
  command.trim();
  command.toLowerCase();
  if (command == "on1" || command == "on4" || command == "alert") setAlert(true);
  else if (command == "on2" || command == "on3" || command == "safe") setAlert(false);
  else if (command == "check") setBothLeds(true);
  else if (command == "off1" || command == "off4") digitalWrite(PIN_LED_RED, LOW);
  else if (command == "off2" || command == "off3") digitalWrite(PIN_LED_GREEN, LOW);
  else if (command == "off") setBothLeds(false);
  else {
    Serial.printf("[LED] ignored: %s\n", command.c_str());
    return;
  }
  Serial.printf("[LED] %s\n", command.c_str());
}

void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  if (strcmp(topic, TOPIC_LED) != 0 || length > 16) return;  // public broker: accept short commands only
  String command;
  for (unsigned int i = 0; i < length; i++) command += (char)payload[i];
  handleLedCommand(command);
}

// ---------------------------------------------------------------- connectivity
void joinNetwork(size_t index) {
  networkIndex = index;
  lastWifiAttempt = millis();
  Serial.printf("[WiFi] trying saved network %u of %u\n", (unsigned)index + 1, (unsigned)networks.size());
  WiFi.disconnect();
  WiFi.begin(networks[index].ssid.c_str(), networks[index].password.c_str());
}

/** After a start: tries every saved network once. Green blinks meanwhile. */
bool joinSavedNetwork() {
  for (size_t i = 0; i < networks.size(); i++) {
    joinNetwork(i);
    while (millis() - lastWifiAttempt < JOIN_TIME) {
      if (WiFi.status() == WL_CONNECTED) return true;
      digitalWrite(PIN_LED_GREEN, (millis() / 250) % 2);
      delay(20);
    }
  }
  return false;
}

/** While running: keeps trying in the background. An outage of the router must not end in setup mode. */
void maintainWifi() {
  if (WiFi.status() == WL_CONNECTED || millis() - lastWifiAttempt < WIFI_RETRY) return;
  joinNetwork((networkIndex + 1) % networks.size());
}

/** BOOT held for 3 s: both LEDs go off. After the release the board restarts in setup mode. */
void watchSetupButton() {
  if (digitalRead(PIN_BOOT) == HIGH) {
    buttonSince = 0;
    return;
  }
  if (!buttonSince) buttonSince = millis();
  if (millis() - buttonSince < BUTTON_HOLD) return;
  setBothLeds(false);
  requestWifiSetup();
  while (digitalRead(PIN_BOOT) == LOW) delay(10);  // a restart with BOOT pressed would start the uploader
  delay(50);
  ESP.restart();
}

void maintainMqtt() {
  if (WiFi.status() != WL_CONNECTED || mqtt.connected()) return;
  if (lastMqttAttempt != 0 && millis() - lastMqttAttempt < MQTT_RETRY) return;
  String clientId = "warehouse-node-" + WiFi.macAddress();
  const char* user = strlen(MQTT_USER) ? MQTT_USER : nullptr;
  const char* pass = strlen(MQTT_PASSWORD) ? MQTT_PASSWORD : nullptr;
  if (mqtt.connect(clientId.c_str(), user, pass)) {
    mqtt.subscribe(TOPIC_LED);  // retained, so the current LED state arrives immediately
    Serial.println("[MQTT] connected");
  } else {
    Serial.printf("[MQTT] failed, code %d\n", mqtt.state());
  }
  lastMqttAttempt = millis();
}

// ---------------------------------------------------------------- sensors
float pingCm(int trig, int echo) {
  digitalWrite(trig, LOW);
  delayMicroseconds(2);
  digitalWrite(trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(trig, LOW);
  unsigned long echoTime = pulseIn(echo, HIGH, 25000);  // 25 ms is about 4 m
  return echoTime == 0 ? -1 : echoTime * 0.0343f / 2;
}

// The median of three pings drops the single wild reading the HC-SR04 likes to produce.
// Returns -1 unless at least two pings came back.
float readDistance(int trig, int echo) {
  float samples[3];
  int count = 0;
  for (int i = 0; i < 3; i++) {
    float cm = pingCm(trig, echo);
    if (cm > 0) samples[count++] = cm;
    delay(20);  // let the previous echo fade
  }
  if (count < 2) return -1;
  if (count == 2) return (samples[0] + samples[1]) / 2;
  float low = min(samples[0], min(samples[1], samples[2]));
  float high = max(samples[0], max(samples[1], samples[2]));
  return samples[0] + samples[1] + samples[2] - low - high;
}

void publishNumber(const char* topic, float value) {
  char text[12];
  snprintf(text, sizeof(text), "%.2f", value);
  mqtt.publish(topic, text);
  Serial.printf("[%s] %s\n", topic, text);
}

void publishShelves() {
  if (millis() - lastShelfRead < SHELF_INTERVAL) return;
  lastShelfRead = millis();
  float shelf1 = readDistance(PIN_TRIG_1, PIN_ECHO_1);
  float shelf2 = readDistance(PIN_TRIG_2, PIN_ECHO_2);
  // A missing echo is not published: the backend reports the sensor as offline instead
  if (shelf1 >= 0) publishNumber(TOPIC_SHELF_1, shelf1);
  if (shelf2 >= 0) publishNumber(TOPIC_SHELF_2, shelf2);
}

void publishClimate() {
  if (millis() - lastClimateRead < CLIMATE_INTERVAL) return;
  lastClimateRead = millis();
  float temperature = dht.readTemperature();
  float humidity = dht.readHumidity();
  if (!isnan(temperature)) publishNumber(TOPIC_TEMPERATURE, temperature);
  if (!isnan(humidity)) publishNumber(TOPIC_HUMIDITY, humidity);
}

// ---------------------------------------------------------------- BLE badges
void onScanComplete(BLEScanResults) { scanFinished = true; }

void publishScan() {
  BLEScanResults* results = bleScan->getResults();
  int total = results->getCount();

  // Partial selection of the strongest signals
  int picked[BLE_MAX_DEVICES];
  int pickedCount = 0;
  while (pickedCount < BLE_MAX_DEVICES && pickedCount < total) {
    int best = -1, bestRssi = -1000;
    for (int i = 0; i < total; i++) {
      bool used = false;
      for (int j = 0; j < pickedCount; j++) used = used || picked[j] == i;
      if (used) continue;
      int rssi = results->getDevice(i).getRSSI();
      if (rssi > bestRssi) { best = i; bestRssi = rssi; }
    }
    picked[pickedCount++] = best;
  }

  JsonDocument doc;
  JsonArray devices = doc["devices"].to<JsonArray>();
  for (int i = 0; i < pickedCount; i++) {
    BLEAdvertisedDevice device = results->getDevice(picked[i]);
    String mac = device.getAddress().toString();
    mac.toUpperCase();
    JsonObject entry = devices.add<JsonObject>();
    entry["mac"] = mac;
    entry["name"] = device.haveName() ? device.getName() : String("");
    entry["rssi"] = device.getRSSI();
  }
  doc["scanTime"] = BLE_SCAN_SECONDS;
  bleScan->clearResults();

  String json;
  serializeJson(doc, json);
  bool sent = mqtt.publish(TOPIC_BLE, json.c_str());
  Serial.printf("[BLE] %d found, %d published%s\n", total, pickedCount, sent ? "" : " (failed)");
}

void runBleScan() {
  if (scanFinished) {
    scanFinished = false;
    scanRunning = false;
    lastScanEnd = millis();
    publishScan();
  }
  if (!scanRunning && mqtt.connected() && millis() - lastScanEnd >= BLE_PAUSE) {
    scanRunning = bleScan->start(BLE_SCAN_SECONDS, onScanComplete, false);
    if (!scanRunning) lastScanEnd = millis();  // try again after the pause
  }
}

// ---------------------------------------------------------------- main
void printStatus() {
  if (millis() - lastStatus < STATUS_INTERVAL) return;
  lastStatus = millis();
  Serial.printf("[status] wifi=%s mqtt=%s rssi=%d heap=%u\n",
                WiFi.status() == WL_CONNECTED ? "up" : "down",
                mqtt.connected() ? "up" : "down", (int)WiFi.RSSI(), (unsigned)ESP.getFreeHeap());
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_LED_RED, OUTPUT);
  pinMode(PIN_LED_GREEN, OUTPUT);
  setBothLeds(false);
  pinMode(PIN_BOOT, INPUT_PULLUP);

  pinMode(PIN_TRIG_1, OUTPUT);
  pinMode(PIN_ECHO_1, INPUT);
  pinMode(PIN_TRIG_2, OUTPUT);
  pinMode(PIN_ECHO_2, INPUT);
  dht.begin();

  WiFi.persistent(false);       // networks are stored by wifi_setup.cpp only
  WiFi.mode(WIFI_STA);
  networks = loadNetworks();
  // Before BLE starts, because both together leave little memory for the setup page
  if (wifiSetupRequested() || networks.empty() || !joinSavedNetwork()) runWifiSetup(PIN_LED_RED, PIN_LED_GREEN);
  setAlert(false);

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMqttMessage);
  mqtt.setBufferSize(2048);     // room for the BLE JSON
  mqtt.setSocketTimeout(5);

  BLEDevice::init("Smart_Warehouse_Node");
  bleScan = BLEDevice::getScan();
  bleScan->setActiveScan(true); // active scans also return device names
  bleScan->setInterval(100);
  bleScan->setWindow(50);       // half duty cycle leaves radio time for Wi-Fi
}

void loop() {
  watchSetupButton();
  maintainWifi();
  maintainMqtt();
  mqtt.loop();
  if (mqtt.connected()) {
    publishShelves();
    publishClimate();
  }
  runBleScan();
  printStatus();
}
