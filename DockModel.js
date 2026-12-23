// The dock's model (docs/SPEC.md "Tiles"). No Quickshell or QML imports, so the same file loads as a JS import inside the shell and via
// `require` under Node. Tests give it plain objects shaped like Quickshell's Hyprland toplevels and DesktopEntries.
//
// A tile stands for an app: its pinned apps first, in the pin order, then (after a separator) every other app that has a window, in the
// order its first window opened. All of an app's windows are on its one tile. A window whose app cannot be found has a tile of its own,
// named for its class, with a letter for an icon.

// How long a new window may go without a class before it is shown anyway (its class arrives a moment after it).
var CLASS_WAIT_MS = 3000;
var MAX_TEXT = 256;
var SPECIAL_PREFIX = "special:";

function clipText(text) {
  var s = typeof text === "string" ? text : "";
  return s.length > MAX_TEXT ? s.slice(0, MAX_TEXT) : s;
}

// A Chromium-family browser's web app window is classed "<browser>-<host>__<path>-<profile>", but Omarchy's desktop entries say
// StartupWMClass=chrome-..., whatever the browser.
var BROWSER_APP_CLASS = /^(?:msedge|microsoft-edge|brave|vivaldi|opera|helium|google-chrome|chromium)-([^_]+__.*)$/;

function chromeAppClass(windowClass) {
  var match = BROWSER_APP_CLASS.exec(String(windowClass || ""));
  return match ? "chrome-" + match[1] : null;
}

// An app from a window class: the desktop entry `lookup` finds, else the one for a Chromium web app's class, else the one in `apps`
// whose Name is the class (ignoring case, when only one is). null when none.
function resolveApp(windowClass, lookup, apps) {
  if (!windowClass) return null;
  var app = lookup(windowClass);
  if (app) return app;
  var alias = chromeAppClass(windowClass);
  if (alias && lookup(alias)) return lookup(alias);
  var wanted = String(windowClass).toLowerCase();
  var found = null;
  for (var i = 0; apps && i < apps.length; i++) {
    if (String(apps[i].name).toLowerCase() !== wanted) continue;
    if (found) return null;
    found = apps[i];
  }
  return found;
}

function newState() {
  return { openedAt: {}, nextOpenedAt: 0, firstSeen: {} };
}

// The window record of a toplevel `{ address, title, activated, workspace: { id, name }, lastIpcObject }`.
function windowFromToplevel(toplevel, openedAt) {
  var info = toplevel.lastIpcObject || {};
  var ws = toplevel.workspace || info.workspace || {};
  return {
    id: toplevel.address,
    class: clipText(info.class),
    title: clipText(toplevel.title || info.title),
    workspace: String(ws.name || ""),
    workspaceId: typeof ws.id === "number" ? ws.id : null,
    openedAt: openedAt,
    active: !!toplevel.activated,
    // Hyprland's focus history: 0 is the window focused last.
    focusRank: typeof info.focusHistoryID === "number" ? info.focusHistoryID : 1000000,
  };
}

// A window is hidden when it is on a special workspace (minimised, scratchpad) or on a workspace no monitor shows.
function isHidden(window, shownWorkspaces) {
  if (window.workspace.indexOf(SPECIAL_PREFIX) === 0) return true;
  return window.workspaceId !== null && !shownWorkspaces[window.workspaceId];
}

// The tiles. `windows`: the window records; `pins`: desktop ids in order; `resolveApp(window)` and `byId(id)` give an app (an object
// with `id`) or null; `shown`: the ids of the workspaces a monitor is showing, as { id: true }.
// A tile: { kind: "app", key, appId, app, letter, label, windows, running, pinned, dimmed, active }; a separator: { kind: "sep", key }.
function buildItems(windows, pins, resolve, byId, shown) {
  var byApp = {};
  var order = [];
  var sorted = windows.slice().sort(function (a, b) { return a.openedAt - b.openedAt; });
  for (var i = 0; i < sorted.length; i++) {
    var app = resolve(sorted[i]);
    var key = app ? "app:" + app.id : "class:" + sorted[i].class;
    if (!byApp[key]) {
      byApp[key] = { app: app || null, windows: [] };
      order.push(key);
    }
    byApp[key].windows.push(sorted[i]);
  }
  var items = [];
  var placed = {};
  function tile(key, app, wins, pinned, letterFrom) {
    var hidden = wins.length > 0 && wins.every(function (w) { return isHidden(w, shown); });
    return {
      kind: "app",
      key: key,
      appId: app ? app.id : null,
      app: app,
      letter: app ? "" : String(letterFrom || "?").charAt(0).toUpperCase(),
      label: app && app.name ? String(app.name) : String(letterFrom || ""),
      windows: wins,
      running: wins.length > 0,
      pinned: pinned,
      dimmed: hidden,
      active: wins.some(function (w) { return w.active; }),
    };
  }
  for (var p = 0; p < pins.length; p++) {
    var pinApp = byId(pins[p]);
    if (!pinApp) continue;
    var pinKey = "app:" + pinApp.id;
    if (placed[pinKey]) continue;
    placed[pinKey] = true;
    items.push(tile(pinKey, pinApp, byApp[pinKey] ? byApp[pinKey].windows : [], true, pinApp.name));
  }
  var rest = order.filter(function (k) { return !placed[k]; });
  if (rest.length > 0 && items.length > 0) items.push({ kind: "sep", key: "sep" });
  for (var r = 0; r < rest.length; r++) {
    var entry = byApp[rest[r]];
    items.push(tile(rest[r], entry.app, entry.windows, false, entry.app ? entry.app.name : entry.windows[0].class));
  }
  return items;
}

// What a click on a tile does: { type: "launch" } for an app with no window, else { type: "focus", address }. With several windows a
// click on the app that is in front steps to the next window (in the order they opened); otherwise it brings back the one used last.
function clickAction(item) {
  var wins = item.windows;
  if (!wins || wins.length === 0) return { type: "launch" };
  var byOpen = wins.slice().sort(function (a, b) { return a.openedAt - b.openedAt; });
  var at = -1;
  for (var i = 0; i < byOpen.length; i++) if (byOpen[i].active) at = i;
  if (at >= 0) return { type: "focus", address: byOpen[(at + 1) % byOpen.length].id };
  var recent = wins.slice().sort(function (a, b) { return a.focusRank - b.focusRank || a.openedAt - b.openedAt; });
  return { type: "focus", address: recent[0].id };
}

// One refresh. `input`: { toplevels, now, pins, lookup, apps, byId, shown, classWaitMs? }. Returns { state, items, held, changed? }:
// `held` says a window with no class is being kept off the dock, so the caller refreshes again once classWaitMs has passed.
function refresh(state, input) {
  var wait = input.classWaitMs === undefined ? CLASS_WAIT_MS : input.classWaitMs;
  var openedAt = Object.assign({}, state.openedAt);
  var nextOpenedAt = state.nextOpenedAt;
  var firstSeen = Object.assign({}, state.firstSeen);
  var seen = {};
  var windows = [];
  var held = false;
  for (var i = 0; i < input.toplevels.length; i++) {
    var top = input.toplevels[i];
    var address = top.address;
    if (typeof address !== "string" || address.length === 0) continue;
    seen[address] = true;
    if (!(address in openedAt)) openedAt[address] = nextOpenedAt++;
    var info = top.lastIpcObject || {};
    if (!info.class) {
      if (firstSeen[address] === undefined) firstSeen[address] = input.now;
      if (input.now - firstSeen[address] < wait) {
        held = true;
        continue;
      }
    }
    windows.push(windowFromToplevel(top, openedAt[address]));
  }
  var keptOpened = {};
  for (var a in openedAt) if (seen[a]) keptOpened[a] = openedAt[a];
  var keptFirst = {};
  for (var f in firstSeen) if (seen[f]) keptFirst[f] = firstSeen[f];
  var items = buildItems(windows, input.pins, function (w) { return resolveApp(w.class, input.lookup, input.apps); }, input.byId, input.shown || {});
  var signature = JSON.stringify(items, function (key, value) {
    if (key === "title") return undefined;
    if (key === "app") return value ? value.id : null;
    return value;
  });
  return {
    state: { openedAt: keptOpened, nextOpenedAt: nextOpenedAt, firstSeen: keptFirst, signature: signature },
    items: items,
    held: held,
    changed: signature !== state.signature,
  };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    CLASS_WAIT_MS: CLASS_WAIT_MS, chromeAppClass: chromeAppClass, resolveApp: resolveApp, newState: newState,
    windowFromToplevel: windowFromToplevel, isHidden: isHidden, buildItems: buildItems, clickAction: clickAction, refresh: refresh,
  };
}
