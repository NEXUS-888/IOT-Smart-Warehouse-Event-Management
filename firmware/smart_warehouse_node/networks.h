// The networks the board remembers. Plain C++ without Arduino parts, so tests/networks_test.cpp can run it on a computer.
#pragma once
#include <cstddef>
#include <cstdint>
#include <string>
#include <vector>

struct SavedNetwork {
  std::string ssid;
  std::string password;  // empty for an open network
};
using SavedNetworks = std::vector<SavedNetwork>;
const std::size_t MAX_NETWORKS = 3;

/** Why these details cannot be right, in words. Empty when they can. */
inline std::string networkProblem(const std::string& ssid, const std::string& password) {
  if (ssid.empty()) return "Enter the name of the network.";
  if (ssid.size() > 32) return "A network name has at most 32 characters.";
  for (unsigned char c : ssid + password) {
    if (c < 32) return "The name or password contains a character that cannot be used.";
  }
  if (!password.empty() && (password.size() < 8 || password.size() > 63)) return "A Wi-Fi password has 8 to 63 characters.";
  return "";
}

/** Puts a network first. It replaces an older entry with the same name, and the oldest one is dropped. */
inline void remember(SavedNetworks& list, const SavedNetwork& network) {
  for (std::size_t i = list.size(); i-- > 0;) {
    if (list[i].ssid == network.ssid) list.erase(list.begin() + i);
  }
  list.insert(list.begin(), network);
  if (list.size() > MAX_NETWORKS) list.resize(MAX_NETWORKS);
}

/** Explains the reason code (wifi_err_reason_t) of a failed connection. 0 means that there was no answer. */
inline const char* joinProblem(std::uint8_t reason) {
  switch (reason) {
    case 0: return "The network did not answer in time. Move the board closer to the router and try again.";
    case 2: case 14: case 15: case 23: case 202: case 204: return "The password was not accepted.";
    case 201: case 212: return "The network was not found. The board needs a 2.4 GHz network in range.";
    case 210: case 211: return "This network uses an old encryption. The board needs WPA2 or newer.";
    default: return "The network refused the connection. Try again.";
  }
}
