const test = require("node:test");
const assert = require("node:assert/strict");
require("./qmlimport.js");
const A = require("../DockApps.js");
const { GRID } = require("../DockStyle.js");

const app = (id, name, extra) => Object.assign({ id, name, categories: [], keywords: [], genericName: "", noDisplay: false }, extra);
const entries = [
  app("firefox", "Firefox", { genericName: "Web Browser", categories: ["Network", "WebBrowser"], keywords: ["internet"] }),
  app("foot", "foot", { categories: ["System", "TerminalEmulator"] }),
  app("code", "Code", { categories: ["Utility", "TextEditor", "Development"] }),
  app("hidden", "Hidden", { noDisplay: true }),
  app("", "", {}),
  app("gimp", "GIMP", { categories: ["Graphics"] }),
  app("misc", "Zed Misc", {}),
  app("firefox", "Firefox again", {}),
];

test("search lists shown apps only, each id once, by name when there is no query", () => {
  assert.deepEqual(A.search(entries, "").map((e) => e.id), ["firefox", "foot", "gimp", "code", "misc"].sort((a, b) => {
    const n = (id) => entries.find((e) => e.id === id).name.toLowerCase();
    return n(a) < n(b) ? -1 : 1;
  }));
});

test("search ranks a name that starts with the query first, then a word of the name, then other fields", () => {
  const rows = [app("a", "Big Foot"), app("b", "Footage"), app("c", "Other", { keywords: ["foot"] }), app("d", "Afoot")];
  assert.deepEqual(A.search(rows, "foot").map((e) => e.id), ["b", "a", "d", "c"]);
  assert.deepEqual(A.search(rows, "zzz"), []);
});

test("every word of the query must match, in any field", () => {
  assert.deepEqual(A.search(entries, "web fire").map((e) => e.id), ["firefox"]);
  assert.deepEqual(A.search(entries, "internet").map((e) => e.id), ["firefox"]);
  assert.deepEqual(A.search(entries, "web zzz"), []);
});

test("an app goes under the first section in the panel's order that has one of its categories", () => {
  assert.equal(A.sectionOf(entries[2]), "Development");
  assert.equal(A.sectionOf(entries[1]), "System");
  assert.equal(A.sectionOf(entries[0]), "Network");
  assert.equal(A.sectionOf(entries[6]), "Other");
  assert.equal(A.sectionOf(null), "Other");
});

const many = Array.from({ length: 12 }, (_, i) => app("a" + i, "App " + String(i).padStart(2, "0"), { categories: ["Utility"] }));

test("the model: the dock's apps first (installed ones only, in the dock's order, one row at most), then every app by name", () => {
  const m = A.model(entries, ["foot", "nope", "firefox", "foot"], "", "", 5);
  assert.deepEqual(m.lead.map((e) => e.id), ["foot", "firefox"]);
  assert.deepEqual(m.rest.map((e) => e.id), A.search(entries, "").map((e) => e.id));
  assert.equal(m.flat.length, m.lead.length + m.rest.length);
  assert.equal(A.model(many, many.map((e) => e.id), "", "", 5).lead.length, 5);
  assert.equal(A.model(entries, [], "", "", 5).lead.length, 0);
});

test("the chips are the kinds that have an app, in the panel's order; a chip on lists only that kind, with no first row", () => {
  const m = A.model(entries, ["foot"], "", "", 5);
  assert.deepEqual(m.chips.map((c) => c.title), ["Developer Tools", "Graphics & Design", "Internet", "System", "Other"]);
  const on = A.model(entries, ["foot"], "System", "", 5);
  assert.deepEqual(on.lead, []);
  assert.deepEqual(on.rest.map((e) => e.id), ["foot"]);
  assert.deepEqual(A.model(entries, [], "Game", "", 5).flat, []);
});

test("a query lists every match in one grid, whatever chip is on, and has no first row", () => {
  const m = A.model(entries, ["foot"], "System", "f", 5);
  assert.deepEqual(m.lead, []);
  assert.deepEqual(m.flat.map((e) => e.id), ["firefox", "foot"]);
});

test("nextChip (Tab) goes through the chips, then to none, then round again", () => {
  const chips = [{ key: "a" }, { key: "b" }];
  assert.equal(A.nextChip(chips, ""), "a");
  assert.equal(A.nextChip(chips, "a"), "b");
  assert.equal(A.nextChip(chips, "b"), "");
  assert.equal(A.nextChip(chips, "gone"), "");
  assert.equal(A.nextChip([], ""), "");
});

test("positions: the first row is row 0 and the rest starts below it; without a first row the rest starts at row 0", () => {
  const m = A.model(many, ["a3", "a4"], "", "", 5);
  assert.deepEqual(m.positions[0], { row: 0, col: 0 });
  assert.deepEqual(m.positions[1], { row: 0, col: 1 });
  assert.deepEqual(m.positions[2], { row: 1, col: 0 });
  assert.deepEqual(m.positions[2 + 11], { row: 3, col: 1 });
  assert.deepEqual(A.model(many, [], "", "", 5).positions[7], { row: 1, col: 2 });
});

test("navigate: nothing selected selects the first; left and right step; home and end jump", () => {
  const m = A.model(many, [], "", "", 5);
  assert.equal(A.navigate(m, -1, "down"), 0);
  assert.equal(A.navigate(m, 0, "left"), 0);
  assert.equal(A.navigate(m, 4, "right"), 5);
  assert.equal(A.navigate(m, 11, "right"), 11);
  assert.equal(A.navigate(m, 3, "end"), 11);
  assert.equal(A.navigate(m, 3, "home"), 0);
  assert.equal(A.navigate({ flat: [], positions: [] }, 0, "down"), -1);
});

test("navigate: up and down keep the column, land on a short row's last app, and stay at the ends", () => {
  const m = A.model(many, [], "", "", 5);
  assert.equal(A.navigate(m, 2, "down"), 7);
  assert.equal(A.navigate(m, 7, "down"), 11);
  assert.equal(A.navigate(m, 11, "up"), 6);
  assert.equal(A.navigate(m, 3, "up"), 3);
  assert.equal(A.navigate(m, 11, "down"), 11);
});

test("navigate goes from the first row (the dock's apps) into the rest, in the same column", () => {
  const m = A.model(many, ["a0", "a1", "a2"], "", "", 5);
  assert.equal(A.navigate(m, 1, "down"), 3 + 1);
  assert.equal(A.navigate(m, 3 + 1, "up"), 1);
  assert.equal(A.navigate(m, 2, "right"), 3);
});

test("the selection follows its app when the list changes: an app added above it, the dock's apps changing, the app removed", () => {
  const before = A.model(many, ["a1"], "", "", 5);
  const at = before.flat.findIndex((e, i) => i > 0 && e.id === "a5");
  const key = A.keyAt(before, at);
  assert.equal(key, "rest:a5");
  assert.equal(A.locate(before, key, at), at);
  // an app that sorts above it appears: the selection stays on a5
  const grown = A.model(many.concat([app("a00", "A new one", { categories: ["Utility"] })]), ["a1"], "", "", 5);
  assert.equal(grown.flat[A.locate(grown, key, at)].id, "a5");
  assert.equal(A.locate(grown, key, at), at + 1);
  // the dock's first row grows by one: still a5
  const lead = A.model(many, ["a1", "a2"], "", "", 5);
  assert.equal(lead.flat[A.locate(lead, key, at)].id, "a5");
  // the same app in the first row and in the rest are two selections
  assert.equal(A.keyAt(before, 0), "lead:a1");
  assert.equal(before.flat[A.locate(before, "lead:a1", 0)], before.lead[0]);
  assert.equal(A.locate(before, "rest:a1", 3), before.lead.length + 1);
  // the app is gone: the position it had, as far as the list reaches
  const fewer = A.model(many.filter((e) => e.id !== "a5"), ["a1"], "", "", 5);
  assert.equal(A.locate(fewer, key, at), at);
  const tiny = A.model(many.slice(0, 2), [], "", "", 5);
  assert.equal(A.locate(tiny, key, at), 1);
  assert.equal(A.locate(A.model([], [], "", "", 5), key, at), -1);
  assert.equal(A.locate(before, "", 3), -1);
  assert.equal(A.locate(before, key, -1), -1);
  assert.equal(A.keyAt(before, -1), "");
});

test("a blank query does not search: the same answer for the model and the panel", () => {
  assert.equal(A.searching(" "), false);
  assert.equal(A.searching(""), false);
  assert.equal(A.searching(" f"), true);
  const m = A.model(entries, ["foot"], "System", " ", 5);
  assert.deepEqual(m.rest.map((e) => e.id), ["foot"]);
});

test("edited: a printable character is added, Backspace removes one, anything else is not an edit", () => {
  assert.equal(A.edited("fo", "", "o"), "foo");
  assert.equal(A.edited("fo", "Backspace", ""), "f");
  assert.equal(A.edited("", "Backspace", ""), "");
  assert.equal(A.edited("fo", "", ""), null);
  assert.equal(A.edited("fo", "", "\u001b"), null);
  assert.equal(A.edited("fo", "", "ab"), null);
});

test("layout: the pill and panel keep to the screen, on any screen, and the panel is about 13.2 icons wide", () => {
  for (const [w, h] of [[1280, 800], [1920, 1080], [3840, 2160], [640, 480]]) {
    for (const [scale, search] of [[undefined, undefined], [50, 150], [100, 100], [150, 50], [150, 150]]) {
      const L = A.layout(w, h, GRID, scale, search);
      assert.ok(L.icon >= GRID.minIcon && L.icon <= GRID.maxIcon);
      assert.ok(L.panelWidth <= w);
      assert.ok(L.pillHeight + L.pillGap + L.panelHeight <= Math.round(h * GRID.heightShare));
      assert.ok(L.column * GRID.columns <= L.content);
    }
  }
  const L = A.layout(1920, 1080, GRID);
  assert.equal(L.icon, 45);
  assert.ok(Math.abs(L.panelWidth / L.icon - GRID.panelRatio) < 0.05);
  assert.ok(Math.abs(L.panelWidth / 1920 - 0.31) < 0.01);
  assert.ok(Math.abs(L.panelHeight / 1080 - 0.33) < 0.02);
  assert.equal(A.layout(1280, 800, GRID).icon, 30);
});

test("layout: appsScale multiplies the icon (and so the panel) before the clamp; a missing or bad one is 100", () => {
  const base = A.layout(1920, 1080, GRID);
  assert.deepEqual(A.layout(1920, 1080, GRID, 100), base);
  for (const bad of [null, "x", NaN, 0, -5]) assert.deepEqual(A.layout(1920, 1080, GRID, bad), base);
  assert.equal(A.layout(1920, 1080, GRID, 80).icon, 36);
  assert.equal(A.layout(1920, 1080, GRID, 130).icon, 59);
  assert.equal(A.layout(1920, 1080, GRID, 150).icon, GRID.maxIcon);
  assert.equal(A.layout(1920, 1080, GRID, 50).icon, GRID.minIcon);
  assert.ok(A.layout(1920, 1080, GRID, 130).panelWidth > base.panelWidth);
  assert.ok(A.layout(1920, 1080, GRID, 80).panelWidth < base.panelWidth);
});

// The search area (pill, header, magnifier, chips) is measured on the panel's width (appsSearchScale multiplies it): the pill is the same share of the
// panel whatever appsScale is, and macOS 27's proportions at the defaults (docs/FIDELITY.md: 353 px panel, 219 x 34 px pill, 11 px chips, 14 px corner).
const SEARCH_KEYS = ["pillWidth", "pillHeight", "pillGap", "fieldFont", "glyph", "chipTop", "chipHeight", "chipFont", "chipPad", "chipGap"];
const pick = (L, keys) => keys.map((k) => L[k]);
const others = (L) => Object.keys(L).filter((k) => SEARCH_KEYS.indexOf(k) < 0);

test("layout: at the defaults the proportions are macOS 27's, as shares of the panel's width (pill 62% x 9.6%, chips 3.1%, corner 3.7%, height 0.6)", () => {
  const L = A.layout(1920, 1080, GRID);
  const W = L.panelWidth;
  assert.equal(L.icon, 45);
  assert.equal(W, 594);
  assert.ok(Math.abs(L.pillWidth / W - 0.62) < 0.01);
  assert.ok(Math.abs(L.pillHeight / W - 0.096) < 0.005);
  assert.ok(Math.abs(L.pillGap / W - 0.017) < 0.004);
  assert.ok(Math.abs(L.chipHeight / W - 0.031) < 0.003);
  assert.ok(Math.abs(L.radius / W - 0.037) < 0.003);
  assert.ok(Math.abs(L.panelHeight / W - 0.606) < 0.01);
  assert.ok(Math.abs(L.barWidth / W - 0.01) < 0.003);
  assert.ok(Math.abs(L.column / L.icon - 1.76) < 0.04);
  assert.equal(GRID.chipRadius, 0.3);
  assert.deepEqual(A.layout(1920, 1080, GRID, 100, 100), L);
  for (const bad of [null, "x", NaN, 0, -5]) assert.deepEqual(A.layout(1920, 1080, GRID, 100, bad), L);
});

test("layout: the pill and chips follow the panel's width, so appsScale moves them with it; the shares stay", () => {
  for (const scale of [60, 100, 130]) {
    const L = A.layout(1920, 1080, GRID, scale);
    assert.ok(Math.abs(L.pillWidth / L.panelWidth - 0.62) < 0.012, "scale " + scale);
    assert.ok(Math.abs(L.pillHeight / L.panelWidth - 0.096) < 0.01);
  }
  assert.ok(A.layout(1920, 1080, GRID, 130).pillWidth > A.layout(1920, 1080, GRID).pillWidth);
  assert.ok(A.layout(1920, 1080, GRID, 60).pillWidth < A.layout(1920, 1080, GRID).pillWidth);
});

test("layout: appsSearchScale changes only the search area, appsScale moves the rest and the search area with the panel", () => {
  const base = A.layout(1920, 1080, GRID);
  for (const search of [50, 70, 130, 150]) {
    const L = A.layout(1920, 1080, GRID, 100, search);
    assert.deepEqual(pick(L, others(L)), pick(base, others(base)), "search " + search);
    assert.notDeepEqual(pick(L, SEARCH_KEYS), pick(base, SEARCH_KEYS));
    assert.ok(L.pillWidth <= L.panelWidth);
  }
  for (const scale of [50, 80, 130, 150]) {
    const L = A.layout(1920, 1080, GRID, scale);
    assert.notDeepEqual(pick(L, SEARCH_KEYS), pick(base, SEARCH_KEYS));
    assert.notDeepEqual(pick(L, others(L)), pick(base, others(base)));
  }
  assert.equal(A.layout(1920, 1080, GRID, 100, 50).pillHeight, Math.round(base.pillHeight / 2));
  assert.ok(A.layout(1920, 1080, GRID, 100, 150).pillWidth > base.pillWidth);
  assert.ok(A.layout(1920, 1080, GRID, 100, 50).pillWidth < base.pillWidth);
});

test("layout: the panel's width follows the icon area alone, and the pill and panel still fit the screen's height share", () => {
  const base = A.layout(1920, 1080, GRID);
  for (const search of [50, 150]) assert.equal(A.layout(1920, 1080, GRID, 100, search).panelWidth, base.panelWidth);
  assert.ok(A.layout(1920, 1080, GRID, 130, 70).panelWidth > base.panelWidth);
  for (const [w, h] of [[1920, 1080], [1280, 600], [640, 480]]) {
    const L = A.layout(w, h, GRID, 150, 150);
    assert.ok(L.pillHeight + L.pillGap + L.panelHeight <= Math.round(h * GRID.heightShare));
  }
});

test("layout: the text follows the icon but never goes under its minimum (header 2.8% of the panel's width by default)", () => {
  const L = A.layout(1920, 1080, GRID);
  assert.ok(Math.abs(L.fieldFont / L.panelWidth - 0.028) < 0.003);
  assert.ok(L.chipFont >= GRID.minFont && L.labelFont >= GRID.minFont);
  assert.ok(L.labelFont >= 12 && L.labelFont <= 13);
  const big = A.layout(1920, 1080, GRID, 130);
  assert.ok(big.labelFont > L.labelFont);
  assert.ok(A.layout(1920, 1080, GRID, 100, 130).fieldFont > L.fieldFont && A.layout(1920, 1080, GRID, 100, 130).chipFont > L.chipFont);
  for (const [w, h] of [[640, 480], [1280, 800], [3840, 2160]]) {
    for (const scale of [50, 100, 150]) {
      const S = A.layout(w, h, GRID, scale, scale);
      assert.ok(S.labelFont >= GRID.minFont && S.chipFont >= GRID.minFont && S.fieldFont >= GRID.minFieldFont);
    }
  }
});
