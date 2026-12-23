// Where the dock stands on its screen (docs/SPEC.md "Position"). No Quickshell or QML imports, so the file loads inside the shell and under Node.
//
// macOS puts the Dock on the left, the bottom or the right (Apple, "Change Desktop & Dock settings": docs/FIDELITY.md). Top is not one of them.
//
// The dock is laid out once, as if it stood at the bottom of a surface: a "frame" `span` long (along the row) and `depth` deep (from the far side
// to the screen's edge the dock stands on, which is the frame's bottom). Every rule (geometry, magnification, drag, auto-hide) works in the
// frame. A left or right dock is that frame turned onto the screen's side: the frame's x runs down the screen's y, the frame's bottom is the
// screen's left or right edge. Nothing else of the layout is mirrored by hand: this file is the one place that knows how the frame sits.

var POSITIONS = ["bottom", "left", "right"];
var DEFAULT_POSITION = "bottom";

function valid(value) { return POSITIONS.indexOf(value) >= 0 ? value : DEFAULT_POSITION; }

function vertical(position) { return position === "left" || position === "right"; }

// The frame of a screen `width` x `height`: { span, depth }.
function frame(position, width, height) {
  return vertical(position) ? { span: height, depth: width } : { span: width, depth: height };
}

// The linear part of the frame-to-screen map, [a, b, c, d]: screen x = a fx + b fy, screen y = c fx + d fy (plus the origin, below).
//   bottom: the identity. left: the frame turned a quarter (its bottom is the screen's left edge, its x runs down). right: the frame's x and y
//   swapped (its bottom is the right edge, its x still runs down), which is a reflection: the row keeps its order, top to bottom.
function linear(position) {
  if (position === "left") return [0, -1, 1, 0];
  if (position === "right") return [0, 1, 1, 0];
  return [1, 0, 0, 1];
}

// The screen's point for the frame's point (fx, fy), on a screen `width` x `height`.
function toScreen(position, width, height, fx, fy) {
  var m = linear(position);
  var ox = position === "left" ? width : 0;
  return { x: m[0] * fx + m[1] * fy + ox, y: m[2] * fx + m[3] * fy };
}

// The screen's rectangle for a rectangle { x, y, width, height } of the frame.
function rectToScreen(position, width, height, r) {
  var p = toScreen(position, width, height, r.x, r.y);
  var q = toScreen(position, width, height, r.x + r.width, r.y + r.height);
  return { x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), width: Math.abs(q.x - p.x), height: Math.abs(q.y - p.y) };
}

// The 4x4 matrix (16 numbers, row by row: Qt.matrix4x4) that turns the frame onto the screen: the transform of the frame's item.
function frameMatrix(position, width) {
  var m = linear(position);
  return [m[0], m[1], 0, position === "left" ? width : 0, m[2], m[3], 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

// The matrix that stands an item upright again inside the frame, about its own centre (cx, cy): the picture of an icon or a line of text must
// not be turned with the frame. Its linear part is the inverse of the frame's.
function uprightMatrix(position, cx, cy) {
  var m = linear(position);
  var det = m[0] * m[3] - m[1] * m[2];
  var a = m[3] / det;
  var b = -m[1] / det;
  var c = -m[2] / det;
  var d = m[0] / det;
  return [a, b, 0, cx - a * cx - b * cy, c, d, 0, cy - c * cx - d * cy, 0, 0, 1, 0, 0, 0, 0, 1];
}

// The side of the tile the label and the menu open on, away from the edge the dock stands on: "up" (above it), "right" or "left".
function inward(position) {
  if (position === "left") return "right";
  if (position === "right") return "left";
  return "up";
}

// Which edges of a screen a thin strip along the dock's edge is anchored to: the edge itself and the two ends of it (the bottom edge's ends are
// left and right; a side edge's, top and bottom).
function stripAnchors(position) {
  return { left: position !== "right", right: position !== "left", top: vertical(position), bottom: true };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    POSITIONS: POSITIONS, DEFAULT_POSITION: DEFAULT_POSITION, valid: valid, vertical: vertical, frame: frame, linear: linear, toScreen: toScreen,
    rectToScreen: rectToScreen, frameMatrix: frameMatrix, uprightMatrix: uprightMatrix, inward: inward, stripAnchors: stripAnchors,
  };
}
