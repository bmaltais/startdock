// StartDock's entry point (docs/SPEC.md). One layer-shell surface per screen draws the shelf and its tiles, along the bottom, the left or the right
// edge (`position`): on the screen the dock is on (`displays` follow) or on each (all); DockDisplays.qml says which.
// The rules are in the JS modules imported below; this file reads the settings and Hyprland's windows, and draws what they decide.
pragma ComponentBehavior: Bound
import QtQuick
import Quickshell
import Quickshell.Io
import Quickshell.Wayland
import Quickshell.Hyprland

import qs.Commons as Commons
import "DockModel.js" as DockModel
import "DockGeometry.js" as DockGeometry
import "DockBounce.js" as DockBounce
import "DockStyle.js" as DockStyle
import "DockHyprland.js" as DockHyprland
import "DockMenu.js" as DockMenu
import "DockSystem.js" as DockSystem
import "DockRecents.js" as DockRecents
import "DockReport.js" as DockReport
import "DockAutohide.js" as DockAutohide
import "DockScreens.js" as DockScreens
import "DockPosition.js" as DockPosition

Item {
  id: root

  // Injected by omarchy-shell.
  property var shell: null

  readonly property string pluginId: root.shell && root.shell.pluginId ? root.shell.pluginId : "io.github.bmaltais.startdock"

  // ---- settings (shell.json's entry for this plugin)
  readonly property var view: store.view
  readonly property int size: root.view.size
  readonly property real ratio: root.view.magnify > 0 ? root.view.magnify / root.size : 1
  readonly property string look: DockStyle.lookFor(root.view.colorScheme,
    DockStyle.luminance(Commons.Color.background.r, Commons.Color.background.g, Commons.Color.background.b))
  readonly property var tk: DockStyle.tokens(root.look)

  function paint(token) { return Qt.rgba(token[0] / 255, token[1] / 255, token[2] / 255, token[3]) }

  DockStore {
    id: store
    shell: root.shell
    pluginId: root.pluginId
    onRecentsLoaded: dockState.refresh()
  }

  function visiblePins() {
    var ids = []
    for (let i = 0; i < dockState.items.length; i++) {
      if (dockState.items[i].kind === "app" && dockState.items[i].pinned) ids.push(dockState.items[i].appId)
    }
    return ids
  }

  readonly property var recents: store.recents

  // ---- the trash: whether it is full, and emptying it (DockTrash.qml)
  DockTrash {
    id: trash
    active: root.view.trash
  }

  // The pointer reached a dock: look at the trash again.
  function refreshTrash() { trash.check() }

  // ---- the tiles: pins and running apps, from DockModel (DockState.qml)
  DockState {
    id: dockState
    view: root.view
    recents: root.recents
    trashFull: trash.full
    onRecentsNoted: function (list) { store.saveRecents(list) }
    onTilesChanged: {
      menu.checkTiles()
      root.syncSuggested()
    }
  }

  // ---- which screens have a dock (DockDisplays.qml), and the strips that catch the pointer on the others (DockEdge.qml)
  DockDisplays {
    id: displays
    mode: root.view.displays
    position: root.view.position
    autohide: root.view.autohide
    menuShown: menu.shown || appsPanel.shown
  }

  Variants {
    model: Quickshell.screens
    PanelWindow {
      id: strip
      required property var modelData
      readonly property var corners: DockPosition.stripAnchors(root.view.position)
      // What a bar keeps of this screen (Hyprland's own `reserved` of its monitor): left out of the strip, which is a layer above the bar.
      readonly property var reserved: DockPosition.reservedOf(Hyprland.monitorFor(strip.modelData)?.lastIpcObject)
      screen: strip.modelData
      visible: edge.active
      color: "transparent"
      implicitWidth: DockAutohide.HOT_EDGE
      implicitHeight: DockAutohide.HOT_EDGE
      mask: edge.mask
      WlrLayershell.namespace: DockStyle.EDGE_NAMESPACE
      WlrLayershell.layer: WlrLayer.Top
      WlrLayershell.keyboardFocus: WlrKeyboardFocus.None
      exclusionMode: ExclusionMode.Ignore
      anchors {
        bottom: strip.corners.bottom
        left: strip.corners.left
        right: strip.corners.right
        top: strip.corners.top
      }
      DockEdge {
        id: edge
        anchors.fill: parent
        vertical: DockPosition.vertical(root.view.position)
        reserve: DockPosition.stripReserve(root.view.position, strip.reserved)
        active: displays.edgeActive(strip.modelData.name)
        block: displays.edgeBlock(strip.modelData.name)
        onTouched: displays.edgeEntered(strip.modelData.name)
        onUntouched: displays.edgeLeft(strip.modelData.name)
      }
    }
  }

  Connections {
    target: Hyprland
    function onRawEvent(event) {
      if (event.name === "configreloaded") Quickshell.execDetached(DockStyle.glassRule())
      // A bar coming or going changes what its screen keeps (`reserved`): read it again, for the edge strips and the label. Hyprland updates it after
      // the event, so a moment later.
      else if (event.name === "openlayer" || event.name === "closelayer") reservedTimer.restart()
    }
  }

  Timer {
    id: reservedTimer
    interval: 300
    onTriggered: Hyprland.refreshMonitors()
  }

  Component.onCompleted: {
    Quickshell.execDetached(DockStyle.glassRule())
    Hyprland.refreshMonitors()
  }

  IconResolver { id: icons }

  function iconFor(item) {
    if (!item || item.kind !== "app") return ""
    var name = item.app && item.app.icon ? item.app.icon : item.windows.length > 0 ? String(item.windows[0].class).toLowerCase() : ""
    return name ? icons.source(name) : ""
  }

  // ---- launch bounce: DockBounce decides, the tile hops
  property var bounces: ({})

  function startBounce(key) {
    if (!root.view.bounce) return
    var next = Object.assign({}, root.bounces)
    next[key] = DockBounce.begin(Date.now())
    root.bounces = next
  }

  function jumped(key) {
    var bounce = root.bounces[key]
    if (!bounce) return
    var item = dockState.byKey[key]
    var step = DockBounce.afterJump(bounce, !!item && item.running, Date.now())
    var next = Object.assign({}, root.bounces)
    if (step.continues) next[key] = step.bounce
    else delete next[key]
    root.bounces = next
  }

  function launch(item) {
    var argv = DockHyprland.launchApp(item.app)
    if (!argv) return
    Quickshell.execDetached(argv)
    root.startBounce(item.key)
    if (!item.pinned && item.appId && root.view.recents) store.saveRecents(DockRecents.note(root.recents, item.appId))
  }

  // A click on a tile; `screen` is the screen of the dock it was on (where the Apps panel opens).
  function activate(item, screen) {
    if (DockSystem.opensApps(item)) {
      appsPanel.toggle(screen)
      return
    }
    if (item.kind === "system") {
      const system = DockSystem.clickArgv(item, root.trashDir())
      if (system) Quickshell.execDetached(system)
      return
    }
    var action = DockModel.clickAction(item)
    if (action.type === "focus") {
      const focus = DockHyprland.focusWindow(action.address)
      if (focus) Quickshell.execDetached(focus)
      return
    }
    root.launch(item)
  }

  // What a row of the menu asks for (DockMenu.js says which). Windows are named by address; each argv is checked in DockHyprland.js.
  function runAction(chosen, tile) {
    // The tile as it is now, and the action cut down to windows it still has: an address from when the menu opened may have gone, or
    // been given to another window.
    var item = tile ? dockState.byKey[tile.key] : null
    var action = DockMenu.liveAction(chosen, item)
    if (!action) return
    var argv = null
    if (action.type === "focus") argv = DockHyprland.focusWindow(action.address)
    else if (action.type === "show") argv = DockHyprland.focusWindows(action.addresses)
    else if (action.type === "hide") argv = DockHyprland.hideWindows(action.addresses)
    else if (action.type === "quit") argv = DockHyprland.quitWindows(action.addresses)
    else if (action.type === "open") root.launch(item)
    else if (action.type === "keep") root.keep(item)
    else if (action.type === "openTrash") argv = DockSystem.actionArgv(action, true, root.trashDir())
    else if (action.type === "emptyTrash") trash.empty()
    if (argv) Quickshell.execDetached(argv)
  }

  // What the Apps panel launches (AppGrid.qml): the same launcher as a tile's click, and the app's own tile, when it has one, hops.
  function launchEntry(entry) {
    var argv = DockHyprland.launchApp(entry)
    if (!argv) return
    Quickshell.execDetached(argv)
    var tile = dockState.items.find(function (item) { return item.kind === "app" && item.appId === entry.id })
    if (tile) root.startBounce(tile.key)
  }

  // The apps the dock shows, in its order (pinned, running, recent): the panel's Suggestions.
  // Set again only when the ids change (a new array would rebuild every icon of the panel on any change of the dock).
  property var suggestedIds: []

  function syncSuggested() {
    var ids = dockState.items.filter(function (item) { return item.kind === "app" && !!item.appId }).map(function (item) { return item.appId })
    if (ids.join("|") !== root.suggestedIds.join("|")) root.suggestedIds = ids
  }

  // The screen the Apps panel is open on (null: closed): that screen's dock stays up under it while auto-hide is on.
  readonly property var appsScreen: appsPanel.shown ? appsPanel.screen : null

  function trashDir() { return DockSystem.trashFilesDir(Quickshell.env("XDG_DATA_HOME"), Quickshell.env("HOME")) }

  // Keep in Dock: a pinned app is let go (it stays as a running tile while it runs), any other is pinned at the end of the pins.
  function keep(item) {
    var before = root.visiblePins()
    var after = item.pinned ? before.filter(function (id) { return id !== item.appId }) : before.concat([item.appId])
    store.savePins(after, before)
  }

  // The dock of the screen it is on (the first, in `all` mode): where `layout` and the menu look.
  function primary() {
    return displays.panels[displays.where] ?? displays.panels[Object.keys(displays.panels)[0]] ?? null
  }

  // `omarchy-shell io.github.bmaltais.startdock layout` (the devkit's `dev layout`): where the shelf and tiles are.
  IpcHandler {
    target: "io.github.bmaltais.startdock"
    // Opens or closes the Apps panel, on the screen of the dock (the first one in `all` mode).
    function apps(): void { appsPanel.toggle(root.primary() ? root.primary().screen : null) }

    // The dock on the screen it is on (the first one in `all` mode), and the screens' state.
    function layout(): string {
      const panel = root.primary()
      if (!panel) return JSON.stringify({ displays: DockScreens.describe(displays.plan), menu: menu.report(), apps: appsPanel.report(), tiles: [] })
      const report = DockReport.layout({ items: dockState.items, lay: panel.lay, size: root.size, tileTop: panel.tileTop, bounces: root.bounces,
        screen: { width: panel.width, height: panel.height }, position: panel.position, look: root.look, engage: panel.engage,
        shelf: { x: panel.shelfX, y: panel.shelfY, width: panel.shelfWidth, height: panel.shelfHeight }, recents: root.recents, pins: root.visiblePins() })
      report.displays = DockScreens.describe(displays.plan)
      report.menu = menu.report()
      report.apps = appsPanel.report()
      report.autohide = { enabled: root.view.autohide, hidden: panel.hidden, tuck: panel.tuck, covered: panel.covered }
      report.screen.name = panel.screen ? panel.screen.name : ""
      report.reserved = panel.reserved
      return JSON.stringify(report)
    }
  }

  // ---- the right-click menu: a surface of its own, on the screen of the dock it was opened from (DockMenuHost.qml)
  PanelWindow {
    screen: menu.screen
    visible: menu.shown
    color: "transparent"
    WlrLayershell.namespace: DockStyle.MENU.namespace
    WlrLayershell.layer: WlrLayer.Overlay
    WlrLayershell.keyboardFocus: menu.shown ? WlrKeyboardFocus.Exclusive : WlrKeyboardFocus.None
    exclusionMode: ExclusionMode.Ignore
    anchors {
      top: true
      bottom: true
      left: true
      right: true
    }
    DockMenuHost {
      id: menu
      anchors.fill: parent
      tiles: dockState
      tokens: root.tk
      accent: Commons.Color.accent
      onChosen: function (action, tile) { root.runAction(action, tile) }
    }
  }

  // ---- the Apps panel: a surface of its own, on the screen of the dock whose Apps tile was clicked (AppGrid.qml)
  PanelWindow {
    id: appsWindow
    screen: appsPanel.screen ?? (Quickshell.screens.length > 0 ? Quickshell.screens[0] : null)
    visible: appsPanel.present
    color: "transparent"
    // While the panel fades out the surface still covers the screen: it takes no input then.
    mask: Region { width: appsPanel.shown ? appsWindow.width : 0; height: appsPanel.shown ? appsWindow.height : 0 }
    WlrLayershell.namespace: DockStyle.GRID.namespace
    WlrLayershell.layer: WlrLayer.Overlay
    WlrLayershell.keyboardFocus: appsPanel.shown ? WlrKeyboardFocus.Exclusive : WlrKeyboardFocus.None
    exclusionMode: ExclusionMode.Ignore
    anchors {
      top: true
      bottom: true
      left: true
      right: true
    }
    AppGrid {
      id: appsPanel
      anchors.fill: parent
      entries: DesktopEntries.applications.values
      suggested: root.suggestedIds
      appsScale: root.view.appsScale
      appsSearchScale: root.view.appsSearchScale
      tokens: root.tk
      resolver: icons
      onLaunched: function (entry) { root.launchEntry(entry) }
    }
  }

  // ---- the docks: one surface per screen in `displays.instanceScreens`, as big as the screen; DockPanel.qml is what is in it
  Variants {
    model: displays.instanceScreens

    PanelWindow {
      id: win

      required property var modelData
      screen: win.modelData
      visible: dockState.items.length > 0
      color: "transparent"

      WlrLayershell.namespace: DockStyle.NAMESPACE
      WlrLayershell.layer: WlrLayer.Top
      WlrLayershell.keyboardFocus: WlrKeyboardFocus.None
      // No room of its own: windows are not moved for the dock (docs/SPEC.md "Space"). A bottom dock respects the room others keep (a bar), as it
      // always did; a side dock ignores it, so its surface is exactly the screen and the dock is centred on the screen (DockPosition.exclusion).
      exclusionMode: DockPosition.exclusion(root.view.position) === "ignore" ? ExclusionMode.Ignore : ExclusionMode.Normal

      // As big as the screen: a bottom dock is anchored to the bottom, left and right and given the screen's height, a side dock to all four edges.
      readonly property var surface: DockPosition.surfaceAnchors(root.view.position)
      implicitHeight: Math.max(DockGeometry.windowHeight(root.size, root.view.magnify), win.screen ? win.screen.height : 0)
      anchors {
        top: win.surface.top
        bottom: win.surface.bottom
        left: win.surface.left
        right: win.surface.right
      }

      // Only the shelf's column (and the magnify band while the pointer is on it) takes the pointer; while the dock slides or is hidden, nothing.
      mask: Region { x: body.input.x; y: body.input.y; width: body.input.width; height: body.input.height }

      DockPanel {
        id: body
        anchors.fill: parent
        window: win
        dock: root
        tiles: dockState
        dockDisplays: displays
        dockMenu: menu
        dockStore: store
      }
    }
  }
}
