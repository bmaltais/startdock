// Dragging a tile (docs/SPEC.md "Reorder"): the pointer's moves become a plan (DockReorder.js), the surface draws the preview from the
// state kept on it, and a drop is carried out once the ghost has settled. The owner saves what changed (`pinsChanged`, `runningReordered`).
import QtQuick
import "DockReorder.js" as DockReorder

QtObject {
  id: drag

  // The surface (which keeps the drag's state: pressIndex, dragActive, dragPhase, dragKey, dragX, dragY, dragWhere, dragOff, dragOutcome),
  // the ghost, the tiles of the row and their size.
  required property var surface
  required property var tileGhost
  property var items: []
  property int size: 64

  // The row changed under a drag (the tile's window closed, the dock emptied): call it off.
  onItemsChanged: {
    const s = drag.surface
    if (DockReorder.mustCancel(s.dragPhase, true, true, drag.items, s.dragKey)) drag.end()
  }

  signal pinsChanged(var ids, var before)
  signal runningReordered(var keys)

  function pinnedIds() {
    var ids = []
    for (let i = 0; i < drag.items.length; i++) if (drag.items[i].kind === "app" && drag.items[i].pinned) ids.push(drag.items[i].appId)
    return ids
  }

  // The pointer moved with the button down: a drag once it has gone past the threshold.
  function move(x, y) {
    const s = drag.surface
    if (!s.dragActive) {
      if (!DockReorder.isDrag(s.pressX, s.pressY, x, y)) return
      const started = drag.items[s.pressIndex]
      if (!started || started.kind !== "app") return
      s.dragKey = started.key
      s.dragActive = true
      s.dragPhase = "drag"
      s.over = false
    }
    s.dragX = x
    s.dragY = y
    const dragged = DockReorder.dragged(drag.items, s.dragKey)
    if (!dragged) return
    s.dragOff = dragged.pinned && DockReorder.offShelf(x, y, s.restShelf, drag.size)
    const where = DockReorder.plan(drag.items, s.slots, s.dragKey, x)
    const before = s.dragWhere
    if (!before || !where || before.section !== where.section || before.index !== where.index) s.dragWhere = where
  }

  // The button went up: the ghost settles into its slot, or fades out when the tile is taken off the dock; then `commit`.
  function drop() {
    const s = drag.surface
    if (s.dragPhase !== "drag") return
    s.dragOutcome = DockReorder.outcome(drag.items, s.dragKey, s.dragWhere, s.dragOff)
    s.dragPhase = "settle"
    if (s.dragOutcome.action === "unpin") drag.tileGhost.poof()
    else drag.tileGhost.settle()
  }

  function end() {
    const s = drag.surface
    s.dragActive = false
    s.dragPhase = ""
    s.dragKey = ""
    s.dragWhere = null
    s.dragOff = false
    s.dragOutcome = null
    drag.tileGhost.reset()
  }

  // The drag is over and its ghost has settled (or poofed): do what the drop means. The data changes first and the drag state clears last,
  // so the tiles, already where the preview put them, do not move again.
  function commit() {
    const outcome = drag.surface.dragOutcome
    if (outcome) {
      const before = drag.pinnedIds()
      if (outcome.action === "reorderPins" || outcome.action === "pin") drag.pinsChanged(outcome.ids, before)
      else if (outcome.action === "unpin") drag.pinsChanged(before.filter(function (id) { return id !== outcome.id }), before)
      else if (outcome.action === "reorderRunning") drag.runningReordered(outcome.keys)
    }
    drag.end()
  }
}
