import QtQuick
import QtQuick.Controls as QQC2
import org.kde.kirigami as Kirigami

Item {
    id: root

    signal clicked()

    property bool armed: false
    property color danger: Kirigami.Theme.negativeTextColor

    implicitWidth: 30
    implicitHeight: 30

    Rectangle {
        anchors.fill: parent
        radius: 6
        visible: root.armed
        color: Qt.rgba(root.danger.r, root.danger.g, root.danger.b, 0.3)
        border.width: 1
        border.color: root.danger
    }

    QQC2.ToolButton {
        anchors.fill: parent
        icon.name: "edit-delete"
        padding: 0
        flat: true
        focusPolicy: Qt.NoFocus
        onClicked: root.clicked()
    }
}
