// Runs the firmware's network list on a computer. Started by tests/firmware.test.js.
#include <cstdio>
#include "../firmware/smart_warehouse_node/networks.h"

static int failures = 0;
static void check(bool passed, const char* what) {
  std::printf("%s %s\n", passed ? "ok" : "FAILED", what);
  if (!passed) failures++;
}

int main() {
  const std::string longest(32, 'n'), key(63, 'k');
  check(networkProblem("Home", "sample-key").empty(), "a normal network is accepted");
  check(networkProblem("Cafe", "").empty(), "an open network needs no password");
  check(networkProblem(longest, key).empty(), "the longest name and password are accepted");
  check(!networkProblem("", "sample-key").empty(), "an empty name is refused");
  check(!networkProblem(longest + "n", "sample-key").empty(), "a name over 32 bytes is refused");
  check(!networkProblem("Home", "7 chars").empty(), "a password under 8 characters is refused");
  check(!networkProblem("Home", key + "k").empty(), "a password over 63 characters is refused");
  check(!networkProblem(std::string("Ho\0me", 5), "sample-key").empty(), "control characters are refused");

  SavedNetworks list;
  remember(list, { "A", "key-of-a" });
  remember(list, { "B", "key-of-b" });
  remember(list, { "C", "key-of-c" });
  check(list.size() == 3 && list[0].ssid == "C" && list[2].ssid == "A", "the newest network comes first");
  remember(list, { "A", "new-key-of-a" });
  check(list.size() == 3 && list[0].ssid == "A" && list[0].password == "new-key-of-a", "a known network gets the new password and moves up");
  remember(list, { "D", "" });
  check(list.size() == MAX_NETWORKS && list[0].ssid == "D" && list[2].ssid == "C", "the oldest network is dropped");

  check(std::string(joinProblem(15)).find("password") != std::string::npos, "a failed handshake means a wrong password");
  check(std::string(joinProblem(202)).find("password") != std::string::npos, "a refused login means a wrong password");
  check(std::string(joinProblem(201)).find("not found") != std::string::npos, "a missing network is named");
  check(std::string(joinProblem(211)).find("WPA2") != std::string::npos, "old encryption is named");
  check(std::string(joinProblem(0)).find("time") != std::string::npos, "no answer is named");
  check(*joinProblem(99) != 0, "an unknown reason still has a text");
  return failures;
}
