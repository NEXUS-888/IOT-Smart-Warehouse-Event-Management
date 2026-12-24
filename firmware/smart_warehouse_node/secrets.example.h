#pragma once

// Copy this file to secrets.h (ignored by git).

// Protects the board's own setup Wi-Fi. 8 to 63 characters. Choose your own:
// whoever knows it can move the board to another network.
// The Wi-Fi the board should join is not entered here, but with a phone. See docs/hardware.md.
#define SETUP_PASSWORD "change-this-password"

// Public EMQX broker. It needs no account, so user and password stay empty.
#define MQTT_HOST "broker.emqx.io"
#define MQTT_PORT 1883
#define MQTT_USER ""
#define MQTT_PASSWORD ""
