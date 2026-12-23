// The chip that names the hovered tile: a translucent rounded label with a small rounded caret pointing at the tile (its sizes are
// ratios of the tile size, DockStyle.GEOM, measured from a macOS 26 capture). It stands on the screen's inner side of the tile: above it for a
// bottom dock (the caret points down), beside it for a left or right one (the caret points toward the edge); the side's measures are the same, and
// the placement of a side dock's label is an estimate (docs/FIDELITY.md). It appears after a short delay when the pointer arrives, follows at
// once from tile to tile, and fades. It is in the screen's pixels, not the dock's frame, so its text is never turned.
import QtQuick
import QtQuick.Shapes
import "DockStyle.js" as DockStyle

Item {
  id: label

  property string text: ""
  property bool wanted: false
  // Which side of the tile the label is on: "up" (above it), "right" or "left" (DockPosition.inward).
  property string side: "up"
  // Where the caret points: its tip, a chip's gap from the tile, in the parent's pixels.
  property real pointX: 0
  property real pointY: 0
  property real boundsWidth: 0
  property real boundsHeight: 0
  // The room the label may use down the screen (a side dock's): below what a bar keeps at the top, above what it keeps at the bottom.
  property real boundsTop: 0
  property real boundsBottom: boundsHeight
  property color chipColor: "black"
  property color chipEdge: "transparent"
  property color textColor: "white"
  property int delayMs: 220
  // The dock's tile size, which the chip's measures follow.
  property real size: 64

  readonly property real caretWidth: DockStyle.GEOM.caretWidth * label.size
  readonly property real caretHeight: DockStyle.GEOM.caretHeight * label.size
  readonly property int chipHeight: chip.height
  // Shown once `wanted` has held for the delay; hidden at once when it goes (the fade is the opacity's).
  property bool shown: false

  readonly property bool beside: label.side !== "up"

  width: label.beside ? chip.width + caretHeight : chip.width
  height: label.beside ? chip.height : chip.height + caretHeight
  x: label.side === "right" ? pointX : label.side === "left" ? pointX - width : Math.max(4, Math.min(boundsWidth - width - 4, pointX - width / 2))
  y: label.beside ? Math.max(boundsTop + 4, Math.min(boundsBottom - height - 4, pointY - height / 2)) : pointY - height
  opacity: shown && text !== "" ? 1 : 0
  visible: opacity > 0
  Behavior on opacity { NumberAnimation { duration: 110; easing.type: Easing.OutCubic } }

  onWantedChanged: {
    if (label.wanted) {
      if (label.opacity > 0.01) label.shown = true
      else showTimer.restart()
    } else {
      showTimer.stop()
      label.shown = false
    }
  }

  Timer {
    id: showTimer
    interval: label.delayMs
    onTriggered: label.shown = label.wanted
  }

  Rectangle {
    id: chip
    x: label.side === "right" ? label.caretHeight : 0
    width: caption.implicitWidth + 2 * DockStyle.GEOM.chipPadX * label.size
    height: Math.max(caption.implicitHeight + 8, DockStyle.GEOM.chipHeight * label.size)
    radius: DockStyle.GEOM.chipRadius * label.size
    color: label.chipColor
    border.width: 1
    border.color: label.chipEdge

    Text {
      id: caption
      anchors.centerIn: parent
      text: label.text
      textFormat: Text.PlainText
      color: label.textColor
      font.pixelSize: Math.max(DockStyle.GEOM.chipFontMin, Math.round(DockStyle.GEOM.chipFont * label.size))
    }
  }

  // The caret: a triangle with a rounded tip, as wide as `caretWidth` at the chip. Drawn pointing down; turned a quarter for a label beside the tile
  // (about its own centre, which is put on the chip's edge).
  Shape {
    id: caret
    // Along the chip's edge the caret follows the tile, but stays inside the chip's straight part (clear of its rounded corners).
    readonly property real keep: chip.radius + label.caretWidth / 2
    readonly property real centreX: label.side === "right" ? label.caretHeight / 2 : label.side === "left" ? chip.width + label.caretHeight / 2
      : Math.max(caret.keep, Math.min(chip.width - caret.keep, label.pointX - label.x))
    readonly property real centreY: label.beside ? Math.max(caret.keep, Math.min(chip.height - caret.keep, label.pointY - label.y)) : chip.height + label.caretHeight / 2
    x: caret.centreX - label.caretWidth / 2
    y: caret.centreY - label.caretHeight / 2
    width: label.caretWidth
    height: label.caretHeight
    rotation: label.side === "right" ? 90 : label.side === "left" ? -90 : 0
    preferredRendererType: Shape.CurveRenderer
    ShapePath {
      fillColor: label.chipColor
      strokeColor: "transparent"
      strokeWidth: -1
      startX: 0
      startY: 0
      PathLine { x: label.caretWidth * 0.36; y: label.caretHeight * 0.72 }
      PathQuad { x: label.caretWidth * 0.64; y: label.caretHeight * 0.72; controlX: label.caretWidth / 2; controlY: label.caretHeight * 1.2 }
      PathLine { x: label.caretWidth; y: 0 }
      PathLine { x: 0; y: 0 }
    }
  }
}
