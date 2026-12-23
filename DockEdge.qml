// What a thin strip of input along the bottom edge of one screen does (docs/SPEC.md "Displays", "Auto-hide"); Service.qml holds its PanelWindow
// (layer Top, namespace DockStyle.EDGE_NAMESPACE, DockAutohide.HOT_EDGE px tall) and this fills it. Nothing is drawn: it says when the pointer
// reaches the edge. The strip stands on every screen the dock is not on (follow mode: the dock moves to the screen the pointer rests on) and on a
// screen whose dock is auto-hidden (the pointer on the edge brings it back). The owner decides what a touch means (DockDisplays.qml).
import QtQuick
import Quickshell
import "DockAutohide.js" as DockAutohide

Item {
  id: edge

  // Whether the strip is there, and the span of it the dock covers ({ x, width } or null): the strip is above the dock, so over that span it
  // would take the clicks that are the dock's own. The window takes `mask` as its input region.
  property bool active: false
  property var block: null
  readonly property var spans: DockAutohide.edgeSpans(edge.width, edge.block)
  readonly property var mask: Region {
    Region { item: leftSpan }
    Region { item: rightSpan }
  }

  signal touched()
  signal untouched()

  Item {
    id: leftSpan
    x: edge.spans[0].x
    width: edge.spans[0].width
    height: edge.height
  }

  Item {
    id: rightSpan
    x: edge.spans[1].x
    width: edge.spans[1].width
    height: edge.height
  }

  // The signals go out a moment later, never in the middle of the change that made the strip appear or go: a strip mapped under the
  // pointer is entered at once, and the owner's answer (a dock to hide or show) would change what decided it was there.
  // A strip that goes away does not send a leave of its own: say it, so the owner never keeps a pointer that is no longer there.
  onActiveChanged: if (!edge.active) Qt.callLater(edge.untouched)

  MouseArea {
    anchors.fill: parent
    hoverEnabled: true
    acceptedButtons: Qt.NoButton
    onEntered: Qt.callLater(edge.touched)
    onExited: Qt.callLater(edge.untouched)
  }
}
