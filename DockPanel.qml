// One dock on one screen (docs/SPEC.md "Surface", "Position"): the content of the layer surface that Service.qml declares for each screen in
// `displays.instanceScreens`. The surface is as big as its screen; only `input` (the mask) takes the pointer, so windows are not covered.
//
// Everything is laid out once, in the frame (DockPosition.js): as if the dock stood at the bottom of a `span` x `depth` surface. A left or right
// dock is that frame turned onto the screen's side by `frame`'s matrix, so the geometry, the magnification, the drag and the slide are the same
// code for every position. What the eye reads (an icon, a line of text) is stood upright again (Transformed.qml), and what is not part of the
// row (the label) is placed on the screen by mapping a point of the frame.
pragma ComponentBehavior: Bound
import QtQuick
import Quickshell.Hyprland
import "DockModel.js" as DockModel
import "DockGeometry.js" as DockGeometry
import "DockMagnify.js" as DockMagnify
import "DockStyle.js" as DockStyle
import "DockReorder.js" as DockReorder
import "DockAutohide.js" as DockAutohide
import "DockPosition.js" as DockPosition

Item {
  id: panel

  // The window (Service.qml's PanelWindow), Service.qml's root, the tiles (DockState.qml), the screens (DockDisplays.qml), the menu and the store.
  required property var window
  required property var dock
  required property var tiles
  required property var dockDisplays
  required property var dockMenu
  required property var dockStore

  readonly property var screen: panel.window.screen
  readonly property bool mapped: panel.window.visible
  readonly property int size: panel.dock.size
  readonly property var view: panel.dock.view

  // The frame: which side, and how long and deep it is (the screen's width and height for the bottom, swapped for a side).
  readonly property string position: panel.view.position
  readonly property bool vertical: DockPosition.vertical(panel.position)
  readonly property var shape: DockPosition.frame(panel.position, panel.width, panel.height)
  readonly property real span: panel.shape.span
  readonly property real depth: panel.shape.depth

  // The lengths, in px, derived from the tile size (DockGeometry.measures).
  readonly property var gm: DockGeometry.measures(panel.size)
  readonly property int shelfHeight: DockGeometry.shelfHeight(panel.size)
  readonly property int tileTop: panel.depth - DockGeometry.tileRise(panel.size) - panel.size
  readonly property var slots: DockGeometry.restSlots(panel.tiles.items, panel.size, panel.span)
  // Where each tile is in `slots` (by key), for the delegates, which are in a fixed order of their own.
  readonly property var indexOf: DockGeometry.indexByKey(panel.tiles.items)

  // Auto-hide (DockHide.qml, docs/SPEC.md "Auto-hide"): the dock slides off the screen's edge it stands on while it is hidden, or while it leaves for
  // another screen (follow), by moving the content toward that edge (the frame's down); a hidden dock takes no input here, its screen's edge strip
  // (DockEdge.qml) does. With auto-hide on the strip stays all the time, so a pointer resting on the screen's edge never loses the dock.
  readonly property string screenName: panel.screen ? panel.screen.name : ""
  readonly property var monitor: Hyprland.monitorFor(panel.screen)
  readonly property bool covered: DockAutohide.covered(panel.tiles.windows, panel.monitor && panel.monitor.activeWorkspace ? panel.monitor.activeWorkspace.id : -1)
  readonly property bool menuHere: panel.dockMenu.shown && panel.dockMenu.screen === panel.screen
  // The Apps panel is open on this screen: the dock stays, as it does for the menu.
  readonly property bool appsHere: panel.dock.appsScreen === panel.screen
  readonly property bool tucked: panel.dockDisplays.slidOut(panel.screenName) || (panel.view.autohide && !hide.shown)
  readonly property real tuckBy: DockGeometry.windowHeight(panel.size, panel.view.magnify)
  property real tuck: panel.tucked ? panel.tuckBy : 0
  Behavior on tuck { NumberAnimation { duration: DockAutohide.SLIDE_MS; easing.type: Easing.InOutCubic } }
  // Whether auto-hide has hidden it: a follow switch from a hidden dock goes at once.
  readonly property bool hidden: panel.view.autohide && !hide.shown
  onHiddenChanged: panel.dockDisplays.setHidden(panel.screenName, panel.hidden)

  // What takes input, in the screen's pixels, for the window's mask (Service.qml): the hit area (the frame's, turned onto the screen), but not
  // while the dock slides or is hidden.
  readonly property var input: panel.tuck === 0
    ? DockPosition.rectToScreen(panel.position, panel.width, panel.height, hit.rect) : { x: 0, y: 0, width: 0, height: 0 }

  DockHide {
    id: hide
    autohide: panel.view.autohide
    near: hit.pointerOn || panel.dockDisplays.edgeNear[panel.screenName] === true
    keep: panel.dragActive || panel.menuHere || panel.appsHere
    covered: panel.covered
  }

  Component.onCompleted: {
    panel.dockDisplays.register(panel.screenName, panel)
    panel.dockDisplays.setHidden(panel.screenName, panel.hidden)
  }
  Component.onDestruction: panel.dockDisplays.unregister(panel.screenName)

  // The pointer along the row, in the frame's pixels; kept after it leaves, while the magnification eases out.
  property real along: 0
  property bool placed: false
  property bool over: false
  onOverChanged: if (panel.over) panel.dock.refreshTrash()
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
  readonly property var previewItems: panel.dragActive ? DockReorder.preview(panel.tiles.items, panel.dragKey, panel.dragWhere, panel.dragOff) : panel.tiles.items
  readonly property var previewSlots: DockGeometry.restSlots(panel.previewItems, panel.size, panel.span)
  readonly property var previewCentres: DockGeometry.centresByKey(panel.previewItems, panel.size, panel.span)
  // The shelf of the row at rest as it is now: how far the pointer is from it decides whether a drop takes a tile off the dock.
  readonly property var restShelf: DockGeometry.restShelf(panel.slots, panel.size, panel.span, panel.depth)

  readonly property var lay: DockMagnify.layout(panel.slots, panel.placed ? panel.along : null, panel.size, panel.dock.ratio, panel.gm.gap, panel.engage)
  readonly property real rowStart: panel.dragActive && panel.previewSlots.length > 0 ? panel.previewSlots[0].a : panel.lay.start
  readonly property real rowEnd: panel.dragActive && panel.previewSlots.length > 0
    ? panel.previewSlots[panel.previewSlots.length - 1].a + panel.previewSlots[panel.previewSlots.length - 1].w : panel.lay.end
  readonly property real shelfX: panel.rowStart - panel.gm.side
  readonly property real shelfWidth: panel.rowEnd - panel.rowStart + panel.gm.side * 2
  readonly property real shelfY: panel.depth - panel.gm.edge - panel.shelfHeight
  readonly property int hovered: panel.over ? DockMagnify.tileAt(panel.lay, panel.slots, panel.size, panel.gm.gap, panel.along) : -1
  // How far from the screen's edge the biggest tile reaches.
  readonly property real topReach: DockGeometry.tileRise(panel.size) + Math.max(panel.size, panel.view.magnify) + 4

  // What a bar keeps of this screen (Hyprland's `reserved`), and so the room a side dock's label may use down the screen.
  readonly property var reserved: DockPosition.reservedOf(panel.monitor ? panel.monitor.lastIpcObject : null)
  readonly property var room: DockPosition.usable(panel.position, panel.width, panel.height, panel.reserved)

  // The caret's tip, where the label points, on the screen: the tile's centre along the row, and across the chip's gap from the shelf's far
  // side or from the magnified tile's, when that is further out.
  readonly property real tipAcross: Math.min(panel.shelfY, panel.tileTop + panel.size - panel.size * (panel.hovered >= 0 ? panel.lay.scales[panel.hovered] : 1))
    - DockStyle.GEOM.chipGap * panel.size
  readonly property var tip: DockPosition.toScreen(panel.position, panel.width, panel.height, panel.hovered >= 0 ? panel.lay.centers[panel.hovered] : 0,
    panel.tipAcross + panel.tuck)

  // Dragging a tile (DockDrag.qml, DockReorder.js)
  DockDrag {
    id: dragger
    surface: panel
    tileGhost: dragGhost
    items: panel.tiles.items
    size: panel.size
    onPinsChanged: function (ids, before) { panel.dockStore.savePins(ids, before) }
    onRunningReordered: function (keys) {
      panel.tiles.model = DockModel.withRunOrder(panel.tiles.model, keys)
      panel.tiles.refresh()
    }
  }

  onMappedChanged: if (!panel.mapped) dragger.end()

  // The frame, turned onto the screen; the content slides in it.
  Transformed {
    id: frame
    width: panel.span
    height: panel.depth
    matrix: DockPosition.frameMatrix(panel.position, panel.width)

    Item {
      id: content
      width: frame.width
      height: frame.height
      y: panel.tuck

      DockHit {
        id: hit
        dock: panel.dock
        surface: panel
        tiles: panel.tiles
        menu: panel.dockMenu
        dragControl: dragger
      }

      DockShelf {
        dock: panel.dock
        surface: panel
      }

      Repeater {
        model: panel.tiles.keys

        DockSlot {
          id: slot
          required property string modelData
          dock: panel.dock
          surface: panel
          key: slot.modelData
          item: panel.tiles.byKey[slot.modelData] ?? null
          onJumped: panel.dock.jumped(slot.modelData)
        }
      }

      DockGhost {
        id: dragGhost
        dock: panel.dock
        surface: panel
        item: panel.dragKey !== "" ? panel.tiles.byKey[panel.dragKey] : null
        onFinished: dragger.commit()
      }
    }
  }

  HoverLabel {
    readonly property var item: panel.hovered >= 0 ? panel.tiles.items[panel.hovered] : null
    wanted: panel.hovered >= 0
    text: item ? item.label : ""
    side: DockPosition.inward(panel.position)
    boundsWidth: panel.width
    boundsHeight: panel.height
    boundsTop: panel.room.top
    boundsBottom: panel.room.bottom
    pointX: panel.tip.x
    pointY: panel.tip.y
    size: panel.size
    chipColor: panel.dock.paint(panel.dock.tk.chip)
    chipEdge: panel.dock.paint(panel.dock.tk.chipEdge)
    textColor: panel.dock.paint(panel.dock.tk.chipText)
  }
}
