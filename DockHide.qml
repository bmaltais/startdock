// The auto-hide of one dock (DockAutohide.js decides, this keeps the state and the timer). `shown` is what the dock should be doing now; the
// slide itself is the surface's.
import QtQuick
import "DockAutohide.js" as DockAutohide

Item {
  id: hide

  // The inputs: the setting, the pointer on the dock or its edge, a menu or a drag holding it, a fullscreen window over it.
  property bool autohide: false
  property bool near: false
  property bool keep: false
  property bool covered: false

  // The state is made once the inputs are in (a dock starts hidden when auto-hide is on): until then it is shown or hidden as the setting says.
  property var current: null
  readonly property bool shown: hide.current ? hide.current.shown : !hide.autohide

  visible: false

  function sync() {
    if (hide.current === null) return
    const now = Date.now()
    hide.current = DockAutohide.update(hide.current, { enabled: hide.autohide, near: hide.near, keep: hide.keep, covered: hide.covered }, now)
    const wait = DockAutohide.wake(hide.current, now)
    if (wait < 0) {
      due.stop()
    } else {
      due.interval = Math.max(1, wait)
      due.restart()
    }
  }

  onAutohideChanged: hide.sync()
  onNearChanged: hide.sync()
  onKeepChanged: hide.sync()
  onCoveredChanged: hide.sync()

  Timer {
    id: due
    onTriggered: hide.sync()
  }

  Component.onCompleted: {
    hide.current = DockAutohide.newState(hide.autohide)
    hide.sync()
  }
}
