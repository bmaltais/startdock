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

// How the dock's surface treats the room other layer surfaces keep (a bar's exclusive zone): "normal" respects it (the surface is the usable area,
// as before), "ignore" does not (the surface is exactly the screen). The bottom dock stays "normal": over a bar that reserves the bottom it must
// stand above it, not over it. A side dock is "ignore": a top bar would push its surface down and shorten it, off the screen's middle, and the
// pixels of `layout` would no longer be the screen's.
function exclusion(position) { return vertical(position) ? "ignore" : "normal"; }

// Which edges the dock's surface is anchored to. The bottom dock's is anchored to the bottom, left and right and is as tall as the screen (an explicit
// height, as in slices 1 to 2b: placed on the screen's bottom, so its pixels are the screen's even beside a bar); a side dock's is anchored on all
// four edges (the screen, with the room others keep ignored: `exclusion`).
function surfaceAnchors(position) { return { top: vertical(position), bottom: true, left: true, right: true }; }

// A monitor's reserved margins from Hyprland's own object ({ reserved: [left, top, right, bottom] }): { left, top, right, bottom }, 0 when missing.
function reservedOf(monitor) {
  // (not Array.isArray: the shell hands the list over as a sequence wrapper, which says it is not one)
  var r = monitor && monitor.reserved && typeof monitor.reserved.length === "number" ? monitor.reserved : [];
  var n = function (v) { return typeof v === "number" && isFinite(v) && v > 0 ? v : 0; };
  return { left: n(r[0]), top: n(r[1]), right: n(r[2]), bottom: n(r[3]) };
}

// The margins at the two ends of the dock's edge that a bar keeps ({ start, end }, along the edge: top and bottom for a side, left and right for the
// bottom). The edge strip is the whole screen's edge, a layer above the bar's surface, so over these it would take the bar's clicks.
function stripReserve(position, reserved) {
  return vertical(position) ? { start: reserved.top, end: reserved.bottom } : { start: reserved.left, end: reserved.right };
}

// The room a side dock's label may use on the screen, from the surface's own size: the screen less what a bar keeps (a bottom dock's surface is
// already the usable area).
function usable(position, width, height, reserved) {
  if (!vertical(position)) return { top: 0, bottom: height };
  return { top: reserved.top, bottom: Math.max(reserved.top, height - reserved.bottom) };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    POSITIONS: POSITIONS, DEFAULT_POSITION: DEFAULT_POSITION, valid: valid, vertical: vertical, frame: frame, linear: linear, toScreen: toScreen,
    rectToScreen: rectToScreen, frameMatrix: frameMatrix, uprightMatrix: uprightMatrix, inward: inward, stripAnchors: stripAnchors, exclusion: exclusion, surfaceAnchors: surfaceAnchors, reservedOf: reservedOf, stripReserve: stripReserve, usable: usable,
  };
}
