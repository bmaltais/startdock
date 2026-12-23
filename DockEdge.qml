// What a thin strip of input along the dock's edge of one screen (the bottom, the left or the right) does (docs/SPEC.md "Displays", "Auto-hide"); Service.qml holds its PanelWindow
// (layer Top, namespace DockStyle.EDGE_NAMESPACE, DockAutohide.HOT_EDGE px thick) and this fills it. Nothing is drawn: it says when the pointer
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
  // The strip runs down a side edge (the dock is on the left or the right) instead of along the bottom: its length is its height.
  property bool vertical: false
  // The margins at the strip's two ends that a bar keeps ({ start, end }): left out of the strip, so the bar's own clicks are not lost.
  property var reserve: ({ start: 0, end: 0 })
  // `block` and the spans are along the strip, whichever way it runs.
  readonly property var spans: DockAutohide.edgeSpans(edge.vertical ? edge.height : edge.width, edge.block, edge.reserve)
  readonly property var mask: Region {
    Region { item: firstSpan }
    Region { item: lastSpan }
  }

  signal touched()
  signal untouched()

  Item {
    id: firstSpan
    readonly property var box: DockAutohide.spanRect(edge.vertical, edge.width, edge.height, edge.spans[0])
    x: firstSpan.box.x
    y: firstSpan.box.y
    width: firstSpan.box.width
    height: firstSpan.box.height
  }

  Item {
    id: lastSpan
    readonly property var box: DockAutohide.spanRect(edge.vertical, edge.width, edge.height, edge.spans[1])
    x: lastSpan.box.x
    y: lastSpan.box.y
    width: lastSpan.box.width
    height: lastSpan.box.height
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
