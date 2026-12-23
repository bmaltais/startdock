// Where the shelf and the tiles sit (docs/SPEC.md "Geometry"). No Quickshell or QML imports.
//
// The shelf floats EDGE from the screen's bottom. Across, it is the tile's size plus PADIN above and PADOUT below (the running dot lives
// in PADOUT); along, SIDE past the first and the last tile. Tiles are GAP apart; the separator takes SEP of room.

var EDGE = 8;
var GAP = 6;
var SEP = 12;
var PADIN = 6;
var PADOUT = 10;
var SIDE = 10;
var DOT = 4;
var DOT_GAP = 3;          // from the tile's bottom to the dot's top
var RADIUS_FRACTION = 0.25;   // of the shelf's height
var LABEL_ROOM = 56;      // above the magnified tiles: the label chip, its caret and the gap

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

// The shelf's height for tiles of size `size`.
function shelfHeight(size) { return size + PADIN + PADOUT; }

// The shelf's corner radius.
function shelfRadius(size) { return shelfHeight(size) * RADIUS_FRACTION; }

// How tall the layer surface is: the shelf, what the biggest tile rises above it, the bounce's height and the label.
function windowHeight(size, magnify) {
  var top = Math.max(size, magnify || 0);
  return Math.ceil(EDGE + shelfHeight(size) + (top - size) + size * 0.45 + LABEL_ROOM);
}

// The tiles' rest positions along the row, centred in `span`: [{ a, w, sep }], `a` the start, `w` the length. `items` come from
// DockModel.buildItems (an item with kind "sep" is a separator).
function restSlots(items, size, span) {
  var a = 0;
  var slots = [];
  for (var i = 0; i < items.length; i++) {
    var sep = items[i].kind === "sep";
    var w = sep ? SEP : size;
    slots.push({ a: a, w: w, sep: sep });
    a += w + GAP;
  }
  var total = a - GAP;
  var origin = (span - Math.max(total, 0)) / 2;
  return slots.map(function (s) { return { a: s.a + origin, w: s.w, sep: s.sep }; });
}

// The place of each tile (by key) in `items`, and the centre of each at rest in a row centred in `span`.
function indexByKey(items) {
  var map = {};
  for (var i = 0; i < items.length; i++) map[items[i].key] = i;
  return map;
}

function centresByKey(items, size, span) {
  var map = {};
  var slots = restSlots(items, size, span);
  for (var i = 0; i < items.length; i++) map[items[i].key] = slots[i].a + slots[i].w / 2;
  return map;
}

// The shelf of the row at rest (`slots` from restSlots) in a surface `width` x `height`: { x, y, width, height }.
function restShelf(slots, size, width, height) {
  var n = slots.length;
  var first = n ? slots[0].a : width / 2;
  var last = n ? slots[n - 1].a + slots[n - 1].w : width / 2;
  return { x: first - SIDE, y: height - EDGE - shelfHeight(size), width: last - first + SIDE * 2, height: shelfHeight(size) };
}

// The outline of a rounded rectangle whose corners are continuous, as a superellipse of exponent N over a square of CORNER_REACH times
// the radius: the curve leaves the straight edge earlier and more gently than a circle's arc, as Apple's corners do. Points go clockwise from the
// top edge's start, `steps` per corner. A radius too big for the box is cut down to half its shorter side.
var CORNER_N = 3;
var CORNER_REACH = 1.3;

function squirclePoints(w, h, r, steps) {
  var n = steps || 14;
  var reach = Math.min(r * CORNER_REACH, Math.min(w, h) / 2);
  var pts = [];
  // [corner x, corner y, start angle]: top-right, bottom-right, bottom-left, top-left
  var corners = [[w - reach, reach, -Math.PI / 2], [w - reach, h - reach, 0], [reach, h - reach, Math.PI / 2], [reach, reach, Math.PI]];
  for (var c = 0; c < 4; c++) {
    for (var i = 0; i <= n; i++) {
      var t = corners[c][2] + (Math.PI / 2) * (i / n);
      var cs = Math.cos(t);
      var sn = Math.sin(t);
      var px = Math.sign(cs) * Math.pow(Math.abs(cs), 2 / CORNER_N);
      var py = Math.sign(sn) * Math.pow(Math.abs(sn), 2 / CORNER_N);
      pts.push({ x: corners[c][0] + px * reach, y: corners[c][1] + py * reach });
    }
  }
  return pts;
}

// Where a tile's running dot sits, across: from the shelf's top.
function dotTop(size) { return PADIN + size + DOT_GAP; }

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    EDGE: EDGE, GAP: GAP, SEP: SEP, PADIN: PADIN, PADOUT: PADOUT, SIDE: SIDE, DOT: DOT, DOT_GAP: DOT_GAP, LABEL_ROOM: LABEL_ROOM,
    RADIUS_FRACTION: RADIUS_FRACTION, clamp: clamp, shelfHeight: shelfHeight, shelfRadius: shelfRadius, windowHeight: windowHeight,
    restSlots: restSlots, indexByKey: indexByKey, centresByKey: centresByKey, restShelf: restShelf, squirclePoints: squirclePoints, dotTop: dotTop,
  };
}
