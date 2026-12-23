// The recent apps (docs/SPEC.md "Recents"): up to three apps that were used lately, are not pinned and are not running, shown after
// the running apps behind their own separator. No Quickshell or QML imports. A list holds desktop ids, newest first.

var MAX = 3;

// The list after noting `id` as just used: first, once, and no more than MAX long.
function note(list, id) {
  if (typeof id !== "string" || id === "") return list.slice();
  return [id].concat(list.filter(function (x) { return x !== id; })).slice(0, MAX);
}

// The list without what is pinned, and without what is no longer installed. `installed(id)` says whether an app exists (null: not known
// yet, as while the desktop entries are still loading: nothing is dropped for being missing).
function prune(list, pinned, installed) {
  var held = {};
  for (var i = 0; i < pinned.length; i++) held[pinned[i]] = true;
  return list.filter(function (id) { return !held[id] && (!installed || !!installed(id)); });
}

// One refresh: `noted` are the apps seen running for the first time, oldest first (so the newest ends up first). A list taken from a
// file that is not what it should be (not an array of ids) is read as empty.
function update(list, input) {
  var next = clean(list);
  var noted = input.noted || [];
  for (var i = 0; i < noted.length; i++) next = note(next, noted[i]);
  return prune(next, input.pinned || [], input.installed || null);
}

function clean(list) {
  var out = [];
  if (!Array.isArray(list)) return out;
  for (var i = 0; i < list.length; i++) {
    if (typeof list[i] === "string" && /^[A-Za-z0-9][A-Za-z0-9._+-]{0,127}$/.test(list[i]) && out.indexOf(list[i]) < 0) out.push(list[i]);
  }
  return out.slice(0, MAX);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { MAX: MAX, note: note, prune: prune, update: update, clean: clean };
}
