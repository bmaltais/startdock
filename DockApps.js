// The Apps panel's rules (docs/SPEC.md "Apps panel"): which desktop entries it lists, how they fall into kinds (the chips), how typing narrows them, how
// the arrows move the selection, what a key edits and where everything sits for a screen. No Quickshell or QML imports, so the same file loads
// as a JS import inside the shell and via `require` under Node.
//
// An entry is a desktop entry as Quickshell gives it: `{ id, name, genericName, keywords, categories, icon, noDisplay, ... }`.

function nameOf(entry) {
  return String((entry && (entry.name || entry.id)) || "");
}

function list(value) {
  return value && typeof value.length === "number" ? Array.prototype.slice.call(value) : [];
}

// The words an entry is searched by, lower case: its name, its generic name (Web Browser), its keywords and its id.
function haystack(entry) {
  return [nameOf(entry), entry.genericName, list(entry.keywords).join(" "), entry.id].join(" ").toLowerCase();
}

// How well an entry fits a query (every space-separated word must be found): a name that starts with it first, then a word of the name
// that starts with it, then the name containing it, then anything else (generic name, keywords, id). -1: not a match.
function score(entry, query) {
  var terms = String(query || "").toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return 0;
  var name = nameOf(entry).toLowerCase();
  var hay = haystack(entry);
  var best = 4;
  for (var i = 0; i < terms.length; i++) {
    var at = name.indexOf(terms[i]);
    var points;
    if (at === 0) points = 4;
    else if (at > 0 && /[^a-z0-9]/.test(name.charAt(at - 1))) points = 3;
    else if (at > 0) points = 2;
    else if (hay.indexOf(terms[i]) >= 0) points = 1;
    else return -1;
    best = Math.min(best, points);
  }
  return best;
}

// The entries to list for `query`, best first, the others by name: apps that are shown (not `NoDisplay`) and have a name, each id once.
function search(entries, query) {
  var seen = {};
  var rows = [];
  var all = list(entries);
  for (var i = 0; i < all.length; i++) {
    var entry = all[i];
    if (!entry || entry.noDisplay || !nameOf(entry) || seen[entry.id]) continue;
    var points = score(entry, query);
    if (points < 0) continue;
    seen[entry.id] = true;
    rows.push({ entry: entry, points: points, name: nameOf(entry).toLowerCase() });
  }
  rows.sort(function (a, b) {
    if (a.points !== b.points) return b.points - a.points;
    return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
  });
  return rows.map(function (row) { return row.entry; });
}

// The kinds of app (the chips), in the order they are shown, and which freedesktop main category files an app under each. An app is of the first kind
// (in this order) whose category it lists, so an editor listed under Utility and Development is a developer tool.
var SECTIONS = [
  { key: "Development", title: "Developer Tools", categories: ["Development"] },
  { key: "Game", title: "Games", categories: ["Game"] },
  { key: "Graphics", title: "Graphics & Design", categories: ["Graphics"] },
  { key: "Office", title: "Productivity", categories: ["Office"] },
  { key: "Network", title: "Internet", categories: ["Network"] },
  { key: "Media", title: "Entertainment", categories: ["AudioVideo", "Audio", "Video"] },
  { key: "Education", title: "Education", categories: ["Education", "Science"] },
  { key: "System", title: "System", categories: ["System", "Settings"] },
  { key: "Utility", title: "Utilities", categories: ["Utility"] },
];
var OTHER = { key: "Other", title: "Other" };

// The key of the kind an entry is of.
function sectionOf(entry) {
  var own = list(entry && entry.categories);
  for (var i = 0; i < SECTIONS.length; i++) {
    for (var c = 0; c < SECTIONS[i].categories.length; c++) {
      if (own.indexOf(SECTIONS[i].categories[c]) >= 0) return SECTIONS[i].key;
    }
  }
  return OTHER.key;
}

// What the panel shows. `entries` are the desktop entries, `suggested` the ids of the apps the dock shows (pinned, running, recent: in the dock's
// order), `category` the key of the chip that is on ("" for none), `query` the search text, `columns` how many icons a row holds.
// A query gives every match in one grid (the chips are not used while searching). Otherwise, with no chip on: the suggested apps that are installed
// as a first row (`lead`, at most one row), then every app by name (`rest`); with a chip on: only that kind of app, with no lead row.
// Returns { chips: [{ key, title }] (the kinds that have an app, in the panel's order), lead, rest, flat (lead then rest), positions }, where
// `positions[i]` is the { row, col } of `flat[i]` on the panel (the lead row is row 0 and the rest starts below it).
function model(entries, suggested, category, query, columns) {
  var cols = Math.max(1, columns);
  var all = search(entries, "");
  var chips = SECTIONS.concat([OTHER]).filter(function (kind) {
    return all.some(function (entry) { return sectionOf(entry) === kind.key; });
  }).map(function (kind) { return { key: kind.key, title: kind.title }; });
  var lead = [];
  var rest;
  if (searching(query)) {
    rest = search(entries, query);
  } else if (category) {
    rest = all.filter(function (entry) { return sectionOf(entry) === category; });
  } else {
    var byId = {};
    all.forEach(function (entry) { byId[entry.id] = entry; });
    lead = list(suggested).filter(function (id, at, ids) { return byId[id] && ids.indexOf(id) === at; }).map(function (id) { return byId[id]; }).slice(0, cols);
    rest = all;
  }
  var positions = [];
  var below = lead.length > 0 ? 1 : 0;
  for (var i = 0; i < lead.length; i++) positions.push({ row: 0, col: i });
  for (var j = 0; j < rest.length; j++) positions.push({ row: below + Math.floor(j / cols), col: j % cols });
  return { chips: chips, lead: lead, rest: rest, flat: lead.concat(rest), positions: positions };
}

// The chip after `key` in `chips` (Tab): the first when none is on, "" (none) after the last.
function nextChip(chips, key) {
  if (chips.length === 0) return "";
  if (!key) return chips[0].key;
  for (var i = 0; i < chips.length; i++) if (chips[i].key === key) return i + 1 < chips.length ? chips[i + 1].key : "";
  return "";
}

// The selection after a key. `selected` is an index into `m.flat` (-1: none); `direction` left, right, up, down, home or end. Nothing selected: any of
// them selects the first app. Left and right step through the apps, from the end of a row to the start of the next (the lead row included); up and down go to the row above
// or below in the same column, or its last app when that row is shorter, and stay where there is no such row.
function navigate(m, selected, direction) {
  var count = m.flat.length;
  if (count === 0) return -1;
  if (selected < 0 || selected >= count) return 0;
  if (direction === "left") return Math.max(0, selected - 1);
  if (direction === "right") return Math.min(count - 1, selected + 1);
  if (direction === "home") return 0;
  if (direction === "end") return count - 1;
  var here = m.positions[selected];
  var want = here.row + (direction === "up" ? -1 : direction === "down" ? 1 : 0);
  var found = -1;
  for (var i = 0; i < count; i++) {
    if (m.positions[i].row !== want) continue;
    if (m.positions[i].col === here.col) return i;
    if (m.positions[i].col < here.col) found = i;
  }
  return found >= 0 ? found : selected;
}

// Where everything sits for a screen of `width` x `height` px (`G` is DockStyle.GRID). One side `icon`: a share of the screen's width times the
// `appsScale` setting (percent, 100 when missing or bad), kept between `G.minIcon` and `G.maxIcon`; it sets the icons, the grid and the panel. The
// search area (the pill, its text and magnifier, the chips) is measured in `field`, the panel's width over `G.panelRatio` times `appsSearchScale`, so
// at the defaults the pill is the same share of the panel's width whatever the screen. Every other measure is a ratio of its side, so the panel keeps
// the proportions of the real one. The text sizes never go under their minimums.
function layout(width, height, G, scale, searchScale) {
  function percent(setting) { return typeof setting === "number" && isFinite(setting) && setting > 0 ? setting : 100; }
  var icon = Math.max(G.minIcon, Math.min(G.maxIcon, Math.round(width * G.iconRatio * percent(scale) / 100)));
  function px(ratio) { return Math.round(icon * ratio); }
  var pad = px(G.pad);
  var panelWidth = Math.min(width, px(G.panelRatio));
  var field = panelWidth / G.panelRatio * percent(searchScale) / 100;
  function fpx(ratio) { return Math.round(field * ratio); }
  var content = panelWidth - 2 * pad;
  var pill = fpx(G.pillHeight);
  var gap = fpx(G.pillGap);
  var maxHeight = Math.round(height * G.heightShare);
  return {
    icon: icon, pad: pad, radius: px(G.radius), panelWidth: panelWidth, panelHeight: Math.min(px(G.panelHeight), maxHeight - pill - gap),
    pillWidth: Math.min(panelWidth, fpx(G.pillWidth)), pillHeight: pill, pillGap: gap, content: content, column: Math.floor(content / G.columns), fieldFont: Math.max(G.minFieldFont, fpx(G.fieldFont)), glyph: fpx(G.glyph),
    chipTop: fpx(G.chipTop), chipHeight: fpx(G.chipHeight), chipFont: Math.max(G.minFont, fpx(G.chipFont)), chipPad: fpx(G.chipPad), chipGap: fpx(G.chipGap), gridTop: px(G.gridTop),
    labelFont: Math.max(G.minFont, px(G.labelFont)), labelTop: px(G.labelTop), labelHeight: px(G.labelHeight), rowGap: px(G.rowGap), leadBottom: px(G.leadBottom),
    restTop: px(G.restTop), bottom: px(G.bottom), outline: px(G.outline), outlineRadius: px(G.outlineRadius),
    barWidth: Math.max(2, px(G.barWidth)), barInset: px(G.barInset),
  };
}

// A selection that survives the list changing (an app starting or closing changes the dock's apps, a new app changes the list): the app's key,
// "lead:ID" for the first row and "rest:ID" for the rest (an app can be in both), "" for none.
function keyAt(m, index) {
  var at = m.flat[index];
  return at ? (index < m.lead.length ? "lead:" : "rest:") + at.id : "";
}

// Where the app of `key` is now. When it is gone the position it had (`fallback`) is kept, as far as the list reaches (-1 when the list is empty, or
// when there was no selection).
function locate(m, key, fallback) {
  if (!key || fallback < 0) return -1;
  for (var i = 0; i < m.flat.length; i++) if (keyAt(m, i) === key) return i;
  return Math.min(fallback, m.flat.length - 1);
}

// Whether the text searches: blank text (a lone space) does not.
function searching(query) {
  return String(query || "").trim() !== "";
}

// What typing does to the search text: `key` is "Backspace" or "" and `text` the key's character. A single printable character is added, Backspace
// takes the last one off; null for any other key (the caller leaves it alone).
function edited(current, key, text) {
  if (key === "Backspace") return current.slice(0, -1);
  if (typeof text === "string" && text.length === 1 && text.charCodeAt(0) >= 32 && text.charCodeAt(0) !== 127) return current + text;
  return null;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    nameOf: nameOf, score: score, search: search, sectionOf: sectionOf, model: model, nextChip: nextChip, navigate: navigate, keyAt: keyAt, locate: locate, searching: searching,
    layout: layout, edited: edited, SECTIONS: SECTIONS,
  };
}
