// A rounded rectangle with continuous corners (DockGeometry.squirclePoints): a fill, an optional edge drawn inside the outline, and an
// optional highlight that fades down from the top edge. Used for the shelf and for the letter tile of an app with no icon.
import QtQuick
import QtQuick.Shapes
import "DockGeometry.js" as DockGeometry

Shape {
  id: sq

  property real radius: 12
  property color fillColor: "transparent"
  property color edgeColor: "transparent"
  property real edgeWidth: 0
  property color highlightColor: "transparent"
  property real highlightHeight: 6
  // A vertical gradient instead of a flat fill, when both ends are given.
  property color gradientTop: "transparent"
  property color gradientBottom: "transparent"
  property bool gradient: false

  preferredRendererType: Shape.CurveRenderer

  // The outline is inset by half the edge, so the edge is drawn inside the item like a CSS border.
  readonly property var outline: {
    var inset = sq.edgeWidth / 2
    var pts = DockGeometry.squirclePoints(sq.width - sq.edgeWidth, sq.height - sq.edgeWidth, Math.max(0, sq.radius - inset))
    return pts.map(function (p) { return Qt.point(p.x + inset, p.y + inset) })
  }

  ShapePath {
    fillColor: sq.gradient ? "transparent" : sq.fillColor
    strokeColor: sq.edgeWidth > 0 ? sq.edgeColor : "transparent"
    strokeWidth: sq.edgeWidth > 0 ? sq.edgeWidth : -1
    fillGradient: sq.gradient ? tintGradient : null
    PathPolyline { path: sq.outline }
  }

  LinearGradient {
    id: tintGradient
    y1: 0
    y2: sq.height
    GradientStop { position: 0; color: sq.gradientTop }
    GradientStop { position: 1; color: sq.gradientBottom }
  }

  ShapePath {
    strokeColor: "transparent"
    strokeWidth: -1
    fillGradient: LinearGradient {
      y1: 0
      y2: sq.highlightHeight
      GradientStop { position: 0; color: sq.highlightColor }
      GradientStop { position: 1; color: Qt.rgba(sq.highlightColor.r, sq.highlightColor.g, sq.highlightColor.b, 0) }
    }
    PathPolyline { path: sq.outline }
  }
}
