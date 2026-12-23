// Magnification (docs/SPEC.md "Magnification"). No Quickshell or QML imports.
//
// A tile grows by a cosine of its distance to the pointer: scale 1 + (k - 1) * (1 + cos(pi d / R)) / 2 for d < R, else 1, where k is
// the biggest size over the rest size and R = 2.6 tiles. The row spreads to make room for the bigger tiles, and the whole row is then
// shifted so that the point of the row that was under the pointer at rest stays under it (the pointer's tile does not slide away).
// `engage` (0..1) eases the whole effect in and out; the QML animates it over ~180 ms, so the shelf swells and relaxes smoothly while
// the tiles follow the pointer with no lag.

var REACH_TILES = 2.6;

function reach(size) { return size * REACH_TILES; }

// The scale of a tile whose centre is `d` from the pointer, at full engagement.
function scaleAt(d, size, k) {
  var r = reach(size);
  var ad = Math.abs(d);
  if (!(k > 1) || ad >= r) return 1;
  return 1 + (k - 1) * (1 + Math.cos(Math.PI * ad / r)) / 2;
}

// The row with the pointer at `pointer` (along the row), `slots` from DockGeometry.restSlots, `size` the rest size, `k` the magnification
// ratio, `gap` between tiles, `engage` 0..1. Returns { scales, centers, start, end, shift }: each slot's scale and centre, and where
// the row (without the shelf's side padding) starts and ends. A null pointer or no magnification is the row at rest.
function layout(slots, pointer, size, k, gap, engage) {
  var n = slots.length;
  var e = typeof engage === "number" ? Math.min(1, Math.max(0, engage)) : 1;
  var scales = [];
  var widths = [];
  for (var i = 0; i < n; i++) {
    var s = 1;
    if (pointer !== null && !slots[i].sep) s = 1 + (scaleAt(pointer - (slots[i].a + slots[i].w / 2), size, k) - 1) * e;
    scales.push(s);
    widths.push(slots[i].w * s);
  }
  var starts = [];
  var acc = n ? slots[0].a : 0;
  for (var j = 0; j < n; j++) {
    starts.push(acc);
    acc += widths[j] + gap;
  }
  var shift = 0;
  if (pointer !== null && n && e > 0) {
    // Inside a tile the same fraction of the spread tile stays under the pointer. Inside a gap (never scaled) the same offset into the
    // spread gap does, and the preceding tile owns the whole gap: no jump when the pointer crosses the middle of a gap.
    var p = Math.min(slots[n - 1].a + slots[n - 1].w, Math.max(slots[0].a, pointer));
    var at = n - 1;
    for (var m = 0; m < n; m++) {
      if (p < slots[m].a + slots[m].w + gap) { at = m; break; }
    }
    var into = p - slots[at].a;
    var anchor = into <= slots[at].w ? starts[at] + widths[at] * into / slots[at].w
                                     : starts[at] + widths[at] + (into - slots[at].w);
    shift = p - anchor;
  }
  var centers = [];
  for (var c = 0; c < n; c++) centers.push(starts[c] + shift + widths[c] / 2);
  return {
    scales: scales,
    centers: centers,
    start: n ? starts[0] + shift : 0,
    end: n ? starts[n - 1] + widths[n - 1] + shift : 0,
    shift: shift,
  };
}

// The index of the (non-separator) tile under `pointer` in a laid-out row, or -1. A tile owns the gap after it, so the label does not
// flicker between tiles.
function tileAt(lay, slots, size, gap, pointer) {
  for (var i = 0; i < slots.length; i++) {
    if (slots[i].sep) continue;
    var half = slots[i].w * lay.scales[i] / 2;
    if (pointer >= lay.centers[i] - half - gap / 2 && pointer <= lay.centers[i] + half + gap / 2) return i;
  }
  return -1;
}

// Whether the pointer keeps the magnification engaged: along the row inside the shelf's ends (so it relaxes at once past either end),
// and across no further from the screen edge than the biggest tile's top. `fromEdge` is its distance from the screen's edge.
function engaged(along, fromEdge, ends, topReach) {
  return along >= ends[0] && along <= ends[1] && fromEdge >= 0 && fromEdge <= topReach;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { REACH_TILES: REACH_TILES, reach: reach, scaleAt: scaleAt, layout: layout, tileAt: tileAt, engaged: engaged };
}
