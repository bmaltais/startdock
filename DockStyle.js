// The look of the shelf (docs/SPEC.md "Look"). No Quickshell or QML imports, so the same file loads as a JS import inside the shell and
// via `require` under Node. Colours are [r, g, b, a] with r, g, b in 0..255 and a in 0..1; the QML turns one into a colour. They are
// measured from the real macOS 26 Dock (docs/FIDELITY.md), the one place a colour is written: nothing else in the plugin has a colour literal.

// The geometry, as ratios of the tile size T (DockGeometry.js turns them into pixels), except `dot` (a size in px, constant in the real Dock).
// Measured from the real macOS 26 Dock (docs/FIDELITY.md, "Measured against the reference").
var GEOM = {
  padTop: 0.33,       // the shelf's rim to the tile's top
  padBottom: 0.37,    // the tile's bottom to the shelf's rim (the running dot lives here)
  padSide: 0.34,      // the shelf's rim to the first and the last tile
  gap: 0.34,          // between tiles
  edge: 0.10,         // the shelf's bottom to the screen's bottom
  radius: 0.55,       // the shelf's corner radius
  cornerN: 3,         // the corner's superellipse exponent (the curve is continuous, not a circle's arc)
  cornerReach: 1.4,   // the corner's superellipse square, in radii
  sepSlot: 0.36,      // the separator's slot between two gaps (tile to line is 0.52 T)
  sepLength: 1.30,
  sepWidth: 1,        // px
  dot: 4,             // px
  dotCentre: 0.14,    // the dot's centre above the shelf's bottom
  iconRadius: 0.225,  // the icon's corner radius (a plate's too)
  plateInset: 0.15,   // a plated icon's margin inside the plate
  rim: 1,             // px
  band: 0.07,         // the soft light band inside the rim, as a ratio of T
  shadowBlur: 0.45,   // MultiEffect, 0..1
  shadowOffset: 0.03, // of T, down
  // The hover label (the 9to5Mac beta capture: docs/FIDELITY.md)
  chipHeight: 0.50,
  chipRadius: 0.20,
  chipPadX: 0.26,
  chipFont: 0.27,
  chipFontMin: 11,
  caretWidth: 0.26,
  caretHeight: 0.12,
  chipGap: 0.16,      // the caret's tip above the shelf's top (or the magnified tile's top, when that is higher)
};

// The Apps and the Trash tiles are drawn, in the real Dock's look (docs/FIDELITY.md "Apps and Trash": colours and proportions read off the
// macOS 26 captures by eye, so estimates), the same in both looks. Lengths are ratios of the tile size T, colours [r, g, b, a].
var GLYPH = {
  // Apps: a white squircle, a grey search pill on top, a 3 x 2 grid of small rounded squares.
  appsTop: [255, 255, 255, 1],
  appsBottom: [224, 227, 234, 1],
  appsEdge: [255, 255, 255, 0.7],
  pill: [190, 193, 202, 1],
  pillGlass: [132, 136, 146, 1],
  pillX: 0.16, pillY: 0.19, pillHeight: 0.17,
  cell: 0.15, cellGap: 0.08, cellRadius: 0.045, gridY: 0.45,
  cells: [[247, 160, 84, 1], [242, 92, 172, 1], [64, 204, 156, 1], [192, 142, 250, 1], [112, 186, 250, 1], [160, 162, 168, 1]],
  // Trash: a translucent frosted bin, wider at the top, with a rim; what is in it shows over the rim.
  binTop: [255, 255, 255, 0.82],
  binBottom: [232, 235, 240, 0.52],
  binEdge: [255, 255, 255, 0.95],
  binInside: [92, 98, 110, 0.55],
  binShade: [150, 156, 168, 0.28],
  binLeftTop: 0.11, binRightTop: 0.89, binLeftBottom: 0.19, binRightBottom: 0.81, binTopY: 0.26, binBottomY: 0.95, binCorner: 0.08,
  rimHeight: 0.10,
  junk: [[10, 132, 255, 1], [255, 159, 10, 1], [255, 55, 95, 1], [48, 209, 88, 1]],
};

// Which icons sit on a plate (DockPlate.js). The icon is drawn into a `probe` x `probe` canvas; a cell is opaque from `level` (0..255) of alpha.
// It conforms when its opaque box is square (to `squareTolerance`), has clear corners, spans at least `minSpan` of the tile and has at least `minIou` of
// a rounded square's shape; a conforming icon is scaled up to fill the tile, at most `maxFit` times.
var PLATE = { probe: 32, level: 128, squareTolerance: 0.06, minSpan: 0.7, minIou: 0.92, maxFit: 1.35 };

// The shelf is glass: a thin white fill over Hyprland's blur, a rim, a faint shadow. `tint` is the fill; `rimTop` and `rimBottom` the
// rim's ends (the bottom is brighter); `band` a soft light just inside the rim. The macOS 26 Dock is light-tinted glass in the dark look too.
var DARK = {
  tint: [255, 255, 255, 0.15],
  rimTop: [255, 255, 255, 0.22],
  rimBottom: [255, 255, 255, 0.38],
  band: [255, 255, 255, 0.10],
  shadow: [0, 0, 0, 0.12],
  iconShadow: [0, 0, 0, 0.3],
  dot: [218, 218, 218, 1],
  line: [255, 255, 255, 0.30],
  chip: [62, 64, 70, 0.62],
  chipText: [255, 255, 255, 1],
  chipEdge: [255, 255, 255, 0.28],
  plateTop: [141, 141, 141, 1],
  plateBottom: [128, 128, 128, 1],
  plateEdge: [255, 255, 255, 0.25],
  letterTop: [141, 147, 166, 1],
  letterBottom: [86, 91, 108, 1],
  menuTint: [40, 40, 46, 0.72],
  menuHairline: [0, 0, 0, 0.5],
  menuEdge: [255, 255, 255, 0.16],
  menuText: [255, 255, 255, 0.96],
  menuTextDim: [255, 255, 255, 0.5],
  menuSep: [255, 255, 255, 0.14],
  menuShadow: [0, 0, 0, 0.3],
  menuOnAccent: [255, 255, 255, 1],
  menuDanger: [255, 69, 58, 1],
  hint: [62, 64, 70, 0.62],
  hintText: [255, 255, 255, 1],
};

var LIGHT = {
  tint: [255, 255, 255, 0.13],
  rimTop: [255, 255, 255, 0.22],
  rimBottom: [255, 255, 255, 0.38],
  band: [255, 255, 255, 0.10],
  shadow: [0, 0, 0, 0.10],
  iconShadow: [0, 0, 0, 0.18],
  dot: [8, 8, 8, 1],
  line: [0, 0, 0, 0.45],
  chip: [255, 255, 255, 0.66],
  chipText: [28, 32, 31, 1],
  chipEdge: [255, 255, 255, 0.8],
  plateTop: [141, 141, 141, 1],
  plateBottom: [128, 128, 128, 1],
  plateEdge: [255, 255, 255, 0.25],
  letterTop: [141, 147, 166, 1],
  letterBottom: [86, 91, 108, 1],
  menuTint: [255, 255, 255, 0.7],
  menuHairline: [0, 0, 0, 0.18],
  menuEdge: [255, 255, 255, 0.9],
  menuText: [0, 0, 0, 0.88],
  menuTextDim: [0, 0, 0, 0.45],
  menuSep: [0, 0, 0, 0.12],
  menuShadow: [0, 0, 0, 0.22],
  menuOnAccent: [255, 255, 255, 1],
  menuDanger: [255, 69, 58, 1],
  hint: [255, 255, 255, 0.66],
  hintText: [28, 32, 31, 1],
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
  shadowBlur: 0.8,    // large and soft: the shadow is a faint wash, not a band (macOS: blur about 0.25 of the panel's width, black 0.2 to 0.3)
  shadowOffset: 4,
  submenuOverlap: 3,
  namespace: "omarchy-startdock-menu",
};

// The Apps panel (docs/SPEC.md "Apps panel", docs/FIDELITY.md "Apps panel"): a floating panel of the menu's glass (the `menu*` tokens), centred on the
// screen, with the search field in a pill of its own above it (macOS 27's Apps view). Every length but the ratios below is a multiple of the icon's
// side S, so a share of the panel's width W = panelRatio S; they were measured on captures of macOS 27 (docs/FIDELITY.md, 2026-12-23, owner's third-party
// captures: 353 px wide panel, S = 27 px) and DockApps.layout turns them into pixels. `iconRatio` is the icon's share of the screen's width (`appsScale`
// multiplies it), kept between `minIcon` and `maxIcon` px; the search area (pill, header, chips) is the same S times `appsSearchScale`, so it follows the
// panel's width; `heightShare` is the most of the screen's height the pill and panel take.
var GRID = {
  columns: 7,
  iconRatio: 0.0235,   // about 45 px at 1920 (the `appsScale` setting multiplies it, DockApps.layout)
  minIcon: 24,
  maxIcon: 64,
  heightShare: 0.9,
  panelRatio: 13.2,   // the panel's width: 7 columns of 1.76 S (M, 47.3 px of S = 27) and a pad each side; 27's panel is 7.6% icon per W
  panelHeight: 8,     // 215 px of 353 (M, 6.png: H/W 0.61), less when the screen is short or the list is
  radius: 0.49,       // 3.7% of W (M: about 14 px of 353 in 6.png, 3.3% in 5.png), not the earlier 0.85 S (5.7%)
  pad: 0.44,          // the panel's side to its content (the scrollbar sits in the right one)
  pillWidth: 8.2,     // 62% of W (M, 6.png: 219 of 353)
  pillHeight: 1.27,   // 9.6% of W (M: 34 of 353)
  pillGap: 0.22,      // the pill's bottom to the panel's top (M: 6 px)
  fieldFont: 0.37,    // 2.8% of W; the text is smaller than S alone gives (owner, 2026-12-23): 2.8% / 1.7% / 1.7% of W
  minFieldFont: 14,
  glyph: 0.5,
  chipTop: 0.25,      // the panel's top to the chips
  chipHeight: 0.43,   // 3.1% of W
  chipFont: 0.23,     // 1.75% of W (M: 5.png text is 0.244 of its icon)
  minFont: 12,        // the least a chip's or a label's text is, whatever the screen
  chipPad: 0.15,      // a chip's side to its text (M: 0.13 in 6.png, 0.144 in 5.png)
  chipGap: 0.2,
  chipRadius: 0.3,    // of a chip's height: a rounded rectangle, not a capsule (M, 5.png: 14 of 49 px)
  gridTop: 0.5,       // the chips' bottom to the first row of icons (M: 14 px)
  labelFont: 0.225,   // 1.7% of W
  labelTop: 0.08,     // the icon's bottom to its label's box
  labelHeight: 0.3,
  rowGap: 0.23,       // the label's box to the next row's icon: rows 1.61 S apart (M: 43.5 px)
  leadBottom: 0.15,   // the first row's (the dock's apps) label box to the hairline under it
  restTop: 0.3,       // that hairline to the first row of every app
  bottom: 0.4,        // the last label's box to the panel's bottom
  barWidth: 0.13,     // the scrollbar: 3.5 px of 353 (M, 6.png), 1% of W
  barInset: 0.06,     // its gap to the panel's right edge (1.5 px)
  barOpacity: 0.6,
  outline: 1.3,       // the selection's outline: a square around the icon (a multiple of it), and its corner
  outlineRadius: 0.12,
  shadowOffset: 0.2,  // the shadow's drop, of an icon's side (the panel's and the pill's); the blur and the colour are the menu's
  fadeMs: 160,
  openScale: 0.96,
  namespace: "omarchy-startdock-apps",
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

// Hyprland's blur of what is behind the shelf, for the layer surface (docs/SPEC.md "Blur"). The fill's alpha is 0.13 at the least and the
// shadow's at most 0.12 (fading), so pixels under 0.06 (the shadow's tail, the antialiased corners) are left sharp and the blur follows the shelf.
var NAMESPACE = "omarchy-startdock";
var EDGE_NAMESPACE = "omarchy-startdock-edge";   // the edge strips (DockEdge.qml): input only, nothing drawn
var GRID_GLASS_RULE_NAME = "startdock-apps-glass";
var GLASS_RULE_NAME = "startdock-glass";
var MENU_GLASS_RULE_NAME = "startdock-menu-glass";
var BLUR_IGNORE_ALPHA = 0.06;
// The menu's and the Apps panel's surfaces carry a shadow of up to 0.3 around a panel of at least 0.7: under this the pixels are not blurred, so the
// shadow stays a shadow. At 0.06 Hyprland blurred the backdrop wherever the shadow passed it, a smeared band with a hard outer edge.
var MENU_BLUR_IGNORE_ALPHA = 0.5;

// The argv that adds the layer rules: one for the shelf's surface and one each, with their own name and namespace, for the menu's and the Apps panel's. Named, so
// running it again replaces them; a `hyprctl reload` drops them, so it is run again then. (The menu's tint is at least 0.7 opaque.)
function glassRule() {
  function rule(name, namespace, ignoreAlpha) {
    return "hl.layer_rule({ name = \"" + name + "\", match = { namespace = \"^" + namespace + "$\" }, blur = true, ignore_alpha = "
      + ignoreAlpha + ", no_anim = true, animation = \"none\" })";
  }
  return ["hyprctl", "eval", rule(GLASS_RULE_NAME, NAMESPACE, BLUR_IGNORE_ALPHA) + "\n" + rule(MENU_GLASS_RULE_NAME, MENU.namespace, MENU_BLUR_IGNORE_ALPHA) + "\n"
    + rule(GRID_GLASS_RULE_NAME, GRID.namespace, MENU_BLUR_IGNORE_ALPHA)];
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    GEOM: GEOM, GLYPH: GLYPH, PLATE: PLATE, DARK: DARK, LIGHT: LIGHT, MENU: MENU, GRID: GRID, DRAG: DRAG, luminance: luminance, lookFor: lookFor, tokens: tokens,
    NAMESPACE: NAMESPACE, EDGE_NAMESPACE: EDGE_NAMESPACE, GLASS_RULE_NAME: GLASS_RULE_NAME, GRID_GLASS_RULE_NAME: GRID_GLASS_RULE_NAME, MENU_GLASS_RULE_NAME: MENU_GLASS_RULE_NAME, BLUR_IGNORE_ALPHA: BLUR_IGNORE_ALPHA, MENU_BLUR_IGNORE_ALPHA: MENU_BLUR_IGNORE_ALPHA, glassRule: glassRule,
  };
}
