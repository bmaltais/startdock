require("./qmlimport.js");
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
  assert.deepEqual(items.map((i) => i.key), ["app:term", "app:web", "sep:running", "app:foot"]);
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
  assert.deepEqual(r.items.map((i) => i.key), ["app:term", "sep:running", "app:foot"]);
  assert.equal(r.changed, true);
  const again = M.refresh(r.state, input([top("a", "foot"), top("b", "")], 100));
  assert.equal(again.changed, false);
  const later = M.refresh(again.state, input([top("a", "foot"), top("b", "")], M.CLASS_WAIT_MS + 1));
  assert.equal(later.held, false);
  assert.equal(later.items.length, 4);
  const gone = M.refresh(later.state, input([top("b", "")], M.CLASS_WAIT_MS + 2));
  assert.deepEqual(Object.keys(gone.state.openedAt), ["b"]);
});

const top = (address, cls, ws) => ({ address, lastIpcObject: { class: cls }, workspace: { id: ws || 1, name: String(ws || 1) } });
const feed = (toplevels, extra) => ({ toplevels, now: 0, pins: ["term"], lookup: (n) => apps[n] || null, apps: Object.values(apps), byId, shown, ...extra });

test("recents: an unpinned app seen running is noted, shows after the running apps once it quits, behind its own separator", () => {
  let r = M.refresh(M.newState(), feed([top("a", "foot")], { recentsOn: true, recents: [] }));
  assert.deepEqual(r.recents, ["foot"]);
  assert.equal(r.recentsChanged, true);
  assert.deepEqual(r.items.map((i) => i.key), ["app:term", "sep:running", "app:foot"]);
  r = M.refresh(r.state, feed([], { recentsOn: true, recents: r.recents }));
  assert.deepEqual(r.items.map((i) => [i.key, i.section]), [["app:term", "pinned"], ["sep:recent", undefined], ["app:foot", "recent"]]);
  assert.equal(r.items[2].running, false);
  assert.equal(r.recentsChanged, false);
});

test("recents are off: nothing is noted and none shown", () => {
  const r = M.refresh(M.newState(), feed([top("a", "foot")], { recentsOn: false, recents: ["web"] }));
  assert.deepEqual(r.items.map((i) => i.key), ["app:term", "sep:running", "app:foot"]);
  assert.equal(r.recentsChanged, false);
});

test("recents: a pinned app and an uninstalled one drop out; an app does not show twice or while it runs; at most three are noted", () => {
  const r = M.refresh(M.newState(), feed([], { recentsOn: true, recents: ["ghost", "web", "foot"] }));
  assert.deepEqual(r.recents, ["web", "foot"]);
  assert.deepEqual(M.refresh(M.newState(), feed([], { recentsOn: true, recents: ["term", "web"] })).recents, ["web"]);
  assert.deepEqual(r.items.map((i) => i.key), ["app:term", "sep:recent", "app:web", "app:foot"]);
  const running = M.refresh(M.newState(), feed([top("a", "web")], { recentsOn: true, recents: ["web", "foot"] }));
  assert.deepEqual(running.items.map((i) => i.key), ["app:term", "sep:running", "app:web", "sep:recent", "app:foot"]);
  const many = M.refresh(M.newState(), feed([top("a", "web"), top("b", "foot"), top("c", "files"), top("d", "other")], { recentsOn: true, recents: [], pins: [] }));
  assert.equal(many.recents.length, 3);
});

test("recents: an app already running when the dock starts is noted once, not at every refresh", () => {
  const first = M.refresh(M.newState(), feed([top("a", "foot")], { recentsOn: true, recents: [] }));
  const again = M.refresh(first.state, feed([top("a", "foot")], { recentsOn: true, recents: first.recents }));
  assert.equal(again.recentsChanged, false);
});

test("the running apps keep the order they were dragged into, new ones come last, and a closed one is forgotten", () => {
  const toplevels = [top("a", "foot"), top("b", "web"), top("c", "files")];
  let r = M.refresh(M.newState(), feed(toplevels, { pins: [] }));
  assert.deepEqual(r.items.map((i) => i.key), ["app:foot", "app:web", "app:files"]);
  r = M.refresh(M.withRunOrder(r.state, ["app:files", "app:foot", "app:web"]), feed(toplevels, { pins: [] }));
  assert.deepEqual(r.items.map((i) => i.key), ["app:files", "app:foot", "app:web"]);
  assert.equal(r.changed, true);
  r = M.refresh(r.state, feed([top("a", "foot"), top("b", "web")], { pins: [] }));
  assert.deepEqual(r.state.runOrder, ["app:foot", "app:web"]);
});

test("a tile is pinnable only when its app id is one a pin can hold", () => {
  const odd = { id: "bad id", name: "Odd" };
  const items = M.buildItems([win("a", "web", 1), win("b", "odd", 2)], [], (w) => (w.class === "odd" ? odd : apps[w.class] || null), byId, shown);
  assert.deepEqual(items.map((i) => i.pinnable), [true, false]);
});

test("the Apps tile is first and has no separator after it; the Trash is last, behind a separator", () => {
  const items = M.buildItems([win("a", "foot", 2)], ["term"], resolve, byId, shown, { apps: true, trash: { full: false } });
  assert.deepEqual(items.map((i) => i.key), ["system:apps", "app:term", "sep:running", "app:foot", "sep:trash", "system:trash"]);
  assert.deepEqual([items[0].kind, items[0].system, items[0].label], ["system", "apps", "Apps"]);
  assert.deepEqual([items[5].kind, items[5].system, items[5].label, items[5].full], ["system", "trash", "Trash", false]);
  assert.equal(M.buildItems([], ["term"], resolve, byId, shown, { apps: true }).map((i) => i.key).join(), "system:apps,app:term");
});

test("the Trash goes after the recents behind its own separator, and the line is drawn only where both sides have a tile", () => {
  const withRecent = M.buildItems([], ["term"], resolve, byId, shown, { recents: ["files"], trash: { full: true } });
  assert.deepEqual(withRecent.map((i) => i.key), ["app:term", "sep:recent", "app:files", "sep:trash", "system:trash"]);
  assert.equal(withRecent[4].full, true);
  // the Trash alone: nothing to part it from; the Apps tile and the Trash alone: one line between
  assert.deepEqual(M.buildItems([], [], resolve, byId, shown, { trash: { full: false } }).map((i) => i.key), ["system:trash"]);
  assert.deepEqual(M.buildItems([], [], resolve, byId, shown, { apps: true, trash: { full: false } }).map((i) => i.key), ["system:apps", "sep:trash", "system:trash"]);
  assert.deepEqual(M.buildItems([], ["term"], resolve, byId, shown, {}).map((i) => i.key), ["app:term"]);
});

test("the system tiles are no apps: no windows, never running, pinned or pinnable", () => {
  const items = M.buildItems([], [], resolve, byId, shown, { apps: true, trash: { full: true } });
  for (const t of items.filter((i) => i.kind === "system")) {
    assert.deepEqual([t.running, t.pinned, t.pinnable, t.windows.length, t.appId], [false, false, false, 0, null]);
  }
});

test("refresh draws the Apps and Trash tiles from its input, and a change of the trash is a change", () => {
  const input = { toplevels: [], now: 0, pins: ["term"], lookup: (c) => apps[c] || null, apps: Object.values(apps), byId, shown, appsOn: true, trash: { full: false } };
  const first = M.refresh(M.newState(), input);
  assert.deepEqual(first.items.map((i) => i.key), ["system:apps", "app:term", "sep:trash", "system:trash"]);
  assert.equal(M.refresh(first.state, input).changed, false);
  assert.equal(M.refresh(first.state, { ...input, trash: { full: true } }).changed, true);
  const off = M.refresh(first.state, { ...input, appsOn: false, trash: null });
  assert.deepEqual(off.items.map((i) => i.key), ["app:term"]);
  assert.deepEqual(M.refresh(M.newState(), { ...input, appsOn: undefined, trash: undefined }).items.map((i) => i.key), ["app:term"]);
});
