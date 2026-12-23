// One tile of the dock: an app's icon (or a letter on a squircle when there is none), or the drawn face of the Apps and Trash tiles (DockGlyph.qml),
// drawn at its rest size and scaled by the magnification about its bottom edge, so it rises above the shelf. The launch bounce is a hop of the icon inside the tile. The tile lives in the
// dock's frame (DockPosition.js), which a side dock turns onto the screen: "bottom" and "up" are toward and away from the screen's edge there. The
// picture itself is stood upright again (`art`), so the icon and its shadow are the right way up on every side.
pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Effects
import "DockBounce.js" as DockBounce
import "DockPlate.js" as DockPlate
import "DockPosition.js" as DockPosition
import "DockStyle.js" as DockStyle

Item {
  id: tile

  property string iconSource: ""
  property string letter: ""
  // "apps" or "trash" for the tiles that are not apps (DockGlyph.qml draws them), and whether the trash is full.
  property string system: ""
  property bool full: false
  // Where the dock stands (DockPosition.js): the frame the tile is in is turned for left and right, the picture is turned back.
  property string position: "bottom"
  property int size: 64
  // The biggest the tile gets, so a vector or raster icon is loaded sharp enough for it.
  property int maxSize: 64
  property real magnification: 1
  property bool bouncing: false
  property color letterTop: "transparent"
  property color letterBottom: "transparent"
  property color letterText: "white"
  property color shadowColor: "transparent"
  property color plateTop: "transparent"
  property color plateBottom: "transparent"
  property color plateEdge: "transparent"

  // How the icon is drawn (DockPlate.js): an icon that fills its tile with a squircle of its own is drawn as it is (scaled up to fill
  // when it has a margin); any other sits on a plate, smaller. Known once the icon has been read into the probe canvas; until then (or
  // when that fails) it is drawn as it is.
  property var shape: null
  readonly property bool plated: tile.shape !== null && tile.shape.plate
  readonly property real inner: tile.plated ? tile.size * (1 - 2 * DockStyle.GEOM.plateInset) : tile.size * (tile.shape ? tile.shape.fit : 1)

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

    Transformed {
      id: art
      anchors.fill: parent
      matrix: DockPosition.uprightMatrix(tile.position, tile.size / 2, tile.size / 2)
      layer.enabled: tile.iconSource !== "" || tile.system !== ""
      layer.effect: MultiEffect {
        shadowEnabled: true
        shadowColor: tile.shadowColor
        shadowBlur: 0.3
        shadowVerticalOffset: 2
        shadowScale: 1
      }

      DockGlyph {
        anchors.fill: parent
        visible: tile.system !== ""
        kind: tile.system
        size: tile.size
        full: tile.full
      }

      Squircle {
        anchors.fill: parent
        visible: tile.plated
        radius: tile.size * DockStyle.GEOM.iconRadius
        gradient: true
        gradientTop: tile.plateTop
        gradientBottom: tile.plateBottom
        edgeWidth: DockStyle.GEOM.rim
        edgeColor: tile.plateEdge
      }

      Image {
        id: icon
        visible: tile.iconSource !== ""
        source: tile.iconSource
        width: tile.inner
        height: tile.inner
        // Plated: centred. Conforming: its opaque box centred in the tile (the margin is cut off by the tile's size).
        x: tile.plated || !tile.shape ? (tile.size - tile.inner) / 2 : tile.size / 2 - tile.shape.cx * tile.inner
        y: tile.plated || !tile.shape ? (tile.size - tile.inner) / 2 : tile.size / 2 - tile.shape.cy * tile.inner
        sourceSize.width: tile.maxSize * 2
        sourceSize.height: tile.maxSize * 2
        fillMode: Image.PreserveAspectFit
        smooth: true
        mipmap: true
        asynchronous: true
      }

      Squircle {
        anchors.fill: parent
        visible: tile.iconSource === "" && tile.system === ""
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
  }

  // The probe: the icon drawn small, its alpha channel read once for DockPlate.analyse.
  Canvas {
    id: probe
    width: DockStyle.PLATE.probe
    height: DockStyle.PLATE.probe
    opacity: 0
    visible: tile.iconSource !== "" && tile.shape === null
    onVisibleChanged: if (visible) loadImage(tile.iconSource)
    Component.onCompleted: if (tile.iconSource !== "") loadImage(tile.iconSource)
    onImageLoaded: requestPaint()
    onPaint: {
      var n = DockStyle.PLATE.probe
      if (!isImageLoaded(tile.iconSource)) return
      var ctx = getContext("2d")
      ctx.clearRect(0, 0, n, n)
      ctx.drawImage(tile.iconSource, 0, 0, n, n)
      var data = ctx.getImageData(0, 0, n, n).data
      var alpha = []
      for (let i = 0; i < n * n; i++) alpha.push(data[i * 4 + 3])
      tile.shape = DockPlate.analyse(alpha, n)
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
