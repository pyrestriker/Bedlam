import QtQuick
import QtQuick.Layouts
import QtQuick.Controls as QQC2
import org.kde.kirigami as Kirigami
import org.kde.kcmutils as KCM
import org.kde.kquickcontrols

KCM.SimpleKCM {
    id: appearancePage

    property string cfg_theme: "system"
    property alias cfg_backgroundOpacity: opacityBox.value
    property alias cfg_backgroundBlur: blurBox.value
    property string cfg_tintColor: "#2f6b5e"
    property string cfg_highlightColor: ""
    property string cfg_compactStyle: "time"

    // Plasma uses 0 for the desktop and 1 or 2 for a panel. "plasmoid" is the
    // applet itself, and Plasma puts it in this page's context.
    readonly property bool inPanel: typeof plasmoid !== "undefined" && plasmoid !== null
        && Number(plasmoid.formFactor) > 0

    // The accent the card uses when no highlight is picked. The picker shows
    // it, so you see the colour that is in use. This follows the same rules as
    // the card itself.
    readonly property color themeAccent: {
        var text = String(appearancePage.cfg_tintColor || "").trim();
        var tint = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(text)
            ? Qt.color(text) : Qt.color("#2f6b5e");
        var tintDark = tint.r * 0.2126 + tint.g * 0.7152 + tint.b * 0.0722 < 0.5;
        if (appearancePage.cfg_theme === "color") {
            return tintDark ? Qt.lighter(tint, 2.0) : Qt.darker(tint, 2.0);
        }
        if (appearancePage.cfg_theme === "dark") return "#ffb545";
        if (appearancePage.cfg_theme === "light") return "#b45309";
        return Kirigami.Theme.highlightColor;
    }

    Kirigami.FormLayout {
        QQC2.ComboBox {
            id: themeBox
            Kirigami.FormData.label: "Theme:"
            textRole: "text"
            valueRole: "value"
            model: [
                { text: "System", value: "system" },
                { text: "Dark", value: "dark" },
                { text: "Light", value: "light" },
                { text: "Color", value: "color" }
            ]
            currentIndex: Math.max(0, indexOfValue(String(appearancePage.cfg_theme || "system")))
            onActivated: appearancePage.cfg_theme = currentValue
        }

        ColorButton {
            id: tintBox
            Kirigami.FormData.label: "Color:"
            visible: appearancePage.cfg_theme === "color"
            showAlphaChannel: false
            color: appearancePage.cfg_tintColor
            onAccepted: function (color) {
                appearancePage.cfg_tintColor = String(color);
            }
        }

        // The accent of the card: the Add words, the selection bars, the picked
        // chips and the tab highlight. Empty keeps the theme colour.
        ColorButton {
            id: highlightBox
            Kirigami.FormData.label: "Highlight:"
            showAlphaChannel: false
            color: appearancePage.cfg_highlightColor !== ""
                ? appearancePage.cfg_highlightColor
                : appearancePage.themeAccent
            onAccepted: function (color) {
                appearancePage.cfg_highlightColor = String(color);
            }
        }

        QQC2.Button {
            text: "Use theme highlight"
            visible: appearancePage.cfg_highlightColor !== ""
            onClicked: appearancePage.cfg_highlightColor = ""
        }

        QQC2.Switch {
            id: iconOnlyBox
            Kirigami.FormData.label: "Panel item:"
            // The panel item does not exist on the desktop, so no switch there.
            visible: appearancePage.inPanel
            text: checked ? "Icon only" : "Time & date"
            checked: appearancePage.cfg_compactStyle === "icon"
            onToggled: appearancePage.cfg_compactStyle = checked ? "icon" : "time"
        }

        QQC2.SpinBox {
            id: opacityBox
            Kirigami.FormData.label: "Background opacity (%):"
            from: 10
            to: 100
            stepSize: 5
            editable: false
        }

        QQC2.SpinBox {
            id: blurBox
            Kirigami.FormData.label: "Background blur (%):"
            from: 0
            to: 100
            stepSize: 10
            editable: false
        }

        QQC2.Label {
            text: "Opacity lets the wallpaper show through the card. Blur softens the copy of the wallpaper behind it. Color tints the desktop card with the colour you pick; the panel item keeps its own colours. Highlight sets the colour of the Add words, the selection bars, the picked chips and the tab highlight in every theme. The swatch shows the colour in use. Use theme highlight goes back to the Plasma colour. Panel item picks the time and date, or only the golden apple with clock hands."
            wrapMode: Text.WordWrap
            opacity: 0.7
            Layout.maximumWidth: Kirigami.Units.gridUnit * 22
        }
    }
}
