// The dock's model (docs/SPEC.md "Tiles"). No Quickshell or QML imports, so the same file loads as a JS import inside the shell and via
// `require` under Node. Tests give it plain objects shaped like Quickshell's Hyprland toplevels and DesktopEntries.
//
// A tile stands for an app: its pinned apps first, in the pin order, then (after a separator) every other app that has a window, in the
// order its first window opened (or the order the user dragged them into), then, when `recents` is on, up to three recently used apps
// that are not running. Each section after the first has a separator before it. All of an app's windows are on its one tile. A window
// whose app cannot be found has a tile of its own, named for its class, with a letter for an icon.

.import "DockRecents.js" as Recents
.import "DockConfig.js" as Config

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

// The sections laid out in a row: apps (the launcher), pinned, running (not pinned), recent (not running), trash, each non-empty one after
// the first behind a separator, as the real Dock draws its line only where both sides have something, except right after the launcher (and the Trash always has one).
// `groups`: { apps, pinned, running, recent, trash } arrays of tiles.
function compose(groups) {
  var items = [];
  var names = ["apps", "pinned", "running", "recent", "trash"];
  var before = "";
  for (var i = 0; i < names.length; i++) {
    var list = groups[names[i]] || [];
    if (list.length === 0) continue;
    if (items.length > 0 && (before !== "apps" || names[i] === "trash")) items.push({ kind: "sep", key: "sep:" + names[i] });
    for (var j = 0; j < list.length; j++) items.push(list[j]);
    before = names[i];
  }
  return items;
}

// The Apps tile and the Trash tile (`full`: the trash has something in it).
function systemTile(kind, full) {
  var apps = kind === "apps";
  return {
    kind: "system", system: kind, key: "system:" + kind, label: apps ? "Apps" : "Trash", section: kind, full: !apps && !!full,
    appId: null, pinnable: false, app: null, letter: "", windows: [], running: false, pinned: false, dimmed: false, active: false,
  };
}

// The tiles. `windows`: the window records; `pins`: desktop ids in order; `resolveApp(window)` and `byId(id)` give an app (an object
// with `id`) or null; `shown`: the ids of the workspaces a monitor is showing, as { id: true }; `opts`: { runOrder: tile keys in the
// order the running apps are drawn (unknown keys follow, in the order they opened), recents: desktop ids, newest first, or null for
// no recents section, apps: draw the Apps tile, trash: null for no Trash tile, else { full } }.
// A tile: { kind: "app", key, appId, app, letter, label, windows, running, pinned, section, dimmed, active }; a separator: { kind: "sep", key }.
function buildItems(windows, pins, resolve, byId, shown, opts) {
  var options = opts || {};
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
  var placed = {};
  function tile(key, app, wins, section, letterFrom) {
    var hidden = wins.length > 0 && wins.every(function (w) { return isHidden(w, shown); });
    return {
      kind: "app",
      key: key,
      appId: app ? app.id : null,
      // Whether its id may be saved as a pin (DockConfig.pinId): an app with an odd id can run and be launched, but not be kept.
      pinnable: !!app && Config.pinId(app.id) !== null,
      app: app,
      letter: app ? "" : String(letterFrom || "?").charAt(0).toUpperCase(),
      label: app && app.name ? String(app.name) : String(letterFrom || ""),
      windows: wins,
      running: wins.length > 0,
      pinned: section === "pinned",
      section: section,
      dimmed: hidden,
      active: wins.some(function (w) { return w.active; }),
    };
  }
  var groups = { apps: [], pinned: [], running: [], recent: [], trash: [] };
  for (var p = 0; p < pins.length; p++) {
    var pinApp = byId(pins[p]);
    if (!pinApp) continue;
    var pinKey = "app:" + pinApp.id;
    if (placed[pinKey]) continue;
    placed[pinKey] = true;
    groups.pinned.push(tile(pinKey, pinApp, byApp[pinKey] ? byApp[pinKey].windows : [], "pinned", pinApp.name));
  }
  var rank = {};
  var wanted = options.runOrder || [];
  for (var w = 0; w < wanted.length; w++) rank[wanted[w]] = w;
  var rest = order.filter(function (k) { return !placed[k]; }).map(function (k, at) { return { key: k, at: at }; });
  rest.sort(function (a, b) {
    var ra = a.key in rank ? rank[a.key] : 1e9;
    var rb = b.key in rank ? rank[b.key] : 1e9;
    return ra - rb || a.at - b.at;
  });
  for (var r = 0; r < rest.length; r++) {
    var entry = byApp[rest[r].key];
    groups.running.push(tile(rest[r].key, entry.app, entry.windows, "running", entry.app ? entry.app.name : entry.windows[0].class));
  }
  var recent = options.recents || [];
  for (var c = 0; c < recent.length; c++) {
    var recentApp = byId(recent[c]);
    if (!recentApp) continue;
    var recentKey = "app:" + recentApp.id;
    if (placed[recentKey] || byApp[recentKey]) continue;
    placed[recentKey] = true;
    groups.recent.push(tile(recentKey, recentApp, [], "recent", recentApp.name));
  }
  if (options.apps) groups.apps.push(systemTile("apps"));
  if (options.trash) groups.trash.push(systemTile("trash", options.trash.full));
  return compose(groups);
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

// One refresh. `input`: { toplevels, now, pins, lookup, apps, byId, shown, classWaitMs?, recents?, recentsOn?, appsOn?, trash? } (`trash`: null, or
// { full } for the Trash tile). Returns
// { state, items, held, changed, recents, recentsChanged }: `held` says a window with no class is being kept off the dock, so the caller
// refreshes again once classWaitMs has passed; `recents` is the recents list after this refresh (an app first seen running is noted, one
// pinned or no longer installed is dropped), `recentsChanged` says to save it.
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
  var resolve = function (w) { return resolveApp(w.class, input.lookup, input.apps); };
  var before = input.recents || [];
  var recents = before;
  if (input.recentsOn) {
    // What is running now, unpinned, and was not at the last refresh, is a recently used app (the real Dock's own rule, as far as known).
    var pinnedIds = {};
    var wantedPins = input.pins || [];
    for (var p = 0; p < wantedPins.length; p++) pinnedIds[wantedPins[p]] = true;
    var running = {};
    var fresh = [];
    var byOpen = windows.slice().sort(function (x, y) { return x.openedAt - y.openedAt; });
    for (var k = 0; k < byOpen.length; k++) {
      var found = resolve(byOpen[k]);
      if (!found || pinnedIds[found.id] || running[found.id]) continue;
      running[found.id] = true;
      if (!(found.id in (state.running || {}))) fresh.push(found.id);
    }
    recents = Recents.update(before, { noted: fresh, pinned: wantedPins, installed: input.apps && input.apps.length > 0 ? input.byId : null });
    state = Object.assign({}, state, { running: running });
  }
  var items = buildItems(windows, input.pins, resolve, input.byId, input.shown || {},
    { runOrder: state.runOrder, recents: input.recentsOn ? recents : null, apps: !!input.appsOn, trash: input.trash || null });
  var runOrder = [];
  for (var n = 0; n < items.length; n++) if (items[n].kind === "app" && items[n].section === "running") runOrder.push(items[n].key);
  var signature = JSON.stringify(items, function (key, value) {
    if (key === "title") return undefined;
    if (key === "app") return value ? value.id : null;
    return value;
  });
  return {
    state: { openedAt: keptOpened, nextOpenedAt: nextOpenedAt, firstSeen: keptFirst, signature: signature, runOrder: runOrder, running: state.running },
    items: items,
    held: held,
    changed: signature !== state.signature,
    recents: recents,
    recentsChanged: recents.join("|") !== before.join("|"),
  };
}

// The state with the running apps drawn in `keys` order (the user dragged one); the next refresh uses it.
function withRunOrder(state, keys) {
  return Object.assign({}, state, { runOrder: keys.slice(), signature: "" });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    compose: compose, withRunOrder: withRunOrder, CLASS_WAIT_MS: CLASS_WAIT_MS, chromeAppClass: chromeAppClass, resolveApp: resolveApp, newState: newState,
    windowFromToplevel: windowFromToplevel, isHidden: isHidden, buildItems: buildItems, clickAction: clickAction, refresh: refresh,
  };
}
