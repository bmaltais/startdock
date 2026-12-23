// A bare Quickshell config that loads StartDock's Service.qml, for the multi-screen harness (scripts/multiscreen.sh): a headless sway with
// several outputs, and no Omarchy shell or Hyprland (the dock then has the apps it is pinned to, no windows).
import QtQuick
import Quickshell

ShellRoot {
  Service {}

  // The devkit asks whether the app has a window before it calls the session up: this is the app's one, a plain backdrop on the first screen.
  FloatingWindow {
    visible: true
    color: "#26304a"
    title: "startdock-screens"
  }
}
