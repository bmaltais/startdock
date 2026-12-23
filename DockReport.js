// What `omarchy-shell io.github.bmaltais.startdock layout` prints (the devkit's `dev layout`): where the shelf, the tiles and the separators are
// in the surface's pixels, and the recents and pins. No Quickshell or QML imports.

function layout(input) {
  var tiles = [];
  var seps = [];
  for (var i = 0; i < input.items.length; i++) {
    var item = input.items[i];
    if (item.kind === "sep") {
      seps.push({ key: item.key, x: Math.round(input.lay.centers[i]) });
      continue;
    }
    var scale = input.lay.scales[i];
    var side = input.size * scale;
    tiles.push({
      key: item.key, label: item.label, section: item.section, running: item.running, dimmed: item.dimmed, bouncing: !!input.bounces[item.key],
      x: Math.round(input.lay.centers[i] - side / 2), y: Math.round(input.tileTop + input.size - side),
      width: Math.round(side), height: Math.round(side), scale: scale,
    });
  }
  return { screen: input.screen, look: input.look, engage: input.engage, shelf: input.shelf, tiles: tiles, separators: seps, recents: input.recents, pins: input.pins };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { layout: layout };
}
