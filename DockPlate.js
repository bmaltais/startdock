// Which icons sit on a plate (docs/FIDELITY.md "Icons"). No Quickshell or QML imports.
//
// macOS 26 draws an icon that fills its tile with the squircle shape as it is, and puts any other icon (a glyph, a round or free-form
// shape, a flat square) on a grey plate, smaller. DockTile.qml draws the icon into a small canvas and hands the alpha channel here; this
// says whether the art conforms: its opaque part spans (nearly) the whole box and matches a rounded square of the macOS radius. A
// conforming icon with a transparent margin is scaled up (`fit`) to fill the tile, as the real Dock's art does.

.import "DockStyle.js" as DockStyle

// The opaque bounding box of an n x n alpha grid (values 0..255): { x0, y0, x1, y1 } in cells, x1 and y1 exclusive; null when empty.
function bounds(alpha, n, level) {
  var x0 = n, y0 = n, x1 = 0, y1 = 0;
  for (var y = 0; y < n; y++) {
    for (var x = 0; x < n; x++) {
      if (alpha[y * n + x] >= level) {
        if (x < x0) x0 = x;
        if (x + 1 > x1) x1 = x + 1;
        if (y < y0) y0 = y;
        if (y + 1 > y1) y1 = y + 1;
      }
    }
  }
  return x1 > x0 && y1 > y0 ? { x0: x0, y0: y0, x1: x1, y1: y1 } : null;
}

// Whether the cell centre (u, v) in 0..1 of a box lies inside a rounded square of corner radius `r` (a ratio of the box).
function insideRounded(u, v, r) {
  var dx = Math.max(r - u, u - (1 - r), 0);
  var dy = Math.max(r - v, v - (1 - r), 0);
  return dx * dx + dy * dy <= r * r;
}

// { plate, fit, cx, cy, iou, span }: `plate` true when the icon needs one; else `fit` is how much to scale it up (>= 1) about the centre
// (`cx`, `cy`, 0..1 of the tile) of its opaque box so the box fills the tile.
function analyse(alpha, n) {
  var P = DockStyle.PLATE;
  var none = { plate: true, fit: 1, cx: 0.5, cy: 0.5, iou: 0, span: 0 };
  if (!alpha || alpha.length !== n * n) return none;
  var b = bounds(alpha, n, P.level);
  if (!b) return none;
  var bw = b.x1 - b.x0;
  var bh = b.y1 - b.y0;
  var span = Math.min(bw, bh) / n;
  var cx = (b.x0 + b.x1) / 2 / n;
  var cy = (b.y0 + b.y1) / 2 / n;
  var inter = 0, union = 0;
  for (var y = b.y0; y < b.y1; y++) {
    for (var x = b.x0; x < b.x1; x++) {
      var opaque = alpha[y * n + x] >= P.level;
      var ideal = insideRounded((x + 0.5 - b.x0) / bw, (y + 0.5 - b.y0) / bh, DockStyle.GEOM.iconRadius);
      if (opaque && ideal) inter++;
      if (opaque || ideal) union++;
    }
  }
  var iou = union > 0 ? inter / union : 0;
  var square = Math.abs(bw - bh) <= Math.max(2, bw * P.squareTolerance);
  // A square flat icon fits a rounded square well but has no rounded corners: its four corner cells are opaque.
  var cornersClear = alpha[b.y0 * n + b.x0] < P.level && alpha[b.y0 * n + b.x1 - 1] < P.level
    && alpha[(b.y1 - 1) * n + b.x0] < P.level && alpha[(b.y1 - 1) * n + b.x1 - 1] < P.level;
  var conforms = square && cornersClear && span >= P.minSpan && iou >= P.minIou;
  return { plate: !conforms, fit: conforms ? Math.min(P.maxFit, 1 / Math.max(bw, bh) * n) : 1, cx: cx, cy: cy, iou: iou, span: span };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { bounds: bounds, insideRounded: insideRounded, analyse: analyse };
}
