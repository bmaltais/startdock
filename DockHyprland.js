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
var FOCUS = "addr=\"$1\"; " + NO_WARPS
  + "hidden=$(hyprctl -j clients | jq -r --arg a \"$addr\" '.[] | select(.address == $a) | .workspace.name'); "
  + "case \"$hidden\" in special:*) ws=$(hyprctl -j monitors | jq -r 'first(.[] | select(.focused) | .activeWorkspace.id) // empty'); "
  + "[ \"${ws:-0}\" -ge 1 ] 2>/dev/null && hyprctl dispatch \"hl.dsp.window.move({ workspace = \\\"$ws\\\", window = \\\"address:$addr\\\" })\" >/dev/null ;; esac; "
  + "hyprctl -j clients | jq -e --arg a \"$addr\" '.[] | select(.address == $a and .floating)' >/dev/null "
  + "&& hyprctl dispatch \"hl.dsp.window.alter_zorder({ mode = \\\"top\\\", window = \\\"address:$addr\\\" })\" >/dev/null; "
  + "hyprctl dispatch \"hl.dsp.focus({ window = \\\"address:$addr\\\" })\" >/dev/null; " + WARPS_BACK;

function focusWindow(address) {
  var normalized = normalizedAddress(address);
  return normalized ? ["bash", "-lc", FOCUS, "bash", normalized] : null;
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
  module.exports = { normalizedAddress: normalizedAddress, focusWindow: focusWindow, launchApp: launchApp, FOCUS: FOCUS };
}
