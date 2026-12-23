// The chip that names the hovered tile: a dark translucent rounded label with a small caret pointing down at the tile. It appears after a
// short delay when the pointer arrives, follows at once from tile to tile, and fades.
import QtQuick
import QtQuick.Shapes

Item {
  id: label

  property string text: ""
  property bool wanted: false
  // Where the caret points: the tile's centre, and the bottom of the label's caret (just above the tile's top), in the parent's pixels.
  property real pointX: 0
  property real pointY: 0
  property real boundsWidth: 0
  property color chipColor: "black"
  property color chipEdge: "transparent"
  property color textColor: "white"
  property int delayMs: 220

  readonly property int caretWidth: 14
  readonly property int caretHeight: 6
  readonly property int chipHeight: chip.height
  // Shown once `wanted` has held for the delay; hidden at once when it goes (the fade is the opacity's).
  property bool shown: false

  width: chip.width
  height: chip.height + caretHeight
  x: Math.max(4, Math.min(boundsWidth - width - 4, pointX - width / 2))
  y: pointY - height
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
    width: caption.implicitWidth + 22
    height: caption.implicitHeight + 12
    radius: 9
    color: label.chipColor
    border.width: 1
    border.color: label.chipEdge

    Text {
      id: caption
      anchors.centerIn: parent
      text: label.text
      textFormat: Text.PlainText
      color: label.textColor
      font.pixelSize: 13
    }
  }

  Shape {
    x: label.pointX - label.x - label.caretWidth / 2
    y: chip.height - 1
    width: label.caretWidth
    height: label.caretHeight + 1
    preferredRendererType: Shape.CurveRenderer
    ShapePath {
      fillColor: label.chipColor
      strokeColor: "transparent"
      strokeWidth: -1
      startX: 0
      startY: 0
      PathLine { x: label.caretWidth; y: 0 }
      PathLine { x: label.caretWidth / 2; y: label.caretHeight + 1 }
      PathLine { x: 0; y: 0 }
    }
  }
}
