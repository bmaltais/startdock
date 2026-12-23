// The Apps panel (docs/SPEC.md "Apps panel"): what the Apps tile opens, after macOS 27's Apps view. A glass panel centred on the screen: a row of
// chips (one for each kind of app; one on shows only that kind), then the icons, seven to a row, scrolling; the first row is the apps the dock shows,
// under a hairline come all the others. The search field is a pill of its own above the panel: it reads "Applications" until something is typed,
// and then the panel lists what matches. Service.qml holds the surface (a PanelWindow as big as one screen, above the windows, with the keyboard
// while open) and this fills it. The rules (kinds, search, arrows, sizes) are DockApps.js's; the look is the menu's glass (DockStyle.js tokens) and the
// icons are the dock's own tiles (DockTile.qml, so they get the same plate).
pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Effects
import "DockApps.js" as DockApps
import "DockStyle.js" as DockStyle

Item {
  id: grid

  // The desktop entries, the ids of the apps the dock shows, the look's tokens, and the icon finder (IconResolver.qml).
  property var entries: []
  property var suggested: []
  property var tokens: DockStyle.tokens("dark")
  property var resolver: null

  // Open, and on which screen (null: none yet). `present` stays true while the panel fades out, so the surface stays up until it has.
  property bool shown: false
  property var screen: null
  readonly property bool present: grid.shown || sheet.opacity > 0.001

  property string query: ""
  property string category: ""
  property int selected: -1
  // The selected app as DockApps.keyAt names it: the selection follows the app when the list changes.
  property string pickedKey: ""
  readonly property bool searching: DockApps.searching(grid.query)

  readonly property var cfg: DockStyle.GRID
  property int appsScale: 100   // the appsScale setting, percent (icons, grid, panel)
  property int appsSearchScale: 100   // the appsSearchScale setting, percent (pill, header, chips)
  readonly property var lay: DockApps.layout(grid.width, grid.height, grid.cfg, grid.appsScale, grid.appsSearchScale)
  // The list is kept until the fade-out has ended.
  readonly property var model: grid.present ? DockApps.model(grid.entries, grid.suggested, grid.category, grid.query, grid.cfg.columns)
    : { chips: [], lead: [], rest: [], flat: [], positions: [] }
  // The selection's outline reaches past its icon: the icons start this far down in the scroller, which starts as far up.
  readonly property int inset: Math.max(0, Math.round((grid.lay.outline - grid.lay.icon) / 2))
  readonly property int rowHeight: grid.lay.icon + grid.lay.labelTop + grid.lay.labelHeight
  // Where the rest starts: below the first row and its hairline, when there is a first row.
  readonly property int restY: grid.inset + (grid.model.lead.length > 0 ? grid.rowHeight + grid.lay.leadBottom + 1 + grid.lay.restTop : 0)
  readonly property int restRows: Math.ceil(grid.model.rest.length / grid.cfg.columns)
  readonly property int gridHeight: grid.restY + grid.restRows * grid.rowHeight + Math.max(0, grid.restRows - 1) * grid.lay.rowGap + grid.lay.bottom

  // An app was chosen: the entry (the owner launches it).
  signal launched(var entry)

  // The panel as `layout` reports it (docs/testing.md): whether it is open, on which screen, what is typed, the chip that is on, the app selected and
  // how many are listed.
  function report() {
    var picked = grid.model.flat[grid.selected]
    return {
      shown: grid.shown, screen: grid.shown && grid.screen ? grid.screen.name : "", query: grid.query, category: grid.category,
      selected: picked ? picked.id : "", lead: grid.model.lead.length, listed: grid.model.flat.length, chips: grid.model.chips.map(function (chip) { return chip.title }),
      panel: grid.shown ? { x: sheet.x, y: sheet.y + panel.y, width: panel.width, height: panel.height } : null,
    }
  }

  function paint(token) { return Qt.rgba(token[0] / 255, token[1] / 255, token[2] / 255, token[3]) }

  function open(screen) {
    grid.screen = screen
    grid.query = ""
    grid.category = ""
    grid.select(-1)
    scroller.contentY = 0
    chipRow.contentX = 0
    grid.shown = true
    keys.forceActiveFocus()
  }

  function close() { grid.shown = false }

  function toggle(screen) {
    if (grid.shown) grid.close()
    else grid.open(screen)
  }

  function launch(entry) {
    if (!entry) return
    grid.close()
    grid.launched(entry)
  }

  // A chip turned on or off (an empty key: all apps).
  function pick(key) {
    grid.category = key
    grid.select(-1)
    scroller.contentY = 0
  }

  // What is listed changed (typing, a chip, new apps): keep the selection on an app that is there.
  onModelChanged: grid.select(DockApps.locate(grid.model, grid.pickedKey, grid.selected))

  function select(index) {
    grid.selected = index
    grid.pickedKey = DockApps.keyAt(grid.model, index)
  }

  // Keep the selected app in view.
  function reveal(cell) {
    var margin = Math.round(grid.lay.icon * 0.2)
    if (cell.y - margin < scroller.contentY) scroller.contentY = Math.max(0, cell.y - margin)
    else if (cell.y + cell.height + margin > scroller.contentY + scroller.height) scroller.contentY = Math.min(scroller.contentHeight - scroller.height, cell.y + cell.height + margin - scroller.height)
  }

  // A click anywhere outside the panel closes it. The surface covers one screen but holds the keyboard: when the pointer leaves it (for another
  // screen) or the keyboard goes elsewhere, the panel closes.
  MouseArea {
    anchors.fill: parent
    acceptedButtons: Qt.AllButtons
    onPressed: grid.close()
  }

  HoverHandler {
    onHoveredChanged: if (!hovered && grid.shown) grid.close()
  }

  FocusScope {
    id: keys
    anchors.fill: parent
    focus: grid.shown
    onActiveFocusChanged: if (!keys.activeFocus) grid.close()
    Keys.onPressed: function (event) {
      var direction = ({ [Qt.Key_Left]: "left", [Qt.Key_Right]: "right", [Qt.Key_Up]: "up", [Qt.Key_Down]: "down", [Qt.Key_Home]: "home", [Qt.Key_End]: "end" })[event.key]
      var typing = !(event.modifiers & (Qt.ControlModifier | Qt.AltModifier | Qt.MetaModifier))
      var next = typing ? DockApps.edited(grid.query, event.key === Qt.Key_Backspace ? "Backspace" : "", event.text) : null
      if (event.key === Qt.Key_Escape) {
        if (grid.query) {
          grid.query = ""
          grid.select(-1)
        } else {
          grid.close()
        }
      } else if (direction) {
        grid.select(DockApps.navigate(grid.model, grid.selected, direction))
      } else if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) {
        // A held key repeats: only the press itself launches.
        if (!event.isAutoRepeat) grid.launch(grid.model.flat[grid.selected >= 0 ? grid.selected : (grid.searching ? 0 : -1)])
      } else if (event.key === Qt.Key_Tab) {
        grid.pick(DockApps.nextChip(grid.model.chips, grid.category))
      } else if (next !== null) {
        grid.query = next
        grid.select(DockApps.searching(next) ? 0 : -1)
        scroller.contentY = 0
      } else {
        return
      }
      event.accepted = true
    }
  }

  Item {
    id: sheet
    width: grid.lay.panelWidth
    height: grid.lay.pillHeight + grid.lay.pillGap + grid.lay.panelHeight
    anchors.centerIn: parent
    opacity: grid.shown ? 1 : 0
    scale: grid.shown ? 1 : grid.cfg.openScale

    Behavior on opacity { NumberAnimation { duration: grid.cfg.fadeMs; easing.type: Easing.OutCubic } }
    Behavior on scale { NumberAnimation { duration: grid.cfg.fadeMs; easing.type: Easing.OutCubic } }

    // The search field: a pill of glass above the panel. A magnifier and the text typed, or "Applications" until something is.
    Item {
      id: pill
      width: grid.lay.pillWidth
      height: grid.lay.pillHeight
      anchors.horizontalCenter: parent.horizontalCenter

      Rectangle {
        anchors.fill: parent
        radius: height / 2
        color: grid.paint(grid.tokens.menuTint)
        border.width: 1
        border.color: grid.paint(grid.tokens.menuHairline)
        layer.enabled: true
        layer.effect: MultiEffect {
          shadowEnabled: true
          shadowColor: grid.paint(grid.tokens.menuShadow)
          shadowBlur: DockStyle.MENU.shadowBlur
          shadowVerticalOffset: grid.lay.icon * grid.cfg.shadowOffset
          blurMax: 40
        }
      }

      Rectangle {
        anchors.fill: parent
        anchors.margins: 1
        radius: height / 2
        color: "transparent"
        border.width: 1
        border.color: grid.paint(grid.tokens.menuEdge)
      }

      // The pill takes a click without closing the panel.
      MouseArea {
        anchors.fill: parent
        acceptedButtons: Qt.AllButtons
      }

      Item {
        id: glass
        x: Math.round(grid.lay.pillHeight * 0.4)
        anchors.verticalCenter: parent.verticalCenter
        width: grid.lay.glyph
        height: grid.lay.glyph

        Rectangle {
          width: glass.width * 0.7
          height: width
          radius: width / 2
          color: "transparent"
          border.width: Math.max(2, Math.round(glass.width * 0.1))
          border.color: grid.paint(grid.tokens.menuTextDim)
        }

        Rectangle {
          width: Math.max(2, Math.round(glass.width * 0.1))
          height: glass.width * 0.5
          radius: width / 2
          x: glass.width * 0.775 - width / 2
          y: glass.width * 0.775 - height / 2
          rotation: -45
          color: grid.paint(grid.tokens.menuTextDim)
        }
      }

      Text {
        id: field
        anchors.left: glass.right
        anchors.leftMargin: Math.round(grid.lay.pillHeight * 0.25)
        anchors.right: parent.right
        anchors.rightMargin: Math.round(grid.lay.pillHeight * 0.4)
        anchors.verticalCenter: parent.verticalCenter
        textFormat: Text.PlainText
        text: grid.query || "Applications"
        elide: Text.ElideLeft
        color: grid.paint(grid.query ? grid.tokens.menuText : grid.tokens.menuTextDim)
        font.pixelSize: grid.lay.fieldFont
      }

      // The caret, after the text typed.
      Rectangle {
        visible: grid.shown && grid.query !== "" && blink.on
        x: field.x + Math.min(field.contentWidth, field.width) + 2
        anchors.verticalCenter: field.verticalCenter
        width: 2
        height: grid.lay.fieldFont
        color: grid.paint(grid.tokens.menuText)
      }

      Timer {
        id: blink
        property bool on: true
        interval: 530
        repeat: true
        running: grid.shown && grid.query !== ""
        onTriggered: blink.on = !blink.on
      }
    }

    Item {
      id: panel
      y: grid.lay.pillHeight + grid.lay.pillGap
      width: parent.width
      // As tall as what it lists, up to the panel's own height.
      height: Math.min(grid.lay.panelHeight, grid.lay.chipTop + grid.lay.chipHeight + grid.lay.gridTop + grid.gridHeight)

      Rectangle {
        anchors.fill: parent
        radius: grid.lay.radius
        color: grid.paint(grid.tokens.menuTint)
        border.width: 1
        border.color: grid.paint(grid.tokens.menuHairline)
        layer.enabled: true
        layer.effect: MultiEffect {
          shadowEnabled: true
          shadowColor: grid.paint(grid.tokens.menuShadow)
          shadowBlur: DockStyle.MENU.shadowBlur
          shadowVerticalOffset: grid.lay.icon * grid.cfg.shadowOffset
          blurMax: 40
        }
      }

      // The light inner line of the rim, inside the dark hairline (as the menu's panels have).
      Rectangle {
        anchors.fill: parent
        anchors.margins: 1
        radius: grid.lay.radius - 1
        color: "transparent"
        border.width: 1
        border.color: grid.paint(grid.tokens.menuEdge)
      }

      // The panel takes a click anywhere on it without closing.
      MouseArea {
        anchors.fill: parent
        acceptedButtons: Qt.AllButtons
      }

      // The chips, one for each kind of app: a click turns one on (the others off) or off again.
      Flickable {
        id: chipRow
        x: grid.lay.pad
        y: grid.lay.chipTop
        width: grid.lay.content
        height: grid.lay.chipHeight
        contentWidth: chips.width
        contentHeight: height
        clip: true
        flickableDirection: Flickable.HorizontalFlick
        boundsBehavior: Flickable.StopAtBounds
        visible: !grid.searching

        Row {
          id: chips
          spacing: grid.lay.chipGap

          Repeater {
            model: grid.model.chips

            Rectangle {
              id: chip

              required property var modelData
              readonly property bool on: grid.category === chip.modelData.key

              width: label.implicitWidth + grid.lay.chipPad * 2
              height: grid.lay.chipHeight
              radius: Math.round(height * grid.cfg.chipRadius)
              color: chip.on ? grid.paint(grid.tokens.menuTextDim) : grid.paint(grid.tokens.menuSep)

              Text {
                id: label
                anchors.centerIn: parent
                textFormat: Text.PlainText
                text: chip.modelData.title
                color: chip.on ? grid.paint(grid.tokens.menuText) : grid.paint(grid.tokens.menuTextDim)
                font.pixelSize: grid.lay.chipFont
              }

              MouseArea {
                anchors.fill: parent
                cursorShape: Qt.PointingHandCursor
                onClicked: grid.pick(chip.on ? "" : chip.modelData.key)
              }
            }
          }
        }
      }

      Flickable {
        id: scroller
        x: grid.lay.pad
        y: (!grid.searching ? grid.lay.chipTop + grid.lay.chipHeight + grid.lay.gridTop : grid.lay.chipTop) - grid.inset
        width: grid.lay.content
        height: panel.height - y
        contentWidth: width
        contentHeight: grid.gridHeight
        clip: true
        boundsBehavior: Flickable.StopAtBounds

        // The first row, the apps the dock shows, and the hairline under it.
        Rectangle {
          visible: grid.model.lead.length > 0
          y: grid.inset + grid.rowHeight + grid.lay.leadBottom
          width: parent.width
          height: 1
          color: grid.paint(grid.tokens.menuSep)
        }

        Repeater {
          model: grid.model.flat

          Item {
            id: cell

            required property var modelData
            required property int index
            readonly property var at: grid.model.positions[cell.index] ?? { row: 0, col: 0 }
            readonly property bool lead: cell.index < grid.model.lead.length
            readonly property bool on: grid.selected === cell.index
            // Cells far from the window are not drawn (a long list holds hundreds of icons).
            readonly property bool near: cell.y + cell.height > scroller.contentY - grid.rowHeight && cell.y < scroller.contentY + scroller.height + grid.rowHeight

            x: cell.at.col * grid.lay.column
            y: cell.lead ? grid.inset : grid.restY + (cell.at.row - (grid.model.lead.length > 0 ? 1 : 0)) * (grid.rowHeight + grid.lay.rowGap)
            width: grid.lay.column
            height: grid.rowHeight

            onOnChanged: if (cell.on) grid.reveal(cell)

            Loader {
              anchors.fill: parent
              active: cell.near

              sourceComponent: Item {
                // The selection: a thin outline around the icon.
                Rectangle {
                  visible: cell.on
                  width: grid.lay.outline
                  height: width
                  x: Math.round((cell.width - width) / 2)
                  y: Math.round((grid.lay.icon - height) / 2)
                  radius: grid.lay.outlineRadius
                  color: "transparent"
                  border.width: 2
                  border.color: grid.paint(grid.tokens.menuTextDim)
                }

                DockTile {
                  x: Math.round((cell.width - grid.lay.icon) / 2)
                  size: grid.lay.icon
                  maxSize: grid.lay.icon
                  iconSource: grid.resolver && cell.modelData.icon ? grid.resolver.source(cell.modelData.icon) : ""
                  letter: DockApps.nameOf(cell.modelData).charAt(0).toUpperCase()
                  letterTop: grid.paint(grid.tokens.letterTop)
                  letterBottom: grid.paint(grid.tokens.letterBottom)
                  shadowColor: grid.paint(grid.tokens.iconShadow)
                  plateTop: grid.paint(grid.tokens.plateTop)
                  plateBottom: grid.paint(grid.tokens.plateBottom)
                  plateEdge: grid.paint(grid.tokens.plateEdge)
                }

                Text {
                  x: 4
                  y: grid.lay.icon + grid.lay.labelTop
                  width: cell.width - 8
                  height: grid.lay.labelHeight
                  textFormat: Text.PlainText
                  text: DockApps.nameOf(cell.modelData)
                  horizontalAlignment: Text.AlignHCenter
                  verticalAlignment: Text.AlignVCenter
                  elide: Text.ElideRight
                  maximumLineCount: 1
                  color: grid.paint(grid.tokens.menuText)
                  font.pixelSize: grid.lay.labelFont
                }
              }
            }

            MouseArea {
              anchors.fill: parent
              cursorShape: Qt.PointingHandCursor
              onClicked: grid.launch(cell.modelData)
            }
          }
        }

        // The scrollbar: thin, rounded, translucent, inset from the panel's edge (only while there is more than fits); its track runs from the
        // chips' bottom to the panel's rounded end.
        Rectangle {
          readonly property real trackTop: grid.lay.chipTop + grid.lay.chipHeight + Math.round(grid.lay.gridTop * 0.2)
          readonly property real room: panel.height - trackTop - grid.lay.radius
          visible: scroller.contentHeight > scroller.height
          parent: panel
          x: panel.width - width - grid.lay.barInset
          y: trackTop + (room - height) * (scroller.contentHeight > scroller.height ? scroller.contentY / (scroller.contentHeight - scroller.height) : 0)
          width: grid.lay.barWidth
          height: Math.max(width * 4, room * scroller.height / scroller.contentHeight)
          radius: width / 2
          color: grid.paint(grid.tokens.menuTextDim)
          opacity: grid.cfg.barOpacity
        }
      }
    }
  }
}
