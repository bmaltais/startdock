// One tile of the dock: an app's icon (or a letter on a squircle when there is none), drawn at its rest size and scaled by the
// magnification about its bottom edge, so it rises above the shelf. The launch bounce is a hop of the icon inside the tile.
pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Effects
import "DockBounce.js" as DockBounce

Item {
  id: tile

  property string iconSource: ""
  property string letter: ""
  property int size: 64
  // The biggest the tile gets, so a vector or raster icon is loaded sharp enough for it.
  property int maxSize: 64
  property real magnification: 1
  property bool bouncing: false
  property color letterTop: "transparent"
  property color letterBottom: "transparent"
  property color letterText: "white"
  property color shadowColor: "transparent"

  // The launch bounce ended one jump; the owner decides whether `bouncing` stays on.
  signal jumped()

  width: size
  height: size
  scale: magnification
  transformOrigin: Item.Bottom

  property real hop: 0

  Item {
    id: face
    width: tile.size
    height: tile.size
    y: tile.hop
    layer.enabled: tile.iconSource !== ""
    layer.effect: MultiEffect {
      shadowEnabled: true
      shadowColor: tile.shadowColor
      shadowBlur: 0.3
      shadowVerticalOffset: 2
      shadowScale: 1
    }

    Image {
      anchors.fill: parent
      visible: tile.iconSource !== ""
      source: tile.iconSource
      sourceSize.width: tile.maxSize * 2
      sourceSize.height: tile.maxSize * 2
      fillMode: Image.PreserveAspectFit
      smooth: true
      mipmap: true
      asynchronous: true
    }

    Squircle {
      anchors.fill: parent
      visible: tile.iconSource === ""
      radius: tile.size * 0.225
      gradient: true
      gradientTop: tile.letterTop
      gradientBottom: tile.letterBottom

      Text {
        anchors.centerIn: parent
        text: tile.letter
        textFormat: Text.PlainText
        color: tile.letterText
        font.pixelSize: tile.size * 0.5
        font.weight: Font.DemiBold
      }
    }
  }

  onBouncingChanged: if (tile.bouncing) jump.restart()

  SequentialAnimation {
    id: jump
    NumberAnimation {
      target: tile
      property: "hop"
      to: -tile.size * DockBounce.HEIGHT_FRACTION
      duration: DockBounce.UP_MS
      easing.type: Easing.BezierSpline
      easing.bezierCurve: [0.3, 0.7, 0.4, 1, 1, 1]
    }
    NumberAnimation {
      target: tile
      property: "hop"
      to: 0
      duration: DockBounce.DOWN_MS
      easing.type: Easing.BezierSpline
      easing.bezierCurve: [0.3, 0.7, 0.4, 1, 1, 1]
    }
    onFinished: {
      tile.jumped()
      if (tile.bouncing) jump.restart()
    }
  }
}
