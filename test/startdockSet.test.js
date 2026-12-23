const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const cp = require("node:child_process");
require("./qmlimport.js");
const C = require("../DockConfig.js");
const P = require("../DockPosition.js");

const bin = path.resolve(__dirname, "..", "bin", "startdock-set");
const ID = "io.github.bmaltais.startdock";

function scratch(entry) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "startdock-set-"));
  const file = path.join(dir, "shell.json");
  fs.writeFileSync(file, JSON.stringify({ plugins: [{ id: "other", keep: 1 }, entry], version: 1 }, null, 2) + "\n", { mode: 0o600 });
  return { dir, file };
}

function run(file, ...args) {
  const r = cp.spawnSync(process.execPath, [bin, ...args], { env: { ...process.env, STARTDOCK_SHELL_JSON: file }, encoding: "utf8" });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const mine = (file) => read(file).plugins.find((p) => p.id === ID);

test("sets values, keeps the pins, the other entries and the file mode", () => {
  const { dir, file } = scratch({ id: ID, pins: ["a", "b"] });
  try {
    assert.equal(run(file, "position", "left", "size=40", "autohide", "on").code, 0);
    assert.deepEqual(mine(file), { id: ID, pins: ["a", "b"], position: "left", size: 40, autohide: true });
    assert.deepEqual(read(file).plugins[0], { id: "other", keep: 1 });
    assert.equal(fs.statSync(file).mode & 0o777, 0o600);
    assert.deepEqual(fs.readdirSync(dir), ["shell.json"]);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test("appsScale is set and reset like the others", () => {
  const { dir, file } = scratch({ id: ID, pins: ["a"] });
  try {
    assert.equal(run(file, "appsScale", "80").code, 0);
    assert.equal(mine(file).appsScale, 80);
    assert.equal(run(file, "reset", "appsScale").code, 0);
    assert.deepEqual(mine(file), { id: ID, pins: ["a"] });
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test("appsSearchScale is set and reset like appsScale, and the two are independent", () => {
  const { dir, file } = scratch({ id: ID, pins: ["a"] });
  try {
    assert.equal(run(file, "appsScale", "130", "appsSearchScale=70").code, 0);
    assert.equal(mine(file).appsScale, 130);
    assert.equal(mine(file).appsSearchScale, 70);
    assert.match(run(file).out, /appsSearchScale\s+70/);
    assert.equal(run(file, "reset", "appsSearchScale").code, 0);
    assert.deepEqual(mine(file), { id: ID, pins: ["a"], appsScale: 130 });
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test("a bad value or key is refused and nothing is written", () => {
  const { dir, file } = scratch({ id: ID });
  const before = fs.readFileSync(file, "utf8");
  try {
    for (const args of [["position", "top"], ["size", "3"], ["magnify", "999"], ["appsScale", "49"], ["appsScale", "151"], ["appsScale", "big"], ["appsSearchScale", "49"], ["appsSearchScale", "151"], ["appsSearchScale", "big"], ["foo", "1"], ["size"], ["size", "40", "displays", "x"]]) {
      const r = run(file, ...args);
      assert.equal(r.code, 1, args.join(" "));
      assert.equal(fs.readFileSync(file, "utf8"), before, args.join(" "));
    }
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test("reset drops the named keys, or all settings but the pins", () => {
  const { dir, file } = scratch({ id: ID, pins: ["a"], size: 40, position: "left" });
  try {
    run(file, "reset", "size");
    assert.deepEqual(mine(file), { id: ID, pins: ["a"], position: "left" });
    run(file, "reset");
    assert.deepEqual(mine(file), { id: ID, pins: ["a"] });
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test("without a StartDock entry it refuses", () => {
  const { dir, file } = scratch({ id: "x" });
  try {
    const r = run(file, "size", "40");
    assert.equal(r.code, 1);
    assert.match(r.err, /enable it first/);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test("apps and trash are settings: true or false, shown with their defaults", () => {
  const { dir, file } = scratch({ id: ID });
  try {
    assert.match(run(file).out, /^apps\s+true\s+\(default\)$/m);
    assert.match(run(file).out, /^trash\s+true\s+\(default\)$/m);
    assert.equal(run(file, "trash", "off", "apps=false").code, 0);
    assert.deepEqual(mine(file), { id: ID, trash: false, apps: false });
    assert.equal(run(file, "trash", "maybe").code, 1);
    run(file, "reset", "trash");
    assert.deepEqual(mine(file), { id: ID, apps: false });
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test("its settings are DockConfig's: the keys plus pins are the view's keys, the enums are the config's", () => {
  const src = fs.readFileSync(bin, "utf8");
  const keys = [...src.matchAll(/^  (\w+): \{ kind:/gm)].map((m) => m[1]);
  assert.deepEqual([...keys, "pins"].sort(), Object.keys(C.effectiveView({})).sort());
  const enums = Object.fromEntries([...src.matchAll(/^  (\w+): \{ kind: "enum", values: (\[[^\]]*\])/gm)].map((m) => [m[1], JSON.parse(m[2])]));
  assert.deepEqual(Object.keys(enums).sort(), ["colorScheme", "displays", "position"]);
  assert.deepEqual(enums.colorScheme, C.SCHEMES);
  assert.deepEqual(enums.displays, C.DISPLAYS);
  assert.deepEqual(enums.position, P.POSITIONS);
});
