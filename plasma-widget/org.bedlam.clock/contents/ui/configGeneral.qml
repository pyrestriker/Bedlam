import QtQuick
import QtQuick.Layouts
import QtQuick.Controls as QQC2
import org.kde.kirigami as Kirigami
import org.kde.kcmutils as KCM
import org.kde.plasma.plasma5support as P5Support
import "Sounds.js" as Sounds

KCM.SimpleKCM {
    id: configPage

    property alias cfg_snoozeMinutes: snoozeBox.value
    property alias cfg_volume: volumeBox.value
    property alias cfg_kdeConnectNotify: notifyCheck.checked

    property string pendingPhoneMessage: ""

    function quoteArg(text) {
        return "\"" + String(text).replace(/\\/g, "\\\\").replace(/"/g, "\\\"") + "\"";
    }

    function sendTestNotification() {
        pendingPhoneMessage = "Bedlam test notification";
        testStatus.text = "Sending…";
        testDevices.connectSource("kdeconnect-cli --id-only --list-available");
    }

    // The sound list lives in Sounds.js, so this page and the card always show
    // the same sounds.
    function playSound(name) {
        if (Sounds.names.indexOf(name) === -1) return;
        var volume = Math.max(0.1, Math.min(1, volumeBox.value / 100));
        player.connectSource("pw-play --volume=" + volume + " \"" + Sounds.file(name) + "\"");
    }

    P5Support.DataSource {
        id: player
        engine: "executable"
        connectedSources: []

        onNewData: function (source) {
            disconnectSource(source);
        }
    }

    P5Support.DataSource {
        id: testDevices
        engine: "executable"
        connectedSources: []

        onNewData: function (source, data) {
            disconnectSource(source);
            var stdout = data && data["stdout"] ? String(data["stdout"]) : "";
            var ids = stdout.split("\n");
            var count = 0;
            for (var i = 0; i < ids.length; i++) {
                var id = ids[i].trim();
                if (id.length === 0) continue;
                count++;
                testPing.connectSource(
                    "kdeconnect-cli -d " + id + " --ping-msg " + configPage.quoteArg(configPage.pendingPhoneMessage)
                );
            }
            testStatus.text = count > 0
                ? "Sent to " + count + (count === 1 ? " device." : " devices.")
                : "No connected device found.";
        }
    }

    P5Support.DataSource {
        id: testPing
        engine: "executable"
        connectedSources: []

        onNewData: function (source) {
            disconnectSource(source);
        }
    }

    Kirigami.FormLayout {
        QQC2.SpinBox {
            id: snoozeBox
            Kirigami.FormData.label: "Snooze (minutes):"
            from: 1
            to: 60
            editable: false
        }

        QQC2.SpinBox {
            id: volumeBox
            Kirigami.FormData.label: "Alarm volume (%):"
            from: 10
            to: 100
            stepSize: 5
            editable: false
        }

        QQC2.CheckBox {
            id: notifyCheck
            Kirigami.FormData.label: "KDE Connect:"
            text: "Send a notification when an alarm rings"
        }

        RowLayout {
            QQC2.Button {
                text: "Send a test notification"
                onClicked: configPage.sendTestNotification()
            }

            QQC2.Label {
                id: testStatus
                text: ""
                opacity: 0.7
            }
        }

        QQC2.Label {
            Kirigami.FormData.isSection: true
            text: "Test sounds"
        }

        ColumnLayout {
            Layout.preferredWidth: Kirigami.Units.gridUnit * 14
            spacing: 2

            Repeater {
                model: Sounds.groups

                delegate: ColumnLayout {
                    Layout.fillWidth: true
                    spacing: 2

                    QQC2.Label {
                        Layout.topMargin: index === 0 ? 0 : 8
                        text: modelData.label
                        font.bold: true
                        opacity: 0.8
                    }

                    Repeater {
                        model: modelData.sounds

                        delegate: RowLayout {
                            Layout.fillWidth: true
                            spacing: 6

                            QQC2.Label {
                                Layout.fillWidth: true
                                text: Sounds.label(modelData)
                            }

                            QQC2.Button {
                                text: "Play"
                                onClicked: configPage.playSound(modelData)
                            }
                        }
                    }
                }
            }
        }

        QQC2.Label {
            text: "Single plays one sound. Shuffle picks a random sound at each ring. Cycle goes through the sounds in order. Set this for each alarm in the alarm editor."
            wrapMode: Text.WordWrap
            opacity: 0.7
            Layout.maximumWidth: Kirigami.Units.gridUnit * 22
        }

        QQC2.Label {
            text: "Add and edit alarms in the widget itself."
            wrapMode: Text.WordWrap
            opacity: 0.7
            Layout.maximumWidth: Kirigami.Units.gridUnit * 22
        }

        QQC2.Label {
            Kirigami.FormData.isSection: true
            text: "About"
        }

        ColumnLayout {
            Layout.preferredWidth: Kirigami.Units.gridUnit * 22
            Layout.maximumWidth: Kirigami.Units.gridUnit * 22
            spacing: 4

            QQC2.Label {
                Layout.fillWidth: true
                textFormat: Text.RichText
                wrapMode: Text.WordWrap
                text: "Bedlam 0.1.0, made by <a href=\"https://github.com/pyrestriker\">AceMcCrank</a>."
                onLinkActivated: (link) => Qt.openUrlExternally(link)
            }

            QQC2.Label {
                Layout.fillWidth: true
                textFormat: Text.RichText
                wrapMode: Text.WordWrap
                text: "Source code and releases: <a href=\"https://github.com/pyrestriker/Bedlam/releases\">github.com/pyrestriker/Bedlam</a>"
                onLinkActivated: (link) => Qt.openUrlExternally(link)
            }

            QQC2.Label {
                Layout.fillWidth: true
                textFormat: Text.RichText
                wrapMode: Text.WordWrap
                text: "If Bedlam helps you wake up, you can <a href=\"https://ko-fi.com/acemccrank\">buy me a coffee on Ko-fi</a>."
                onLinkActivated: (link) => Qt.openUrlExternally(link)
            }
        }
    }
}
