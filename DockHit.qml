// The part of a dock's frame that takes the pointer, and what the pointer does there: it moves the magnification, presses a tile (a click, a
// drag, the menu). The rectangle is DockGeometry.hitRect, so the surface's input region (Service.qml's `mask`) is the shelf's column and
// nothing else; the surface is as big as the screen. Everything is in the frame (DockPosition.js), whichever side the dock is on.
pragma ComponentBehavior: Bound
import QtQuick
import "DockGeometry.js" as DockGeometry
import "DockMagnify.js" as DockMagnify
import "DockReorder.js" as DockReorder

Item {
  id: hit

  // Service.qml's root (size, activate), DockPanel.qml (the pointer, the layout and the drag state), the tiles, the menu and the drag.
  required property var dock
  required property var surface
  required property var tiles
  required property var menu
  required property var dragControl

  readonly property bool pointerOn: area.containsMouse
  readonly property var rect: DockGeometry.hitRect(hit.surface.span, hit.surface.depth, hit.surface.shelfX, hit.surface.shelfWidth, hit.dock.size,
    hit.surface.topReach, hit.surface.over, hit.surface.dragActive)

  x: hit.rect.x
  y: hit.rect.y
  width: hit.rect.width
  height: hit.rect.height

  MouseArea {
    id: area
    anchors.fill: parent
    // One pixel past the screen's edge: a pointer pushed against the left edge is at exactly x = 0, which the turned frame maps onto the far
    // boundary of the area (y = depth), and a hit test there can miss by a rounding error. (The region the window takes input in is not widened.)
    anchors.bottomMargin: -1
    hoverEnabled: true
    acceptedButtons: Qt.LeftButton | Qt.RightButton

    function track(mouse) {
      const s = hit.surface
      s.along = mouse.x + hit.x
      s.placed = true
      s.over = !s.dragActive && containsMouse && DockMagnify.engaged(s.along, s.depth - (mouse.y + hit.y), [s.shelfX, s.shelfX + s.shelfWidth], s.topReach)
    }

    function tileAtPointer(mouse) {
      return DockMagnify.tileAt(hit.surface.lay, hit.surface.slots, hit.dock.size, hit.surface.gm.gap, mouse.x + hit.x)
    }

    onPositionChanged: function (mouse) {
      const s = hit.surface
      if (s.dragPhase === "settle") return
      // The release went elsewhere (a drag cannot be dropped by a button that is not down): call the drag off.
      if (DockReorder.mustCancel(s.dragPhase, mouse.buttons & Qt.LeftButton, s.mapped, hit.tiles.items, s.dragKey)) {
        s.pressIndex = -1
        hit.dragControl.end()
        return
      }
      if (s.pressIndex >= 0 && (mouse.buttons & Qt.LeftButton)) hit.dragControl.move(mouse.x + hit.x, mouse.y + hit.y)
      else track(mouse)
    }
    onEntered: if (!hit.surface.dragActive) hit.surface.over = true
    onExited: if (!hit.surface.dragActive) hit.surface.over = false
    onPressed: function (mouse) {
      const s = hit.surface
      if (s.dragPhase === "settle") return
      track(mouse)
      var at = tileAtPointer(mouse)
      if (mouse.button === Qt.RightButton) {
        if (at >= 0 && DockReorder.menuAllowed(s.pressIndex, s.dragActive)) hit.menu.openFor(s, at, hit.dock.size)
        return
      }
      s.pressIndex = at
      s.pressX = mouse.x + hit.x
      s.pressY = mouse.y + hit.y
    }
    onReleased: function (mouse) {
      if (mouse.button !== Qt.LeftButton) return
      const s = hit.surface
      var pressed = s.pressIndex
      s.pressIndex = -1
      if (s.dragActive) {
        hit.dragControl.drop()
        return
      }
      if (pressed >= 0 && tileAtPointer(mouse) === pressed) hit.dock.activate(hit.tiles.items[pressed], hit.surface.screen)
    }
    onCanceled: {
      hit.surface.pressIndex = -1
      if (hit.surface.dragActive) hit.dragControl.end()
    }
  }
}
