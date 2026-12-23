const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const H = require("../DockHyprland.js");

test("normalizedAddress adds 0x to bare hex and refuses anything else", () => {
  assert.equal(H.normalizedAddress("56538020a4f0"), "0x56538020a4f0");
  assert.equal(H.normalizedAddress("0x56538020a4f0"), "0x56538020a4f0");
  for (const bad of ["", "0x", "x; rm -rf /", "12 34", null, undefined, 5]) assert.equal(H.normalizedAddress(bad), null, String(bad));
});

test("focusWindow passes the address as an argument and its script parses", () => {
  const argv = H.focusWindow("abc123");
  assert.deepEqual(argv.slice(0, 2), ["bash", "-c"]);
  assert.equal(argv[4], "0xabc123");
  assert.ok(!argv[2].includes("abc123"));
  assert.equal(spawnSync("bash", ["-n"], { input: argv[2] }).status, 0);
  assert.equal(H.focusWindow("nope; ls"), null);
});

test("launchApp is an argv through Omarchy's launcher, and a terminal app goes through the TUI launcher", () => {
  assert.deepEqual(H.launchApp({ id: "org.gnome.Nautilus" }), ["omarchy-launch-app", "--", "gtk-launch", "--", "org.gnome.Nautilus.desktop"]);
  assert.deepEqual(H.launchApp({ id: "nvim", runInTerminal: true, command: ["nvim", "%F"] }), ["omarchy-launch-tui", "nvim"]);
  assert.deepEqual(H.launchApp({ id: "x", runInTerminal: true, command: [] }), ["omarchy-launch-app", "--", "gtk-launch", "--", "x.desktop"]);
});

test("launchApp refuses an id that is not a plain desktop id", () => {
  for (const id of ["", "a b", "$(x)", "-rf", "../x", "a;b", null, 4]) assert.equal(H.launchApp({ id }), null, String(id));
  assert.equal(H.launchApp(null), null);
});

test("quit, hide and show take addresses as arguments, refuse a bad one anywhere in the list, and their scripts parse", () => {
  for (const make of [H.quitWindows, H.hideWindows, H.focusWindows]) {
    const argv = make(["abc1", "0xdef2"]);
    assert.deepEqual(argv.slice(0, 2), ["bash", "-c"]);
    assert.deepEqual(argv.slice(4), ["0xabc1", "0xdef2"]);
    assert.ok(!argv[2].includes("abc1") && !argv[2].includes("def2"));
    assert.equal(spawnSync("bash", ["-n"], { input: argv[2] }).status, 0);
    assert.equal(make(["abc1", "x; rm -rf ~"]), null);
    assert.equal(make([]), null);
    assert.equal(make("abc1"), null);
  }
});

test("quit asks each window to close (hyprland's close), never a kill", () => {
  assert.match(H.QUIT, /hl\.dsp\.window\.close/);
  assert.doesNotMatch(H.QUIT + H.HIDE, /kill/);
});

test("hide moves each window to Omarchy's minimized workspace, tagged with where it came from, without following it", () => {
  assert.match(H.HIDE, /special:minimized/);
  assert.match(H.HIDE, /omarchy-minimized-from-/);
  assert.match(H.HIDE, /follow = false/);
});

test("hide takes off an older minimised-from tag before it adds its own, and no action starts a login shell", () => {
  assert.match(H.HIDE, /"-\$tag/);
  for (const argv of [H.focusWindows(["abc"]), H.quitWindows(["abc"]), H.hideWindows(["abc"])]) assert.deepEqual(argv.slice(0, 2), ["bash", "-c"]);
});
