#pragma once

// Copy this file to secrets.h (ignored by git) and fill in your Wi-Fi details.
#define WIFI_SSID "your-wifi-name"
#define WIFI_PASSWORD "your-wifi-password"

// Optional second network, tried when the first one is out of range.
// #define WIFI_SSID_2 "backup-wifi-name"
// #define WIFI_PASSWORD_2 "backup-wifi-password"

// Public EMQX broker. It needs no account, so user and password stay empty.
#define MQTT_HOST "broker.emqx.io"
#define MQTT_PORT 1883
#define MQTT_USER ""
#define MQTT_PASSWORD ""
