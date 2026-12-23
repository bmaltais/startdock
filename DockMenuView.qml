// The right-click menu of a tile (docs/SPEC.md "Menu"): the content of a surface of its own that covers the screen above the windows
// (Service.qml declares the PanelWindow, so qmllint's one "PanelWindow is not creatable" entry stays the only one), so a click anywhere
// else closes it, with the glass panel (and a submenu beside it) drawn at the tile. The rows and the keyboard rule are DockMenu.js's; the
// look is DockStyle.MENU's and the theme's accent. Choosing a row says which action it names, the owner runs it.
pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Effects
import "DockMenu.js" as DockMenu
import "DockStyle.js" as DockStyle

Item {
  id: menu

  property var tokens: DockStyle.tokens("dark")
  property color accent: "#0a6cff"
  // Rows (DockMenu.rows), and where the tile is: the dock's side, and the tile's box on the screen (as magnified).
  property var rows: []
  property string position: "bottom"
  property var tile: ({ x: 0, y: 0, width: 0, height: 0 })
  property bool shown: false
  // The index of the row the keyboard or pointer is on in the panel, and in the submenu (-1: none).
  property int current: -1
  property int subCurrent: -1
  property bool subOpen: false
  // The row of the panel that has asked to be confirmed (-1: none): a row with a `confirm` (Empty Trash) turns into it on the first choice and
  // runs on the second. Moving to another row takes it back.
  property int armed: -1
  // When it was armed (ms): DockMenu.pick refuses a confirm that comes within DockMenu.CONFIRM_GUARD_MS, as a double click or a held key would.
  property real armedAt: 0

  readonly property var cfg: DockStyle.MENU
  readonly property var submenuRows: menu.subOpen && menu.rows[menu.current] ? menu.rows[menu.current].children || [] : []

  signal chosen(var action)
  signal dismissed()

  onCurrentChanged: if (menu.armed !== menu.current) menu.armed = -1

  visible: menu.shown

  function paint(token) { return Qt.rgba(token[0] / 255, token[1] / 255, token[2] / 255, token[3]) }

  function open(list, position, tile) {
    menu.rows = list
    menu.position = position
    menu.tile = tile
    menu.subOpen = false
    menu.subCurrent = -1
    menu.current = -1
    menu.armed = -1
    menu.shown = true
    focusKeeper.forceActiveFocus()
  }

  function close() {
    if (!menu.shown) return
    menu.shown = false
    menu.subOpen = false
    menu.dismissed()
  }

  // Choose `row`, the row `index` of the main panel (`main`) or of the submenu. One that asks to be confirmed is armed and the menu stays open.
  function choose(row, index, main) {
    var now = Date.now()
    var step = DockMenu.pick(row, main && menu.armed === index ? menu.armedAt : null, now)
    if (step.armed) {
      if (menu.armed !== index) {
        menu.armed = index
        menu.armedAt = now
      }
      return
    }
    if (!step.run) return
    menu.close()
    menu.chosen(step.run)
  }

  function move(dir) {
    if (menu.subOpen) menu.subCurrent = DockMenu.step(menu.submenuRows, menu.subCurrent, dir)
    else menu.current = DockMenu.step(menu.rows, menu.current, dir)
  }

  function activate() {
    if (menu.subOpen) {
      menu.choose(menu.submenuRows[menu.subCurrent], menu.subCurrent, false)
    } else if (menu.rows[menu.current] && menu.rows[menu.current].kind === "submenu") {
      menu.openSub(true)
    } else {
      menu.choose(menu.rows[menu.current], menu.current, true)
    }
  }

  // The submenu beside the row; from the keyboard its first row is selected, from the pointer none is until it is over one.
  function openSub(fromKeyboard) {
    menu.subOpen = true
    menu.subCurrent = fromKeyboard ? DockMenu.step(menu.submenuRows, -1, 1) : -1
  }

  // Anywhere outside the panels: close.
  // The surface covers one screen but holds the keyboard: when the pointer leaves it (for another screen) or the keyboard goes elsewhere,
  // the menu closes.
  MouseArea {
    anchors.fill: parent
    acceptedButtons: Qt.AllButtons
    onPressed: menu.close()
  }

  HoverHandler {
    onHoveredChanged: if (!hovered && menu.shown) menu.close()
  }

  FocusScope {
    id: focusKeeper
    anchors.fill: parent
    focus: menu.shown
    onActiveFocusChanged: if (!focusKeeper.activeFocus) menu.close()
    Keys.onPressed: function (event) {
      if (event.key === Qt.Key_Escape) {
        if (menu.subOpen) menu.subOpen = false
        else menu.close()
      } else if (event.key === Qt.Key_Down) {
        menu.move(1)
      } else if (event.key === Qt.Key_Up) {
        menu.move(-1)
      } else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter || event.key === Qt.Key_Space) {
        // A held key repeats: only the press itself chooses.
        if (!event.isAutoRepeat) menu.activate()
      } else if (event.key === Qt.Key_Right) {
        if (!menu.subOpen && menu.rows[menu.current] && menu.rows[menu.current].kind === "submenu") menu.openSub(true)
      } else if (event.key === Qt.Key_Left) {
        menu.subOpen = false
      } else {
        return
      }
      event.accepted = true
    }
  }

  component Panel: Item {
    id: panel
    property var list: []
    property int selected: -1
    // Whether this panel's rows are the ones the keyboard is on, and the row that has asked to be confirmed (-1: none).
    property bool live: true
    property int armed: -1
    signal hovered(int index)
    signal picked(int index)

    implicitWidth: Math.min(menu.cfg.maxWidth, Math.max(menu.cfg.minWidth, column.implicitWidth + menu.cfg.inset * 2))
    implicitHeight: column.implicitHeight + menu.cfg.inset * 2
    width: implicitWidth
    height: implicitHeight

    Rectangle {
      id: glass
      anchors.fill: parent
      radius: menu.cfg.radius
      color: menu.paint(menu.tokens.menuTint)
      border.width: menu.cfg.rim
      border.color: menu.paint(menu.tokens.menuHairline)
      layer.enabled: true
      layer.effect: MultiEffect {
        shadowEnabled: true
        shadowColor: menu.paint(menu.tokens.menuShadow)
        shadowBlur: menu.cfg.shadowBlur
        shadowVerticalOffset: menu.cfg.shadowOffset
        blurMax: 40
      }
    }

    // The panel itself takes a click anywhere on it (a separator, the padding) without closing the menu.
    MouseArea {
      anchors.fill: parent
      acceptedButtons: Qt.AllButtons
    }

    // The light inner line of the rim, inside the dark hairline (the system menu has both).
    Rectangle {
      anchors.fill: parent
      anchors.margins: menu.cfg.rim
      radius: menu.cfg.radius - menu.cfg.rim
      color: "transparent"
      border.width: menu.cfg.rim
      border.color: menu.paint(menu.tokens.menuEdge)
    }

    Column {
      id: column
      x: menu.cfg.inset
      y: menu.cfg.inset
      width: panel.width - menu.cfg.inset * 2

      Repeater {
        model: panel.list

        Item {
          id: row
          required property var modelData
          required property int index
          readonly property bool isSep: row.modelData.kind === "sep"
          readonly property bool on: panel.live && panel.selected === row.index && DockMenu.selectable(row.modelData)
          readonly property bool asking: panel.armed === row.index
          width: column.width
          height: row.isSep ? menu.cfg.sepHeight : menu.cfg.rowHeight
          implicitWidth: label.implicitWidth + menu.cfg.rowInset + menu.cfg.textInset * 2 + menu.cfg.markWidth + (row.modelData.kind === "submenu" ? 18 : 0)

          Rectangle {
            visible: row.isSep
            x: menu.cfg.rowInset
            width: parent.width - menu.cfg.rowInset * 2
            height: 1
            anchors.verticalCenter: parent.verticalCenter
            color: menu.paint(menu.tokens.menuSep)
          }

          Rectangle {
            visible: !row.isSep
            x: menu.cfg.rowInset - menu.cfg.inset
            anchors.verticalCenter: parent.verticalCenter
            width: parent.width - (menu.cfg.rowInset - menu.cfg.inset) * 2
            height: menu.cfg.rowHeight
            radius: menu.cfg.rowRadius
            color: row.asking ? menu.paint(menu.tokens.menuDanger) : row.on ? menu.accent : "transparent"
          }

          Text {
            id: mark
            visible: !row.isSep
            x: menu.cfg.textInset - 2
            anchors.verticalCenter: parent.verticalCenter
            textFormat: Text.PlainText
            text: row.modelData.marker === "check" || row.modelData.checked ? "\u2713" : row.modelData.marker === "diamond" ? "\u25C6" : ""
            color: row.on ? menu.paint(menu.tokens.menuOnAccent) : menu.paint(menu.tokens.menuText)
            font.pixelSize: menu.cfg.fontPx
          }

          Text {
            id: label
            visible: !row.isSep
            x: menu.cfg.textInset + menu.cfg.markWidth - 2
            anchors.verticalCenter: parent.verticalCenter
            textFormat: Text.PlainText
            text: DockMenu.labelOf(row.modelData, row.asking) ?? ""
            elide: Text.ElideRight
            width: Math.min(implicitWidth, row.width - x - menu.cfg.textInset)
            color: row.on || row.asking ? menu.paint(menu.tokens.menuOnAccent)
              : row.modelData.enabled === false ? menu.paint(menu.tokens.menuTextDim) : menu.paint(menu.tokens.menuText)
            font.pixelSize: menu.cfg.fontPx
            font.weight: row.modelData.kind === "header" ? Font.Bold : Font.Normal
          }

          Text {
            visible: row.modelData.kind === "submenu"
            anchors.right: parent.right
            anchors.rightMargin: menu.cfg.textInset
            anchors.verticalCenter: parent.verticalCenter
            textFormat: Text.PlainText
            text: "\u203A"
            color: label.color
            font.pixelSize: menu.cfg.fontPx + 3
          }

          MouseArea {
            anchors.fill: parent
            enabled: !row.isSep
            hoverEnabled: true
            onEntered: panel.hovered(row.index)
            onClicked: panel.picked(row.index)
            // The second click of a double click is not a second choice.
            onDoubleClicked: function (mouse) { mouse.accepted = true }
          }
        }
      }
    }
  }

  Panel {
    id: main
    list: menu.rows
    selected: menu.current
    armed: menu.armed
    visible: menu.shown
    readonly property var at: DockMenu.place(menu.position, menu.tile, main.width, main.height, { width: menu.width, height: menu.height }, menu.cfg.margin, menu.cfg.gap)
    x: main.at.x
    y: main.at.y
    onHovered: function (index) {
      menu.current = index
      menu.subOpen = false
      if (menu.rows[index] && menu.rows[index].kind === "submenu") menu.openSub(false)
    }
    onPicked: function (index) {
      if (menu.rows[index] && menu.rows[index].kind === "submenu") menu.openSub(false)
      else menu.choose(menu.rows[index], index, true)
    }
  }

  Panel {
    id: sub
    list: menu.submenuRows
    selected: menu.subCurrent
    visible: menu.shown && menu.subOpen
    // Level with the Options row, to the side of the panel that has room.
    readonly property string side: DockMenu.submenuSide(menu.position, main.x, main.width, sub.width, menu.width, menu.cfg.margin)
    x: Math.max(menu.cfg.margin, Math.min(menu.width - sub.width - menu.cfg.margin,
      sub.side === "right" ? main.x + main.width - menu.cfg.submenuOverlap : main.x - sub.width + menu.cfg.submenuOverlap))
    y: main.y + menu.cfg.inset + menu.rowTop(menu.current) - menu.cfg.inset
    onHovered: function (index) { menu.subCurrent = index }
    onPicked: function (index) { menu.choose(menu.submenuRows[index], index, false) }
  }

  // The top of a row of the panel, from the panel's first row.
  function rowTop(index) {
    var top = 0
    for (let i = 0; i < index && i < menu.rows.length; i++) top += menu.rows[i].kind === "sep" ? menu.cfg.sepHeight : menu.cfg.rowHeight
    return top
  }
}
