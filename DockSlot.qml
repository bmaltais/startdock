// One slot of the row: a tile (or separator) with its running dot, at the place the layout gives it. While a tile is dragged each slot
// goes to its place in the preview and slides there; a separator the drag brings in has no rest place, a tile the drag takes away stays out.
pragma ComponentBehavior: Bound
import QtQuick
import "DockGeometry.js" as DockGeometry
import "DockStyle.js" as DockStyle

Item {
  id: slot

  // Service.qml's root and the surface (their settings, layout and drag state), the tile's key, and the tile (null for a separator
  // that is not in the row).
  required property var dock
  required property var surface
  required property string key
  property var item: null

  readonly property bool isSep: slot.key.indexOf("sep") === 0
  readonly property bool isDragged: slot.surface.dragActive && slot.key === slot.surface.dragKey
  readonly property int at: slot.surface.indexOf[slot.key] ?? -1
  readonly property real baseCenter: slot.at >= 0 ? (slot.surface.lay.centers[slot.at] ?? 0) : 0
  readonly property bool present: slot.surface.dragActive ? slot.key in slot.surface.previewCentres : slot.at >= 0
  property real center: slot.surface.dragActive ? (slot.surface.previewCentres[slot.key] ?? slot.baseCenter) : slot.baseCenter

  Behavior on center {
    enabled: slot.surface.dragPhase !== ""
    NumberAnimation { duration: DockStyle.DRAG.slideMs; easing.type: Easing.OutBack; easing.overshoot: DockStyle.DRAG.overshoot }
  }

  signal jumped()

  Rectangle {
    visible: slot.isSep && slot.present
    width: DockStyle.GEOM.sepWidth
    height: slot.surface.gm.sepLength
    x: slot.center - width / 2
    y: slot.surface.shelfY + Math.round((slot.surface.shelfHeight - slot.surface.gm.sepLength) / 2)
    color: slot.dock.paint(slot.dock.tk.line)
  }

  Rectangle {
    visible: slot.present && !slot.isDragged && !!slot.item && slot.item.kind === "app" && slot.item.running && slot.dock.view.indicators
    width: slot.surface.gm.dot
    height: slot.surface.gm.dot
    radius: slot.surface.gm.dot / 2
    x: slot.center - slot.surface.gm.dot / 2
    y: slot.surface.shelfY + Math.round(DockGeometry.dotTop(slot.dock.size))
    color: slot.dock.paint(slot.dock.tk.dot)
    opacity: slot.item && slot.item.dimmed ? 0.45 : 1
  }

  DockTile {
    visible: slot.present && !slot.isDragged && !!slot.item && (slot.item.kind === "app" || slot.item.kind === "system")
    x: slot.center - slot.dock.size / 2
    y: slot.surface.tileTop
    size: slot.dock.size
    position: slot.surface.position
    maxSize: Math.max(slot.dock.size, slot.dock.view.magnify)
    magnification: slot.at >= 0 ? (slot.surface.lay.scales[slot.at] ?? 1) : 1
    iconSource: slot.item ? slot.dock.iconFor(slot.item) : ""
    letter: slot.item && slot.item.letter ? slot.item.letter : ""
    system: slot.item && slot.item.kind === "system" ? slot.item.system : ""
    full: !!slot.item && !!slot.item.full
    bouncing: !!slot.dock.bounces[slot.key]
    letterTop: slot.dock.paint(slot.dock.tk.letterTop)
    letterBottom: slot.dock.paint(slot.dock.tk.letterBottom)
    shadowColor: slot.dock.paint(slot.dock.tk.iconShadow)
    plateTop: slot.dock.paint(slot.dock.tk.plateTop)
    plateBottom: slot.dock.paint(slot.dock.tk.plateBottom)
    plateEdge: slot.dock.paint(slot.dock.tk.plateEdge)
    onJumped: slot.jumped()
  }
}
