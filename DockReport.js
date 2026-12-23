// What `omarchy-shell io.github.bmaltais.startdock layout` prints (the devkit's `dev layout`): where the shelf, the tiles and the separators are
// in the screen's pixels, and the recents and pins. The dock is laid out in its frame (DockPosition.js); the report turns every box onto the
// screen, so a tool clicks what it reads whatever the position. No Quickshell or QML imports.

.import "DockPosition.js" as DockPosition

function layout(input) {
  var pos = input.position || DockPosition.DEFAULT_POSITION;
  var W = input.screen.width;
  var H = input.screen.height;
  var onScreen = function (rect) {
    var r = DockPosition.rectToScreen(pos, W, H, rect);
    return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
  };
  var tiles = [];
  var seps = [];
  for (var i = 0; i < input.items.length; i++) {
    var item = input.items[i];
    if (item.kind === "sep") {
      var mid = DockPosition.toScreen(pos, W, H, input.lay.centers[i], input.shelf.y + input.shelf.height / 2);
      seps.push({ key: item.key, x: Math.round(mid.x), y: Math.round(mid.y) });
      continue;
    }
    var scale = input.lay.scales[i];
    var side = input.size * scale;
    var box = onScreen({ x: input.lay.centers[i] - side / 2, y: input.tileTop + input.size - side, width: side, height: side });
    tiles.push({
      key: item.key, label: item.label, section: item.section, running: item.running, dimmed: item.dimmed, bouncing: !!input.bounces[item.key],
      system: item.system || "", full: !!item.full, x: box.x, y: box.y, width: box.width, height: box.height, scale: scale,
    });
  }
  return { position: pos, screen: input.screen, look: input.look, engage: input.engage, shelf: onScreen(input.shelf), tiles: tiles, separators: seps,
    recents: input.recents, pins: input.pins };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { layout: layout };
}
