// Where the shelf and the tiles sit (docs/SPEC.md "Geometry"). No Quickshell or QML imports.
//
// Every length is a ratio of the tile size T (the ratios are DockStyle.GEOM, measured from the real macOS 26 Dock: docs/FIDELITY.md), rounded
// to whole pixels, so the Dock scales with `size`. The shelf floats `edge` from the screen's bottom; across, it is the tile plus `padTop`
// above and `padBottom` below (the running dot lives in the lower one); along, `side` past the first and the last tile. Tiles are `gap`
// apart; the separator is a slot of `sep` with the line in its middle.

.import "DockStyle.js" as DockStyle

var LABEL_ROOM = 0.9;     // of T, above the magnified tiles: the label chip, its caret and the gap

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

function scaled(size, ratio) { return Math.round(size * ratio); }

// All the lengths for tiles of size `size`, in px: { gap, side, padTop, padBottom, edge, sep, sepLength, radius, dotCentre, dot }.
function measures(size) {
  var g = DockStyle.GEOM;
  return {
    gap: scaled(size, g.gap), side: scaled(size, g.padSide), padTop: scaled(size, g.padTop), padBottom: scaled(size, g.padBottom), edge: scaled(size, g.edge),
    sep: scaled(size, g.sepSlot), sepLength: scaled(size, g.sepLength), radius: size * g.radius, dotCentre: size * g.dotCentre, dot: g.dot,
  };
}

function gap(size) { return measures(size).gap; }

// The shelf's height for tiles of size `size`: 1.70 T.
function shelfHeight(size) { var m = measures(size); return size + m.padTop + m.padBottom; }

// The shelf's corner radius: 0.55 T.
function shelfRadius(size) { return measures(size).radius; }

// How far the tiles' bottom is from the screen's bottom (at rest).
function tileRise(size) { var m = measures(size); return m.edge + m.padBottom; }

// How tall the layer surface is: the shelf, what the biggest tile rises above it, the bounce's height and the label.
function windowHeight(size, magnify) {
  var top = Math.max(size, magnify || 0);
  return Math.ceil(measures(size).edge + shelfHeight(size) + (top - size) + size * 0.45 + size * LABEL_ROOM);
}

// The tiles' rest positions along the row, centred in `span`: [{ a, w, sep }], `a` the start, `w` the length. `items` come from
// DockModel.buildItems (an item with kind "sep" is a separator).
function restSlots(items, size, span) {
  var m = measures(size);
  var a = 0;
  var slots = [];
  for (var i = 0; i < items.length; i++) {
    var sep = items[i].kind === "sep";
    var w = sep ? m.sep : size;
    slots.push({ a: a, w: w, sep: sep });
    a += w + m.gap;
  }
  var total = a - m.gap;
  var origin = Math.round((span - Math.max(total, 0)) / 2);   // whole pixels, so the shelf's edges are crisp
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
  var m = measures(size);
  var first = n ? slots[0].a : width / 2;
  var last = n ? slots[n - 1].a + slots[n - 1].w : width / 2;
  return { x: first - m.side, y: height - m.edge - shelfHeight(size), width: last - first + m.side * 2, height: shelfHeight(size) };
}

// The part of the frame (`span` along the row, `depth` from its far side to the screen's edge) that takes the pointer, { x, y, width, height }:
// the shelf and the gap to the edge; while the pointer is on it (`over`) also the room the magnified tiles rise into (`topReach`); during a drag
// all of the frame (a drop off the shelf is somewhere else). The surface's input region, so a side dock's is a column and nothing else.
function hitRect(span, depth, shelfX, shelfWidth, size, topReach, over, dragging) {
  if (dragging) return { x: 0, y: 0, width: span, height: depth };
  var height = over ? topReach : shelfHeight(size) + measures(size).edge;
  return { x: shelfX, y: depth - height, width: shelfWidth, height: height };
}

// The outline of a rounded rectangle whose corners are continuous, as a superellipse of exponent `cornerN` over a square of `cornerReach` times
// the radius: the curve leaves the straight edge earlier and more gently than a circle's arc, as Apple's corners do. Points go clockwise from the
// top edge's start, `steps` per corner. A radius too big for the box is cut down to half its shorter side.
function squirclePoints(w, h, r, steps) {
  var n = steps || 14;
  var reach = Math.min(r * DockStyle.GEOM.cornerReach, Math.min(w, h) / 2);
  var pts = [];
  // [corner x, corner y, start angle]: top-right, bottom-right, bottom-left, top-left
  var corners = [[w - reach, reach, -Math.PI / 2], [w - reach, h - reach, 0], [reach, h - reach, Math.PI / 2], [reach, reach, Math.PI]];
  for (var c = 0; c < 4; c++) {
    for (var i = 0; i <= n; i++) {
      var t = corners[c][2] + (Math.PI / 2) * (i / n);
      var cs = Math.cos(t);
      var sn = Math.sin(t);
      var px = Math.sign(cs) * Math.pow(Math.abs(cs), 2 / DockStyle.GEOM.cornerN);
      var py = Math.sign(sn) * Math.pow(Math.abs(sn), 2 / DockStyle.GEOM.cornerN);
      pts.push({ x: corners[c][0] + px * reach, y: corners[c][1] + py * reach });
    }
  }
  return pts;
}

// Where a tile's running dot sits, across: its top, from the shelf's top (the dot is centred `dotCentre` above the shelf's bottom).
function dotTop(size) { var m = measures(size); return shelfHeight(size) - m.dotCentre - m.dot / 2; }

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    LABEL_ROOM: LABEL_ROOM, clamp: clamp, measures: measures, gap: gap, shelfHeight: shelfHeight, shelfRadius: shelfRadius, tileRise: tileRise,
    windowHeight: windowHeight, restSlots: restSlots, indexByKey: indexByKey, centresByKey: centresByKey, restShelf: restShelf, hitRect: hitRect,
    squirclePoints: squirclePoints, dotTop: dotTop,
  };
}
