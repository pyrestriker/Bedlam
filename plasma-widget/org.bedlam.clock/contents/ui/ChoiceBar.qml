import QtQuick
import org.kde.kirigami as Kirigami

/**
 * One row of choices inside a single track. Only one choice is picked, so the
 * group reads as one control and shows single selection. The track grows with
 * the labels and stays centred in its layout.
 */
Item {
    id: bar

    // List of { value, label }.
    property var options: []
    property var current: ""

    property color accent: "#ffb545"
    property color accentInk: "#ffffff"
    property color ink: "#eef1f7"
    property color track: Qt.rgba(0.2, 0.2, 0.2, 0.4)
    property color line: Qt.rgba(0.5, 0.5, 0.5, 0.3)
    property real textSize: 14
    property int padX: 11

    signal picked(var value)

    implicitWidth: track.width
    implicitHeight: track.height

    Rectangle {
        id: track
        anchors.centerIn: parent
        width: segments.width + 4
        height: Math.round(bar.textSize * 2.1)
        radius: 8
        color: bar.track
        border.width: 1
        border.color: bar.line

        Row {
            id: segments
            anchors.centerIn: parent
            spacing: 0

            Repeater {
                model: bar.options

                delegate: Item {
                    id: segment

                    readonly property bool active: modelData.value === bar.current

                    width: segmentLabel.implicitWidth + bar.padX * 2
                    height: track.height - 4

                    Rectangle {
                        anchors.fill: parent
                        anchors.margins: 2
                        radius: 6
                        color: segment.active ? bar.accent : "transparent"

                        Behavior on color {
                            ColorAnimation { duration: 120 }
                        }
                    }

                    Text {
                        id: segmentLabel
                        anchors.centerIn: parent
                        text: modelData.label
                        color: segment.active ? bar.accentInk : bar.ink
                        font.pixelSize: bar.textSize
                        font.weight: segment.active ? Font.DemiBold : Font.Normal
                    }

                    // A thin rule between two choices that are both not picked.
                    Rectangle {
                        visible: index > 0 && !segment.active
                            && bar.options[index - 1].value !== bar.current
                        anchors.left: parent.left
                        anchors.verticalCenter: parent.verticalCenter
                        width: 1
                        height: parent.height * 0.5
                        color: bar.line
                    }

                    MouseArea {
                        anchors.fill: parent
                        cursorShape: Qt.PointingHandCursor
                        onClicked: bar.picked(modelData.value)
                    }
                }
            }
        }
    }
}
