// Wi-Fi setup by phone. See docs/hardware.md for the steps from the user's side.
#pragma once
#include "networks.h"

SavedNetworks loadNetworks();

/** Asks for the setup page after the next restart. */
void requestWifiSetup();
/** True once after requestWifiSetup(). */
bool wifiSetupRequested();

/**
 * Opens the board's own password-protected Wi-Fi with the setup page. Ends in a restart: after a network
 * was saved, or after three minutes without a visitor when there are saved networks to try again.
 */
[[noreturn]] void runWifiSetup(int redPin, int greenPin);
