import QtQuick
import QtQuick.Layouts
import org.kde.kirigami as Kirigami

/**
 * The time, and the date on a second line. Plain text, in the panel colours,
 * sized like the stock clock. Used by the panel item and by the card item when
 * Plasma draws it inside a panel.
 */
Item {
    id: clock

    property color ink: Kirigami.Theme.textColor
    property color muted: Kirigami.Theme.disabledTextColor
    property bool vertical: false
    property string timeText: ""
    property string dateText: ""

    readonly property real pad: Kirigami.Units.smallSpacing

    implicitWidth: column.implicitWidth + pad * 2
    implicitHeight: Kirigami.Units.gridUnit * 1.5

    Item {
        anchors.centerIn: parent
        width: clock.vertical ? clock.height : clock.width
        height: clock.vertical ? clock.width : clock.height
        rotation: clock.vertical ? -90 : 0

        Column {
            id: column
            anchors.centerIn: parent
            spacing: 0

            Text {
                text: clock.timeText
                color: clock.ink
                font.pixelSize: Math.min(Kirigami.Units.gridUnit * 0.85, clock.height * 0.44)
                font.weight: Font.Medium
            }

            Text {
                visible: !clock.vertical
                text: clock.dateText
                color: clock.muted
                font.pixelSize: Math.max(6, clock.height * 0.24)
            }
        }
    }
}
