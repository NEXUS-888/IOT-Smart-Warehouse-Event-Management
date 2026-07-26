#include <WiFi.h>
#include <PubSubClient.h>
#include <BLEDevice.h>
#include <BLEUtils.h>
#include <BLEScan.h>
#include <BLEAdvertisedDevice.h>
#include <ArduinoJson.h>

// ==========================================
// CONFIGURATION - CHANGE THESE VALUES!
// ==========================================
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";
const char* mqtt_server = "broker.hivemq.com";
const int mqtt_port = 1883;

// The MQTT topic Node-RED is listening to
const char* ble_topic = "bkl/BLE/scan";

// Scan duration in seconds (how long to listen for devices)
int scanTime = 3; 

// ==========================================

WiFiClient espClient;
PubSubClient client(espClient);
BLEScan* pBLEScan;

// We use ArduinoJson to build our payload
StaticJsonDocument<1024> doc;

// Callback class for when a BLE device is found
class MyAdvertisedDeviceCallbacks: public BLEAdvertisedDeviceCallbacks {
    void onResult(BLEAdvertisedDevice advertisedDevice) {
        // We don't do much here to keep it non-blocking.
        // The devices are automatically cached in pBLEScan->getResults()
    }
};

void setup_wifi() {
  delay(10);
  Serial.println();
  Serial.print("Connecting to ");
  Serial.println(ssid);

  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("");
  Serial.println("WiFi connected");
  Serial.println("IP address: ");
  Serial.println(WiFi.localIP());
}

void reconnect() {
  while (!client.connected()) {
    Serial.print("Attempting MQTT connection...");
    // Create a random client ID
    String clientId = "ESP32Scanner-";
    clientId += String(random(0xffff), HEX);
    
    if (client.connect(clientId.c_str())) {
      Serial.println("connected");
    } else {
      Serial.print("failed, rc=");
      Serial.print(client.state());
      Serial.println(" try again in 5 seconds");
      delay(5000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  setup_wifi();
  client.setServer(mqtt_server, mqtt_port);

  // Initialize BLE
  BLEDevice::init("");
  pBLEScan = BLEDevice::getScan(); //create new scan
  pBLEScan->setAdvertisedDeviceCallbacks(new MyAdvertisedDeviceCallbacks());
  
  // Active scan uses more power but gets the device name (Scan Response data)
  pBLEScan->setActiveScan(true); 
  pBLEScan->setInterval(100);
  pBLEScan->setWindow(99);  // less or equal setInterval value
}

void loop() {
  if (!client.connected()) {
    reconnect();
  }
  client.loop();

  Serial.println("Starting BLE scan...");
  
  // Perform a blocking scan for 'scanTime' seconds
  BLEScanResults foundDevices = pBLEScan->start(scanTime, false);
  int count = foundDevices.getCount();
  Serial.print("Found ");
  Serial.print(count);
  Serial.println(" devices.");

  // Clear JSON document
  doc.clear();
  JsonArray devicesArray = doc.createNestedArray("devices");

  // Loop through all discovered devices
  for (int i = 0; i < count; i++) {
    BLEAdvertisedDevice d = foundDevices.getDevice(i);
    
    // Only send devices that have a decently strong signal to avoid spam
    if (d.getRSSI() > -90) {
      JsonObject devObj = devicesArray.createNestedObject();
      devObj["mac"] = d.getAddress().toString().c_str();
      
      // Get the name. If it's empty, send an empty string.
      if (d.haveName()) {
        devObj["name"] = d.getName().c_str();
      } else {
        devObj["name"] = "";
      }
      
      devObj["rssi"] = d.getRSSI();
    }
  }

  // Serialize to string
  String payload;
  serializeJson(doc, payload);

  // Publish to MQTT
  Serial.print("Publishing to ");
  Serial.print(ble_topic);
  Serial.print(": ");
  Serial.println(payload);
  
  client.publish(ble_topic, payload.c_str());

  // Clear scan results from memory to prevent memory leaks
  pBLEScan->clearResults();   

  // Wait 2 seconds before the next scan
  delay(2000);
}
