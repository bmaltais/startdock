// A thin strip of input along the bottom edge of one screen (docs/SPEC.md "Displays", "Auto-hide"): nothing is drawn, it only says when the
// pointer reaches the edge. It stands on every screen the dock is not on (follow mode: the dock moves to the screen the pointer rests on) and on a
// screen whose dock is auto-hidden (the pointer on the edge brings it back). The owner decides what a touch means (DockDisplays.qml).
import QtQuick
import Quickshell
import Quickshell.Wayland

PanelWindow {
  id: edge

  // Whether the strip is there, and how tall it is in px.
  property bool active: false
  property int thickness: 1

  signal touched()
  signal left()

  visible: edge.active
  color: "transparent"
  implicitHeight: edge.thickness

  WlrLayershell.namespace: "omarchy-startdock-edge"
  WlrLayershell.layer: WlrLayer.Top
  WlrLayershell.keyboardFocus: WlrKeyboardFocus.None
  exclusionMode: ExclusionMode.Ignore

  anchors {
    bottom: true
    left: true
    right: true
  }

  // The signals go out a moment later, never in the middle of the change that made the strip appear or go: a strip mapped under the
  // pointer is entered at once, and the owner's answer (a dock to hide or show) would change what decided it was there.
  // A strip that goes away does not send a leave of its own: say it, so the owner never keeps a pointer that is no longer there.
  onActiveChanged: if (!edge.active) Qt.callLater(edge.left)

  MouseArea {
    anchors.fill: parent
    hoverEnabled: true
    acceptedButtons: Qt.NoButton
    onEntered: Qt.callLater(edge.touched)
    onExited: Qt.callLater(edge.left)
  }
}
