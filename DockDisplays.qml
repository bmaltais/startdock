// Which screens have a dock, and when it moves (DockScreens.js decides, docs/SPEC.md "Displays"). This keeps the state, the clock and the
// edges' reports; Service.qml draws one dock per screen in `instanceScreens` and one edge strip per screen that wants one.
import QtQuick
import Quickshell
import "DockScreens.js" as DockScreens

Item {
  id: displays

  // The inputs: the `displays` setting, a menu open anywhere, and the docks themselves (name: the dock's surface), which say whether one is
  // being dragged on.
  property string mode: "follow"
  // Which edge the docks stand on (bottom, left, right): with a side dock, follow moves it between the outer edges only (DockScreens.js).
  property string position: "bottom"
  property bool menuShown: false
  property var panels: ({})
  // Auto-hide is on: each screen with a dock has an edge strip, to bring it back and to keep it while the pointer rests on the edge.
  property bool autohide: false
  // The docks that auto-hide has hidden (name: true): a switch to another screen need not slide them out.
  property var hidden: ({})
  // The edge strips the pointer is on (name: true), for the auto-hide of the dock of that screen.
  property var edgeNear: ({})

  property var plan: DockScreens.newState("follow", [], "bottom")
  readonly property string where: displays.plan.current
  readonly property var instanceScreens: {
    const names = DockScreens.instances(displays.plan)
    const list = []
    for (let i = 0; i < Quickshell.screens.length; i++) if (DockScreens.has(names, Quickshell.screens[i].name)) list.push(Quickshell.screens[i])
    return list
  }

  visible: false

  function infos() {
    const list = []
    for (let i = 0; i < Quickshell.screens.length; i++) {
      const s = Quickshell.screens[i]
      list.push({ name: s.name, x: s.x, y: s.y, width: s.width, height: s.height })
    }
    return list
  }

  // The screens or the setting changed: the dock falls back to a screen that is still there.
  function sync() {
    const infos = displays.infos()
    displays.plan = DockScreens.reconcile(displays.plan, displays.mode, infos, displays.position)
    // The strip of a screen that went sends no leave: the pointer that was on it is not there any more, and plugging the same output in again
    // must not find the dock kept by it.
    displays.edgeNear = DockScreens.onlyListed(displays.edgeNear, DockScreens.names(infos))
    displays.rearm()
  }

  onModeChanged: displays.sync()
  // The strips move to another edge: what the pointer was doing on the old ones is no longer true.
  onPositionChanged: {
    displays.edgeNear = ({})
    displays.sync()
  }

  Connections {
    target: Quickshell
    function onScreensChanged() { displays.sync() }
  }

  Component.onCompleted: {
    displays.plan = DockScreens.newState(displays.mode, displays.infos(), displays.position)
  }

  function slidOut(name) { return DockScreens.slidOut(displays.plan, name) }

  // Whether the strip along the dock's edge of `name` is there: the dock is on another screen (follow), or this screen has a dock that auto-hides.
  function edgeActive(name) {
    return DockScreens.has(DockScreens.followEdges(displays.plan), name) || (displays.autohide && displays.panels[name] !== undefined)
  }

  // The span of the strip along the dock's edge of `name` that the dock covers (DockEdge.qml), along the edge: the shelf when the dock is at rest,
  // all of the surface while a tile is dragged; null while it is hidden or sliding, when the strip is all there is.
  function edgeBlock(name) {
    const panel = displays.panels[name]
    if (!panel || panel.tuck !== 0 || !panel.mapped) return null
    return panel.dragActive ? { x: 0, width: panel.span } : { x: panel.shelfX, width: panel.shelfWidth }
  }

  function setFlag(map, name, on) {
    if ((map[name] === true) === on) return map
    const next = Object.assign({}, map)
    if (on) next[name] = true
    else delete next[name]
    return next
  }

  function setHidden(name, on) { displays.hidden = displays.setFlag(displays.hidden, name, on) }

  function register(name, panel) {
    const next = Object.assign({}, displays.panels)
    next[name] = panel
    displays.panels = next
  }

  function unregister(name) {
    const next = Object.assign({}, displays.panels)
    delete next[name]
    displays.panels = next
    displays.setHidden(name, false)
  }

  function edgeEntered(name) {
    displays.edgeNear = displays.setFlag(displays.edgeNear, name, true)
    displays.plan = DockScreens.touch(displays.plan, name, Date.now())
    displays.rearm()
  }

  function edgeLeft(name) {
    displays.edgeNear = displays.setFlag(displays.edgeNear, name, false)
    displays.plan = DockScreens.leave(displays.plan, name)
    displays.rearm()
  }

  function busy() {
    if (displays.menuShown) return true
    for (const name in displays.panels) if (displays.panels[name].dragActive) return true
    return false
  }

  function step() {
    displays.plan = DockScreens.tick(displays.plan, Date.now(), { hidden: displays.hidden[displays.plan.current] === true, busy: displays.busy() })
    displays.rearm()
  }

  function rearm() {
    const wait = DockScreens.wake(displays.plan, Date.now())
    if (wait < 0) {
      clock.stop()
    } else {
      clock.interval = Math.max(1, wait)
      clock.restart()
    }
  }

  Timer {
    id: clock
    onTriggered: displays.step()
  }
}
