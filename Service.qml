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

Item {
  id: root

  // Injected by omarchy-shell.
  property var shell: null

  readonly property string pluginId: root.shell && root.shell.pluginId ? root.shell.pluginId : "io.github.bmaltais.startdock"

  // ---- settings (shell.json's entry for this plugin)
  property var view: DockConfig.effectiveView(null)
  readonly property int size: root.view.size
  readonly property real ratio: root.view.magnify > 0 ? root.view.magnify / root.size : 1
  readonly property string look: DockStyle.lookFor(root.view.colorScheme,
    DockStyle.luminance(Commons.Color.background.r, Commons.Color.background.g, Commons.Color.background.b))
  readonly property var tk: DockStyle.tokens(root.look)

  function paint(token) { return Qt.rgba(token[0] / 255, token[1] / 255, token[2] / 255, token[3]) }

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

    onLoaded: root.view = DockConfig.effectiveView(DockConfig.findPluginEntry(shellConfigFile.parsed(), root.pluginId))
    onLoadFailed: root.view = DockConfig.effectiveView(null)
    onFileChanged: reload()
  }

  onViewChanged: dockState.refresh()

  // ---- the tiles: pins and running apps, from DockModel
  QtObject {
    id: dockState

    property var model: DockModel.newState()
    property var items: []
    property var byKey: ({})
    property var keys: []
    property string keyList: ""
    property bool held: false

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
      })
      dockState.model = next.state
      dockState.held = next.held
      if (!next.changed) return
      var map = {}
      var keys = []
      for (let i = 0; i < next.items.length; i++) {
        map[next.items[i].key] = next.items[i]
        keys.push(next.items[i].key)
      }
      dockState.byKey = map
      dockState.items = next.items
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

  function activate(item) {
    var action = DockModel.clickAction(item)
    if (action.type === "focus") {
      const focus = DockHyprland.focusWindow(action.address)
      if (focus) Quickshell.execDetached(focus)
      return
    }
    var launch = DockHyprland.launchApp(item.app)
    if (!launch) return
    Quickshell.execDetached(launch)
    root.startBounce(item.key)
  }

  // `omarchy-shell io.github.bmaltais.startdock layout`: where the shelf and the tiles are, in the surface's pixels (the devkit's `dev layout`).
  IpcHandler {
    target: "io.github.bmaltais.startdock"
    function layout(): string {
      var rects = []
      for (let i = 0; i < dockState.items.length; i++) {
        const item = dockState.items[i]
        if (item.kind !== "app") continue
        const scale = panel.lay.scales[i]
        rects.push({ key: item.key, label: item.label, running: item.running, dimmed: item.dimmed, bouncing: !!root.bounces[item.key],
          x: Math.round(panel.lay.centers[i] - root.size * scale / 2), y: Math.round(panel.tileTop + root.size - root.size * scale),
          width: Math.round(root.size * scale), height: Math.round(root.size * scale), scale: scale })
      }
      return JSON.stringify({ screen: { width: panel.width, height: panel.height }, look: root.look, engage: panel.engage,
        shelf: { x: panel.shelfX, y: panel.shelfY, width: panel.shelfWidth, height: panel.shelfHeight }, tiles: rects })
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

    implicitHeight: DockGeometry.windowHeight(root.size, root.view.magnify)

    readonly property int shelfHeight: DockGeometry.shelfHeight(root.size)
    readonly property int tileTop: panel.height - DockGeometry.EDGE - DockGeometry.PADOUT - root.size
    readonly property var slots: DockGeometry.restSlots(dockState.items, root.size, panel.width)

    // The pointer along the row, in the surface's pixels; kept after it leaves, while the magnification eases out.
    property real along: 0
    property bool placed: false
    property bool over: false
    property real engage: panel.over ? 1 : 0
    Behavior on engage { NumberAnimation { duration: 180; easing.type: Easing.OutCubic } }

    readonly property var lay: DockMagnify.layout(panel.slots, panel.placed ? panel.along : null, root.size, root.ratio,
      DockGeometry.GAP, panel.engage)
    readonly property real shelfX: panel.lay.start - DockGeometry.SIDE
    readonly property real shelfWidth: panel.lay.end - panel.lay.start + DockGeometry.SIDE * 2
    readonly property real shelfY: panel.height - DockGeometry.EDGE - panel.shelfHeight
    readonly property int hovered: panel.over ? DockMagnify.tileAt(panel.lay, panel.slots, root.size, DockGeometry.GAP, panel.along) : -1
    // How far above the screen edge the biggest tile reaches.
    readonly property real topReach: DockGeometry.EDGE + DockGeometry.PADOUT + Math.max(root.size, root.view.magnify) + 4

    // The part of the surface that takes the pointer: the shelf, and while the pointer is on it the room the magnified tiles rise into.
    Item {
      id: hit
      x: panel.shelfX
      width: panel.shelfWidth
      height: (panel.over ? panel.topReach : panel.shelfHeight + DockGeometry.EDGE)
      y: panel.height - hit.height

      MouseArea {
        anchors.fill: parent
        hoverEnabled: true
        acceptedButtons: Qt.LeftButton

        function track(mouse) {
          panel.along = mouse.x + hit.x
          panel.placed = true
          panel.over = containsMouse && DockMagnify.engaged(panel.along, panel.height - (mouse.y + hit.y),
            [panel.shelfX, panel.shelfX + panel.shelfWidth], panel.topReach)
        }

        onPositionChanged: function (mouse) { track(mouse) }
        onEntered: panel.over = true
        onExited: panel.over = false
        onClicked: function (mouse) {
          track(mouse)
          var at = DockMagnify.tileAt(panel.lay, panel.slots, root.size, DockGeometry.GAP, mouse.x + hit.x)
          if (at >= 0) root.activate(dockState.items[at])
        }
      }
    }

    mask: Region { item: hit }

    // The shelf: tint, edge, top highlight, shadow. Hyprland blurs what is behind it (docs/SPEC.md "Blur").
    Squircle {
      id: shelf
      x: panel.shelfX
      y: panel.shelfY
      width: panel.shelfWidth
      height: panel.shelfHeight
      radius: DockGeometry.shelfRadius(root.size)
      fillColor: root.paint(root.tk.tint)
      edgeColor: root.paint(root.tk.edge)
      edgeWidth: 1
      highlightColor: root.paint(root.tk.highlight)
      highlightHeight: 7
      layer.enabled: true
      layer.effect: MultiEffect {
        shadowEnabled: true
        shadowColor: root.paint(root.tk.shadow)
        shadowBlur: 0.7
        shadowVerticalOffset: 6
        blurMax: 32
      }
    }

    Repeater {
      model: dockState.keys

      Item {
        id: slot
        required property int index
        required property string modelData
        readonly property var item: dockState.byKey[slot.modelData]
        readonly property real center: panel.lay.centers[slot.index] ?? 0

        Rectangle {
          visible: !!slot.item && slot.item.kind === "sep"
          width: 1
          height: root.size * 0.7
          x: slot.center - 0.5
          y: panel.tileTop + root.size * 0.15
          radius: 0.5
          color: root.paint(root.tk.line)
        }

        Rectangle {
          visible: !!slot.item && slot.item.kind === "app" && slot.item.running && root.view.indicators
          width: DockGeometry.DOT
          height: DockGeometry.DOT
          radius: DockGeometry.DOT / 2
          x: slot.center - DockGeometry.DOT / 2
          y: panel.shelfY + DockGeometry.dotTop(root.size)
          color: root.paint(root.tk.dot)
          opacity: slot.item && slot.item.dimmed ? 0.45 : 1
        }

        DockTile {
          visible: !!slot.item && slot.item.kind === "app"
          x: slot.center - root.size / 2
          y: panel.tileTop
          size: root.size
          maxSize: Math.max(root.size, root.view.magnify)
          magnification: panel.lay.scales[slot.index] ?? 1
          iconSource: slot.item ? root.iconFor(slot.item) : ""
          letter: slot.item && slot.item.letter ? slot.item.letter : ""
          bouncing: !!root.bounces[slot.modelData]
          letterTop: root.paint(root.tk.letterTop)
          letterBottom: root.paint(root.tk.letterBottom)
          shadowColor: root.paint(root.tk.shadow)
          onJumped: root.jumped(slot.modelData)
        }
      }
    }

    HoverLabel {
      readonly property var item: panel.hovered >= 0 ? dockState.items[panel.hovered] : null
      wanted: panel.hovered >= 0
      text: item ? item.label : ""
      boundsWidth: panel.width
      pointX: panel.hovered >= 0 ? panel.lay.centers[panel.hovered] : 0
      pointY: panel.tileTop + root.size - root.size * (panel.hovered >= 0 ? panel.lay.scales[panel.hovered] : 1) - 6
      chipColor: root.paint(root.tk.chip)
      chipEdge: root.paint(root.tk.chipEdge)
      textColor: root.paint(root.tk.chipText)
    }
  }
}
