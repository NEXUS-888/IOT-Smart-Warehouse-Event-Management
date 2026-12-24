#include "wifi_setup.h"

#include <ArduinoJson.h>
#include <DNSServer.h>
#include <Preferences.h>
#include <WebServer.h>
#include <WiFi.h>

#include "secrets.h"
#include "setup_page.h"

#ifndef SETUP_PASSWORD
#error "Add SETUP_PASSWORD to secrets.h, see secrets.example.h."
#endif
static_assert(sizeof(SETUP_PASSWORD) > 8 && sizeof(SETUP_PASSWORD) <= 64, "SETUP_PASSWORD needs 8 to 63 characters");

namespace {

const unsigned long TRY_TIME    = 20000;   // for one attempt to join
const unsigned long IDLE_LIMIT  = 180000;
const unsigned long RESULT_TIME = 15000;   // the phone may have to rejoin before it can read the result
const int           MAX_TRIES   = 2;
const IPAddress     ADDRESS(192, 168, 4, 1);

enum class Attempt { None, Joining, Joined, Failed };

DNSServer dns;
WebServer server(80);
Attempt attempt = Attempt::None;
SavedNetwork candidate;
const char* problem = "";
int tries = 0;
unsigned long attemptStart = 0, lastVisit = 0, restartAt = 0;
volatile uint8_t failReason = 0;  // set by the Wi-Fi task

void save(const SavedNetwork& network) {
  SavedNetworks list = loadNetworks();
  remember(list, network);
  Preferences store;
  store.begin("wifi", false);
  store.putUChar("count", list.size());
  for (size_t i = 0; i < list.size(); i++) {
    store.putString(("s" + String(i)).c_str(), list[i].ssid.c_str());
    store.putString(("p" + String(i)).c_str(), list[i].password.c_str());
  }
  store.end();
}

void restartIn(unsigned long ms) {
  restartAt = millis() + ms;
  if (restartAt == 0) restartAt = 1;
}

// ---------------------------------------------------------------- joining the chosen network
void join() {
  tries++;
  attemptStart = millis();
  WiFi.disconnect();
  failReason = 0;
  WiFi.begin(candidate.ssid.c_str(), candidate.password.c_str());
}

void followAttempt() {
  if (attempt != Attempt::Joining) return;
  if (WiFi.status() == WL_CONNECTED) {
    save(candidate);
    attempt = Attempt::Joined;
    restartIn(RESULT_TIME);
    Serial.println("[setup] network works and is saved");
    return;
  }
  bool late = millis() - attemptStart > TRY_TIME;
  if (!failReason && !late) return;
  if (!late && tries < MAX_TRIES) return join();  // a first refusal is often only bad reception
  problem = joinProblem(failReason);
  attempt = Attempt::Failed;
  WiFi.disconnect();
  Serial.printf("[setup] could not join, reason %d\n", (int)failReason);
}

// ---------------------------------------------------------------- pages
void reply(int code, const JsonDocument& doc) {
  String text;
  serializeJson(doc, text);
  server.sendHeader("Cache-Control", "no-store");
  server.send(code, "application/json", text);
}

void sendPage() {
  lastVisit = millis();
  server.sendHeader("Cache-Control", "no-store");
  server.send_P(200, "text/html; charset=utf-8", SETUP_PAGE);
}

void sendNetworks() {
  lastVisit = millis();
  if (server.hasArg("again") && attempt != Attempt::Joining && WiFi.scanComplete() != WIFI_SCAN_RUNNING) WiFi.scanNetworks(true);
  int found = WiFi.scanComplete();
  JsonDocument doc;
  doc["searching"] = found == WIFI_SCAN_RUNNING;
  JsonArray networks = doc["networks"].to<JsonArray>();
  for (int i = 0; i < found && networks.size() < 20; i++) {  // strongest first
    String name = WiFi.SSID(i);
    bool listed = name.isEmpty();
    for (JsonObject other : networks) listed = listed || name == other["ssid"].as<const char*>();
    if (listed) continue;
    JsonObject entry = networks.add<JsonObject>();
    entry["ssid"] = name;
    entry["rssi"] = WiFi.RSSI(i);
    entry["open"] = WiFi.encryptionType(i) == WIFI_AUTH_OPEN;
  }
  reply(200, doc);
}

void handleConnect() {
  lastVisit = millis();
  SavedNetwork entered = { server.arg("ssid").c_str(), server.arg("password").c_str() };
  std::string wrong = networkProblem(entered.ssid, entered.password);
  JsonDocument doc;
  if (!wrong.empty() || attempt == Attempt::Joining || restartAt) {
    doc["error"] = wrong.empty() ? "The board is busy. Wait a moment." : wrong.c_str();
    return reply(400, doc);
  }
  candidate = entered;
  if (server.arg("untested") == "1") {
    save(candidate);
    restartIn(3000);
    doc["saved"] = true;
  } else {
    attempt = Attempt::Joining;
    tries = 0;
    attemptStart = millis();
    doc["joining"] = true;
  }
  reply(200, doc);
  if (attempt == Attempt::Joining) join();  // after the reply, because joining can move the board to another channel
}

void sendStatus() {
  lastVisit = millis();
  JsonDocument doc;
  doc["state"] = attempt == Attempt::Joining ? "joining" : attempt == Attempt::Joined ? "joined" : attempt == Attempt::Failed ? "failed" : "waiting";
  doc["ssid"] = candidate.ssid.c_str();
  doc["problem"] = attempt == Attempt::Failed ? problem : "";
  reply(200, doc);
  if (attempt == Attempt::Joined) restartIn(3000);  // the phone knows, so there is nothing to wait for
}

void redirectToPage() {  // phones look for this answer and then open the page by themselves
  server.sendHeader("Location", "http://" + ADDRESS.toString() + "/");
  server.send(302, "text/plain", "");
}

}  // namespace

// ---------------------------------------------------------------- saved networks
SavedNetworks loadNetworks() {
  SavedNetworks list;
  Preferences store;
  if (!store.begin("wifi", true)) return list;  // nothing has been saved yet
  size_t count = min((size_t)store.getUChar("count", 0), MAX_NETWORKS);
  for (size_t i = 0; i < count; i++) {
    SavedNetwork network = { store.getString(("s" + String(i)).c_str(), "").c_str(), store.getString(("p" + String(i)).c_str(), "").c_str() };
    if (networkProblem(network.ssid, network.password).empty()) list.push_back(network);
  }
  store.end();
  return list;
}

void requestWifiSetup() {
  Preferences store;
  store.begin("wifi", false);
  store.putBool("setup", true);
  store.end();
}

bool wifiSetupRequested() {
  Preferences store;
  if (!store.begin("wifi", true)) return false;
  bool requested = store.getBool("setup", false);
  store.end();
  if (requested) {
    store.begin("wifi", false);
    store.remove("setup");
    store.end();
  }
  return requested;
}

// ---------------------------------------------------------------- setup mode
void runWifiSetup(int redPin, int greenPin) {
  bool canRetry = !loadNetworks().empty();
  WiFi.setAutoReconnect(false);
  WiFi.onEvent([](arduino_event_id_t, arduino_event_info_t info) {
    uint8_t reason = info.wifi_sta_disconnected.reason;
    if (reason != WIFI_REASON_ASSOC_LEAVE) failReason = reason;  // that one is our own disconnect
  }, ARDUINO_EVENT_WIFI_STA_DISCONNECTED);

  WiFi.disconnect();
  WiFi.scanNetworks();  // before the phone connects, because searching interrupts its connection
  WiFi.mode(WIFI_AP_STA);
  char name[24];
  snprintf(name, sizeof(name), "Warehouse-Setup-%04X", (unsigned)(ESP.getEfuseMac() >> 32) & 0xFFFF);
  WiFi.softAPConfig(ADDRESS, ADDRESS, IPAddress(255, 255, 255, 0));
  WiFi.softAP(name, SETUP_PASSWORD);
  dns.start(53, "*", ADDRESS);  // every address leads here

  server.on("/", HTTP_GET, sendPage);
  server.on("/networks", HTTP_GET, sendNetworks);
  server.on("/connect", HTTP_POST, handleConnect);
  server.on("/status", HTTP_GET, sendStatus);
  server.onNotFound(redirectToPage);
  server.begin();
  Serial.printf("[setup] join the Wi-Fi \"%s\" and open http://%s\n", name, ADDRESS.toString().c_str());

  lastVisit = millis();
  while (true) {
    dns.processNextRequest();
    server.handleClient();
    followAttempt();
    if (WiFi.softAPgetStationNum() > 0) lastVisit = millis();
    bool abandoned = canRetry && millis() - lastVisit > IDLE_LIMIT;
    if (abandoned || (restartAt && (long)(millis() - restartAt) >= 0)) ESP.restart();

    bool phase = (millis() / 400) % 2;
    digitalWrite(redPin, phase && attempt != Attempt::Joined);
    digitalWrite(greenPin, !phase || attempt == Attempt::Joined);
    delay(2);
  }
}
