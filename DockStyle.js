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
  menuTint: [40, 40, 46, 0.72],
  menuHairline: [0, 0, 0, 0.5],
  menuEdge: [255, 255, 255, 0.16],
  menuText: [255, 255, 255, 0.96],
  menuTextDim: [255, 255, 255, 0.5],
  menuSep: [255, 255, 255, 0.14],
  menuShadow: [0, 0, 0, 0.5],
  menuOnAccent: [255, 255, 255, 1],
  hint: [38, 38, 44, 0.9],
  hintText: [255, 255, 255, 1],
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
  menuTint: [255, 255, 255, 0.7],
  menuHairline: [0, 0, 0, 0.18],
  menuEdge: [255, 255, 255, 0.9],
  menuText: [0, 0, 0, 0.88],
  menuTextDim: [0, 0, 0, 0.45],
  menuSep: [0, 0, 0, 0.12],
  menuShadow: [0, 0, 0, 0.3],
  menuOnAccent: [255, 255, 255, 1],
  hint: [38, 38, 44, 0.9],
  hintText: [255, 255, 255, 1],
};

// The menu's measures, in px (docs/FIDELITY.md "Menu"): every number of its look is here so it can be tuned in one place. The menu is a
// panel of the same glass as the shelf: a tint over Hyprland's blur, a 1 px rim, a shadow.
var MENU = {
  radius: 13,         // macOS 26's system menu, 13 to 14 pt by its curve (docs/FIDELITY.md)
  rim: 1,
  fontPx: 13,
  rowHeight: 24,      // the system menu's 24 pt rows
  headerHeight: 24,
  inset: 5,           // the panel's padding, all round
  rowInset: 5,        // the hover highlight's distance from the panel's sides
  rowRadius: 5,
  textInset: 14,      // from the highlight's side to the text
  markWidth: 16,      // the room for a check or a diamond, before a window's title
  sepHeight: 11,
  minWidth: 160,
  maxWidth: 360,
  gap: 10,            // between the tile's top and the panel
  margin: 8,          // the closest the panel gets to the screen's edge
  shadowBlur: 0.8,
  shadowOffset: 8,
  submenuOverlap: 3,
  namespace: "omarchy-startdock-menu",
};

// Dragging a tile: how the others slide, how the drop settles, the hint chip over a tile taken off the dock, the poof that stands in for
// the real Dock's cloud.
var DRAG = { slideMs: 200, overshoot: 0.8, settleMs: 200, poofMs: 250, poofScale: 1.3, hintGap: 10 };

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
var MENU_GLASS_RULE_NAME = "startdock-menu-glass";
var BLUR_IGNORE_ALPHA = 0.35;

// The argv that adds the layer rules: one for the shelf's surface and one, with its own name and namespace, for the menu's. Named, so
// running it again replaces them; a `hyprctl reload` drops them, so it is run again then. (The menu's tint is at least 0.72 opaque.)
function glassRule() {
  function rule(name, namespace) {
    return "hl.layer_rule({ name = \"" + name + "\", match = { namespace = \"^" + namespace + "$\" }, blur = true, ignore_alpha = "
      + BLUR_IGNORE_ALPHA + ", no_anim = true, animation = \"none\" })";
  }
  return ["bash", "-lc", "hyprctl eval '" + rule(GLASS_RULE_NAME, NAMESPACE) + "\n" + rule(MENU_GLASS_RULE_NAME, MENU.namespace) + "' >/dev/null"];
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    DARK: DARK, LIGHT: LIGHT, MENU: MENU, DRAG: DRAG, luminance: luminance, lookFor: lookFor, tokens: tokens,
    NAMESPACE: NAMESPACE, GLASS_RULE_NAME: GLASS_RULE_NAME, MENU_GLASS_RULE_NAME: MENU_GLASS_RULE_NAME, BLUR_IGNORE_ALPHA: BLUR_IGNORE_ALPHA, glassRule: glassRule,
  };
}
