// The look of the shelf (docs/SPEC.md "Look"). No Quickshell or QML imports, so the same file loads as a JS import inside the shell and
// via `require` under Node. Colours are [r, g, b, a] with r, g, b in 0..255 and a in 0..1; the QML turns one into a colour. They are the
// tokens of the tmkos dock (docs/FIDELITY.md), the one place a colour is written: nothing else in the plugin has a colour literal.

var DARK = {
  tint: [34, 36, 46, 0.42],
  edge: [255, 255, 255, 0.2],
  highlight: [255, 255, 255, 0.22],
  shadow: [0, 0, 0, 0.45],
  dot: [255, 255, 255, 0.85],
  line: [255, 255, 255, 0.28],
  chip: [38, 38, 44, 0.88],
  chipText: [255, 255, 255, 1],
  chipEdge: [255, 255, 255, 0.18],
  letterTop: [141, 147, 166, 1],
  letterBottom: [86, 91, 108, 1],
};

var LIGHT = {
  tint: [255, 255, 255, 0.74],
  edge: [255, 255, 255, 0.88],
  highlight: [255, 255, 255, 0.96],
  shadow: [0, 0, 0, 0.16],
  dot: [40, 40, 46, 0.8],
  line: [0, 0, 0, 0.22],
  chip: [38, 38, 44, 0.88],
  chipText: [255, 255, 255, 1],
  chipEdge: [255, 255, 255, 0.18],
  letterTop: [141, 147, 166, 1],
  letterBottom: [86, 91, 108, 1],
};

// Relative luminance (0..1) of a colour given as 0..1 channels, the sRGB weights of WCAG.
function luminance(r, g, b) {
  function lin(c) { return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

// "light" or "dark": the `colorScheme` setting when it says one, else Omarchy's mode, read from the theme's background (a light
// theme has a light background; the shell has no other flag a plugin can read).
function lookFor(colorScheme, backgroundLuminance) {
  if (colorScheme === "light" || colorScheme === "dark") return colorScheme;
  return typeof backgroundLuminance === "number" && backgroundLuminance > 0.45 ? "light" : "dark";
}

function tokens(look) {
  return look === "light" ? LIGHT : DARK;
}

// Hyprland's blur of what is behind the shelf, for the layer surface (docs/SPEC.md "Blur"). The tint's alpha is 0.42 at the least,
// so pixels under 0.35 (the shadow's tail, the antialiased corners) are left sharp and the shelf's shape follows its alpha.
var NAMESPACE = "omarchy-startdock";
var GLASS_RULE_NAME = "startdock-glass";
var BLUR_IGNORE_ALPHA = 0.35;

// The argv that adds the layer rule. Named, so running it again replaces it; a `hyprctl reload` drops it, so it is run again then.
function glassRule() {
  return ["bash", "-lc", "hyprctl eval 'hl.layer_rule({ name = \"" + GLASS_RULE_NAME + "\", match = { namespace = \"^" + NAMESPACE
    + "$\" }, blur = true, ignore_alpha = " + BLUR_IGNORE_ALPHA + ", no_anim = true, animation = \"none\" })' >/dev/null"];
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    DARK: DARK, LIGHT: LIGHT, luminance: luminance, lookFor: lookFor, tokens: tokens,
    NAMESPACE: NAMESPACE, GLASS_RULE_NAME: GLASS_RULE_NAME, BLUR_IGNORE_ALPHA: BLUR_IGNORE_ALPHA, glassRule: glassRule,
  };
}
