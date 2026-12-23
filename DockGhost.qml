// The tile being dragged, under the pointer; when it is let go it settles into its slot, or (taken off the dock) swells and fades. While a
// pinned tile is off the shelf a "Remove" chip stands over it. The owner decides what the drop means (`finished`).
import QtQuick
import "DockPosition.js" as DockPosition
import "DockStyle.js" as DockStyle

Item {
  id: ghost

  // Service.qml's root and the surface, and the tile being dragged (null when none).
  required property var dock
  required property var surface
  property var item: null

  signal finished()

  function settle() { settleAnimation.start() }
  function poof() { poofAnimation.start() }
  function reset() {
    ghost.opacity = 1
    ghost.scale = 1
  }

  visible: ghost.surface.dragActive && !!ghost.item
  width: ghost.dock.size
  height: ghost.dock.size
  transformOrigin: Item.Center

  // Follows the pointer while the drag is on; the settle and the poof then move it by animation.
  Binding {
    target: ghost
    property: "x"
    value: Math.max(0, Math.min(ghost.surface.span - ghost.dock.size, ghost.surface.dragX - ghost.dock.size / 2))
    when: ghost.surface.dragPhase === "drag"
    restoreMode: Binding.RestoreNone
  }
  Binding {
    target: ghost
    property: "y"
    value: Math.max(0, Math.min(ghost.surface.depth - ghost.dock.size, ghost.surface.dragY - ghost.dock.size / 2))
    when: ghost.surface.dragPhase === "drag"
    restoreMode: Binding.RestoreNone
  }

  DockTile {
    position: ghost.surface.position
    size: ghost.dock.size
    maxSize: Math.max(ghost.dock.size, ghost.dock.view.magnify)
    iconSource: ghost.item ? ghost.dock.iconFor(ghost.item) : ""
    letter: ghost.item && ghost.item.letter ? ghost.item.letter : ""
    letterTop: ghost.dock.paint(ghost.dock.tk.letterTop)
    letterBottom: ghost.dock.paint(ghost.dock.tk.letterBottom)
    shadowColor: ghost.dock.paint(ghost.dock.tk.iconShadow)
    plateTop: ghost.dock.paint(ghost.dock.tk.plateTop)
    plateBottom: ghost.dock.paint(ghost.dock.tk.plateBottom)
    plateEdge: ghost.dock.paint(ghost.dock.tk.plateEdge)
  }

  // The "Remove" chip stands over the ghost on the screen's inner side (above it, or beside it), upright whichever side the dock is on: it is
  // turned about its own centre, and put as far from the ghost as its own length that way.
  Transformed {
    id: hint
    visible: ghost.surface.dragPhase === "drag" && ghost.surface.dragOff
    width: removeChip.width
    height: removeChip.height
    matrix: DockPosition.uprightMatrix(ghost.surface.position, hint.width / 2, hint.height / 2)
    readonly property real reach: ghost.surface.vertical ? hint.width : hint.height
    x: (ghost.width - hint.width) / 2
    y: -hint.height / 2 - hint.reach / 2 - DockStyle.DRAG.hintGap

    Rectangle {
      id: removeChip
      width: removeText.implicitWidth + 22
      height: removeText.implicitHeight + 12
      radius: 9
      color: ghost.dock.paint(ghost.dock.tk.hint)
      border.width: 1
      border.color: ghost.dock.paint(ghost.dock.tk.chipEdge)
      Text {
        id: removeText
        anchors.centerIn: parent
        text: "Remove"
        textFormat: Text.PlainText
        color: ghost.dock.paint(ghost.dock.tk.hintText)
        font.pixelSize: 13
      }
    }
  }

  ParallelAnimation {
    id: settleAnimation
    NumberAnimation { target: ghost; property: "x"; to: (ghost.surface.previewCentres[ghost.surface.dragKey] ?? ghost.surface.dragX) - ghost.dock.size / 2; duration: DockStyle.DRAG.settleMs; easing.type: Easing.OutCubic }
    NumberAnimation { target: ghost; property: "y"; to: ghost.surface.tileTop; duration: DockStyle.DRAG.settleMs; easing.type: Easing.OutCubic }
    onFinished: ghost.finished()
  }

  ParallelAnimation {
    id: poofAnimation
    NumberAnimation { target: ghost; property: "scale"; to: DockStyle.DRAG.poofScale; duration: DockStyle.DRAG.poofMs; easing.type: Easing.OutCubic }
    NumberAnimation { target: ghost; property: "opacity"; to: 0; duration: DockStyle.DRAG.poofMs; easing.type: Easing.OutCubic }
    onFinished: ghost.finished()
  }
}
