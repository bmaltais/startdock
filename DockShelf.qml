// The shelf: glass fill, rim (brighter at the bottom), a soft band inside it, a faint shadow. Hyprland blurs what is behind it
// (docs/SPEC.md "Blur"); the real Dock's refraction at the rim cannot be done (docs/FIDELITY.md).
pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Effects
import "DockGeometry.js" as DockGeometry
import "DockStyle.js" as DockStyle

Squircle {
  id: shelf

  // Service.qml's root and the surface (their settings and the shelf's place).
  required property var dock
  required property var surface

  x: shelf.surface.shelfX
  y: shelf.surface.shelfY
  width: shelf.surface.shelfWidth
  height: shelf.surface.shelfHeight
  radius: DockGeometry.shelfRadius(shelf.dock.size)
  fillColor: shelf.dock.paint(shelf.dock.tk.tint)
  edgeWidth: DockStyle.GEOM.rim
  edgeColor: shelf.dock.paint(shelf.dock.tk.rimTop)
  edgeColorBottom: shelf.dock.paint(shelf.dock.tk.rimBottom)
  bandWidth: Math.max(2, DockStyle.GEOM.band * shelf.dock.size)
  bandColor: shelf.dock.paint(shelf.dock.tk.band)
  layer.enabled: true
  layer.effect: MultiEffect {
    shadowEnabled: true
    shadowColor: shelf.dock.paint(shelf.dock.tk.shadow)
    shadowBlur: DockStyle.GEOM.shadowBlur
    shadowVerticalOffset: DockStyle.GEOM.shadowOffset * shelf.dock.size
    blurMax: 32
  }
  Behavior on x { enabled: shelf.surface.dragPhase !== ""; NumberAnimation { duration: DockStyle.DRAG.slideMs; easing.type: Easing.OutCubic } }
  Behavior on width { enabled: shelf.surface.dragPhase !== ""; NumberAnimation { duration: DockStyle.DRAG.slideMs; easing.type: Easing.OutCubic } }
}
