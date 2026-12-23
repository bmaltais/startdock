// Dragging a tile (docs/SPEC.md "Reorder"). No Quickshell or QML imports. Pure rules over the tiles of DockModel.buildItems and their rest
// slots (DockGeometry.restSlots); the QML keeps the pointer and draws.
//
// Sections: a pinned tile can only go among the pinned ones; a running tile among the running ones, or into the pinned section, where it
// becomes pinned; a recent tile only into the pinned section. Letting go well away from the shelf takes a pinned tile off the dock.
.import "DockModel.js" as Model

// A drag under this many px is a click.
var THRESHOLD = 6;
// Further than this many tile sizes from the shelf, a drop takes the tile off the dock.
var OFF_TILES = 1.5;

function dragged(items, key) {
  for (var i = 0; i < items.length; i++) if (items[i].kind === "app" && items[i].key === key) return items[i];
  return null;
}

// Whether the pointer has moved far enough from where it went down to be a drag, not a click.
function isDrag(downX, downY, x, y) {
  return Math.hypot(x - downX, y - downY) >= THRESHOLD;
}

// Whether the pointer is far enough from the shelf's rectangle { x, y, width, height } (its distance, not its middle) to take a tile off it.
function offShelf(x, y, shelf, size) {
  var dx = Math.max(shelf.x - x, 0, x - (shelf.x + shelf.width));
  var dy = Math.max(shelf.y - y, 0, y - (shelf.y + shelf.height));
  return Math.hypot(dx, dy) > OFF_TILES * size;
}

// Whether a drag in progress is called off, not dropped: the left button is no longer held (its release went elsewhere), the surface is
// not on screen, or the tile being dragged is gone from the row. A drop is only ever from a real left release.
function mustCancel(phase, leftHeld, mapped, items, key) {
  return phase === "drag" && (!leftHeld || !mapped || !dragged(items, key));
}

// Whether a right press may open the menu: not while the left button is down on a tile or a drag is on.
function menuAllowed(pressIndex, dragActive) {
  return pressIndex < 0 && !dragActive;
}

// Where the pointer is on the line that divides the pinned section from what follows it, for a tile that is not pinned: the middle of
// the separator after the last pinned tile, else the end of the last pinned tile; with nothing pinned, the start of the first tile.
function pinnedDivider(items, slots) {
  var last = -1;
  var first = -1;
  for (var i = 0; i < items.length; i++) {
    if (items[i].kind !== "app") continue;
    if (first < 0) first = i;
    if (items[i].section === "pinned") last = i;
  }
  if (first < 0) return 0;
  if (last < 0) return slots[first].a;
  var after = items[last + 1];
  if (after && after.kind === "sep") return slots[last + 1].a + slots[last + 1].w / 2;
  return slots[last].a + slots[last].w;
}

// Where the dragged tile would land with the pointer at `x` along the row: { section, index }, `index` the place among the other tiles of
// that section (0 is first). Centres are the rest slots', so the answer depends on the pointer only and does not move as tiles slide.
function plan(items, slots, key, x) {
  var d = dragged(items, key);
  if (!d) return null;
  var section = d.section;
  if (section !== "pinned" && d.pinnable && x < pinnedDivider(items, slots)) section = "pinned";
  var index = 0;
  for (var i = 0; i < items.length; i++) {
    if (items[i].kind !== "app" || items[i].key === key || items[i].section !== section) continue;
    if (slots[i].a + slots[i].w / 2 < x) index++;
  }
  return { section: section, index: index };
}

// The tiles of each section but the dragged one, as { section: [tile] } (the Apps and Trash tiles stay where they are, in their own sections).
function sectionsWithout(items, key) {
  var groups = { apps: [], pinned: [], running: [], recent: [], trash: [] };
  for (var i = 0; i < items.length; i++) {
    if (items[i].kind !== "sep" && items[i].key !== key) groups[items[i].section].push(items[i]);
  }
  return groups;
}

// The row as it would be if the tile were dropped now, separators and all (`off`: the tile has left the shelf, so it is not in it).
function preview(items, key, where, off) {
  var d = dragged(items, key);
  if (!d || !where) return items;
  var groups = sectionsWithout(items, key);
  if (!off) {
    var moved = Object.assign({}, d, { section: where.section, pinned: where.section === "pinned" });
    groups[where.section].splice(where.index, 0, moved);
  }
  return Model.compose(groups);
}

function keysOf(list) { return list.map(function (t) { return t.key; }); }
function idsOf(list) { return list.map(function (t) { return t.appId; }); }
function same(a, b) { return a.length === b.length && a.every(function (v, i) { return v === b[i]; }); }

// What a drop does, from the plan and whether the tile is off the shelf. One of
//   { action: "none" }
//   { action: "reorderPins", ids }       a pinned tile moved: the visible pins in their new order
//   { action: "pin", ids }               an unpinned tile dropped among the pinned ones: the visible pins, with it in
//   { action: "unpin", id }              a pinned tile taken off the dock
//   { action: "reorderRunning", keys }   the running tiles in their new order
function outcome(items, key, where, off) {
  var d = dragged(items, key);
  if (!d || !where) return { action: "none" };
  if (off) return d.pinned ? { action: "unpin", id: d.appId } : { action: "none" };
  var groups = sectionsWithout(items, key);
  var before = items.filter(function (t) { return t.kind === "app" && t.section === where.section; });
  if (where.section === "pinned") {
    var ids = idsOf(groups.pinned);
    ids.splice(where.index, 0, d.appId);
    if (d.pinned) return same(ids, idsOf(before)) ? { action: "none" } : { action: "reorderPins", ids: ids };
    return { action: "pin", ids: ids };
  }
  if (where.section === "running") {
    var keys = keysOf(groups.running);
    keys.splice(where.index, 0, d.key);
    return same(keys, keysOf(before)) ? { action: "none" } : { action: "reorderRunning", keys: keys };
  }
  return { action: "none" };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    THRESHOLD: THRESHOLD, OFF_TILES: OFF_TILES, dragged: dragged, isDrag: isDrag, offShelf: offShelf, pinnedDivider: pinnedDivider,
    mustCancel: mustCancel, menuAllowed: menuAllowed, plan: plan, preview: preview, outcome: outcome,
  };
}
