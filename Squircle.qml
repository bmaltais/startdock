// A rounded rectangle with continuous corners (DockGeometry.squirclePoints): a fill (flat or a vertical gradient), a rim inside the outline
// whose colour runs from `edgeColor` at the top to `edgeColorBottom` at the bottom, and a soft light band just inside the rim (three
// rings, each fainter than the one outside it). Used for the shelf, for the plate under an icon and for the letter tile of an app with no icon.
import QtQuick
import QtQuick.Shapes
import "DockGeometry.js" as DockGeometry

Shape {
  id: sq

  property real radius: 12
  property color fillColor: "transparent"
  property real edgeWidth: 0
  property color edgeColor: "transparent"
  property color edgeColorBottom: sq.edgeColor
  property real bandWidth: 0
  property color bandColor: "transparent"
  // A vertical gradient instead of a flat fill, when both ends are given.
  property color gradientTop: "transparent"
  property color gradientBottom: "transparent"
  property bool gradient: false

  preferredRendererType: Shape.CurveRenderer

  // The outline `inset` px inside the box.
  function outlineAt(inset) {
    var pts = DockGeometry.squirclePoints(sq.width - inset * 2, sq.height - inset * 2, Math.max(0, sq.radius - inset))
    return pts.map(function (p) { return Qt.point(p.x + inset, p.y + inset) })
  }

  readonly property var outer: sq.outlineAt(0)
  readonly property var rimInner: sq.outlineAt(sq.edgeWidth)
  readonly property var band1: sq.outlineAt(sq.edgeWidth + sq.bandWidth / 3)
  readonly property var band2: sq.outlineAt(sq.edgeWidth + sq.bandWidth * 2 / 3)
  readonly property var band3: sq.outlineAt(sq.edgeWidth + sq.bandWidth)

  function faded(color, k) { return Qt.rgba(color.r, color.g, color.b, color.a * k) }

  ShapePath {
    fillColor: sq.gradient ? "transparent" : sq.fillColor
    strokeColor: "transparent"
    strokeWidth: -1
    fillGradient: sq.gradient ? tintGradient : null
    PathPolyline { path: sq.outer }
  }

  LinearGradient {
    id: tintGradient
    y1: 0
    y2: sq.height
    GradientStop { position: 0; color: sq.gradientTop }
    GradientStop { position: 1; color: sq.gradientBottom }
  }

  // The soft band: ring k lies between outline k - 1 and outline k, fainter inwards.
  ShapePath {
    fillColor: sq.bandWidth > 0 ? sq.bandColor : "transparent"
    strokeColor: "transparent"
    strokeWidth: -1
    fillRule: ShapePath.OddEvenFill
    PathPolyline { path: sq.rimInner }
    PathPolyline { path: sq.band1 }
  }
  ShapePath {
    fillColor: sq.bandWidth > 0 ? sq.faded(sq.bandColor, 0.55) : "transparent"
    strokeColor: "transparent"
    strokeWidth: -1
    fillRule: ShapePath.OddEvenFill
    PathPolyline { path: sq.band1 }
    PathPolyline { path: sq.band2 }
  }
  ShapePath {
    fillColor: sq.bandWidth > 0 ? sq.faded(sq.bandColor, 0.25) : "transparent"
    strokeColor: "transparent"
    strokeWidth: -1
    fillRule: ShapePath.OddEvenFill
    PathPolyline { path: sq.band2 }
    PathPolyline { path: sq.band3 }
  }

  // The rim: a ring between the outline and the one `edgeWidth` inside it, with a vertical gradient.
  ShapePath {
    fillGradient: sq.edgeWidth > 0 ? rimGradient : null
    fillColor: "transparent"
    strokeColor: "transparent"
    strokeWidth: -1
    fillRule: ShapePath.OddEvenFill
    PathPolyline { path: sq.outer }
    PathPolyline { path: sq.rimInner }
  }

  LinearGradient {
    id: rimGradient
    y1: 0
    y2: sq.height
    GradientStop { position: 0; color: sq.edgeColor }
    GradientStop { position: 1; color: sq.edgeColorBottom }
  }
}
