// The right-click menu's surface (docs/SPEC.md "Menu"): the size of one screen, the screen of the dock it was opened from, above the windows,
// the keyboard while open. DockMenuView.qml is its content. It closes when its tile's windows change or its screen goes away.
import QtQuick
import Quickshell
import Quickshell.Wayland
import "DockMenu.js" as DockMenu
import "DockStyle.js" as DockStyle

PanelWindow {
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

  screen: host.openedOn ?? (Quickshell.screens.length > 0 ? Quickshell.screens[0] : null)
  visible: view.shown
  color: "transparent"
  WlrLayershell.namespace: DockStyle.MENU.namespace
  WlrLayershell.layer: WlrLayer.Overlay
  WlrLayershell.keyboardFocus: view.shown ? WlrKeyboardFocus.Exclusive : WlrKeyboardFocus.None
  exclusionMode: ExclusionMode.Ignore
  anchors {
    left: true
    right: true
    bottom: true
  }
  implicitHeight: host.screen ? host.screen.height : 1080

  // Opened from the dock `panel` (its screen and row) on the tile at `index`, tiles of `size` px.
  function openFor(panel, index, size) {
    const item = host.tiles.items[index]
    if (!item || item.kind !== "app") return
    host.openedOn = panel.screen
    host.tile = item
    host.windowSet = DockMenu.windowSet(item)
    const top = panel.tileTop + size - size * (panel.lay.scales[index] ?? 1)
    view.open(DockMenu.rows(item, host.tiles.isHidden), panel.lay.centers[index], panel.height - top)
  }

  // The tiles changed: close when this tile's windows are not the ones the menu was opened for (or the tile has gone).
  function checkTiles() {
    if (!view.shown || !host.tile) return
    const now = host.tiles.byKey[host.tile.key]
    if (!now || DockMenu.windowSet(now) !== host.windowSet) view.close()
  }

  Connections {
    target: Quickshell
    function openedOnsChanged() {
      if (!view.shown) return
      for (let i = 0; i < Quickshell.screens.length; i++) if (Quickshell.screens[i] === host.openedOn) return
      view.close()
    }
  }

  DockMenuView {
    id: view
    anchors.fill: parent
    tokens: host.tokens
    accent: host.accent
    onChosen: function (action) { host.chosen(action, host.tile) }
  }
}
