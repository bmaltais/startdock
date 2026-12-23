const test = require("node:test");
const assert = require("node:assert/strict");
const Menu = require("../DockMenu.js");

const win = (id, title, openedAt, extra) => ({ id, title, openedAt, active: false, ...extra });
const never = () => false;
const labels = (rows) => rows.map((r) => (r.kind === "sep" ? "-" : r.label));
const tile = (extra) => ({ appId: "web", label: "Web", pinned: false, windows: [], ...extra });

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

test("the panel opens above the tile, centred, and stays on the screen", () => {
  assert.deepEqual(Menu.place(500, 700, 200, 100, 1000, 8, 10), { x: 400, y: 590 });
  assert.equal(Menu.place(20, 700, 200, 100, 1000, 8, 10).x, 8);
  assert.equal(Menu.place(990, 700, 200, 100, 1000, 8, 10).x, 792);
  assert.equal(Menu.place(500, 50, 200, 100, 1000, 8, 10).y, 8);
});

test("a submenu opens to the right unless that leaves the screen", () => {
  assert.equal(Menu.submenuSide(100, 200, 150, 1000, 8), "right");
  assert.equal(Menu.submenuSide(700, 200, 150, 1000, 8), "left");
});
