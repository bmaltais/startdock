const test = require("node:test");
const assert = require("node:assert/strict");
const M = require("../DockModel.js");

const apps = {
  term: { id: "term", name: "Terminal", icon: "t" },
  web: { id: "web", name: "Web", icon: "w" },
  files: { id: "files", name: "Files", icon: "f" },
  foot: { id: "foot", name: "Foot", icon: "foot" },
};
const byId = (id) => apps[id] || null;
const win = (id, cls, openedAt, extra) => ({ id, class: cls, workspace: "1", workspaceId: 1, openedAt, active: false, focusRank: 5, title: "", ...extra });
const resolve = (w) => apps[w.class] || null;
const shown = { 1: true };

test("pins come first in pin order, a missing pin is skipped, then a separator and the running apps in open order", () => {
  const items = M.buildItems([win("a", "foot", 2), win("b", "web", 1)], ["term", "ghost", "web"], resolve, byId, shown);
  assert.deepEqual(items.map((i) => i.key), ["app:term", "app:web", "sep", "app:foot"]);
  assert.equal(items[1].running, true);
  assert.equal(items[0].running, false);
  assert.equal(items[3].pinned, false);
});

test("no separator when nothing unpinned is running, or when nothing is pinned", () => {
  assert.deepEqual(M.buildItems([], ["term"], resolve, byId, shown).map((i) => i.kind), ["app"]);
  assert.deepEqual(M.buildItems([win("a", "foot", 1)], [], resolve, byId, shown).map((i) => i.kind), ["app"]);
});

test("all of an app's windows are on its one tile", () => {
  const items = M.buildItems([win("a", "web", 1), win("b", "web", 2)], ["web"], resolve, byId, shown);
  assert.equal(items.length, 1);
  assert.equal(items[0].windows.length, 2);
});

test("a window with no app gets a tile of its own with a letter, one per class", () => {
  const items = M.buildItems([win("a", "mystery", 1), win("b", "mystery", 2), win("c", "other", 3)], [], resolve, byId, shown);
  assert.deepEqual(items.map((i) => [i.key, i.letter, i.windows.length]), [["class:mystery", "M", 2], ["class:other", "O", 1]]);
});

test("a tile is dimmed when every window is minimised or on a workspace no monitor shows", () => {
  const hiddenWs = win("a", "web", 1, { workspace: "2", workspaceId: 2 });
  const minimised = win("b", "web", 2, { workspace: "special:minimized", workspaceId: -98 });
  assert.equal(M.buildItems([hiddenWs], ["web"], resolve, byId, shown)[0].dimmed, true);
  assert.equal(M.buildItems([minimised], ["web"], resolve, byId, shown)[0].dimmed, true);
  assert.equal(M.buildItems([hiddenWs, win("c", "web", 3)], ["web"], resolve, byId, shown)[0].dimmed, false);
  assert.equal(M.buildItems([], ["web"], resolve, byId, shown)[0].dimmed, false);
});

test("a click launches an app with no window, focuses the one window, steps through several", () => {
  const one = M.buildItems([win("a", "web", 1)], ["web"], resolve, byId, shown)[0];
  assert.deepEqual(M.clickAction(M.buildItems([], ["web"], resolve, byId, shown)[0]), { type: "launch" });
  assert.deepEqual(M.clickAction(one), { type: "focus", address: "a" });
  const two = (activeId) => M.buildItems([win("a", "web", 1, { active: activeId === "a", focusRank: 3 }), win("b", "web", 2, { active: activeId === "b", focusRank: 1 })], ["web"], resolve, byId, shown)[0];
  assert.deepEqual(M.clickAction(two("a")), { type: "focus", address: "b" });
  assert.deepEqual(M.clickAction(two("b")), { type: "focus", address: "a" }, "wraps round");
  assert.deepEqual(M.clickAction(two(null)), { type: "focus", address: "b" }, "none in front: the one used last");
});

test("resolveApp tries the class, a Chromium web app's alias, then a unique Name", () => {
  const lookup = (n) => ({ "chrome-x.com__-Default": { id: "x" }, direct: { id: "d" } })[n] || null;
  assert.equal(M.resolveApp("direct", lookup, []).id, "d");
  assert.equal(M.resolveApp("msedge-x.com__-Default", lookup, []).id, "x");
  assert.equal(M.resolveApp("Pretty", lookup, [{ name: "pretty", id: "p" }]).id, "p");
  assert.equal(M.resolveApp("Pretty", lookup, [{ name: "pretty", id: "p" }, { name: "PRETTY", id: "q" }]), null);
  assert.equal(M.resolveApp("", lookup, []), null);
});

test("refresh holds a window back for its class, keeps open order, and reports no change twice", () => {
  const top = (address, cls, ws) => ({ address, lastIpcObject: cls ? { class: cls } : {}, workspace: { id: ws || 1, name: String(ws || 1) } });
  const input = (toplevels, now) => ({ toplevels, now, pins: ["term"], lookup: (n) => apps[n] || null, apps: [], byId, shown });
  let r = M.refresh(M.newState(), input([top("a", "foot"), top("b", "")], 0));
  assert.equal(r.held, true);
  assert.deepEqual(r.items.map((i) => i.key), ["app:term", "sep", "app:foot"]);
  assert.equal(r.changed, true);
  const again = M.refresh(r.state, input([top("a", "foot"), top("b", "")], 100));
  assert.equal(again.changed, false);
  const later = M.refresh(again.state, input([top("a", "foot"), top("b", "")], M.CLASS_WAIT_MS + 1));
  assert.equal(later.held, false);
  assert.equal(later.items.length, 4);
  const gone = M.refresh(later.state, input([top("b", "")], M.CLASS_WAIT_MS + 2));
  assert.deepEqual(Object.keys(gone.state.openedAt), ["b"]);
});
