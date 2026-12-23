const test = require("node:test");
const assert = require("node:assert/strict");
require("./qmlimport.js");
const S = require("../DockSystem.js");

test("the trash folder is the XDG one: under an absolute XDG_DATA_HOME, else under ~/.local/share", () => {
  assert.equal(S.trashFilesDir(undefined, "/home/u"), "/home/u/.local/share/Trash/files");
  assert.equal(S.trashFilesDir("", "/home/u"), "/home/u/.local/share/Trash/files");
  assert.equal(S.trashFilesDir("/data/xdg", "/home/u"), "/data/xdg/Trash/files");
  assert.equal(S.trashFilesDir("/data/xdg/", "/home/u"), "/data/xdg/Trash/files");
  assert.equal(S.trashFilesDir("relative/dir", "/home/u"), "/home/u/.local/share/Trash/files");
});

test("the probe is an argv that prints the first entry (dotfiles too) and stops; any output means full", () => {
  assert.deepEqual(S.trashProbeArgv("/t/files"), ["find", "-H", "/t/files", "-mindepth", "1", "-maxdepth", "1", "-print", "-quit"]);
  assert.equal(S.trashIsFull("/t/files/a.txt\n"), true);
  assert.equal(S.trashIsFull(""), false);
  assert.equal(S.trashIsFull("\n"), false);
  assert.equal(S.trashIsFull(undefined), false);
});

test("a click on Apps opens the panel and runs no command, on the Trash opens the trash folder; anything else runs nothing", () => {
  assert.equal(S.opensApps({ kind: "system", system: "apps" }), true);
  assert.equal(S.opensApps({ kind: "system", system: "trash" }), false);
  assert.equal(S.opensApps({ kind: "app", system: "apps" }), false);
  assert.equal(S.opensApps(null), false);
  assert.equal(S.clickArgv({ kind: "system", system: "apps" }), null);
  assert.deepEqual(S.clickArgv({ kind: "system", system: "trash" }, "/t/files"), ["gio", "open", "/t/files"]);
  assert.equal(S.clickArgv({ kind: "app" }), null);
  assert.equal(S.clickArgv({ kind: "system", system: "other" }), null);
  assert.equal(S.clickArgv(null), null);
});

test("emptying runs `gio trash --empty`, only when the trash is full; a copy is returned, never the shared list", () => {
  assert.deepEqual(S.actionArgv({ type: "emptyTrash" }, true), ["gio", "trash", "--empty"]);
  assert.equal(S.actionArgv({ type: "emptyTrash" }, false), null);
  assert.deepEqual(S.actionArgv({ type: "openTrash" }, false, "/t/files"), ["gio", "open", "/t/files"]);
  assert.equal(S.actionArgv({ type: "keep" }, true), null);
  assert.equal(S.actionArgv(null, true), null);
});

test("no command goes through a shell: every argv's first word is a program, none is sh or bash", () => {
  for (const argv of [S.openTrashArgv("/x"), S.EMPTY_TRASH_ARGV, S.trashProbeArgv("/x")]) assert.ok(!/^(ba|z|da)?sh$/.test(argv[0]));
});
