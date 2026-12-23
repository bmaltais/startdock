// The tiles of the dock: the Apps tile, pins, running apps, recents and the Trash tile from DockModel.js (docs/SPEC.md "Tiles"), refreshed whenever Hyprland's windows, the
// desktop entries, the settings or the recents change. One of them serves every dock on every screen.
pragma ComponentBehavior: Bound
import QtQuick
import Quickshell
import Quickshell.Hyprland
import "DockConfig.js" as DockConfig
import "DockModel.js" as DockModel

Item {
  id: tiles

  // The settings (DockConfig.effectiveView) and the recents, from the owner.
  property var view: DockConfig.effectiveView(null)
  property var recents: []
  // Whether the trash has something in it (DockTrash.qml reads it), for the Trash tile's picture.
  property bool trashFull: false

  property var model: DockModel.newState()
  property var items: []
  property var byKey: ({})
  property var keys: []
  property string keyList: ""
  property bool held: false
  property var shown: ({})
  // The windows' workspace and fullscreen state ({ workspace, fullscreen }, Hyprland's own numbers), for the auto-hide (DockAutohide.covered).
  property var windows: []
  property string windowKey: ""

  // `recentsNoted`: the model noted a recent app (a new one was seen running) and wants it saved.
  signal recentsNoted(var list)
  // The set of tiles or their state changed (the owner closes a menu whose tile has gone).
  signal tilesChanged()

  function isHidden(window) { return DockModel.isHidden(window, tiles.shown) }

  onViewChanged: tiles.refresh()
  onTrashFullChanged: tiles.refresh()

  function refresh() {
    var shown = {}
    var monitors = Hyprland.monitors ? Hyprland.monitors.values : []
    for (let m = 0; m < monitors.length; m++) {
      if (monitors[m].activeWorkspace) shown[monitors[m].activeWorkspace.id] = true
    }
    var byId = function (id) { return DesktopEntries.byId(id) || null }
    var next = DockModel.refresh(tiles.model, {
      toplevels: Hyprland.toplevels ? Hyprland.toplevels.values : [],
      now: Date.now(),
      pins: tiles.view.pins !== null ? tiles.view.pins : DockConfig.defaultPins(byId),
      lookup: function (name) { return DesktopEntries.heuristicLookup(name) },
      apps: DesktopEntries.applications.values,
      byId: byId,
      shown: shown,
      recentsOn: tiles.view.recents,
      recents: tiles.recents,
      appsOn: tiles.view.apps,
      trash: tiles.view.trash ? { full: tiles.trashFull } : null,
    })
    var covers = []
    var toplevels = Hyprland.toplevels ? Hyprland.toplevels.values : []
    for (let t = 0; t < toplevels.length; t++) {
      const ipc = toplevels[t].lastIpcObject
      if (ipc && ipc.fullscreen >= 2 && toplevels[t].workspace) covers.push({ workspace: toplevels[t].workspace.id, fullscreen: ipc.fullscreen })
    }
    var coverKey = JSON.stringify(covers)
    if (coverKey !== tiles.windowKey) {
      tiles.windowKey = coverKey
      tiles.windows = covers
    }
    tiles.model = next.state
    tiles.held = next.held
    tiles.shown = shown
    if (next.recentsChanged) tiles.recentsNoted(next.recents)
    if (!next.changed) return
    var map = {}
    var keys = []
    for (let i = 0; i < next.items.length; i++) {
      map[next.items[i].key] = next.items[i]
      keys.push(next.items[i].key)
    }
    tiles.byKey = map
    tiles.items = next.items
    tiles.tilesChanged()
    // The separators a drag can bring in are always among the keys, so the delegates are not rebuilt in the middle of one.
    for (let sep of ["sep:running", "sep:recent"]) if (!map[sep]) keys.push(sep)
    // The tiles are rebuilt only when the set of tiles changes, so a bounce and an icon load go on through a change of windows.
    var list = keys.join("|")
    if (list !== tiles.keyList) {
      tiles.keyList = list
      tiles.keys = keys
    }
  }

  Connections {
    target: Hyprland
    // A window's fullscreen state is in its `lastIpcObject`, which Quickshell fetches when the window comes and not again when the state
    // changes: ask again at the event, or a window that left fullscreen would cover the dock for good (auto-hide), and one that went
    // fullscreen would not hide it. The answer arrives as onLastIpcObjectChanged, below.
    function onRawEvent(event) {
      if (event.name === "fullscreen") Hyprland.refreshToplevels()
      tiles.refresh()
    }
  }

  Connections {
    target: DesktopEntries
    function onApplicationsChanged() { tiles.refresh() }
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
        function onLastIpcObjectChanged() { tiles.refresh() }
      }
    }
    onObjectAdded: tiles.refresh()
    // The event of a closed window can arrive before Quickshell has taken the window out of its list: refresh when it has.
    onObjectRemoved: tiles.refresh()
  }

  Timer {
    interval: 1000
    repeat: true
    running: tiles.held
    onTriggered: {
      Hyprland.refreshToplevels()
      tiles.refresh()
    }
  }

  Component.onCompleted: {
    Hyprland.refreshToplevels()
    tiles.refresh()
  }
}
