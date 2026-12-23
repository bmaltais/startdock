// The two colours of Omarchy's `qs.Commons` that Service.qml reads, for the multi-screen harness (scripts/multiscreen.sh), which runs
// StartDock without the Omarchy shell.
pragma Singleton
import QtQuick

QtObject {
  readonly property color background: "#1b1e2b"
  readonly property color accent: "#0a6cff"
}
