// StartDock's entry point (docs/SPEC.md). One layer-shell surface along the bottom of the first screen draws the shelf and its tiles.
// The rules are in the JS modules imported below; this file reads the settings and Hyprland's windows, and draws what they decide.
pragma ComponentBehavior: Bound
import QtQuick
import Quickshell
import Quickshell.Io
import Quickshell.Wayland
import Quickshell.Hyprland
import QtQuick.Effects

import qs.Commons as Commons
import "DockConfig.js" as DockConfig
import "DockModel.js" as DockModel
import "DockGeometry.js" as DockGeometry
import "DockMagnify.js" as DockMagnify
import "DockBounce.js" as DockBounce
import "DockStyle.js" as DockStyle
import "DockHyprland.js" as DockHyprland
import "DockReorder.js" as DockReorder
import "DockMenu.js" as DockMenu
import "DockRecents.js" as DockRecents
import "DockReport.js" as DockReport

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

  onViewChanged: dockState.refresh()

  function visiblePins() {
    var ids = []
    for (let i = 0; i < dockState.items.length; i++) {
      if (dockState.items[i].kind === "app" && dockState.items[i].pinned) ids.push(dockState.items[i].appId)
    }
    return ids
  }

  readonly property var recents: store.recents

  // ---- the tiles: pins and running apps, from DockModel
  QtObject {
    id: dockState

    property var model: DockModel.newState()
    property var items: []
    property var byKey: ({})
    property var keys: []
    property string keyList: ""
    property bool held: false
    property var shown: ({})

    function isHidden(window) { return DockModel.isHidden(window, dockState.shown) }

    function refresh() {
      var shown = {}
      var monitors = Hyprland.monitors ? Hyprland.monitors.values : []
      for (let m = 0; m < monitors.length; m++) {
        if (monitors[m].activeWorkspace) shown[monitors[m].activeWorkspace.id] = true
      }
      var byId = function (id) { return DesktopEntries.byId(id) || null }
      var next = DockModel.refresh(dockState.model, {
        toplevels: Hyprland.toplevels ? Hyprland.toplevels.values : [],
        now: Date.now(),
        pins: root.view.pins !== null ? root.view.pins : DockConfig.defaultPins(byId),
        lookup: function (name) { return DesktopEntries.heuristicLookup(name) },
        apps: DesktopEntries.applications.values,
        byId: byId,
        shown: shown,
        recentsOn: root.view.recents,
        recents: root.recents,
      })
      dockState.model = next.state
      dockState.held = next.held
      dockState.shown = shown
      if (next.recentsChanged) store.saveRecents(next.recents)
      if (!next.changed) return
      var map = {}
      var keys = []
      for (let i = 0; i < next.items.length; i++) {
        map[next.items[i].key] = next.items[i]
        keys.push(next.items[i].key)
      }
      dockState.byKey = map
      dockState.items = next.items
      root.checkMenu()
      // The separators a drag can bring in are always among the keys, so the delegates are not rebuilt in the middle of one.
      for (let sep of ["sep:running", "sep:recent"]) if (!map[sep]) keys.push(sep)
      // The tiles are rebuilt only when the set of tiles changes, so a bounce and an icon load go on through a change of windows.
      var list = keys.join("|")
      if (list !== dockState.keyList) {
        dockState.keyList = list
        dockState.keys = keys
      }
    }
  }

  Connections {
    target: Hyprland
    function onRawEvent(event) {
      if (event.name === "configreloaded") Quickshell.execDetached(DockStyle.glassRule())
      dockState.refresh()
    }
  }

  Connections {
    target: DesktopEntries
    function onApplicationsChanged() { dockState.refresh() }
  }

  // A window's class arrives a moment after the window does, and Quickshell does not always fetch it: ask again while a window is held
  // back for its class (StartBar's DockModel.refreshItems does the same).
  Instantiator {
    model: Hyprland.toplevels
    delegate: Item {
      id: watcher
      required property var modelData
      Connections {
        target: watcher.modelData
        function onLastIpcObjectChanged() { dockState.refresh() }
      }
    }
    onObjectAdded: dockState.refresh()
    // The event of a closed window can arrive before Quickshell has taken the window out of its list: refresh when it has.
    onObjectRemoved: dockState.refresh()
  }

  Timer {
    interval: 1000
    repeat: true
    running: dockState.held
    onTriggered: {
      Hyprland.refreshToplevels()
      dockState.refresh()
    }
  }

  Component.onCompleted: {
    Quickshell.execDetached(DockStyle.glassRule())
    Hyprland.refreshToplevels()
    dockState.refresh()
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

  function activate(item) {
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
    if (argv) Quickshell.execDetached(argv)
  }

  // Keep in Dock: a pinned app is let go (it stays as a running tile while it runs), any other is pinned at the end of the pins.
  function keep(item) {
    var before = root.visiblePins()
    var after = item.pinned ? before.filter(function (id) { return id !== item.appId }) : before.concat([item.appId])
    store.savePins(after, before)
  }

  // `omarchy-shell io.github.bmaltais.startdock layout` (the devkit's `dev layout`): where the shelf and tiles are.
  IpcHandler {
    target: "io.github.bmaltais.startdock"
    function layout(): string {
      return JSON.stringify(DockReport.layout({ items: dockState.items, lay: panel.lay, size: root.size, tileTop: panel.tileTop, bounces: root.bounces,
        screen: { width: panel.width, height: panel.height }, look: root.look, engage: panel.engage,
        shelf: { x: panel.shelfX, y: panel.shelfY, width: panel.shelfWidth, height: panel.shelfHeight }, recents: root.recents, pins: root.visiblePins() }))
    }
  }

  // ---- the right-click menu: a surface of its own (DockMenuView.qml)
  property var menuItem: null
  property string menuSet: ""

  // The menu closes when its tile's windows are not the ones it was opened for (or the tile has gone).
  function checkMenu() {
    if (!menuView.shown || !root.menuItem) return
    var now = dockState.byKey[root.menuItem.key]
    if (!now || DockMenu.windowSet(now) !== root.menuSet) menuView.close()
  }

  function openMenu(index) {
    var item = dockState.items[index]
    if (!item || item.kind !== "app") return
    root.menuItem = item
    root.menuSet = DockMenu.windowSet(item)
    var top = panel.tileTop + root.size - root.size * (panel.lay.scales[index] ?? 1)
    menuView.open(DockMenu.rows(item, dockState.isHidden), panel.lay.centers[index], panel.height - top)
  }

  // The surface holds the menu's content (DockMenuView.qml): the screen's size, above the windows, the keyboard while open.
  PanelWindow {
    id: menuWindow
    screen: panel.screen
    visible: menuView.shown
    color: "transparent"
    WlrLayershell.namespace: DockStyle.MENU.namespace
    WlrLayershell.layer: WlrLayer.Overlay
    WlrLayershell.keyboardFocus: menuView.shown ? WlrKeyboardFocus.Exclusive : WlrKeyboardFocus.None
    exclusionMode: ExclusionMode.Ignore
    anchors {
      left: true
      right: true
      bottom: true
    }
    implicitHeight: menuWindow.screen ? menuWindow.screen.height : 1080

    DockMenuView {
      id: menuView
      anchors.fill: parent
      tokens: root.tk
      accent: Commons.Color.accent
      onChosen: function (action) { root.runAction(action, root.menuItem) }
    }
  }

  // ---- dragging a tile (DockDrag.qml, DockReorder.js)
  DockDrag {
    id: dragger
    surface: panel
    tileGhost: dragGhost
    items: dockState.items
    size: root.size
    onPinsChanged: function (ids, before) { store.savePins(ids, before) }
    onRunningReordered: function (keys) {
      dockState.model = DockModel.withRunOrder(dockState.model, keys)
      dockState.refresh()
    }
  }

  // ---- the surface
  PanelWindow {
    id: panel

    screen: Quickshell.screens.length > 0 ? Quickshell.screens[0] : null
    visible: dockState.items.length > 0
    color: "transparent"

    WlrLayershell.namespace: DockStyle.NAMESPACE
    WlrLayershell.layer: WlrLayer.Top
    WlrLayershell.keyboardFocus: WlrKeyboardFocus.None
    // No room of its own: windows are not moved for the dock (docs/SPEC.md "Space").
    exclusionMode: ExclusionMode.Normal
    exclusiveZone: 0

    anchors {
      bottom: true
      left: true
      right: true
    }

    // As tall as the screen so a dragged tile can follow the pointer anywhere; only `hit` (the mask) takes input. At the least tall
    // enough for the shelf, the biggest tile, the bounce and the label.
    implicitHeight: Math.max(DockGeometry.windowHeight(root.size, root.view.magnify), panel.screen ? panel.screen.height : 0)

    // The lengths, in px, derived from the tile size (DockGeometry.measures).
    readonly property var gm: DockGeometry.measures(root.size)
    readonly property int shelfHeight: DockGeometry.shelfHeight(root.size)
    readonly property int tileTop: panel.height - DockGeometry.tileRise(root.size) - root.size
    readonly property var slots: DockGeometry.restSlots(dockState.items, root.size, panel.width)
    // Where each tile is in `slots` (by key), for the delegates, which are in a fixed order of their own.
    readonly property var indexOf: DockGeometry.indexByKey(dockState.items)

    // The pointer along the row, in the surface's pixels; kept after it leaves, while the magnification eases out.
    property real along: 0
    property bool placed: false
    property bool over: false
    property real engage: panel.over ? 1 : 0
    Behavior on engage { NumberAnimation { duration: 180; easing.type: Easing.OutCubic } }

    // A press on a tile, and the drag it may become. dragPhase: "" (none), "drag" (the tile follows the pointer), "settle" (let go, going
    // to its place or fading out).
    property int pressIndex: -1
    property real pressX: 0
    property real pressY: 0
    property bool dragActive: false
    property string dragPhase: ""
    property string dragKey: ""
    property real dragX: 0
    property real dragY: 0
    property var dragWhere: null
    property bool dragOff: false
    property var dragOutcome: null

    // The row as it is drawn: while a tile is dragged, as it would be if it were dropped now, at rest.
    readonly property var previewItems: panel.dragActive ? DockReorder.preview(dockState.items, panel.dragKey, panel.dragWhere, panel.dragOff) : dockState.items
    readonly property var previewSlots: DockGeometry.restSlots(panel.previewItems, root.size, panel.width)
    readonly property var previewCentres: DockGeometry.centresByKey(panel.previewItems, root.size, panel.width)
    // The shelf of the row at rest as it is now: how far the pointer is from it decides whether a drop takes a tile off the dock.
    readonly property var restShelf: DockGeometry.restShelf(panel.slots, root.size, panel.width, panel.height)

    readonly property var lay: DockMagnify.layout(panel.slots, panel.placed ? panel.along : null, root.size, root.ratio,
      panel.gm.gap, panel.engage)
    readonly property real rowStart: panel.dragActive && panel.previewSlots.length > 0 ? panel.previewSlots[0].a : panel.lay.start
    readonly property real rowEnd: panel.dragActive && panel.previewSlots.length > 0
      ? panel.previewSlots[panel.previewSlots.length - 1].a + panel.previewSlots[panel.previewSlots.length - 1].w : panel.lay.end
    readonly property real shelfX: panel.rowStart - panel.gm.side
    readonly property real shelfWidth: panel.rowEnd - panel.rowStart + panel.gm.side * 2
    readonly property real shelfY: panel.height - panel.gm.edge - panel.shelfHeight
    readonly property int hovered: panel.over ? DockMagnify.tileAt(panel.lay, panel.slots, root.size, panel.gm.gap, panel.along) : -1
    // How far above the screen edge the biggest tile reaches.
    readonly property real topReach: DockGeometry.tileRise(root.size) + Math.max(root.size, root.view.magnify) + 4

    // The part of the surface that takes the pointer: the shelf, and while the pointer is on it the room the magnified tiles rise into;
    // during a drag, all of the surface (the pointer goes where it likes, and a drop off the shelf is somewhere else).
    Item {
      id: hit
      x: panel.dragActive ? 0 : panel.shelfX
      width: panel.dragActive ? panel.width : panel.shelfWidth
      height: panel.dragActive ? panel.height : (panel.over ? panel.topReach : panel.shelfHeight + panel.gm.edge)
      y: panel.height - hit.height

      MouseArea {
        anchors.fill: parent
        hoverEnabled: true
        acceptedButtons: Qt.LeftButton | Qt.RightButton

        function track(mouse) {
          panel.along = mouse.x + hit.x
          panel.placed = true
          panel.over = !panel.dragActive && containsMouse && DockMagnify.engaged(panel.along, panel.height - (mouse.y + hit.y),
            [panel.shelfX, panel.shelfX + panel.shelfWidth], panel.topReach)
        }

        function tileAtPointer(mouse) {
          return DockMagnify.tileAt(panel.lay, panel.slots, root.size, panel.gm.gap, mouse.x + hit.x)
        }

        onPositionChanged: function (mouse) {
          if (panel.dragPhase === "settle") return
          // The release went elsewhere (a drag cannot be dropped by a button that is not down): call the drag off.
          if (DockReorder.mustCancel(panel.dragPhase, mouse.buttons & Qt.LeftButton, panel.visible, dockState.items, panel.dragKey)) {
            panel.pressIndex = -1
            dragger.end()
            return
          }
          if (panel.pressIndex >= 0 && (mouse.buttons & Qt.LeftButton)) dragger.move(mouse.x + hit.x, mouse.y + hit.y)
          else track(mouse)
        }
        onEntered: if (!panel.dragActive) panel.over = true
        onExited: if (!panel.dragActive) panel.over = false
        onPressed: function (mouse) {
          if (panel.dragPhase === "settle") return
          track(mouse)
          var at = tileAtPointer(mouse)
          if (mouse.button === Qt.RightButton) {
            if (at >= 0 && DockReorder.menuAllowed(panel.pressIndex, panel.dragActive)) root.openMenu(at)
            return
          }
          panel.pressIndex = at
          panel.pressX = mouse.x + hit.x
          panel.pressY = mouse.y + hit.y
        }
        onReleased: function (mouse) {
          if (mouse.button !== Qt.LeftButton) return
          var pressed = panel.pressIndex
          panel.pressIndex = -1
          if (panel.dragActive) {
            dragger.drop()
            return
          }
          if (pressed >= 0 && tileAtPointer(mouse) === pressed) root.activate(dockState.items[pressed])
        }
        onCanceled: {
          panel.pressIndex = -1
          if (panel.dragActive) dragger.end()
        }
      }
    }

    mask: Region { item: hit }

    onVisibleChanged: if (!panel.visible) dragger.end()

    // The shelf: glass fill, rim (brighter at the bottom), a soft band inside it, a faint shadow. Hyprland blurs what is behind it
    // (docs/SPEC.md "Blur"); the real Dock's refraction at the rim cannot be done (docs/FIDELITY.md).
    Squircle {
      id: shelf
      x: panel.shelfX
      y: panel.shelfY
      width: panel.shelfWidth
      height: panel.shelfHeight
      radius: DockGeometry.shelfRadius(root.size)
      fillColor: root.paint(root.tk.tint)
      edgeWidth: DockStyle.GEOM.rim
      edgeColor: root.paint(root.tk.rimTop)
      edgeColorBottom: root.paint(root.tk.rimBottom)
      bandWidth: Math.max(2, DockStyle.GEOM.band * root.size)
      bandColor: root.paint(root.tk.band)
      layer.enabled: true
      layer.effect: MultiEffect {
        shadowEnabled: true
        shadowColor: root.paint(root.tk.shadow)
        shadowBlur: DockStyle.GEOM.shadowBlur
        shadowVerticalOffset: DockStyle.GEOM.shadowOffset * root.size
        blurMax: 32
      }
      Behavior on x { enabled: panel.dragPhase !== ""; NumberAnimation { duration: DockStyle.DRAG.slideMs; easing.type: Easing.OutCubic } }
      Behavior on width { enabled: panel.dragPhase !== ""; NumberAnimation { duration: DockStyle.DRAG.slideMs; easing.type: Easing.OutCubic } }
    }

    Repeater {
      model: dockState.keys

      DockSlot {
        id: slot
        required property string modelData
        dock: root
        surface: panel
        key: slot.modelData
        item: dockState.byKey[slot.modelData] ?? null
        onJumped: root.jumped(slot.modelData)
      }
    }

    DockGhost {
      id: dragGhost
      dock: root
      surface: panel
      item: panel.dragKey !== "" ? dockState.byKey[panel.dragKey] : null
      onFinished: dragger.commit()
    }

    HoverLabel {
      readonly property var item: panel.hovered >= 0 ? dockState.items[panel.hovered] : null
      wanted: panel.hovered >= 0
      text: item ? item.label : ""
      boundsWidth: panel.width
      pointX: panel.hovered >= 0 ? panel.lay.centers[panel.hovered] : 0
      // The caret's tip: the chip's gap above the shelf's top, or above the magnified tile's top when that is higher.
      pointY: Math.min(panel.shelfY, panel.tileTop + root.size - root.size * (panel.hovered >= 0 ? panel.lay.scales[panel.hovered] : 1)) - DockStyle.GEOM.chipGap * root.size
      size: root.size
      chipColor: root.paint(root.tk.chip)
      chipEdge: root.paint(root.tk.chipEdge)
      textColor: root.paint(root.tk.chipText)
    }
  }
}
