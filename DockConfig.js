// StartDock's settings (docs/SPEC.md "Settings"). No Quickshell or QML imports, so the same file loads as a JS import inside the shell
// and via `require` under Node.
//
// They live in the plugin's own entry in the shell config's `plugins[]` array: `{ id: "io.github.bmaltais.startdock", size, magnify,
// bounce, indicators, recents, apps, appsScale, appsSearchScale, trash, colorScheme, displays, position, autohide, pins }`. This is the one place that knows the keys and their defaults; anything missing or hand-edited
// into something unusable falls back to the default.

.import "DockPosition.js" as DockPosition

var DEFAULT_SIZE = 36;
var MIN_SIZE = 16;
var MAX_SIZE = 128;
var DEFAULT_MAGNIFY = 54;
var MAX_MAGNIFY = 160;
var DEFAULT_APPS_SCALE = 100;   // percent: the Apps panel's icon area (icons, grid, panel) against its default, and appsSearchScale the search area's (DockApps.layout)
var MIN_APPS_SCALE = 50;
var MAX_APPS_SCALE = 150;
var SCHEMES = ["theme", "dark", "light"];
var DISPLAYS = ["follow", "all"];   // DockScreens.js: one dock that follows the pointer between screens (the default, as macOS), or one on each

// What a dock starts with when `pins` is not in the entry: the first installed app of each kind (desktop ids, most likely first).
var DEFAULT_PIN_CANDIDATES = [
  ["com.mitchellh.ghostty", "Alacritty", "kitty", "org.wezfurlong.wezterm", "foot", "org.gnome.Console", "xterm"],
  ["chromium", "google-chrome", "com.google.Chrome", "brave-browser", "firefox", "zen", "helium"],
  ["org.gnome.Nautilus", "nautilus", "org.kde.dolphin", "nemo", "thunar", "pcmanfm"],
];

function isPlainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function findPluginEntry(shellConfig, pluginId) {
  var plugins = isPlainObject(shellConfig) && Array.isArray(shellConfig.plugins) ? shellConfig.plugins : [];
  for (var i = 0; i < plugins.length; i++) {
    if (isPlainObject(plugins[i]) && plugins[i].id === pluginId) return plugins[i];
  }
  return null;
}

function numberIn(value, fallback, lo, hi) {
  var n = typeof value === "number" ? value : NaN;
  return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
}

function booleanOr(value, fallback) {
  return typeof value === "boolean" ? value : fallback;
}

// A desktop id as written in a pin: "foo.desktop" and "foo" are the same app. Only plain ids are kept: a pin ends up in a
// launch argument, so anything that is not a file-name-like id is dropped.
function pinId(value) {
  if (typeof value !== "string") return null;
  var id = value.replace(/\.desktop$/, "");
  return /^[A-Za-z0-9][A-Za-z0-9._+-]{0,127}$/.test(id) ? id : null;
}

function pinList(value) {
  var seen = {};
  var out = [];
  for (var i = 0; i < value.length; i++) {
    var id = pinId(value[i]);
    if (id && !seen[id]) {
      seen[id] = true;
      out.push(id);
    }
  }
  return out;
}

// The effective settings of an entry (null or garbage gives the defaults). `pins` is null while the entry has none: the caller then
// uses defaultPins. A `magnify` of 0, or one not bigger than `size`, is off (0). A bigger one is capped to MAX_MAGNIFY.
function effectiveView(entry) {
  var source = isPlainObject(entry) ? entry : {};
  var size = Math.round(numberIn(source.size, DEFAULT_SIZE, MIN_SIZE, MAX_SIZE));
  var magnify = numberIn(source.magnify, DEFAULT_MAGNIFY, 0, MAX_MAGNIFY);
  if (magnify <= size) magnify = 0;
  return {
    size: size,
    magnify: Math.round(magnify),
    bounce: booleanOr(source.bounce, true),
    indicators: booleanOr(source.indicators, true),
    recents: booleanOr(source.recents, true),
    apps: booleanOr(source.apps, true),
    trash: booleanOr(source.trash, true),
    colorScheme: SCHEMES.indexOf(source.colorScheme) >= 0 ? source.colorScheme : "theme",
    displays: DISPLAYS.indexOf(source.displays) >= 0 ? source.displays : DISPLAYS[0],
    appsScale: Math.round(numberIn(source.appsScale, DEFAULT_APPS_SCALE, MIN_APPS_SCALE, MAX_APPS_SCALE)),
    appsSearchScale: Math.round(numberIn(source.appsSearchScale, DEFAULT_APPS_SCALE, MIN_APPS_SCALE, MAX_APPS_SCALE)),
    position: DockPosition.valid(source.position),
    autohide: booleanOr(source.autohide, false),
    pins: Array.isArray(source.pins) ? pinList(source.pins) : null,
  };
}

// The pins of a dock whose entry has none: `byId(id)` says whether a desktop entry exists (DesktopEntries.byId, or a fake).
function defaultPins(byId) {
  var pins = [];
  for (var i = 0; i < DEFAULT_PIN_CANDIDATES.length; i++) {
    for (var j = 0; j < DEFAULT_PIN_CANDIDATES[i].length; j++) {
      if (byId(DEFAULT_PIN_CANDIDATES[i][j])) {
        pins.push(DEFAULT_PIN_CANDIDATES[i][j]);
        break;
      }
    }
  }
  return pins;
}

// The pin list after the visible pins changed to `after` (desktop ids, in the order they now show). `before` is the visible pins as they
// were. A pin with no tile (its app is not installed) is not in `before`: it keeps its place and is never dropped by a reorder, so
// removing an app and installing it again finds its pin where it was. Ids that are new are appended after the last pin.
function mergePins(pins, before, after) {
  var visible = {};
  for (var i = 0; i < before.length; i++) visible[before[i]] = true;
  var out = [];
  var next = 0;
  for (var p = 0; p < pins.length; p++) {
    if (!visible[pins[p]]) {
      out.push(pins[p]);
    } else if (next < after.length) {
      out.push(after[next++]);
    }
  }
  while (next < after.length) out.push(after[next++]);
  return out;
}

// The ids in `list` that cannot be saved as a pin (not what pinId keeps): reading a pin list drops them silently, so writing one must refuse.
function unsavablePins(list) {
  return list.filter(function (id) { return pinId(id) === null || pinId(id) !== id; });
}

// The plugin's entry with its `pins` set: every other key (and the id) as it was, so the shell's own writer, which replaces the whole
// entry, changes nothing else. A copy: `entry` is left alone.
function entryWithPins(entry, pinList, pluginId) {
  var next = {};
  var source = isPlainObject(entry) ? entry : {};
  for (var key in source) if (Object.prototype.hasOwnProperty.call(source, key)) next[key] = source[key];
  next.id = pluginId;
  next.pins = pinList.slice();
  return next;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    DEFAULT_SIZE: DEFAULT_SIZE, MIN_SIZE: MIN_SIZE, MAX_SIZE: MAX_SIZE, DEFAULT_MAGNIFY: DEFAULT_MAGNIFY, MAX_MAGNIFY: MAX_MAGNIFY,
    DEFAULT_APPS_SCALE: DEFAULT_APPS_SCALE, MIN_APPS_SCALE: MIN_APPS_SCALE, MAX_APPS_SCALE: MAX_APPS_SCALE, SCHEMES: SCHEMES, DISPLAYS: DISPLAYS,
    DEFAULT_PIN_CANDIDATES: DEFAULT_PIN_CANDIDATES, findPluginEntry: findPluginEntry, effectiveView: effectiveView, pinId: pinId,
    defaultPins: defaultPins, mergePins: mergePins, unsavablePins: unsavablePins, entryWithPins: entryWithPins,
  };
}
