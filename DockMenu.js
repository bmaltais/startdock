// The right-click menu of a tile (docs/SPEC.md "Menu"). No Quickshell or QML imports. It builds the rows from a tile, moves the
// keyboard selection and places the panel; the QML draws it and runs the action a row names. An action is data, never a command line:
//   { type: "focus", address }  { type: "hide", addresses }  { type: "show", addresses }  { type: "quit", addresses }
//   { type: "open" }  { type: "keep" } (pin an app, or unpin the pinned one)  { type: "openTrash" }  { type: "emptyTrash" }
//
// The shape is the real Dock's: for a running app its name (bold, not a choice), its windows, then Options (Keep in Dock), then Hide
// and Quit; for an app that is not running, Options and Open. What is left out, and why, is in docs/FIDELITY.md.
//
// A row: { kind: "header" | "window" | "item" | "submenu" | "sep", label, enabled, checked, marker, action, confirm, children }. `marker` is
// "check" (the window in front) or "diamond" (a window that is hidden), as the real Dock marks them. A row with `confirm: { label }` asks
// twice (`pick`): the first choice turns it into the confirm row, a later one (not within CONFIRM_GUARD_MS) runs it.

.import "DockPosition.js" as DockPosition

var MAX_LABEL = 60;

function clip(text) {
  var s = String(text || "");
  return s.length > MAX_LABEL ? s.slice(0, MAX_LABEL - 1) + "\u2026" : s;
}

function addresses(windows) {
  return windows.map(function (w) { return w.id; });
}

// The Trash's rows: Open, and Empty Trash, which is dimmed while the trash is empty and asks again before it runs.
function trashRows(item) {
  return [
    { kind: "item", label: "Open", enabled: true, action: { type: "openTrash" } },
    { kind: "item", label: "Empty Trash", enabled: !!item.full, confirm: { label: "Confirm Empty" }, action: { type: "emptyTrash" } },
  ];
}

// The rows for tile `item`. `isHidden(window)` says whether a window is minimised or on a workspace nobody sees. The Apps tile has none.
function rows(item, isHidden) {
  if (item.kind === "system") return item.system === "trash" ? trashRows(item) : [];
  var list = [];
  var windows = (item.windows || []).slice().sort(function (a, b) { return a.openedAt - b.openedAt; });
  var running = windows.length > 0;
  var options = [];
  if (item.appId) {
    options.push({ kind: "item", label: "Keep in Dock", enabled: item.pinnable !== false, checked: !!item.pinned, action: { type: "keep" } });
  }
  if (running) {
    list.push({ kind: "header", label: clip(item.label), enabled: false });
    for (var i = 0; i < windows.length; i++) {
      var hidden = isHidden(windows[i]);
      list.push({
        kind: "window", label: clip(windows[i].title || item.label), enabled: true,
        marker: windows[i].active ? "check" : hidden ? "diamond" : "",
        action: { type: "focus", address: windows[i].id },
      });
    }
    list.push({ kind: "sep" });
    if (options.length > 0) list.push({ kind: "submenu", label: "Options", enabled: true, children: options });
    if (options.length > 0) list.push({ kind: "sep" });
    var allHidden = windows.every(isHidden);
    list.push(allHidden
      ? { kind: "item", label: "Show", enabled: true, action: { type: "show", addresses: addresses(windows) } }
      : { kind: "item", label: "Hide", enabled: true, action: { type: "hide", addresses: addresses(windows.filter(function (w) { return !isHidden(w); })) } });
    list.push({ kind: "item", label: "Quit", enabled: true, action: { type: "quit", addresses: addresses(windows) } });
    return list;
  }
  if (options.length > 0) list.push({ kind: "submenu", label: "Options", enabled: true, children: options });
  list.push({ kind: "item", label: "Open", enabled: true, action: { type: "open" } });
  return list;
}

function normal(address) {
  var hex = String(address).indexOf("0x") === 0 ? String(address).slice(2) : String(address);
  return "0x" + hex.toLowerCase();
}

// The ids of a tile's windows now, as one string: the menu closes when it changes.
function windowSet(item) {
  if (!item) return "";
  return (item.windows || []).map(function (w) { return normal(w.id); }).sort().join(",");
}

// What a row's action may still do, given the tile as it is now (`item`, null when it is gone): the addresses are cut down to windows the
// tile still has (Hyprland can give an address again to a window that opens later). null when nothing is left to act on.
function liveAction(action, item) {
  if (!action || !item) return null;
  if (action.type === "open" || action.type === "keep" || action.type === "openTrash") return action;
  if (action.type === "emptyTrash") return item.system === "trash" && item.full ? action : null;
  var live = {};
  (item.windows || []).forEach(function (w) { live[normal(w.id)] = true; });
  if (action.type === "focus") return live[normal(action.address)] ? action : null;
  var kept = (action.addresses || []).filter(function (a) { return live[normal(a)]; });
  return kept.length > 0 ? Object.assign({}, action, { addresses: kept }) : null;
}

// Whether the keyboard can land on a row.
function selectable(row) {
  return !!row && row.kind !== "sep" && row.kind !== "header" && row.enabled !== false;
}

// How soon after a row is armed a choice may confirm it: a double click or a held key (two choices in a few ms) never confirms.
var CONFIRM_GUARD_MS = 500;

// What choosing `row` does, given when it was armed (`armedAt`, ms; null when it is not the armed row) and the time now: { run, armed }. A row
// with a `confirm` is armed by the first choice and runs on a later one; one chosen too early after arming (CONFIRM_GUARD_MS) stays armed and
// runs nothing. Any other chosen row runs. `run` is the action, or null.
function pick(row, armedAt, now) {
  if (!selectable(row) || !row.action) return { run: null, armed: false };
  if (!row.confirm) return { run: row.action, armed: false };
  var armed = typeof armedAt === "number";
  if (!armed || now - armedAt < CONFIRM_GUARD_MS) return { run: null, armed: true };
  return { run: row.action, armed: false };
}

// The text a row shows: its confirm label while it is armed.
function labelOf(row, armed) {
  return armed && row.confirm ? row.confirm.label : row.label;
}

// The next row to select going `dir` (1 down, -1 up) from `from` (-1: none yet), wrapping; -1 when no row can be selected.
function step(list, from, dir) {
  var n = list.length;
  if (n === 0) return -1;
  var at = from;
  for (var i = 0; i < n; i++) {
    at = at < 0 ? (dir > 0 ? 0 : n - 1) : (at + dir + n) % n;
    if (selectable(list[at])) return at;
  }
  return -1;
}

// Where the panel of size `w` x `h` goes for a tile whose box on the screen is `tile` ({ x, y, width, height }, as magnified), in a surface of
// `screen` ({ width, height }), for a dock at `position`: on the side of the tile away from the dock's edge (above it, or beside it), `gap` from
// it, centred on it along the row, kept `margin` inside the screen. { x, y } is the panel's top-left.
function place(position, tile, w, h, screen, margin, gap) {
  var side = DockPosition.inward(position);
  var x = side === "right" ? tile.x + tile.width + gap : side === "left" ? tile.x - gap - w : tile.x + tile.width / 2 - w / 2;
  var y = side === "up" ? tile.y - gap - h : tile.y + tile.height / 2 - h / 2;
  return { x: Math.min(Math.max(x, margin), Math.max(margin, screen.width - w - margin)),
           y: Math.min(Math.max(y, margin), Math.max(margin, screen.height - h - margin)) };
}

// Which side a submenu of width `w` opens on, from the panel's x and width in a surface `screenW` wide, for a dock at `position`: a bottom dock's
// opens to the right unless it would not fit; a side dock's always opens away from the screen's edge (to the right of a left dock's panel, to the
// left of a right dock's), so it never covers the tile or the column the panel is beside.
function submenuSide(position, panelX, panelW, w, screenW, margin) {
  var inward = DockPosition.inward(position);
  if (inward !== "up") return inward;
  return panelX + panelW + w + margin <= screenW ? "right" : "left";
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { MAX_LABEL: MAX_LABEL, CONFIRM_GUARD_MS: CONFIRM_GUARD_MS, windowSet: windowSet, liveAction: liveAction, rows: rows, selectable: selectable, pick: pick, labelOf: labelOf, step: step, place: place, submenuSide: submenuSide };
}
