import QtQuick
import QtQuick.Layouts
import org.kde.kirigami as Kirigami

/**
 * The page tabs, styled like the web page: a recessed strip with the active
 * page filled in amber. The corners are a squircle, not a full pill.
 */
Item {
    id: bar

    property color ink: "#eef1f7"
    property color line: Qt.rgba(0.5, 0.5, 0.5, 0.2)
    property color lineStrong: Qt.rgba(0.5, 0.5, 0.5, 0.35)
    property color strip: Qt.rgba(0.2, 0.2, 0.2, 0.5)
    property color accent: "#ffb545"
    property color accent2: "#ff7a45"

    // Dark text on a light accent, white text on a dark one.
    readonly property color onAccent: (accent.r * 0.299 + accent.g * 0.587 + accent.b * 0.114) > 0.58
        ? "#1b1a17" : "#ffffff"
    property string current: ""

    signal select(string page)

    implicitHeight: Kirigami.Units.gridUnit * 1.95

    readonly property var tabs: [
        { page: "alarms", label: "Alarms" },
        { page: "timers", label: "Timers" },
        { page: "stopwatch", label: "Stopwatch" }
    ]

    Rectangle {
        anchors.fill: parent
        radius: 11
        color: bar.strip
        border.width: 1
        border.color: bar.lineStrong
    }

    RowLayout {
        anchors.fill: parent
        anchors.margins: 4
        spacing: 4

        Repeater {
            model: bar.tabs

            delegate: Item {
                Layout.fillWidth: true
                Layout.fillHeight: true

                Rectangle {
                    anchors.fill: parent
                    radius: 9
                    visible: bar.current === modelData.page
                    gradient: Gradient {
                        GradientStop { position: 0.0; color: bar.accent2 }
                        GradientStop { position: 1.0; color: bar.accent }
                    }
                }

                Text {
                    anchors.centerIn: parent
                    text: modelData.label
                    color: bar.current === modelData.page ? bar.onAccent : bar.ink
                    opacity: bar.current === modelData.page ? 1 : 0.85
                    font.pixelSize: Kirigami.Units.gridUnit * 0.72
                    font.weight: bar.current === modelData.page ? Font.DemiBold : Font.Medium
                }

                MouseArea {
                    anchors.fill: parent
                    cursorShape: Qt.PointingHandCursor
                    onClicked: bar.select(modelData.page)
                }
            }
        }
    }
}
