// The commands the dock runs (docs/SPEC.md "Input"). No Quickshell or QML imports, so the same file loads as a JS import inside the
// shell and via `require` under Node, where the tests check the text and run `bash -n` over every script.
//
// Every function returns an argv to run, or null for an id it cannot use. A window's address and an app's id are passed as
// arguments, never spliced into a script, and nothing the user types is ever a shell string.

// HyprlandToplevel.address comes back as bare hex, unlike hyprctl's "0x"-prefixed ones: normalise before a dispatch's "address:0x..".
function normalizedAddress(address) {
  if (typeof address !== "string") return null;
  var hex = address.indexOf("0x") === 0 ? address.slice(2) : address;
  return /^[0-9a-fA-F]+$/.test(hex) ? "0x" + hex : null;
}

// Focusing can warp the pointer: toggle cursor:no_warps around the dispatch and put the old value back.
var NO_WARPS = "orig=false; hyprctl -j getoption cursor:no_warps | grep -q '\"bool\": true' && orig=true; "
  + "hyprctl eval 'hl.config({ cursor = { no_warps = true } })' >/dev/null; ";
var WARPS_BACK = "hyprctl eval \"hl.config({ cursor = { no_warps = $orig } })\" >/dev/null";

// Bring a window back from a special workspace (minimised, scratchpad) to the workspace the focused monitor shows, raise it if it floats
// (focus alone does not raise a floating window), and focus it. The pointer stays where it is.
var FOCUS = NO_WARPS + "for addr in \"$@\"; do "
  + "hidden=$(hyprctl -j clients | jq -r --arg a \"$addr\" '.[] | select(.address == $a) | .workspace.name'); "
  + "case \"$hidden\" in special:*) ws=$(hyprctl -j monitors | jq -r 'first(.[] | select(.focused) | .activeWorkspace.id) // empty'); "
  + "[ \"${ws:-0}\" -ge 1 ] 2>/dev/null && hyprctl dispatch \"hl.dsp.window.move({ workspace = \\\"$ws\\\", window = \\\"address:$addr\\\" })\" >/dev/null ;; esac; "
  + "hyprctl -j clients | jq -e --arg a \"$addr\" '.[] | select(.address == $a and .floating)' >/dev/null "
  + "&& hyprctl dispatch \"hl.dsp.window.alter_zorder({ mode = \\\"top\\\", window = \\\"address:$addr\\\" })\" >/dev/null; "
  + "hyprctl dispatch \"hl.dsp.focus({ window = \\\"address:$addr\\\" })\" >/dev/null; done; " + WARPS_BACK;

function focusWindow(address) {
  return focusWindows([address]);
}

// Every address must be a window's, or nothing runs. With several, the last is left in front. The same script brings back a window
// that was hidden.
function normalizedAll(list) {
  if (!Array.isArray(list) || list.length === 0) return null;
  var out = [];
  for (var i = 0; i < list.length; i++) {
    var one = normalizedAddress(list[i]);
    if (!one) return null;
    out.push(one);
  }
  return out;
}

function focusWindows(list) {
  var all = normalizedAll(list);
  return all ? ["bash", "-c", FOCUS, "bash"].concat(all) : null;
}

// Quit: close each window with Hyprland's own close (the app is asked to, as the window's close button does; never killed).
var QUIT = "for addr in \"$@\"; do hyprctl dispatch \"hl.dsp.window.close({ window = \\\"address:$addr\\\" })\" >/dev/null; done";

function quitWindows(list) {
  var all = normalizedAll(list);
  return all ? ["bash", "-c", QUIT, "bash"].concat(all) : null;
}

// Hide: what Omarchy's own `omarchy-hyprland-window-minimize` does for a window (tag where it came from, move it to the special workspace
// "minimized", without following it), for each, then the focus goes back to the workspace the user was on. Omarchy's script is not
// called: it does nothing when its own dock is turned off, which is the case when StartDock is the dock.
var HIDE = "ws=$(hyprctl -j activeworkspace | jq -r '.id // empty'); clients=$(hyprctl -j clients); "
  + "for addr in \"$@\"; do "
  + "from=$(jq -r --arg a \"$addr\" 'first(.[] | select(.address == $a) | .workspace.id) // empty' <<<\"$clients\"); "
  + "case \"$from\" in ''|*[!0-9]*) continue ;; esac; "
  // An older tag (from an earlier minimise of this window) would leave two, and a restore would not know which workspace to go back to.
  + "for tag in $(jq -r --arg a \"$addr\" '.[] | select(.address == $a) | (.tags // [])[]' <<<\"$clients\"); do "
  + "case \"$tag\" in omarchy-minimized-from-\"$from\") ;; omarchy-minimized-from-*[0-9]) "
  + "hyprctl dispatch \"hl.dsp.window.tag({ tag = \\\"-$tag\\\", window = \\\"address:$addr\\\" })\" >/dev/null ;; esac; done; "
  + "hyprctl dispatch \"hl.dsp.window.tag({ tag = \\\"+omarchy-minimized-from-$from\\\", window = \\\"address:$addr\\\" })\" >/dev/null; "
  + "hyprctl dispatch \"hl.dsp.window.move({ workspace = \\\"special:minimized\\\", follow = false, window = \\\"address:$addr\\\" })\" >/dev/null; "
  + "done; " + NO_WARPS
  + "case \"$ws\" in ''|*[!0-9]*) ;; *) hyprctl dispatch \"hl.dsp.focus({ workspace = \\\"$ws\\\" })\" >/dev/null ;; esac; " + WARPS_BACK;

function hideWindows(list) {
  var all = normalizedAll(list);
  return all ? ["bash", "-c", HIDE, "bash"].concat(all) : null;
}

// Launching an app goes through Omarchy's launcher, as Omarchy's own app grid does: a terminal app through omarchy-launch-tui (it names
// the terminal window after the command), anything else through omarchy-launch-app, which starts it in its own systemd scope.
// `app` is a desktop entry `{ id, runInTerminal, command }`; the argv words of `command` are the entry's, field codes (%u) left out.
function launchApp(app) {
  if (!app || typeof app.id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._+-]{0,127}$/.test(app.id)) return null;
  if (app.runInTerminal) {
    var words = [];
    var source = app.command || [];
    for (var i = 0; i < source.length; i++) {
      var word = String(source[i]);
      if (!/^%[a-zA-Z]$/.test(word)) words.push(word);
    }
    if (words.length > 0) return ["omarchy-launch-tui"].concat(words);
  }
  return ["omarchy-launch-app", "--", "gtk-launch", "--", app.id + ".desktop"];
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { normalizedAddress: normalizedAddress, focusWindow: focusWindow, focusWindows: focusWindows, quitWindows: quitWindows, hideWindows: hideWindows, QUIT: QUIT, HIDE: HIDE, launchApp: launchApp, FOCUS: FOCUS };
}
