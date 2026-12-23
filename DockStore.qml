// What the dock keeps: its settings (this plugin's entry in shell.json, read live and written only for the pins) and the recent apps
// (a state file of the plugin's own). The rules are DockConfig.js's and DockRecents.js's.
import QtQuick
import Quickshell
import Quickshell.Io
import "DockConfig.js" as DockConfig
import "DockRecents.js" as DockRecents

Item {
  id: store

  // Injected by omarchy-shell (Service.qml's `shell`), and this plugin's id.
  property var shell: null
  property string pluginId: ""
  // The entry as the file has it (null: none), and what DockConfig makes of it.
  property var entry: null
  property var view: DockConfig.effectiveView(null)
  property var recents: []
  readonly property string recentsDir: DockRecents.stateDir(Quickshell.env("XDG_STATE_HOME"), Quickshell.env("HOME"))
  // False until the file has been read (or found missing): what is noted before that is kept and merged in, never written over the file.
  property bool recentsRead: false

  // The recents were read: the dock draws again.
  signal recentsLoaded()

  function take(entry) {
    store.entry = entry
    store.view = DockConfig.effectiveView(entry)
  }

  FileView {
    id: shellConfigFile
    path: Quickshell.env("HOME") + "/.config/omarchy/shell.json"
    watchChanges: true
    printErrors: false

    function parsed() {
      try {
        return JSON.parse(text() || "{}")
      } catch (e) {
        return null
      }
    }

    onLoaded: store.take(DockConfig.findPluginEntry(shellConfigFile.parsed(), store.pluginId))
    onLoadFailed: store.take(null)
    onFileChanged: reload()
  }

  // The pins are written through the shell's own writer for a plugin's entry (`shell.updateEntryInline`, which StartBar uses too): it
  // takes the whole entry, replaces only this plugin's in shell.json, writes atomically (through a symlink, keeping the file's mode)
  // and writes nothing when the entry is unchanged. DockConfig.entryWithPins keeps every other key of the entry. The dock shows the new
  // order at once, before the file is read back. `ids` are the visible pins in their new order, `visibleBefore` as they were; a pin
  // with no tile keeps its place (DockConfig.mergePins).
  // Returns false, and saves nothing, for a pin that cannot be saved (an id outside what a pin may hold).
  function savePins(ids, visibleBefore) {
    var refused = DockConfig.unsavablePins(ids)
    if (refused.length > 0) {
      console.warn("startdock: not saving pins, these ids cannot be pinned: " + JSON.stringify(refused))
      return false
    }
    var current = store.view.pins !== null ? store.view.pins : DockConfig.defaultPins(function (id) { return DesktopEntries.byId(id) || null })
    var next = DockConfig.entryWithPins(store.entry, DockConfig.mergePins(current, visibleBefore, ids), store.pluginId)
    if (!store.shell || typeof store.shell.updateEntryInline !== "function") {
      console.warn("startdock: this shell cannot save the pins")
      return false
    }
    store.shell.updateEntryInline(store.pluginId, next)
    store.take(next)
    return true
  }

  FileView {
    id: recentsFile
    path: store.recentsDir + "/recents.json"
    printErrors: false
    atomicWrites: true
    function parsed() {
      try {
        return DockRecents.clean(JSON.parse(text()).recent)
      } catch (e) {
        return []
      }
    }
    onLoaded: store.recentsReady(recentsFile.parsed())
    onLoadFailed: store.recentsReady([])
  }

  // The file was read: what was noted meanwhile goes first, and is written when it differs from the file.
  function recentsReady(stored) {
    var merged = DockRecents.merge(store.recents, stored)
    store.recentsRead = true
    store.recents = merged
    if (merged.join("|") !== stored.join("|")) recentsWrite.restart()
    store.recentsLoaded()
  }

  // Written a moment later, so several changes in a burst are one write, and never before the file is set up.
  function saveRecents(list) {
    store.recents = list
    recentsWrite.restart()
  }

  Timer {
    id: recentsWrite
    interval: 200
    // Not before the file has been read: the write would replace what it holds with what was noted in the first moments.
    onTriggered: if (store.recentsRead) recentsFile.setText(JSON.stringify({ recent: store.recents }) + "\n")
  }

  Component.onCompleted: Quickshell.execDetached(["mkdir", "-p", store.recentsDir])
}
