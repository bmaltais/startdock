const test = require("node:test");
const assert = require("node:assert/strict");
require("./qmlimport.js");
const Menu = require("../DockMenu.js");

const win = (id, title, openedAt, extra) => ({ id, title, openedAt, active: false, ...extra });
const never = () => false;
const labels = (rows) => rows.map((r) => (r.kind === "sep" ? "-" : r.label));
const tile = (extra) => ({ appId: "web", pinnable: true, label: "Web", pinned: false, windows: [], ...extra });

test("a running app: its name, its windows in opening order, Options, Hide, Quit", () => {
  const rows = Menu.rows(tile({ windows: [win("0x2", "Second", 2), win("0x1", "First", 1, { active: true })] }), never);
  assert.deepEqual(labels(rows), ["Web", "First", "Second", "-", "Options", "-", "Hide", "Quit"]);
  assert.equal(rows[0].kind, "header");
  assert.equal(rows[0].enabled, false);
  assert.equal(rows[1].marker, "check");
  assert.deepEqual(rows[2].action, { type: "focus", address: "0x2" });
});

test("a single window is listed too, as the real Dock does", () => {
  const rows = Menu.rows(tile({ windows: [win("0x1", "Only", 1)] }), never);
  assert.deepEqual(labels(rows), ["Web", "Only", "-", "Options", "-", "Hide", "Quit"]);
});

test("Options holds Keep in Dock, checked for a pinned app, and a click on it is a keep action", () => {
  const pinned = Menu.rows(tile({ pinned: true, windows: [win("0x1", "A", 1)] }), never);
  const options = pinned.find((r) => r.kind === "submenu");
  assert.deepEqual(options.children.map((c) => [c.label, c.checked, c.action.type]), [["Keep in Dock", true, "keep"]]);
  const loose = Menu.rows(tile({ windows: [win("0x1", "A", 1)] }), never).find((r) => r.kind === "submenu");
  assert.equal(loose.children[0].checked, false);
});

test("an app that is not running has Options and Open", () => {
  const rows = Menu.rows(tile({ pinned: true }), never);
  assert.deepEqual(labels(rows), ["Options", "Open"]);
  assert.deepEqual(rows[1].action, { type: "open" });
});

test("a tile with no desktop entry has no Options (it cannot be kept)", () => {
  const rows = Menu.rows(tile({ appId: null, windows: [win("0x1", "A", 1)] }), never);
  assert.deepEqual(labels(rows), ["Web", "A", "-", "Hide", "Quit"]);
});

test("Quit closes every window as one action; Hide names only the windows that are showing", () => {
  const hidden = (w) => w.id === "0x2";
  const rows = Menu.rows(tile({ windows: [win("0x1", "A", 1), win("0x2", "B", 2)] }), hidden);
  assert.deepEqual(rows.find((r) => r.label === "Quit").action, { type: "quit", addresses: ["0x1", "0x2"] });
  assert.deepEqual(rows.find((r) => r.label === "Hide").action, { type: "hide", addresses: ["0x1"] });
  assert.equal(rows.find((r) => r.label === "B").marker, "diamond");
});

test("when every window is hidden the row says Show and brings them all back", () => {
  const rows = Menu.rows(tile({ windows: [win("0x1", "A", 1), win("0x2", "B", 2)] }), () => true);
  assert.equal(rows.find((r) => r.label === "Hide"), undefined);
  assert.deepEqual(rows.find((r) => r.label === "Show").action, { type: "show", addresses: ["0x1", "0x2"] });
});

test("a long title is cut, a window with no title takes the app's name", () => {
  const rows = Menu.rows(tile({ windows: [win("0x1", "x".repeat(200), 1), win("0x2", "", 2)] }), never);
  assert.equal(rows[1].label.length, Menu.MAX_LABEL);
  assert.equal(rows[2].label, "Web");
});

test("step moves over rows that can be chosen, wraps, and skips separators, headers and disabled rows", () => {
  const list = [{ kind: "header" }, { kind: "window", enabled: true }, { kind: "sep" }, { kind: "item", enabled: false }, { kind: "item", enabled: true }];
  assert.equal(Menu.step(list, -1, 1), 1);
  assert.equal(Menu.step(list, 1, 1), 4);
  assert.equal(Menu.step(list, 4, 1), 1);
  assert.equal(Menu.step(list, -1, -1), 4);
  assert.equal(Menu.step(list, 1, -1), 4);
  assert.equal(Menu.step([{ kind: "sep" }], -1, 1), -1);
  assert.equal(Menu.step([], -1, 1), -1);
});

test("the panel opens above a bottom dock's tile, centred, and stays on the screen", () => {
  const screen = { width: 1000, height: 800 };
  const tile = (cx, top) => ({ x: cx - 25, y: top, width: 50, height: 50 });
  assert.deepEqual(Menu.place("bottom", tile(500, 700), 200, 100, screen, 8, 10), { x: 400, y: 590 });
  assert.equal(Menu.place("bottom", tile(20, 700), 200, 100, screen, 8, 10).x, 8);
  assert.equal(Menu.place("bottom", tile(990, 700), 200, 100, screen, 8, 10).x, 792);
  assert.equal(Menu.place("bottom", tile(500, 50), 200, 100, screen, 8, 10).y, 8);
});

test("beside a left or right dock's tile the panel opens on the screen's inner side, level with the tile, and stays on the screen", () => {
  const screen = { width: 1000, height: 800 };
  const left = { x: 4, y: 300, width: 50, height: 50 };
  assert.deepEqual(Menu.place("left", left, 200, 100, screen, 8, 10), { x: 64, y: 275 });
  const right = { x: 946, y: 300, width: 50, height: 50 };
  assert.deepEqual(Menu.place("right", right, 200, 100, screen, 8, 10), { x: 736, y: 275 });
  // a tile at either end of the column: the panel is pulled back inside the screen
  assert.equal(Menu.place("left", { x: 4, y: 0, width: 50, height: 50 }, 200, 100, screen, 8, 10).y, 8);
  assert.equal(Menu.place("right", { x: 946, y: 780, width: 50, height: 50 }, 200, 100, screen, 8, 10).y, 692);
  // a panel wider than the room beside the tile stays inside the screen
  assert.equal(Menu.place("left", { x: 4, y: 300, width: 50, height: 50 }, 990, 100, screen, 8, 10).x, 8);
});

test("a bottom dock's submenu opens to the right unless that leaves the screen", () => {
  assert.equal(Menu.submenuSide("bottom", 100, 200, 150, 1000, 8), "right");
  assert.equal(Menu.submenuSide("bottom", 700, 200, 150, 1000, 8), "left");
});

test("a side dock's submenu opens away from the screen's edge whatever the room, never over the tile or the column", () => {
  for (const x of [8, 100, 700, 780]) {
    assert.equal(Menu.submenuSide("left", x, 200, 150, 1000, 8), "right");
    assert.equal(Menu.submenuSide("right", x, 200, 150, 1000, 8), "left");
  }
});

test("Keep in Dock is off for an app whose id cannot be saved as a pin", () => {
  const rows = Menu.rows(tile({ pinnable: false, windows: [win("0x1", "A", 1)] }), never);
  assert.equal(rows.find((r) => r.kind === "submenu").children[0].enabled, false);
});

test("liveAction cuts the addresses down to the windows the tile has now, whatever their spelling", () => {
  const now = tile({ windows: [win("55aa", "A", 1), win("0x55BB", "B", 2)] });
  assert.deepEqual(Menu.liveAction({ type: "quit", addresses: ["0x55aa", "0x55bb", "0x55cc"] }, now), { type: "quit", addresses: ["0x55aa", "0x55bb"] });
  assert.deepEqual(Menu.liveAction({ type: "focus", address: "0x55aa" }, now), { type: "focus", address: "0x55aa" });
  assert.equal(Menu.liveAction({ type: "focus", address: "0x55cc" }, now), null);
  assert.equal(Menu.liveAction({ type: "hide", addresses: ["0x1"] }, now), null);
  assert.equal(Menu.liveAction({ type: "quit", addresses: ["0x55aa"] }, null), null);
  assert.deepEqual(Menu.liveAction({ type: "open" }, now), { type: "open" });
  assert.deepEqual(Menu.liveAction({ type: "keep" }, tile()), { type: "keep" });
});

test("windowSet changes when a window opens or closes, not with its title or the order", () => {
  const a = tile({ windows: [win("0x1", "A", 1), win("0x2", "B", 2)] });
  const b = tile({ windows: [win("0x2", "renamed", 2), win("0x1", "A", 1)] });
  assert.equal(Menu.windowSet(a), Menu.windowSet(b));
  assert.notEqual(Menu.windowSet(a), Menu.windowSet(tile({ windows: [win("0x1", "A", 1)] })));
  assert.equal(Menu.windowSet(null), "");
});

const trash = (full) => ({ kind: "system", system: "trash", key: "system:trash", label: "Trash", full, windows: [], appId: null });

test("the Trash's menu is Open and Empty Trash; Empty Trash is dimmed while the trash is empty", () => {
  const full = Menu.rows(trash(true), never);
  assert.deepEqual(labels(full), ["Open", "Empty Trash"]);
  assert.deepEqual(full.map((r) => r.action.type), ["openTrash", "emptyTrash"]);
  assert.deepEqual(full.map((r) => r.enabled), [true, true]);
  const empty = Menu.rows(trash(false), never);
  assert.deepEqual(empty.map((r) => r.enabled), [true, false]);
  assert.equal(Menu.selectable(empty[1]), false);
  assert.deepEqual(Menu.step(empty, -1, 1), 0);
  assert.deepEqual(Menu.step(empty, 0, 1), 0);
});

test("the Apps tile has no menu", () => {
  assert.deepEqual(Menu.rows({ kind: "system", system: "apps", windows: [] }, never), []);
});

test("Empty Trash asks twice: the first choice arms the row and shows the confirm label, a later one runs it", () => {
  const row = Menu.rows(trash(true), never)[1];
  assert.equal(Menu.labelOf(row, false), "Empty Trash");
  assert.equal(Menu.labelOf(row, true), "Confirm Empty");
  assert.deepEqual(Menu.pick(row, null, 1000), { run: null, armed: true });
  assert.deepEqual(Menu.pick(row, 1000, 1000 + Menu.CONFIRM_GUARD_MS), { run: { type: "emptyTrash" }, armed: false });
  assert.deepEqual(Menu.pick(row, 1000, 60000), { run: { type: "emptyTrash" }, armed: false });
});

test("a confirm that comes too soon after arming (a double click, a held key) runs nothing and keeps the row armed", () => {
  const row = Menu.rows(trash(true), never)[1];
  for (const now of [1000, 1001, 1000 + Menu.CONFIRM_GUARD_MS - 1]) assert.deepEqual(Menu.pick(row, 1000, now), { run: null, armed: true }, String(now));
  // the guard is a count from the arming: an armedAt of 0 (the clock's start) is still armed
  assert.deepEqual(Menu.pick(row, 0, 10), { run: null, armed: true });
});

test("a row without a confirm runs at once; a dimmed row never runs, armed or not", () => {
  const rows = Menu.rows(trash(false), never);
  assert.deepEqual(Menu.pick(rows[0], null, 0), { run: { type: "openTrash" }, armed: false });
  assert.deepEqual(Menu.pick(rows[1], null, 0), { run: null, armed: false });
  assert.deepEqual(Menu.pick(rows[1], 0, 99999), { run: null, armed: false });
  assert.deepEqual(Menu.pick({ kind: "sep" }, null, 0), { run: null, armed: false });
  assert.equal(Menu.labelOf(rows[0], true), "Open");
});

test("the Trash's actions are cut down to the tile as it is now: no emptying once it is empty, nothing once it is gone", () => {
  assert.deepEqual(Menu.liveAction({ type: "openTrash" }, trash(false)), { type: "openTrash" });
  assert.deepEqual(Menu.liveAction({ type: "emptyTrash" }, trash(true)), { type: "emptyTrash" });
  assert.equal(Menu.liveAction({ type: "emptyTrash" }, trash(false)), null);
  assert.equal(Menu.liveAction({ type: "emptyTrash" }, null), null);
  assert.equal(Menu.liveAction({ type: "emptyTrash" }, { kind: "app", windows: [], full: true }), null);
});
