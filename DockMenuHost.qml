// The right-click menu's state (docs/SPEC.md "Menu"): which tile and which screen, and when it closes: when its tile's windows change or its
// screen goes away. Service.qml holds the surface (a PanelWindow the size of one screen, on `screen`, above the windows, with the keyboard
// while open) and this fills it; DockMenuView.qml is the drawing.
import QtQuick
import Quickshell
import "DockMenu.js" as DockMenu
import "DockPosition.js" as DockPosition
import "DockScreens.js" as DockScreens
import "DockStyle.js" as DockStyle

Item {
  id: host

  // The tiles (DockState.qml), the look, and the theme's accent.
  property var tiles: null
  property var tokens: DockStyle.tokens("dark")
  property color accent: "#0a6cff"

  // The menu is open; the tile it was opened for, the windows that tile had then, and the screen it is on (null: none yet).
  readonly property bool shown: view.shown
  property var tile: null
  property string windowSet: ""
  property var openedOn: null

  // A row was chosen: the action (DockMenu.js) and the tile it is for.
  signal chosen(var action, var tile)

  // The screen the surface is on: where the menu was opened, else the first (null when there is none).
  readonly property var screen: host.openedOn ?? (Quickshell.screens.length > 0 ? Quickshell.screens[0] : null)

  // The menu as `layout` reports it: whether it is open, on which screen, and the label of the row the keyboard or pointer is on ("" for none), so
  // a script can refuse to press Return unless it is on the row it means.
  function report() {
    const row = host.shown ? view.rows[view.current] : null
    return { shown: host.shown, screen: host.shown && host.openedOn ? host.openedOn.name : "", selected: row ? String(row.label ?? "") : "" }
  }

  // Opened from the dock `panel` (its screen, position and row) on the tile at `index`, tiles of `size` px.
  function openFor(panel, index, size) {
    const item = host.tiles.items[index]
    if (!item || item.kind === "sep") return
    const rows = DockMenu.rows(item, host.tiles.isHidden)
    if (rows.length === 0) return
    host.openedOn = panel.screen
    host.tile = item
    host.windowSet = DockMenu.windowSet(item)
    // The tile as it is on the screen (magnified, in the screen's pixels): the dock's rows and columns are in its frame (DockPosition.js).
    const side = size * (panel.lay.scales[index] ?? 1)
    const box = DockPosition.rectToScreen(panel.position, panel.width, panel.height,
      { x: panel.lay.centers[index] - side / 2, y: panel.tileTop + size - side, width: side, height: side })
    view.open(rows, panel.position, box)
  }

  // The tiles changed: close when this tile's windows are not the ones the menu was opened for (or the tile has gone).
  function checkTiles() {
    if (!view.shown || !host.tile) return
    const now = host.tiles.byKey[host.tile.key]
    if (!now || DockMenu.windowSet(now) !== host.windowSet) view.close()
  }

  // A screen went (or came): the menu closes when its own is no longer there. When the screen goes, openedOn goes null at once, so
  // both handlers say the same thing; DockScreens.has is the rule (a null screen is none).
  function checkScreen() {
    if (!view.shown) return
    const names = []
    for (let i = 0; i < Quickshell.screens.length; i++) names.push(Quickshell.screens[i].name)
    if (!DockScreens.menuStays(names, host.openedOn ? host.openedOn.name : "")) view.close()
  }

  onOpenedOnChanged: host.checkScreen()

  Connections {
    target: Quickshell
    function onScreensChanged() { host.checkScreen() }
  }

  DockMenuView {
    id: view
    anchors.fill: parent
    tokens: host.tokens
    accent: host.accent
    onChosen: function (action) { host.chosen(action, host.tile) }
  }
}
