// The trash as the dock needs it (docs/SPEC.md "Apps and Trash"): whether it has anything in it, kept fresh without busy polling (a one-shot
// `find` every few seconds, and only while the Trash tile is on; Service.qml also asks when the pointer reaches the dock), and the one
// destructive act, emptying it. The rules and the commands are DockSystem.js's; every command is an argv list.
import QtQuick
import Quickshell
import Quickshell.Io
import "DockSystem.js" as DockSystem

Item {
  id: trash

  // Whether the Trash tile is wanted; nothing is run while it is not.
  property bool active: false
  property bool full: false
  readonly property string dir: DockSystem.trashFilesDir(Quickshell.env("XDG_DATA_HOME"), Quickshell.env("HOME"))

  // A look was asked for while one was under way: its answer may be from before what prompted it (the trash was just emptied), so one more follows.
  property bool again: false

  // Look at the folder now.
  function check() {
    if (!trash.active) return
    if (probe.running) trash.again = true
    else probe.running = true
  }

  // Empty it. Refused unless the tile says it is full (the menu's row is dimmed otherwise); the folder is looked at again when it is done.
  function empty() {
    var argv = DockSystem.actionArgv({ type: "emptyTrash" }, trash.full)
    if (!argv || emptier.running) return
    emptier.command = argv
    emptier.running = true
  }

  onActiveChanged: if (!trash.active) {
    trash.full = false
    trash.again = false
  }

  Process {
    id: probe
    command: DockSystem.trashProbeArgv(trash.dir)
    stdout: StdioCollector {
      waitForEnd: true
      // An answer that arrives after the tile was turned off is dropped.
      onStreamFinished: if (trash.active) trash.full = DockSystem.trashIsFull(text)
    }
    stderr: StdioCollector {}
    onExited: if (trash.again) {
      trash.again = false
      trash.check()
    }
  }

  Process {
    id: emptier
    onExited: trash.check()
  }

  Timer {
    interval: 5000
    repeat: true
    running: trash.active
    triggeredOnStart: true
    onTriggered: trash.check()
  }
}
