import QtQuick
import QtQuick.Layouts
import org.kde.kirigami as Kirigami

/**
 * A row that shows the picked sound. A tap anywhere on the row opens the sound
 * list; the word Play plays the sound.
 */
Item {
    id: row

    property string caption: "SOUND"
    property string value: ""
    property color ink: "#eef1f7"
    property color muted: "#8b94a9"
    property color accent: "#ffb545"
    property color surface: Qt.rgba(0.1, 0.12, 0.16, 1)
    property color line: Qt.rgba(0.5, 0.5, 0.5, 0.3)
    property real textSize: 14
    property real rowHeight: 34

    signal openRequested()
    signal playRequested()

    implicitWidth: 200
    implicitHeight: rowHeight

    Rectangle {
        anchors.fill: parent
        radius: 12
        color: row.surface
        border.width: 1
        border.color: row.line
    }

    // Behind the text, so a tap on the name opens the list.
    MouseArea {
        anchors.fill: parent
        cursorShape: Qt.PointingHandCursor
        onClicked: row.openRequested()
    }

    RowLayout {
        anchors.fill: parent
        anchors.leftMargin: 12
        anchors.rightMargin: 12
        spacing: 10

        Text {
            text: row.caption
            color: row.muted
            font.pixelSize: row.textSize * 0.92
            font.letterSpacing: 1.2
        }

        Text {
            Layout.fillWidth: true
            text: row.value
            color: row.ink
            font.pixelSize: row.textSize
            elide: Text.ElideRight
            horizontalAlignment: Text.AlignRight
        }

        Text {
            text: "Play"
            color: row.accent
            font.pixelSize: row.textSize
            font.weight: Font.Medium

            MouseArea {
                anchors.fill: parent
                anchors.margins: -8
                cursorShape: Qt.PointingHandCursor
                onClicked: row.playRequested()
            }
        }
    }
}
