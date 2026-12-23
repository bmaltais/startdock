// The drawn faces of the two tiles that are not apps (docs/SPEC.md "Apps and Trash"): Apps, a white squircle with a search pill and a 3 x 2 grid of
// small coloured squares (the real Dock's Launchpad), and the Trash, a translucent frosted bin, empty or full. Every length is a ratio of `size`
// and every colour comes from DockStyle.GLYPH, so the faces scale with the tile; nothing is a picture.
pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Shapes
import "DockStyle.js" as DockStyle

Item {
  id: glyph

  // "apps" or "trash", the tile's side in px, and (for the trash) whether it has something in it.
  property string kind: ""
  property real size: 64
  property bool full: false

  readonly property var g: DockStyle.GLYPH

  width: glyph.size
  height: glyph.size

  function paint(token) { return Qt.rgba(token[0] / 255, token[1] / 255, token[2] / 255, token[3]) }

  component AppsFace: Item {
    anchors.fill: parent

    Squircle {
      anchors.fill: parent
      radius: glyph.size * DockStyle.GEOM.iconRadius
      gradient: true
      gradientTop: glyph.paint(glyph.g.appsTop)
      gradientBottom: glyph.paint(glyph.g.appsBottom)
      edgeWidth: DockStyle.GEOM.rim
      edgeColor: glyph.paint(glyph.g.appsEdge)
    }

    Rectangle {
      x: glyph.size * glyph.g.pillX
      y: glyph.size * glyph.g.pillY
      width: glyph.size * (1 - 2 * glyph.g.pillX)
      height: glyph.size * glyph.g.pillHeight
      radius: height / 2
      color: glyph.paint(glyph.g.pill)

      // The magnifying glass at its left end: a ring and a short handle.
      Rectangle {
        x: parent.height * 0.32
        y: parent.height * 0.22
        width: parent.height * 0.42
        height: width
        radius: width / 2
        color: "transparent"
        border.width: Math.max(1, glyph.size * 0.02)
        border.color: glyph.paint(glyph.g.pillGlass)
      }

      Rectangle {
        x: parent.height * 0.68
        y: parent.height * 0.66
        width: parent.height * 0.22
        height: Math.max(1, glyph.size * 0.02)
        radius: height / 2
        rotation: 45
        transformOrigin: Item.Left
        color: glyph.paint(glyph.g.pillGlass)
      }
    }

    Repeater {
      model: glyph.g.cells

      Rectangle {
        required property var modelData
        required property int index
        readonly property real step: glyph.size * (glyph.g.cell + glyph.g.cellGap)
        x: (glyph.size - glyph.size * (3 * glyph.g.cell + 2 * glyph.g.cellGap)) / 2 + (index % 3) * step
        y: glyph.size * glyph.g.gridY + Math.floor(index / 3) * step
        width: glyph.size * glyph.g.cell
        height: width
        radius: glyph.size * glyph.g.cellRadius
        color: glyph.paint(modelData)
      }
    }
  }

  component TrashFace: Item {
    id: bin
    anchors.fill: parent

    readonly property real leftX: glyph.size * glyph.g.binLeftTop
    readonly property real rightX: glyph.size * glyph.g.binRightTop
    readonly property real leftBottom: glyph.size * glyph.g.binLeftBottom
    readonly property real rightBottom: glyph.size * glyph.g.binRightBottom
    readonly property real topY: glyph.size * glyph.g.binTopY
    readonly property real bottomY: glyph.size * glyph.g.binBottomY
    readonly property real corner: glyph.size * glyph.g.binCorner
    readonly property real rim: glyph.size * glyph.g.rimHeight

    // The opening, seen from a little above: the dark inside of the bin, behind what is in it.
    Rectangle {
      x: bin.leftX
      y: bin.topY - bin.rim / 2
      width: bin.rightX - bin.leftX
      height: bin.rim
      radius: height / 2
      color: glyph.paint(glyph.g.binInside)
    }

    // What is in it, leaning, standing out over the rim.
    Repeater {
      model: glyph.full ? glyph.g.junk : []

      Rectangle {
        required property var modelData
        required property int index
        width: glyph.size * 0.2
        height: glyph.size * 0.27
        radius: glyph.size * 0.03
        x: glyph.size * (0.31 + index * 0.13) - width / 2
        y: bin.topY - height * (index % 2 === 0 ? 0.78 : 0.62)
        rotation: [-22, 12, -8, 24][index % 4]
        color: glyph.paint(modelData)
      }
    }

    // The frosted body, wider at the top, with rounded feet.
    Shape {
      anchors.fill: parent
      preferredRendererType: Shape.CurveRenderer

      ShapePath {
        strokeColor: glyph.paint(glyph.g.binEdge)
        strokeWidth: Math.max(1, glyph.size * 0.018)
        joinStyle: ShapePath.RoundJoin
        fillGradient: LinearGradient {
          y1: bin.topY
          y2: bin.bottomY
          GradientStop { position: 0; color: glyph.paint(glyph.g.binTop) }
          GradientStop { position: 1; color: glyph.paint(glyph.g.binBottom) }
        }
        startX: bin.leftX
        startY: bin.topY
        PathLine { x: bin.rightX; y: bin.topY }
        PathLine { x: bin.rightBottom; y: bin.bottomY - bin.corner }
        PathQuad { x: bin.rightBottom - bin.corner; y: bin.bottomY; controlX: bin.rightBottom; controlY: bin.bottomY }
        PathLine { x: bin.leftBottom + bin.corner; y: bin.bottomY }
        PathQuad { x: bin.leftBottom; y: bin.bottomY - bin.corner; controlX: bin.leftBottom; controlY: bin.bottomY }
        PathLine { x: bin.leftX; y: bin.topY }
      }
    }

    // The frosted ribs: two faint vertical bands of shade.
    Repeater {
      model: 2

      Rectangle {
        required property int index
        x: bin.leftX + (bin.rightX - bin.leftX) * (0.30 + index * 0.30)
        y: bin.topY + bin.rim
        width: Math.max(1, glyph.size * 0.025)
        height: (bin.bottomY - bin.topY) * 0.72
        radius: width / 2
        color: glyph.paint(glyph.g.binShade)
      }
    }

    // The lip of the rim, in front.
    Rectangle {
      x: bin.leftX - glyph.size * 0.012
      y: bin.topY - bin.rim / 2
      width: bin.rightX - bin.leftX + glyph.size * 0.024
      height: bin.rim
      radius: height / 2
      color: "transparent"
      border.width: Math.max(1, glyph.size * 0.02)
      border.color: glyph.paint(glyph.g.binEdge)
    }
  }

  Loader {
    anchors.fill: parent
    sourceComponent: glyph.kind === "apps" ? appsFace : glyph.kind === "trash" ? trashFace : null
  }

  Component { id: appsFace; AppsFace {} }
  Component { id: trashFace; TrashFace {} }
}
