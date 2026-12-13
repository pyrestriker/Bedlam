import QtQuick
import Qt5Compat.GraphicalEffects as GE
import QtQuick.Layouts
import QtQuick.Controls as QQC2
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import org.kde.plasma.plasma5support as P5Support
import org.kde.kirigami as Kirigami
import "Sounds.js" as Sounds

PlasmoidItem {
    id: root

    Plasmoid.backgroundHints: PlasmaCore.Types.NoBackground

    property var alarms: []
    property string page: "status"
    property var draft: null
    property var ringingAlarm: null
    property var ringingTimer: null
    property var timers: []
    property var stopwatches: []
    property var timerDraft: null
    property var watchDraft: null
    property string confirmDeleteId: ""
    property bool soundsOpen: false
    // Which list the sound overlay edits: "alarm", "timer" or "stopwatch".
    property string soundsTarget: "alarm"
    property string pendingPhoneMessage: ""
    property double nowMs: Date.now()

    readonly property int snoozeLength: {
        var value = Number(Plasmoid.configuration.snoozeMinutes);
        return value > 0 ? value : 5;
    }

    readonly property int alarmVolume: {
        var value = Number(Plasmoid.configuration.volume);
        return isFinite(value) && value > 0 ? value : 80;
    }

    // The sound list lives in Sounds.js, so the card and the settings page
    // always show the same sounds.
    readonly property var soundNames: Sounds.names

    // ----- theme -----

    readonly property string themeChoice: {
        var value = String(Plasmoid.configuration.theme || "system");
        return value === "dark" || value === "light" || value === "color"
            ? value : "system";
    }

    // The colour the user picks for the Color theme. Bad text falls back to the
    // same default as the settings page.
    readonly property color tint: {
        var text = String(Plasmoid.configuration.tintColor || "").trim();
        return /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(text)
            ? Qt.color(text) : Qt.color("#2f6b5e");
    }

    // True when the tint is dark, so the text on it is light.
    readonly property bool tintDark:
        tint.r * 0.2126 + tint.g * 0.7152 + tint.b * 0.0722 < 0.5

    readonly property bool darkTheme: themeChoice === "dark"
        || (themeChoice === "color" && tintDark)
        || (themeChoice === "system"
            && Kirigami.Theme.backgroundColor.r + Kirigami.Theme.backgroundColor.g
                + Kirigami.Theme.backgroundColor.b < 1.5)

    readonly property color bg: themeChoice === "color" ? tint
        : themeChoice === "dark" ? "#08090d"
        : themeChoice === "light" ? "#f5f2ec"
        : Kirigami.Theme.backgroundColor

    readonly property color ink: themeChoice === "color"
            ? (tintDark ? "#f2f6f5" : "#141817")
        : themeChoice === "dark" ? "#eef1f7"
        : themeChoice === "light" ? "#1b1a17"
        : Kirigami.Theme.textColor

    readonly property color muted: themeChoice === "color"
            ? Qt.rgba(ink.r, ink.g, ink.b, 0.72)
        : themeChoice === "dark" ? "#8b94a9"
        : themeChoice === "light" ? "#6b675e"
        : Kirigami.Theme.disabledTextColor

    // The highlight colour from the settings. When it is set, it takes the
    // place of the theme accent, so the Add words, the selection bars and the
    // picked chips follow the colour you pick. Empty keeps the theme colour.
    readonly property color highlightPick: {
        var text = String(Plasmoid.configuration.highlightColor || "").trim();
        return /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(text)
            ? Qt.color(text) : Qt.rgba(0, 0, 0, 0);
    }

    readonly property bool hasHighlightPick: highlightPick.a > 0

    readonly property color accent: hasHighlightPick ? highlightPick
        : themeChoice === "color"
            ? (tintDark ? Qt.lighter(tint, 2.0) : Qt.darker(tint, 2.0))
        : themeChoice === "dark" ? "#ffb545"
        : themeChoice === "light" ? "#b45309"
        : Kirigami.Theme.highlightColor

    readonly property color accent2: hasHighlightPick ? Qt.lighter(highlightPick, 1.3)
        : themeChoice === "color"
            ? (tintDark ? Qt.lighter(tint, 2.4) : Qt.darker(tint, 2.4))
        : themeChoice === "dark" ? "#ff7a45"
        : themeChoice === "light" ? "#9a3412"
        : Qt.lighter(Kirigami.Theme.highlightColor, 1.15)

    readonly property color accentSoft: Qt.rgba(accent.r, accent.g, accent.b, 0.14)

    readonly property color danger: themeChoice === "color"
            ? (tintDark ? "#ff9a9a" : "#a8231c")
        : themeChoice === "dark" ? "#ff7070"
        : themeChoice === "light" ? "#b3261e"
        : Kirigami.Theme.negativeTextColor

    // 0..1, from the settings. At 0.5 the wallpaper shows through the card.
    readonly property real bgOpacity: {
        var value = Number(Plasmoid.configuration.backgroundOpacity);
        return isFinite(value) && value > 0 ? Math.min(1, value / 100) : 0.5;
    }

    readonly property color bgAlpha: Qt.rgba(bg.r, bg.g, bg.b, bgOpacity)

    // 0..1. The copy of the wallpaper behind the card is blurred by this much.
    readonly property real bgBlur: {
        var value = Number(Plasmoid.configuration.backgroundBlur);
        return isFinite(value) && value > 0 ? Math.min(1, value / 100) : 0.5;
    }

    property Item wallpaperItem: null

    readonly property color surfaceBase: themeChoice === "color"
            ? (tintDark ? Qt.lighter(tint, 1.25) : Qt.darker(tint, 1.12))
        : themeChoice === "dark" ? "#10131b"
        : themeChoice === "light" ? "#ffffff"
        : (darkTheme ? Qt.lighter(bg, 1.18) : Qt.darker(bg, 1.04))

    readonly property color surface2Base: themeChoice === "color"
            ? (tintDark ? Qt.lighter(tint, 1.45) : Qt.darker(tint, 1.22))
        : themeChoice === "dark" ? "#161a24"
        : themeChoice === "light" ? "#efeae1"
        : (darkTheme ? Qt.lighter(bg, 1.35) : Qt.darker(bg, 1.09))

    // Inner cards stay more solid than the card, so the text keeps contrast.
    readonly property color surface: Qt.rgba(surfaceBase.r, surfaceBase.g, surfaceBase.b,
        Math.min(1, bgOpacity + 0.35))

    readonly property color surface2: Qt.rgba(surface2Base.r, surface2Base.g, surface2Base.b,
        Math.min(1, bgOpacity + 0.45))

    readonly property color line: Qt.rgba(ink.r, ink.g, ink.b, 0.12)
    readonly property color lineStrong: Qt.rgba(ink.r, ink.g, ink.b, 0.22)

    // The accent as text on the card. A highlight colour can be dark, so on a
    // dark card the words take a lighter mix of it; a light card darkens a
    // bright highlight. The result stays readable, and stays the same hue.
    readonly property color accentText: {
        var lum = accent.r * 0.2126 + accent.g * 0.7152 + accent.b * 0.0722;
        if (darkTheme && lum < 0.75) {
            var t = Math.min(0.45, (0.75 - lum) * 0.9);
            return Qt.rgba(accent.r + (1 - accent.r) * t,
                           accent.g + (1 - accent.g) * t,
                           accent.b + (1 - accent.b) * t, 1);
        }
        if (!darkTheme && lum > 0.5) return Qt.darker(accent, 1.4);
        return accent;
    }

    // Text on the accent fill. A light accent gets dark text, a dark one light
    // text, whatever the theme picks.
    readonly property color accentInk:
        (accent.r * 0.299 + accent.g * 0.587 + accent.b * 0.114) > 0.58 ? "#1b1a17" : "#ffffff"

    // One size step for the whole card. Every size below is a multiple of it,
    // so the text, the rows and the padding grow together.
    readonly property real u: Math.max(26, Math.round(Kirigami.Units.gridUnit * 1.5))
    readonly property real rowH: Math.round(u * 1.5)
    readonly property real barW: 4

    readonly property var dayLetters: ["S", "M", "T", "W", "T", "F", "S"]
    readonly property var dayNames: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    readonly property var monthNames: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

    readonly property var nextAlarm: {
        var best = null;
        if (!root.alarms) return null;
        for (var i = 0; i < root.alarms.length; i++) {
            var alarm = root.alarms[i];
            var at = root.nextTime(alarm, root.nowMs);
            if (at > 0 && (best === null || at < best.at)) {
                best = { alarm: alarm, at: at };
            }
        }
        return best;
    }

    readonly property var sortedAlarms: {
        var list = (root.alarms || []).slice();
        list.sort(function (a, b) {
            return (a.hour * 60 + a.minute) - (b.hour * 60 + b.minute);
        });
        return list;
    }

    readonly property var runningTimers: (root.timers || []).filter(function (timer) {
        return timer.status === "running";
    })

    readonly property var runningWatches: (root.stopwatches || []).filter(function (watch) {
        return watch.status === "running";
    })

    readonly property int activeCount: root.runningTimers.length + root.runningWatches.length

    readonly property var nearestTimer: {
        var list = root.runningTimers;
        var best = null;
        for (var i = 0; i < list.length; i++) {
            if (best === null || root.timerRemaining(list[i]) < root.timerRemaining(best)) {
                best = list[i];
            }
        }
        return best;
    }

    readonly property string activeSummary: {
        var parts = [];
        if (root.runningTimers.length > 0) {
            parts.push(root.runningTimers.length +
                (root.runningTimers.length === 1 ? " timer" : " timers"));
        }
        if (root.runningWatches.length > 0) {
            parts.push(root.runningWatches.length +
                (root.runningWatches.length === 1 ? " stopwatch" : " stopwatches"));
        }
        return parts.join(" · ");
    }

    readonly property bool inPanel: Plasmoid.formFactor === PlasmaCore.Types.Horizontal
        || Plasmoid.formFactor === PlasmaCore.Types.Vertical

    // The desktop shows the card; a panel shows the small time and date.
    preferredRepresentation: inPanel ? compactRepresentation : fullRepresentation

    // True when the wallpaper behind the card can be blurred.
    readonly property bool blurAvailable: wallpaperItem !== null

    // A half-transparent card is hard to read when nothing blurs the wallpaper
    // behind it. That happens on the desktop when Plasma gives no wallpaper
    // item, for example after a Plasma update. Then the card keeps almost full
    // opacity, whatever the opacity setting says. A panel popup floats over the
    // desktop, so it keeps the same opacity as the desktop card.
    readonly property real cardAlpha: !blurAvailable && !root.inPanel
        ? Math.max(0.92, bgOpacity)
        : bgOpacity

    readonly property color cardColor: Qt.rgba(bg.r, bg.g, bg.b, cardAlpha)

    // ----- tooltip -----

    toolTipItem: Item {
        id: toolTipBox

        // Plasma draws its own frame around this item; only the text goes here.
        Kirigami.Theme.colorSet: Kirigami.Theme.Window
        Kirigami.Theme.inherit: false

        implicitWidth: tipLayout.implicitWidth + root.u
        implicitHeight: tipLayout.implicitHeight + root.u

        ColumnLayout {
            id: tipLayout
            anchors.centerIn: parent
            spacing: Kirigami.Units.smallSpacing

            Text {
                text: root.clockText(root.nowMs)
                color: Kirigami.Theme.textColor
                font.weight: Font.DemiBold
            }

            Text {
                text: root.dayText(root.nowMs)
                color: Kirigami.Theme.textColor
            }

            Text {
                visible: root.nextAlarm !== null
                text: root.nextAlarm !== null
                    ? (root.nextAlarm.alarm.label || "Alarm") + " · " +
                        root.timeText(root.nextAlarm.alarm.hour, root.nextAlarm.alarm.minute) +
                        " · in " + root.countdownText(root.nextAlarm.at - root.nowMs)
                    : ""
                color: Kirigami.Theme.disabledTextColor
            }
        }
    }

    // ----- panel form: time and date, or only the apple -----

    // "time" or "icon", from the Appearance settings.
    readonly property string compactStyle:
        String(Plasmoid.configuration.compactStyle || "time") === "icon" ? "icon" : "time"

    compactRepresentation: MouseArea {
        id: compact

        readonly property bool vertical: Plasmoid.formFactor === PlasmaCore.Types.Vertical
        readonly property bool iconOnly: root.compactStyle === "icon"

        hoverEnabled: true
        cursorShape: Qt.PointingHandCursor

        // As wide as the text, like the stock clock, or square for the icon.
        // The apple gets a little more room, so its hands stay readable.
        implicitWidth: iconOnly ? implicitHeight : compactClock.implicitWidth
        implicitHeight: iconOnly ? Kirigami.Units.iconSizes.medium
            : Kirigami.Units.gridUnit * 1.5
        Layout.minimumWidth: implicitWidth
        Layout.preferredWidth: implicitWidth
        Layout.maximumWidth: implicitWidth
        Layout.minimumHeight: implicitHeight
        Layout.preferredHeight: implicitHeight

        onClicked: root.expanded = !root.expanded

        CompactClock {
            id: compactClock
            anchors.fill: parent
            visible: !compact.iconOnly
            vertical: compact.vertical
            timeText: root.clockText(root.nowMs)
            dateText: root.dayText(root.nowMs)
        }

        AppleClock {
            anchors.centerIn: parent
            visible: compact.iconOnly
            width: Math.min(parent.width, parent.height) - Kirigami.Units.smallSpacing
            height: width
            hours: new Date(root.nowMs).getHours()
            minutes: new Date(root.nowMs).getMinutes()
        }
    }

    Component.onCompleted: {
        root.readStore();
        root.checkAlarms();
        root.checkTimers();
        root.findWallpaper();
    }

    // Plasma blurs a widget background by copying the wallpaper item and
    // blurring it. That item is not public API, so look up the tree for it. At
    // startup the tree is not complete yet, so try again a few times.
    function findWallpaper() {
        var p = root.parent;
        while (p !== null) {
            if (typeof p.wallpaper !== "undefined" && p.wallpaper !== null) {
                root.wallpaperItem = p.wallpaper;
                return true;
            }
            p = p.parent;
        }
        return false;
    }

    property int wallpaperTries: 0

    Timer {
        interval: 500
        repeat: true
        running: root.wallpaperItem === null && root.wallpaperTries < 40
        onTriggered: {
            root.wallpaperTries += 1;
            root.findWallpaper();
        }
    }

    Timer {
        interval: 1000
        running: true
        repeat: true
        triggeredOnStart: true
        onTriggered: {
            root.nowMs = Date.now();
            root.checkAlarms();
            root.checkTimers();
        }
    }

    Timer {
        interval: 5000
        running: root.ringingAlarm !== null || root.ringingTimer !== null
        repeat: true
        onTriggered: {
            root.advanceRingSound();
            root.playRingSound();
        }
    }

    Timer {
        id: confirmReset
        interval: 3000
        onTriggered: root.confirmDeleteId = ""
    }

    P5Support.DataSource {
        id: player
        engine: "executable"
        connectedSources: []

        onNewData: function (source) {
            disconnectSource(source);
        }

        function play(file, volume) {
            connectSource("pw-play --volume=" + volume + " \"" + file + "\"");
        }
    }

    P5Support.DataSource {
        id: phoneDevices
        engine: "executable"
        connectedSources: []

        onNewData: function (source, data) {
            disconnectSource(source);
            var stdout = data && data["stdout"] ? String(data["stdout"]) : "";
            var ids = stdout.split("\n");
            for (var i = 0; i < ids.length; i++) {
                var id = ids[i].trim();
                if (id.length === 0) continue;
                phonePing.connectSource(
                    "kdeconnect-cli -d " + id + " --ping-msg " + root.quoteArg(root.pendingPhoneMessage)
                );
            }
        }
    }

    P5Support.DataSource {
        id: phonePing
        engine: "executable"
        connectedSources: []

        onNewData: function (source, data) {
            disconnectSource(source);
        }
    }

    // ----- shared data -----

    // The desktop widget and the panel icon both read and write this one file,
    // so they show the same alarms, timers and stopwatches.
    // True only after good data was read or copied in. Nothing is written
    // before that, so an empty start can not erase the file.
    property bool storeLoaded: false
    property bool storeDirty: false
    property bool mergingStore: false
    // The file is broken and the backup text is in memory. Then a write may
    // replace the broken file, and a failed heal tries again.
    property bool storeHeal: false
    property string lastStoreText: ""
    // The file text before the write that runs now. Null when none runs.
    property var writingStore: null
    // Ring claims wait here, one at a time, each with its own answer.
    property var claimQueue: []
    // A change waits this long before it reads a bad file again.
    readonly property int storeRetryMs: 4000
    // A save waits because the file is broken or the write failed.
    property bool storeSaveStuck: false
    // The user chose a new file in place of a broken one. Used once.
    property bool storeForceWrite: false
    // Shown in the warning. The commands reach the same folder through $HOME.
    readonly property string storePathText: "~/.local/share/bedlam/data.json"

    P5Support.DataSource {
        id: storeRead
        engine: "executable"
        connectedSources: []

        onNewData: function (source, data) {
            disconnectSource(source);
            root.applyStore(String(data && data["stdout"] ? data["stdout"] : ""));
        }
    }

    P5Support.DataSource {
        id: storeWrite
        engine: "executable"
        connectedSources: []

        onNewData: function (source, data) {
            disconnectSource(source);
            var out = String(data && data["stdout"] ? data["stdout"] : "").trim();
            var previous = root.writingStore;
            root.writingStore = null;
            if (out === "OK") {
                root.storeHeal = false;
                root.storeSaveStuck = false;
                return;
            }
            // The write did not reach the disk. Keep the change and try again.
            if (previous !== null) root.lastStoreText = previous;
            root.storeSaveStuck = true;
            root.queueStoreWrite(root.storeRetryMs);
        }
    }

    P5Support.DataSource {
        id: mergeRead
        engine: "executable"
        connectedSources: []

        onNewData: function (source, data) {
            disconnectSource(source);
            root.mergingStore = false;
            root.mergeStore(String(data && data["stdout"] ? data["stdout"] : ""));
        }
    }

    P5Support.DataSource {
        id: storeBackup
        engine: "executable"
        connectedSources: []

        onNewData: function (source, data) {
            disconnectSource(source);
            var text = String(data && data["stdout"] ? data["stdout"] : "").trim();
            var parsed = root.parseStore(text);
            if (parsed === null) {
                // No good file and no good backup. Keep the old settings.
                root.adoptOldSettings();
                return;
            }
            root.applyLists(parsed);
            root.storeLoaded = true;
            // The saved copy is gone or broken. Put the backup back, even if
            // the list in memory would give the same text.
            root.storeHeal = true;
            root.lastStoreText = "";
            root.writeNow();
        }
    }

    // Only one copy may ring an alarm or a timer. mkdir of a fresh folder is
    // atomic, so exactly one copy gets "WON".
    P5Support.DataSource {
        id: claimSource
        engine: "executable"
        connectedSources: []

        onNewData: function (source, data) {
            disconnectSource(source);
            var out = String(data && data["stdout"] ? data["stdout"] : "").trim();
            var claim = root.claimQueue.shift();
            if (claim && out === "WON") claim.won();
            root.sendClaim();
        }
    }

    // Drops old ring claims, so the folder stays small.
    P5Support.DataSource {
        id: storeCleanup
        engine: "executable"
        connectedSources: []

        onNewData: function (source) {
            disconnectSource(source);
        }
    }

    Timer {
        interval: 3600000
        running: true
        onTriggered: storeCleanup.connectSource(
            "find \"$HOME/.local/share/bedlam/ring\" -mindepth 1 -maxdepth 1 "
            + "-mtime +2 -exec rm -rf {} + 2>/dev/null")
    }

    Timer {
        id: storeWriteTimer
        interval: 250
        onTriggered: root.writeStore()
    }

    // The other applet may change the file while this one is open.
    Timer {
        interval: 4000
        running: true
        repeat: true
        onTriggered: root.readStore()
    }

    // Quotes any text, so a label with a quote cannot break the command.
    function shellQuote(text) {
        return "'" + String(text).replace(/'/g, "'\\''") + "'";
    }

    function storeText() {
        return JSON.stringify({
            alarms: root.alarms,
            timers: root.timers,
            stopwatches: root.stopwatches
        });
    }

    function queueStoreWrite(delay) {
        root.storeDirty = true;
        storeWriteTimer.interval = delay > 0 ? delay : 250;
        storeWriteTimer.restart();
    }

    // Asks for the right to ring one alarm or timer. Only one copy gets it.
    // Claims run one at a time, so two claims can not take each other's answer.
    function claimRing(key, onWin) {
        var safe = String(key).replace(/[^A-Za-z0-9_-]/g, "");
        for (var i = 0; i < root.claimQueue.length; i++) {
            if (root.claimQueue[i].key === safe) return;
        }
        root.claimQueue.push({
            key: safe,
            command: "d=\"$HOME/.local/share/bedlam/ring\"; mkdir -p \"$d\" && "
                + "mkdir \"$d/" + safe + "\" 2>/dev/null && printf 'WON\\n'",
            won: onWin
        });
        if (root.claimQueue.length === 1) root.sendClaim();
    }

    function sendClaim() {
        if (root.claimQueue.length === 0) return;
        claimSource.connectSource(root.claimQueue[0].command);
    }

    // The user chose a new file in place of the broken one. The read before
    // the write still merges a file that can be read, so nothing is lost.
    function writeNewStoreFile() {
        root.storeLoaded = true;
        root.storeForceWrite = true;
        root.queueStoreWrite();
    }

    // Reads the file again before writing, so a copy with old data can not
    // remove what the other copy just added or changed.
    function writeStore() {
        if (!root.storeLoaded) {
            // The change waits. The poll loads the file or the backup.
            root.storeSaveStuck = true;
            return;
        }
        // A read or a write must settle first. Both change the file.
        if (root.mergingStore || root.writingStore !== null) {
            root.queueStoreWrite();
            return;
        }
        root.mergingStore = true;
        mergeRead.connectSource(root.storeReadCommand());
    }

    // Reads the file with a first word, so a missing file and an empty or
    // unreadable one look different.
    function storeReadCommand() {
        return "f=\"$HOME/.local/share/bedlam/data.json\"; "
            + "if [ -f \"$f\" ]; then printf 'EXISTS\\n'; cat \"$f\"; "
            + "else printf 'MISSING\\n'; fi";
    }

    // Splits a read result into its first word and the text after it.
    function readResult(raw) {
        var text = String(raw || "");
        var cut = text.indexOf("\n");
        return {
            state: (cut < 0 ? text : text.substring(0, cut)).trim(),
            body: cut < 0 ? "" : text.substring(cut + 1).trim()
        };
    }

    // Joins three lists by id. An item this copy deleted stays deleted. For an
    // item both copies have, the changed one wins; if neither changed it, the
    // file wins.
    function mergeList(base, ours, theirs) {
        var slots = {};
        var add = function (list, field) {
            (list || []).forEach(function (item) {
                var id = String(item.id);
                if (!slots[id]) slots[id] = {};
                slots[id][field] = item;
            });
        };
        add(base, "base");
        add(ours, "ours");
        add(theirs, "theirs");

        var out = [];
        for (var id in slots) {
            var slot = slots[id];
            var same = slot.base !== undefined
                && JSON.stringify(slot.ours) === JSON.stringify(slot.base);
            if (slot.ours === undefined) {
                // This copy deleted it, or the file has a new item.
                if (slot.base === undefined) out.push(slot.theirs);
                continue;
            }
            if (slot.theirs === undefined) {
                if (!same) out.push(slot.ours);
                continue;
            }
            out.push(same ? slot.theirs : slot.ours);
        }
        return out;
    }

    function mergeStore(raw) {
        var result = root.readResult(raw);
        var current = result.state === "EXISTS" ? root.parseStore(result.body) : null;

        if (result.state !== "MISSING" && current === null && !root.storeHeal
                && !root.storeForceWrite) {
            // The file exists, but its text is empty or cannot be read. Do not
            // write this copy's list over it. Keep the change and try again.
            root.storeSaveStuck = true;
            root.queueStoreWrite(root.storeRetryMs);
            return;
        }
        // The choice to replace a broken file is good for this write only.
        root.storeForceWrite = false;
        if (current !== null) {
            var base = root.parseStore(root.lastStoreText);
            root.alarms = root.readAlarms(JSON.stringify(root.mergeList(
                base ? base.alarms : null, root.alarms, current.alarms)));
            root.timers = root.readTimers(JSON.stringify(root.mergeList(
                base ? base.timers : null, root.timers, current.timers)));
            root.stopwatches = root.readStopwatches(JSON.stringify(root.mergeList(
                base ? base.stopwatches : null, root.stopwatches, current.stopwatches)));
        }
        // A read and a write never overlap, so this write goes out at once.
        root.writeNow();
        root.storeDirty = false;
    }

    function writeNow() {
        if (root.writingStore !== null) return;
        var text = root.storeText();
        if (text === root.lastStoreText) return;
        var previous = root.lastStoreText;
        root.lastStoreText = text;
        root.writingStore = previous;
        // Write a new file and rename it over the old one, so a reader never
        // sees half a file. Keep the last good text as a backup. The last word
        // "OK" tells this copy that the write reached the disk.
        var command = "dir=\"$HOME/.local/share/bedlam\"; mkdir -p \"$dir\" && printf %s "
            + root.shellQuote(text) + " > \"$dir/data.json.new\" && ";
        if (previous !== "") {
            command += "{ printf %s " + root.shellQuote(previous)
                + " > \"$dir/data.json.bak\" 2>/dev/null || true; } && ";
        }
        command += "mv -f \"$dir/data.json.new\" \"$dir/data.json\" && printf 'OK\\n'";
        storeWrite.connectSource(command);
    }

    function readStore() {
        storeRead.connectSource(root.storeReadCommand());
    }

    function parseStore(body) {
        if (body === "") return null;
        var parsed = null;
        try {
            parsed = JSON.parse(body);
        } catch (error) {
            return null;
        }
        if (!parsed || typeof parsed !== "object") return null;
        if (!Array.isArray(parsed.alarms) && !Array.isArray(parsed.timers)
                && !Array.isArray(parsed.stopwatches)) {
            return null;
        }
        return parsed;
    }

    function applyLists(parsed) {
        if (Array.isArray(parsed.alarms)) root.alarms = root.readAlarms(JSON.stringify(parsed.alarms));
        if (Array.isArray(parsed.timers)) root.timers = root.readTimers(JSON.stringify(parsed.timers));
        if (Array.isArray(parsed.stopwatches)) {
            root.stopwatches = root.readStopwatches(JSON.stringify(parsed.stopwatches));
        }
    }

    // Copies this applet's own saved settings into the shared file, once.
    function migrateStore() {
        if (root.storeLoaded) return;
        var alarms = root.readAlarms();
        var timers = root.readTimers();
        var stops = root.readStopwatches();
        root.storeLoaded = true;
        if (alarms.length > 0 || timers.length > 0 || stops.length > 0) {
            root.alarms = alarms;
            root.timers = timers;
            root.stopwatches = stops;
            root.lastStoreText = "";
            root.writeStore();
        }
    }

    // The file is broken and there is no backup. Keep this applet's own old
    // settings in memory, so the widget does not start empty. The broken file
    // is left as it is; a change waits until the file is good again.
    function adoptOldSettings() {
        if (root.storeLoaded) return;
        var alarms = root.readAlarms();
        var timers = root.readTimers();
        var stops = root.readStopwatches();
        if (alarms.length === 0 && timers.length === 0 && stops.length === 0) return;
        root.alarms = alarms;
        root.timers = timers;
        root.stopwatches = stops;
        root.storeLoaded = true;
        root.lastStoreText = "";
    }

    function applyStore(text) {
        // A change, a write or a re-read is not settled yet. An old read must
        // not replace the list this copy has.
        if (root.storeLoaded
                && (root.storeDirty || root.mergingStore || root.writingStore !== null)) {
            return;
        }
        var result = root.readResult(text);
        if (result.state === "MISSING") {
            root.migrateStore();
            return;
        }
        if (result.state !== "EXISTS") return;

        var parsed = root.parseStore(result.body);
        if (parsed === null) {
            // A broken or half-written file must never replace good data.
            // If there is no data yet, try the backup copy.
            if (!root.storeLoaded) storeBackup.connectSource(
                "cat \"$HOME/.local/share/bedlam/data.json.bak\" 2>/dev/null");
            return;
        }
        if (result.body === root.lastStoreText && root.storeLoaded) return;
        root.lastStoreText = result.body;
        root.storeLoaded = true;
        root.applyLists(parsed);
        // A change that waited for the first read can go out now.
        if (root.storeDirty) root.queueStoreWrite();
        // A good file and no waiting change: the warning can go.
        if (!root.storeDirty) root.storeSaveStuck = false;
    }

    // ----- data -----

    function normalRepeat(value) {
        return value === "monthDays" || value === "monthWeek" || value === "yearly" ? value : "weekly";
    }

    function normalMonthDays(list) {
        var out = [];
        if (!Array.isArray(list)) return out;
        for (var i = 0; i < list.length; i++) {
            var day = Number(list[i]);
            if (day >= 1 && day <= 31 && out.indexOf(day) === -1) out.push(day);
        }
        out.sort(function (a, b) { return a - b; });
        return out;
    }

    function normalMonthWeek(value) {
        var week = value && Number(value.week) ? Number(value.week) : 1;
        if (week !== 1 && week !== 2 && week !== 3 && week !== 4 && week !== -1) week = 1;
        var day = value && Number(value.day) >= 0 && Number(value.day) <= 6 ? Number(value.day) : 1;
        return { week: week, day: day };
    }

    function normalYearDate(value) {
        var month = value && Number(value.month) >= 0 && Number(value.month) <= 11 ? Number(value.month) : 0;
        var day = value && Number(value.day) >= 1 ? Math.min(31, Number(value.day)) : 1;
        return { month: month, day: day };
    }

    function parseMonthDays(text) {
        var parts = String(text || "").split(/[^0-9]+/);
        var out = [];
        for (var i = 0; i < parts.length; i++) {
            var day = parseInt(parts[i], 10);
            if (day >= 1 && day <= 31 && out.indexOf(day) === -1) out.push(day);
        }
        out.sort(function (a, b) { return a - b; });
        return out;
    }

    function parseYearDate(text) {
        var match = /^(\d{1,2})\D+(\d{1,2})$/.exec(String(text || "").trim());
        if (!match) return null;
        var month = parseInt(match[1], 10) - 1;
        var day = parseInt(match[2], 10);
        if (month < 0 || month > 11 || day < 1 || day > 31) return null;
        return { month: month, day: day };
    }

    function readAlarms(raw) {
        var list = [];
        try {
            list = JSON.parse(typeof raw === "string"
                ? raw : (Plasmoid.configuration.alarmsJson || "[]"));
        } catch (error) {
            list = [];
        }
        if (!Array.isArray(list)) return [];
        return list.map(function (item) {
            var days = Array.isArray(item.days)
                ? item.days.filter(function (day) { return day >= 0 && day <= 6; })
                : [];
            return {
                id: String(item.id || ("a" + Math.floor(Math.random() * 1000000000))),
                hour: Math.max(0, Math.min(23, Number(item.hour) || 0)),
                minute: Math.max(0, Math.min(59, Number(item.minute) || 0)),
                label: typeof item.label === "string" ? item.label : "",
                days: days,
                repeat: root.normalRepeat(item.repeat),
                monthDays: root.normalMonthDays(item.monthDays),
                monthWeek: root.normalMonthWeek(item.monthWeek),
                yearDate: root.normalYearDate(item.yearDate),
                enabled: item.enabled !== false,
                mode: item.mode === "cycle" || item.mode === "single" ? item.mode : "shuffle",
                ringMode: item.ringMode === "cycle" || item.ringMode === "shuffle"
                    ? item.ringMode : "same",
                sounds: root.normalizeSounds(item.sounds),
                sound: root.soundNames.indexOf(item.sound) !== -1 ? item.sound : root.soundNames[0],
                cursor: Number(item.cursor) || 0,
                lastSound: typeof item.lastSound === "string" ? item.lastSound : "",
                lastFiredAt: Number(item.lastFiredAt) || 0,
                snoozeUntil: Number(item.snoozeUntil) || 0
            };
        });
    }

    function saveAlarms() {
        root.queueStoreWrite();
    }

    function normalizeSounds(list) {
        if (!Array.isArray(list)) return root.soundNames.slice();
        // An alarm saved when the list was shorter holds the whole old list. It
        // meant "all sounds", so it gets every sound we have now.
        if (Sounds.isOldAll(list)) return root.soundNames.slice();
        var picked = [];
        for (var i = 0; i < root.soundNames.length; i++) {
            if (list.indexOf(root.soundNames[i]) !== -1) picked.push(root.soundNames[i]);
        }
        return picked;
    }

    function soundLabel(name) {
        return Sounds.label(name);
    }

    function poolFor(alarm) {
        var pool = root.normalizeSounds(alarm && alarm.sounds);
        return pool.length > 0 ? pool : root.soundNames;
    }

    function soundSummary(alarm) {
        if (!alarm) return "";
        if (alarm.mode === "single") return root.soundLabel(alarm.sound);
        var count = root.normalizeSounds(alarm.sounds).length;
        if (count === 0 || count === root.soundNames.length) return "All sounds";
        return count + (count === 1 ? " sound" : " sounds");
    }

    // True when the sound list picks one sound, not a set.
    readonly property bool soundsSingle: root.soundsTarget !== "alarm"
        || (root.draft !== null && root.draft.mode === "single")

    readonly property string soundsTitle: root.soundsTarget === "timer"
            ? "Timer sound"
        : root.soundsTarget === "stopwatch" ? "Stopwatch sound"
        : "Alarm sounds"

    readonly property string soundsHint: root.soundsTarget === "stopwatch"
            ? "Pick one sound. It plays when the stopwatch starts."
        : root.soundsTarget === "timer" ? "Pick one sound. It plays when the time is up."
        : root.soundsSingle ? "Pick one sound. It plays at every ring."
        : "Pick the sounds. No selection plays all sounds."

    function soundIsPicked(name) {
        if (root.soundsTarget === "timer") {
            return root.timerDraft !== null && root.timerDraft.sound === name;
        }
        if (root.soundsTarget === "stopwatch") {
            return root.watchDraft !== null && root.watchDraft.sound === name;
        }
        if (root.draft === null) return false;
        if (root.draft.mode === "single") return root.draft.sound === name;
        return (root.draft.sounds || []).indexOf(name) !== -1;
    }

    function soundPick(name) {
        if (root.soundsTarget === "timer") {
            root.setTimerDraft({ sound: name });
            root.playSound(name);
            return;
        }
        if (root.soundsTarget === "stopwatch") {
            root.setWatchDraft({ sound: name });
            root.playSound(name);
            return;
        }
        root.toggleDraftSound(name);
    }

    function openSounds(target) {
        root.soundsTarget = target;
        root.soundsOpen = true;
    }

    // Plays a sound from the alarm draft, for the Play word on the row.
    function previewAlarmSound() {
        if (root.draft === null) return;
        if (root.draft.mode === "single") {
            root.playSound(root.draft.sound);
            return;
        }
        var pool = root.poolFor(root.draft);
        if (pool.length > 0) root.playSound(pool[0]);
    }

    function playSound(name) {
        if (root.soundNames.indexOf(name) === -1) return;
        player.play(
            Sounds.file(name),
            Math.max(0.1, Math.min(1, root.alarmVolume / 100))
        );
    }

    // ----- time -----

    function pad(value) {
        return value < 10 ? "0" + value : "" + value;
    }

    function clockText(ms) {
        var date = new Date(ms);
        try {
            return Qt.formatTime(date, Qt.locale().timeFormat(Locale.ShortFormat));
        } catch (error) {
            return Qt.formatTime(date, "h:mm AP");
        }
    }

    function timeText(hour, minute) {
        var date = new Date(2000, 0, 1, hour, minute, 0, 0);
        try {
            return Qt.formatTime(date, Qt.locale().timeFormat(Locale.ShortFormat));
        } catch (error) {
            return root.pad(hour) + ":" + root.pad(minute);
        }
    }

    function dayText(ms) {
        return Qt.formatDate(new Date(ms), "ddd, MMM d");
    }

    function countdownText(ms) {
        var total = Math.max(0, Math.floor(ms / 1000));
        var hours = Math.floor(total / 3600);
        var minutes = Math.floor((total % 3600) / 60);
        var seconds = total % 60;
        if (hours > 0) return hours + "h " + minutes + "m";
        if (minutes > 0) return minutes + "m " + seconds + "s";
        return seconds + "s";
    }

    function daysText(days) {
        if (!days || days.length === 0) return "Once";
        if (days.length === 7) return "Every day";
        var text = "";
        for (var i = 0; i < root.dayLetters.length; i++) {
            if (days.indexOf(i) !== -1) text += root.dayLetters[i];
        }
        return text;
    }

    // Short text for the repeat rule of an alarm.
    function repeatText(alarm) {
        if (!alarm) return "";
        var repeat = alarm.repeat || "weekly";
        if (repeat === "monthDays") {
            var list = alarm.monthDays || [];
            if (list.length === 0) return "No days set";
            return "Day " + list.join(", ");
        }
        if (repeat === "monthWeek") {
            var spec = alarm.monthWeek || { week: 1, day: 1 };
            var words = ["first", "second", "third", "fourth"];
            var which = spec.week === -1 ? "last" : words[spec.week - 1];
            return "Every " + which + " " + root.dayNames[spec.day];
        }
        if (repeat === "yearly") {
            var date = alarm.yearDate || { month: 0, day: 1 };
            return "Every " + root.monthNames[date.month] + " " + date.day;
        }
        return root.daysText(alarm.days);
    }

    function daysInMonth(year, month) {
        return new Date(year, month + 1, 0).getDate();
    }

    // Day number of the first, second, third, fourth or last weekday in a month.
    function weekdayInMonth(year, month, weekday, week) {
        var last = root.daysInMonth(year, month);
        if (week === -1) {
            var end = new Date(year, month, last);
            return last - ((end.getDay() - weekday + 7) % 7);
        }
        var first = new Date(year, month, 1).getDay();
        var day = 1 + ((weekday - first + 7) % 7) + (week - 1) * 7;
        return day <= last ? day : 0;
    }

    function matchesDate(alarm, date) {
        var repeat = alarm.repeat || "weekly";
        if (repeat === "monthDays") {
            return (alarm.monthDays || []).indexOf(date.getDate()) !== -1;
        }
        if (repeat === "monthWeek") {
            var spec = alarm.monthWeek || { week: 1, day: 1 };
            if (date.getDay() !== spec.day) return false;
            if (spec.week === -1) {
                return date.getDate() + 7 > root.daysInMonth(date.getFullYear(), date.getMonth());
            }
            return Math.floor((date.getDate() - 1) / 7) + 1 === spec.week;
        }
        if (repeat === "yearly") {
            var yearDate = alarm.yearDate || { month: 0, day: 1 };
            return date.getMonth() === yearDate.month && date.getDate() === yearDate.day;
        }
        var days = alarm.days || [];
        return days.length === 0 || days.indexOf(date.getDay()) !== -1;
    }

    // First matching time in this month after "from", or 0.
    function monthCandidate(alarm, year, month, from) {
        var repeat = alarm.repeat;
        var last = root.daysInMonth(year, month);
        var day = 0;

        if (repeat === "monthDays") {
            var list = alarm.monthDays || [];
            for (var i = 0; i < list.length; i++) {
                if (list[i] < 1 || list[i] > last) continue;
                var time = new Date(year, month, list[i], alarm.hour, alarm.minute, 0, 0).getTime();
                if (time > from + 500) return time;
            }
            return 0;
        }

        if (repeat === "monthWeek") {
            var spec = alarm.monthWeek || { week: 1, day: 1 };
            day = root.weekdayInMonth(year, month, spec.day, spec.week);
        } else {
            var yearDate = alarm.yearDate || { month: 0, day: 1 };
            if (yearDate.month !== month) return 0;
            day = yearDate.day <= last ? yearDate.day : 0;
        }

        if (day === 0) return 0;
        var at = new Date(year, month, day, alarm.hour, alarm.minute, 0, 0).getTime();
        return at > from + 500 ? at : 0;
    }

    // Next time this alarm should ring, or 0.
    function nextTime(alarm, from) {
        if (!alarm || !alarm.enabled) return 0;
        if (alarm.snoozeUntil && alarm.snoozeUntil > from) return alarm.snoozeUntil;

        var start = new Date(from);
        var repeat = alarm.repeat || "weekly";

        if (repeat === "weekly") {
            var days = alarm.days || [];
            for (var offset = 0; offset < 8; offset++) {
                var date = new Date(
                    start.getFullYear(),
                    start.getMonth(),
                    start.getDate() + offset,
                    alarm.hour,
                    alarm.minute,
                    0,
                    0
                );
                var time = date.getTime();
                if (time <= from + 500) continue;
                if (days.length === 0 || days.indexOf(date.getDay()) !== -1) return time;
            }
            return 0;
        }

        // Month modes: this month first, then the next few years.
        for (var step = 0; step < 49; step++) {
            var total = start.getFullYear() * 12 + start.getMonth() + step;
            var year = Math.floor(total / 12);
            var month = total - year * 12;
            var found = root.monthCandidate(alarm, year, month, from);
            if (found > 0) return found;
        }
        return 0;
    }

    // Time that is due right now (within 90 seconds), or 0.
    function dueTime(alarm, now) {
        if (!alarm) return 0;
        if (alarm.snoozeUntil && now >= alarm.snoozeUntil && now - alarm.snoozeUntil < 90000) {
            return alarm.snoozeUntil;
        }
        var date = new Date(now);
        date.setHours(alarm.hour, alarm.minute, 0, 0);
        var time = date.getTime();
        if (!root.matchesDate(alarm, date)) return 0;
        if (now >= time && now - time < 90000) return time;
        return 0;
    }

    function checkAlarms() {
        if (root.ringingAlarm !== null) return;
        if (!root.alarms || root.alarms.length === 0) return;

        var now = Date.now();
        for (var i = 0; i < root.alarms.length; i++) {
            var alarm = root.alarms[i];
            if (!alarm.enabled) continue;
            var due = root.dueTime(alarm, now);
            if (due > 0 && alarm.lastFiredAt !== due) {
                // The other copy may be due too. Only one copy may ring.
                root.claimRing("a" + alarm.id + "-" + due, function () {
                    if (root.ringingAlarm !== null) return;
                    var current = null;
                    for (var j = 0; j < root.alarms.length; j++) {
                        if (root.alarms[j].id === alarm.id) current = root.alarms[j];
                    }
                    if (current === null || current.lastFiredAt === due) return;
                    root.startRing(current, due);
                });
                return;
            }
        }
    }

    // ----- ringing -----

    function pickSound(alarm) {
        if (alarm.mode === "single") {
            return root.soundNames.indexOf(alarm.sound) !== -1 ? alarm.sound : root.soundNames[0];
        }

        var pool = root.poolFor(alarm);

        if (alarm.mode === "cycle") {
            return pool[(alarm.cursor || 0) % pool.length];
        }

        var choice = pool[Math.floor(Math.random() * pool.length)];
        if (pool.length > 1 && choice === alarm.lastSound) {
            var index = (pool.indexOf(choice) + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
            choice = pool[index];
        }
        return choice;
    }

    function startRing(alarm, due) {
        var sound = root.pickSound(alarm);
        var isSnooze = alarm.snoozeUntil === due;

        root.alarms = root.alarms.map(function (item) {
            if (item.id !== alarm.id) return item;
            var copy = Object.assign({}, item);
            copy.lastFiredAt = due;
            copy.lastSound = sound;
            if (isSnooze) copy.snoozeUntil = 0;
            if (copy.mode === "cycle") copy.cursor = (copy.cursor + 1) % root.poolFor(copy).length;
            if ((copy.repeat || "weekly") === "weekly" && copy.days.length === 0) copy.enabled = false;
            return copy;
        });
        root.saveAlarms();

        var pool = root.poolFor(alarm);
        var soundIndex = pool.indexOf(sound);
        root.ringingAlarm = {
            id: alarm.id,
            label: alarm.label,
            at: due,
            sound: sound,
            pool: pool,
            soundIndex: soundIndex >= 0 ? soundIndex : 0,
            ringMode: alarm.ringMode === "cycle" || alarm.ringMode === "shuffle"
                ? alarm.ringMode : "same"
        };
        root.soundsOpen = false;
        root.page = "status";
        root.playRingSound();
        root.notifyPhone(
            (isSnooze ? "Snoozed alarm: " : "Alarm: ") + (alarm.label || "Bedlam")
        );

        console.log("BEDLAM_WIDGET ring", alarm.label || "Alarm", (isSnooze ? "snooze " : "") + sound);
    }

    // Moves to the next sound of the ring, when the alarm asks for one.
    function advanceRingSound() {
        var ring = root.ringingAlarm;
        if (ring === null) return;
        var pool = ring.pool || [];
        if (pool.length < 2 || ring.ringMode === "same") return;

        var copy = Object.assign({}, ring);
        if (ring.ringMode === "cycle") {
            copy.soundIndex = ((ring.soundIndex || 0) + 1) % pool.length;
            copy.sound = pool[copy.soundIndex];
        } else {
            var choice = pool[Math.floor(Math.random() * pool.length)];
            var tries = 0;
            while (choice === ring.sound && tries < 20) {
                choice = pool[Math.floor(Math.random() * pool.length)];
                tries += 1;
            }
            copy.sound = choice;
            copy.soundIndex = pool.indexOf(choice);
        }
        root.ringingAlarm = copy;
    }

    function playRingSound() {
        var sound = "";
        if (root.ringingAlarm !== null) {
            sound = root.ringingAlarm.sound;
        } else if (root.ringingTimer !== null) {
            sound = root.ringingTimer.sound;
        }
        if (sound === "") return;
        player.play(
            Sounds.file(sound),
            Math.max(0.1, Math.min(1, root.alarmVolume / 100))
        );
    }

    function quoteArg(text) {
        return "\"" + String(text).replace(/\\/g, "\\\\").replace(/"/g, "\\\"") + "\"";
    }

    function notifyPhone(message) {
        if (!Plasmoid.configuration.kdeConnectNotify) return;
        root.pendingPhoneMessage = message;
        phoneDevices.connectSource("kdeconnect-cli --id-only --list-available");
    }

    function dismissRing() {
        root.ringingAlarm = null;
    }

    function snoozeRing() {
        if (root.ringingAlarm === null) return;
        var id = root.ringingAlarm.id;
        var until = Date.now() + root.snoozeLength * 60000;

        root.alarms = root.alarms.map(function (item) {
            if (item.id !== id) return item;
            var copy = Object.assign({}, item);
            copy.snoozeUntil = until;
            copy.enabled = true;
            return copy;
        });
        root.saveAlarms();
        root.ringingAlarm = null;
        console.log("BEDLAM_WIDGET snooze until", until);
    }

    // ----- editing -----

    function openEditor(id) {
        var source = null;
        for (var i = 0; i < root.alarms.length; i++) {
            if (root.alarms[i].id === id) source = root.alarms[i];
        }

        var copy;
        if (source) {
            copy = JSON.parse(JSON.stringify(source));
            copy.isNew = false;
        } else {
            copy = {
                id: "",
                hour: 7,
                minute: 0,
                label: "",
                days: [],
                repeat: "weekly",
                monthDays: [],
                monthWeek: { week: 1, day: 1 },
                yearDate: { month: 0, day: 1 },
                enabled: true,
                mode: "shuffle",
                ringMode: "same",
                sounds: root.soundNames.slice(),
                sound: root.soundNames[0],
                cursor: 0,
                lastSound: "",
                lastFiredAt: 0,
                snoozeUntil: 0,
                isNew: true
            };
        }

        copy.repeat = root.normalRepeat(copy.repeat);
        copy.monthDays = root.normalMonthDays(copy.monthDays);
        copy.monthWeek = root.normalMonthWeek(copy.monthWeek);
        copy.yearDate = root.normalYearDate(copy.yearDate);
        copy.monthDaysText = copy.monthDays.join(", ");
        copy.yearDateText = root.pad(copy.yearDate.month + 1) + "-" + root.pad(copy.yearDate.day);

        root.draft = copy;
        root.confirmDeleteId = "";
        root.page = "edit";
    }

    function setDraft(patch) {
        if (root.draft === null) return;
        var copy = Object.assign({}, root.draft);
        Object.assign(copy, patch);
        root.draft = copy;
    }

    // The editor shows a 12-hour clock with an AM/PM choice.
    readonly property int draftHour24: root.draft !== null ? root.draft.hour : 7

    readonly property int draftHour12: {
        var hour = root.draftHour24 % 12;
        return hour === 0 ? 12 : hour;
    }

    readonly property bool draftPm: root.draftHour24 >= 12

    function setDraftHour12(value) {
        var hour = Math.round(Number(value));
        if (!isFinite(hour)) return;
        hour = Math.max(1, Math.min(12, hour));
        root.setDraft({ hour: (hour % 12) + (root.draftPm ? 12 : 0) });
    }

    function setDraftMinute(value) {
        var minute = Math.round(Number(value));
        if (!isFinite(minute)) return;
        root.setDraft({ minute: Math.max(0, Math.min(59, minute)) });
    }

    function setDraftMeridiem(pm) {
        root.setDraft({ hour: (root.draftHour12 % 12) + (pm ? 12 : 0) });
    }

    function bumpTime(part, delta) {
        if (root.draft === null) return;
        if (part === "hour") {
            root.setDraft({ hour: (root.draft.hour + delta + 24) % 24 });
        } else {
            root.setDraft({ minute: (root.draft.minute + delta + 60) % 60 });
        }
    }

    function setDraftMode(mode) {
        if (root.draft === null) return;
        var patch = { mode: mode };
        if (mode === "single" && root.soundNames.indexOf(root.draft.sound) === -1) {
            patch.sound = root.soundNames[0];
        }
        root.setDraft(patch);
    }

    function toggleDraftSound(name) {
        if (root.draft === null) return;
        if (root.draft.mode === "single") {
            root.setDraft({ sound: name });
            return;
        }
        var picked = (root.draft.sounds || []).slice();
        var index = picked.indexOf(name);
        if (index === -1) {
            picked.push(name);
        } else {
            picked.splice(index, 1);
        }
        var ordered = [];
        for (var i = 0; i < root.soundNames.length; i++) {
            if (picked.indexOf(root.soundNames[i]) !== -1) ordered.push(root.soundNames[i]);
        }
        root.setDraft({ sounds: ordered });
    }

    function setDraftRepeat(repeat) {
        if (root.draft === null) return;
        root.setDraft({ repeat: root.normalRepeat(repeat) });
    }

    function setDraftWeek(week) {
        if (root.draft === null) return;
        var spec = root.normalMonthWeek(root.draft.monthWeek);
        spec.week = week;
        root.setDraft({ monthWeek: spec });
    }

    function setDraftWeekDay(day) {
        if (root.draft === null) return;
        var spec = root.normalMonthWeek(root.draft.monthWeek);
        spec.day = day;
        root.setDraft({ monthWeek: spec });
    }

    function toggleDraftDay(day) {
        if (root.draft === null) return;
        var days = (root.draft.days || []).slice();
        var index = days.indexOf(day);
        if (index === -1) {
            days.push(day);
        } else {
            days.splice(index, 1);
        }
        days.sort();
        root.setDraft({ days: days });
    }

    function saveDraft() {
        if (root.draft === null) return;

        var repeat = root.normalRepeat(root.draft.repeat);
        var monthDays = repeat === "monthDays"
            ? root.parseMonthDays(root.draft.monthDaysText)
            : root.normalMonthDays(root.draft.monthDays);
        if (repeat === "monthDays" && monthDays.length === 0) return;

        var yearDate = repeat === "yearly"
            ? (root.parseYearDate(root.draft.yearDateText) || root.normalYearDate(root.draft.yearDate))
            : root.normalYearDate(root.draft.yearDate);

        var item = {
            id: root.draft.id || ("a" + Date.now() + Math.floor(Math.random() * 1000)),
            hour: root.draft.hour,
            minute: root.draft.minute,
            label: (root.draft.label || "").trim(),
            days: (root.draft.days || []).slice(),
            repeat: repeat,
            monthDays: monthDays,
            monthWeek: root.normalMonthWeek(root.draft.monthWeek),
            yearDate: yearDate,
            enabled: root.draft.enabled !== false,
            mode: root.draft.mode === "cycle" || root.draft.mode === "single" ? root.draft.mode : "shuffle",
            ringMode: root.draft.ringMode === "cycle" || root.draft.ringMode === "shuffle"
                ? root.draft.ringMode : "same",
            sounds: root.normalizeSounds(root.draft.sounds),
            sound: root.soundNames.indexOf(root.draft.sound) !== -1 ? root.draft.sound : root.soundNames[0],
            cursor: root.draft.cursor || 0,
            lastSound: root.draft.lastSound || "",
            lastFiredAt: 0,
            snoozeUntil: 0
        };

        if (root.draft.isNew) {
            root.alarms = root.alarms.concat([item]);
        } else {
            root.alarms = root.alarms.map(function (existing) {
                return existing.id === item.id ? item : existing;
            });
        }

        root.saveAlarms();
        root.draft = null;
        root.page = "alarms";
    }

    // The first tap marks the row. A second tap on the same row deletes it.
    function askDelete(kind, id) {
        if (root.confirmDeleteId === id) {
            root.confirmDeleteId = "";
            if (kind === "alarm") root.deleteAlarm(id);
            else if (kind === "timer") root.deleteTimer(id);
            else root.deleteStopwatch(id);
            return;
        }
        root.confirmDeleteId = id;
        confirmReset.restart();
    }

    function askDeleteDraft() {
        if (root.draft === null || root.draft.isNew) return;
        if (root.confirmDeleteId === root.draft.id) {
            root.confirmDeleteId = "";
            root.deleteAlarm(root.draft.id);
            root.draft = null;
            root.page = "alarms";
            return;
        }
        root.confirmDeleteId = root.draft.id;
        confirmReset.restart();
    }

    function deleteAlarm(id) {
        if (root.ringingAlarm !== null && root.ringingAlarm.id === id) root.ringingAlarm = null;
        root.alarms = root.alarms.filter(function (item) {
            return item.id !== id;
        });
        root.saveAlarms();
    }

    function toggleAlarm(id, enabled) {
        root.alarms = root.alarms.map(function (item) {
            if (item.id !== id) return item;
            var copy = Object.assign({}, item);
            copy.enabled = enabled;
            return copy;
        });
        root.saveAlarms();
    }

    // ----- timers and stopwatches -----

    function readTimers(raw) {
        var list = [];
        try {
            list = JSON.parse(typeof raw === "string"
                ? raw : (Plasmoid.configuration.timersJson || "[]"));
        } catch (error) {
            list = [];
        }
        if (!Array.isArray(list)) return [];
        return list.map(function (item) {
            var status = item.status === "paused" || item.status === "done" ? item.status : "running";
            return {
                id: String(item.id || ("t" + Math.floor(Math.random() * 1000000000))),
                label: typeof item.label === "string" ? item.label : "",
                duration: Math.max(0, Number(item.duration) || 0),
                remaining: Math.max(0, Number(item.remaining) || 0),
                endsAt: Number(item.endsAt) || 0,
                status: status,
                sound: root.soundNames.indexOf(item.sound) !== -1 ? item.sound : "bell-toll"
            };
        });
    }

    function saveTimers() {
        root.queueStoreWrite();
    }

    function readStopwatches(raw) {
        var list = [];
        try {
            list = JSON.parse(typeof raw === "string"
                ? raw : (Plasmoid.configuration.stopwatchesJson || "[]"));
        } catch (error) {
            list = [];
        }
        if (!Array.isArray(list)) return [];
        return list.map(function (item) {
            return {
                id: String(item.id || ("w" + Math.floor(Math.random() * 1000000000))),
                label: typeof item.label === "string" ? item.label : "",
                elapsed: Math.max(0, Number(item.elapsed) || 0),
                startedAt: Number(item.startedAt) || 0,
                status: item.status === "running" ? "running" : "paused",
                sound: root.soundNames.indexOf(item.sound) !== -1 ? item.sound : "bell-toll"
            };
        });
    }

    function saveStopwatches() {
        root.queueStoreWrite();
    }

    function durationText(ms) {
        var total = Math.max(0, Math.floor(ms / 1000));
        var hours = Math.floor(total / 3600);
        var minutes = Math.floor((total % 3600) / 60);
        var seconds = total % 60;
        if (hours > 0) return hours + ":" + root.pad(minutes) + ":" + root.pad(seconds);
        return minutes + ":" + root.pad(seconds);
    }

    function timerRemaining(timer) {
        if (!timer) return 0;
        if (timer.status === "running") return Math.max(0, timer.endsAt - root.nowMs);
        return Math.max(0, timer.remaining);
    }

    function watchElapsed(watch) {
        if (!watch) return 0;
        if (watch.status === "running") {
            return watch.elapsed + Math.max(0, root.nowMs - watch.startedAt);
        }
        return watch.elapsed;
    }

    // A timer that ended longer ago than this was missed while the widget was
    // closed. It only shows as done, and does not ring.
    readonly property int timerGraceMs: 5 * 60 * 1000

    function checkTimers() {
        if (root.ringingAlarm !== null || root.ringingTimer !== null) return;
        var now = Date.now();
        var ring = null;
        var changed = false;

        var next = root.timers.map(function (timer) {
            if (timer.status !== "running" || timer.endsAt <= 0 || timer.endsAt > now) {
                return timer;
            }
            changed = true;
            if (ring === null && now - timer.endsAt <= root.timerGraceMs) ring = timer;
            var copy = Object.assign({}, timer);
            copy.status = "done";
            copy.remaining = 0;
            copy.endsAt = 0;
            return copy;
        });

        if (changed) {
            root.timers = next;
            root.saveTimers();
        }
        if (ring === null) return;

        // The other copy may be due too. Only one copy may ring.
        var ends = ring.endsAt;
        root.claimRing("t" + ring.id + "-" + ends, function () {
            if (root.ringingAlarm !== null || root.ringingTimer !== null) return;
            root.ringingTimer = {
                id: ring.id, label: ring.label, sound: ring.sound, at: Date.now()
            };
            root.page = "status";
            root.playRingSound();
            root.notifyPhone("Timer finished: " + (ring.label || "Timer"));
            console.log("BEDLAM_WIDGET timer ring", ring.label || "Timer", ring.sound);
        });
    }

    function stopTimerRing() {
        root.ringingTimer = null;
    }

    function restartRingingTimer() {
        if (root.ringingTimer === null) return;
        root.restartTimer(root.ringingTimer.id);
        root.ringingTimer = null;
    }

    function restartTimer(id) {
        var now = Date.now();
        root.timers = root.timers.map(function (item) {
            if (item.id !== id) return item;
            var copy = Object.assign({}, item);
            copy.status = "running";
            copy.remaining = copy.duration;
            copy.endsAt = now + copy.duration;
            return copy;
        });
        root.saveTimers();
    }

    function toggleTimer(id) {
        var now = Date.now();
        root.timers = root.timers.map(function (item) {
            if (item.id !== id) return item;
            var copy = Object.assign({}, item);
            if (copy.status === "running") {
                copy.remaining = Math.max(0, copy.endsAt - now);
                copy.endsAt = 0;
                copy.status = "paused";
            } else if (copy.status === "done") {
                copy.status = "running";
                copy.remaining = copy.duration;
                copy.endsAt = now + copy.duration;
            } else {
                copy.status = "running";
                copy.remaining = copy.remaining > 0 ? copy.remaining : copy.duration;
                copy.endsAt = now + copy.remaining;
            }
            return copy;
        });
        root.saveTimers();
        if (root.ringingTimer !== null && root.ringingTimer.id === id) root.ringingTimer = null;
    }

    function deleteTimer(id) {
        root.timers = root.timers.filter(function (item) {
            return item.id !== id;
        });
        root.saveTimers();
        if (root.ringingTimer !== null && root.ringingTimer.id === id) root.ringingTimer = null;
    }

    function openTimerEditor() {
        root.timerDraft = {
            label: "",
            hours: 0,
            minutes: 5,
            seconds: 0,
            sound: "bell-toll"
        };
        root.page = "timerEdit";
    }

    function setTimerDraft(patch) {
        if (root.timerDraft === null) return;
        var copy = Object.assign({}, root.timerDraft);
        Object.assign(copy, patch);
        root.timerDraft = copy;
    }

    function bumpTimer(part, delta) {
        if (root.timerDraft === null) return;
        var patch = {};
        if (part === "hours") {
            patch.hours = (root.timerDraft.hours + delta + 24) % 24;
        } else if (part === "minutes") {
            patch.minutes = (root.timerDraft.minutes + delta + 60) % 60;
        } else {
            patch.seconds = (root.timerDraft.seconds + delta + 60) % 60;
        }
        root.setTimerDraft(patch);
    }

    function playTimerDraftSound() {
        if (root.timerDraft !== null) root.playSound(root.timerDraft.sound);
    }

    function saveTimerDraft() {
        if (root.timerDraft === null) return;
        var seconds = root.timerDraft.hours * 3600 + root.timerDraft.minutes * 60 + root.timerDraft.seconds;
        var duration = Math.max(1, seconds) * 1000;
        var timer = {
            id: "t" + Date.now() + Math.floor(Math.random() * 1000),
            label: (root.timerDraft.label || "").trim(),
            duration: duration,
            remaining: duration,
            endsAt: Date.now() + duration,
            status: "running",
            sound: root.timerDraft.sound
        };
        root.timers = root.timers.concat([timer]);
        root.saveTimers();
        root.timerDraft = null;
        root.page = "timers";
    }

    function openWatchEditor() {
        root.watchDraft = { label: "", sound: "bell-toll" };
        root.page = "watchEdit";
    }

    function setWatchDraft(patch) {
        if (root.watchDraft === null) return;
        var copy = Object.assign({}, root.watchDraft);
        Object.assign(copy, patch);
        root.watchDraft = copy;
    }

    function playWatchDraftSound() {
        if (root.watchDraft !== null) root.playSound(root.watchDraft.sound);
    }

    function saveWatchDraft() {
        if (root.watchDraft === null) return;
        var sound = root.soundNames.indexOf(root.watchDraft.sound) !== -1
            ? root.watchDraft.sound : "bell-toll";
        var label = (root.watchDraft.label || "").trim();
        root.stopwatches = root.stopwatches.concat([{
            id: "w" + Date.now() + Math.floor(Math.random() * 1000),
            label: label !== "" ? label : "Stopwatch " + (root.stopwatches.length + 1),
            elapsed: 0,
            startedAt: Date.now(),
            status: "running",
            sound: sound
        }]);
        root.saveStopwatches();
        root.watchDraft = null;
        root.page = "stopwatch";
        root.playSound(sound);
    }

    function toggleStopwatch(id) {
        var now = Date.now();
        var started = "";
        root.stopwatches = root.stopwatches.map(function (watch) {
            if (watch.id !== id) return watch;
            var copy = Object.assign({}, watch);
            if (copy.status === "running") {
                copy.elapsed = copy.elapsed + Math.max(0, now - copy.startedAt);
                copy.startedAt = 0;
                copy.status = "paused";
            } else {
                copy.startedAt = now;
                copy.status = "running";
                started = copy.sound || "";
            }
            return copy;
        });
        root.saveStopwatches();
        if (started !== "") root.playSound(started);
    }

    function restartStopwatch(id) {
        var sound = "";
        root.stopwatches = root.stopwatches.map(function (watch) {
            if (watch.id !== id) return watch;
            var copy = Object.assign({}, watch);
            copy.elapsed = 0;
            copy.startedAt = Date.now();
            copy.status = "running";
            sound = copy.sound || "";
            return copy;
        });
        root.saveStopwatches();
        if (sound !== "") root.playSound(sound);
    }

    function deleteStopwatch(id) {
        root.stopwatches = root.stopwatches.filter(function (watch) {
            return watch.id !== id;
        });
        root.saveStopwatches();
    }

    // ----- UI -----

    fullRepresentation: Item {
        id: cardItem

        // Plasma draws this item in a panel only if it keeps the card after a
        // move. In that case the card gives way to the small clock, so the
        // widget follows its position even when Plasma runs.
        // In a panel the item is only as thick as the panel, while a popup is
        // much taller. Plasma reports expanded = true in both cases, so the
        // height is what tells them apart.
        readonly property bool panelInline: root.inPanel
            && cardItem.height > 0
            && cardItem.height < Kirigami.Units.gridUnit * 3.5
        readonly property bool verticalPanel: Plasmoid.formFactor === PlasmaCore.Types.Vertical
        // The save warning takes room at the top, so the page moves down and
        // the clock stays visible.
        readonly property real noticeInset:
            root.storeSaveStuck && !panelInline ? saveNoticeCard.height + 6 : 0

        implicitWidth: panelInline
            ? Kirigami.Units.gridUnit * (verticalPanel ? 1.7 : 4)
            : root.u * 16
        implicitHeight: panelInline
            ? Kirigami.Units.gridUnit * 1.5
            : root.u * 12.5
        Layout.minimumWidth: panelInline ? implicitWidth : root.u * 15
        Layout.minimumHeight: panelInline ? implicitHeight : root.u * 12
        Layout.preferredWidth: implicitWidth
        Layout.preferredHeight: implicitHeight

        // Small clock, for the case above.
        MouseArea {
            anchors.fill: parent
            visible: cardItem.panelInline
            cursorShape: Qt.PointingHandCursor
            onClicked: root.expanded = true

            CompactClock {
                anchors.fill: parent
                vertical: cardItem.verticalPanel
                timeText: root.clockText(root.nowMs)
                dateText: root.dayText(root.nowMs)
            }
        }

        // Blurred copy of the wallpaper, clipped to the card shape.
        Item {
            anchors.fill: parent
            visible: !cardItem.panelInline && root.wallpaperItem !== null && root.bgBlur > 0 && !root.inPanel

            ShaderEffectSource {
                id: wallpaperShot
                sourceItem: root.wallpaperItem
                live: true
                sourceRect: {
                    var point = root.mapToItem(root.wallpaperItem, 0, 0);
                    return Qt.rect(point.x, point.y, root.width, root.height);
                }
            }

            GE.MaskedBlur {
                anchors.fill: parent
                source: wallpaperShot
                maskSource: cardMask
                radius: root.bgBlur * 32
                samples: 17
            }

            Rectangle {
                id: cardMask
                anchors.fill: parent
                radius: 20
                visible: false
            }
        }

        Rectangle {
            anchors.fill: parent
            radius: 20
            visible: !cardItem.panelInline
            color: root.cardColor
            border.width: 1
            border.color: root.line
        }

        Rectangle {
            anchors.fill: parent
            radius: 20
            visible: !cardItem.panelInline
            clip: true
            gradient: Gradient {
                GradientStop { position: 0.0; color: root.accentSoft }
                GradientStop {
                    position: 0.6
                    color: Qt.rgba(root.accent.r, root.accent.g, root.accent.b, 0)
                }
            }
        }

        // ----- save warning -----

        // Two small rows while a save waits for the shared file. The button is
        // the only way to write over a file that cannot be read.
        Rectangle {
            id: saveNoticeCard
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.top: parent.top
            anchors.margins: 10
            visible: !cardItem.panelInline && root.storeSaveStuck
            z: 40
            implicitHeight: saveNotice.implicitHeight + 12
            radius: 14
            color: root.surface2
            border.width: 1
            border.color: Qt.rgba(root.danger.r, root.danger.g, root.danger.b, 0.65)

            ColumnLayout {
                id: saveNotice
                anchors.fill: parent
                anchors.margins: 6
                spacing: 1

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 8

                    Text {
                        Layout.fillWidth: true
                        text: "Cannot save to the shared file"
                        color: root.danger
                        font.pixelSize: root.u * 0.54
                        font.weight: Font.DemiBold
                        elide: Text.ElideRight
                    }

                    Rectangle {
                        implicitWidth: newFileLabel.implicitWidth + 14
                        implicitHeight: newFileLabel.implicitHeight + 6
                        radius: 9
                        color: "transparent"
                        border.width: 1
                        border.color: root.danger

                        Text {
                            id: newFileLabel
                            anchors.centerIn: parent
                            text: "Write a new file"
                            color: root.danger
                            font.pixelSize: root.u * 0.48
                            font.weight: Font.Medium
                        }

                        MouseArea {
                            anchors.fill: parent
                            cursorShape: Qt.PointingHandCursor
                            onClicked: root.writeNewStoreFile()
                        }
                    }
                }

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 6

                    Text {
                        Layout.fillWidth: true
                        text: root.storePathText
                        color: root.muted
                        font.pixelSize: root.u * 0.46
                        elide: Text.ElideMiddle
                    }

                    Text {
                        text: "Trying again."
                        color: root.muted
                        font.pixelSize: root.u * 0.46
                    }
                }
            }
        }

        // ----- status page -----

        ColumnLayout {
            anchors.fill: parent
            anchors.margins: 12
            anchors.topMargin: 12 + cardItem.noticeInset
            spacing: 5
            visible: !cardItem.panelInline && root.page === "status"

            RowLayout {
                Layout.fillWidth: true
                spacing: 6

                Text {
                    text: root.clockText(root.nowMs)
                    color: root.ink
                    font.pixelSize: root.u * 1.9
                    font.weight: Font.DemiBold
                }

                Item {
                    Layout.fillWidth: true
                }

                Text {
                    text: root.dayText(root.nowMs)
                    color: root.muted
                    font.pixelSize: root.u * 0.58
                }
            }

            Rectangle {
                Layout.fillWidth: true
                height: 1
                color: root.line
            }

            Rectangle {
                Layout.fillWidth: true
                visible: root.nextAlarm !== null
                implicitHeight: nextCard.implicitHeight + 16
                radius: 16
                color: root.surface
                border.width: 1
                border.color: root.line

                ColumnLayout {
                    id: nextCard
                    anchors.fill: parent
                    anchors.margins: 12
                    spacing: 0

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 6

                    Text {
                        text: root.nextAlarm !== null
                            ? root.timeText(root.nextAlarm.alarm.hour, root.nextAlarm.alarm.minute)
                            : ""
                        color: root.ink
                        font.pixelSize: root.u * 0.92
                        font.weight: Font.Medium
                    }

                    Item {
                        Layout.fillWidth: true
                    }

                    Text {
                        text: root.nextAlarm !== null
                            ? "in " + root.countdownText(root.nextAlarm.at - root.nowMs)
                            : ""
                        color: root.accentText
                        font.pixelSize: root.u * 0.68
                    }
                }

                Text {
                    Layout.fillWidth: true
                    text: root.nextAlarm !== null
                        ? ((root.nextAlarm.alarm.label || "Alarm") + " · " + root.repeatText(root.nextAlarm.alarm))
                        : ""
                    color: root.muted
                    font.pixelSize: root.u * 0.6
                    elide: Text.ElideRight
                }
                }
            }

            Text {
                Layout.fillWidth: true
                visible: root.nextAlarm === null
                text: root.alarms.length === 0
                    ? "No alarms yet. Add the first one below."
                    : "No alarm is on. Tap Alarms to turn one on."
                color: root.muted
                font.pixelSize: root.u * 0.6
                wrapMode: Text.WordWrap
            }

            RowLayout {
                Layout.fillWidth: true
                spacing: 6
                visible: root.activeCount > 0

                Text {
                    Layout.fillWidth: true
                    text: root.activeSummary
                    color: root.accentText
                    font.pixelSize: root.u * 0.58
                    elide: Text.ElideRight

                    MouseArea {
                        anchors.fill: parent
                        anchors.margins: -4
                        cursorShape: Qt.PointingHandCursor
                        onClicked: root.page = "timers"
                    }
                }

                Text {
                    text: root.nearestTimer !== null
                        ? root.durationText(root.timerRemaining(root.nearestTimer))
                        : ""
                    color: root.ink
                    font.pixelSize: root.u * 0.62
                    font.weight: Font.Medium

                    MouseArea {
                        anchors.fill: parent
                        anchors.margins: -4
                        cursorShape: Qt.PointingHandCursor
                        onClicked: root.page = "timers"
                    }
                }
            }

            Item {
                Layout.fillHeight: true
            }

            TabBar {
                Layout.fillWidth: true
                ink: root.ink
                line: root.line
                lineStrong: root.lineStrong
                strip: Qt.rgba(root.surface2Base.r, root.surface2Base.g, root.surface2Base.b,
                    Math.min(1, root.bgOpacity + 0.3))
                accent: root.accent
                accent2: root.accent2
                current: root.page
                onSelect: function (page) { root.page = page }
            }
        }

        // ----- alarm list page -----

        ColumnLayout {
            anchors.fill: parent
            anchors.margins: 12
            anchors.topMargin: 12 + cardItem.noticeInset
            spacing: 4
            visible: !cardItem.panelInline && root.page === "alarms"

            RowLayout {
                Layout.fillWidth: true
                spacing: 6

                Text {
                    text: "‹"
                    color: root.ink
                    font.pixelSize: root.u * 0.95

                    MouseArea {
                        anchors.fill: parent
                        anchors.margins: -4
                        cursorShape: Qt.PointingHandCursor
                        onClicked: root.page = "status"
                    }
                }

                Text {
                    text: "Alarms"
                    color: root.ink
                    font.pixelSize: root.u * 0.7
                    font.weight: Font.DemiBold
                }

                Item {
                    Layout.fillWidth: true
                }

                Text {
                    text: "+ Alarm"
                    color: root.accentText
                    font.pixelSize: root.u * 0.58
                    font.weight: Font.Medium

                    MouseArea {
                        anchors.fill: parent
                        anchors.margins: -4
                        cursorShape: Qt.PointingHandCursor
                        onClicked: root.openEditor("")
                    }
                }
            }

            Flickable {
                Layout.fillWidth: true
                Layout.fillHeight: true
                contentWidth: width
                contentHeight: listColumn.implicitHeight
                clip: true
                boundsBehavior: Flickable.StopAtBounds

                ColumnLayout {
                    id: listColumn
                    width: parent.width
                    spacing: 5

                    Repeater {
                        model: root.sortedAlarms

                        delegate: Item {
                            Layout.fillWidth: true
                            implicitHeight: root.rowH

                            Rectangle {
                                anchors.fill: parent
                                radius: 12
                                color: root.surface
                                border.width: 1
                                border.color: root.line
                            }

                            // A bar marks the alarm that is on.
                            Rectangle {
                                anchors.left: parent.left
                                anchors.top: parent.top
                                anchors.bottom: parent.bottom
                                anchors.leftMargin: 6
                                anchors.topMargin: 9
                                anchors.bottomMargin: 9
                                width: root.barW
                                radius: root.barW / 2
                                color: modelData.enabled ? root.accentText : "transparent"
                            }

                            MouseArea {
                                anchors.fill: parent
                                cursorShape: Qt.PointingHandCursor
                                onClicked: root.openEditor(modelData.id)
                            }

                            RowLayout {
                                anchors.fill: parent
                                anchors.leftMargin: 16
                                anchors.rightMargin: 8
                                anchors.topMargin: 2
                                anchors.bottomMargin: 2
                                spacing: 8

                                Text {
                                    text: root.timeText(modelData.hour, modelData.minute)
                                    color: modelData.enabled
                                        ? root.ink
                                        : root.muted
                                    font.pixelSize: root.u * 0.66
                                    font.weight: Font.Medium
                                }

                                Text {
                                    Layout.fillWidth: true
                                    text: (modelData.label || "Alarm") + " · " + root.repeatText(modelData)
                                    color: root.muted
                                    font.pixelSize: root.u * 0.56
                                    elide: Text.ElideRight
                                }

                                QQC2.Switch {
                                    checked: modelData.enabled
                                    onToggled: root.toggleAlarm(modelData.id, checked)
                                }

                                DeleteButton {
                                    armed: root.confirmDeleteId === modelData.id
                                    danger: root.danger
                                    onClicked: root.askDelete("alarm", modelData.id)
                                }
                            }
                        }
                    }

                    Text {
                        Layout.fillWidth: true
                        visible: root.alarms.length === 0
                        text: "No alarms yet."
                        color: root.muted
                        font.pixelSize: root.u * 0.6
                    }
                }
            }

            TabBar {
                Layout.fillWidth: true
                ink: root.ink
                line: root.line
                lineStrong: root.lineStrong
                strip: Qt.rgba(root.surface2Base.r, root.surface2Base.g, root.surface2Base.b,
                    Math.min(1, root.bgOpacity + 0.3))
                accent: root.accent
                accent2: root.accent2
                current: root.page
                onSelect: function (page) { root.page = page }
            }
        }

        // ----- editor page -----

        ColumnLayout {
            anchors.fill: parent
            anchors.margins: 12
            anchors.topMargin: 12 + cardItem.noticeInset
            spacing: 4
            visible: !cardItem.panelInline && root.page === "edit"

            RowLayout {
                Layout.fillWidth: true
                spacing: 6

                Text {
                    text: "‹"
                    color: root.ink
                    font.pixelSize: root.u * 0.95

                    MouseArea {
                        anchors.fill: parent
                        anchors.margins: -4
                        cursorShape: Qt.PointingHandCursor
                        onClicked: root.page = "alarms"
                    }
                }

                Text {
                    text: root.draft !== null && root.draft.isNew ? "New alarm" : "Edit alarm"
                    color: root.ink
                    font.pixelSize: root.u * 0.68
                    font.weight: Font.DemiBold
                }

                Item {
                    Layout.fillWidth: true
                }

                Text {
                    visible: root.draft !== null && !root.draft.isNew
                    text: root.draft !== null && root.confirmDeleteId === root.draft.id
                        ? "Confirm"
                        : "Delete"
                    color: root.danger
                    font.pixelSize: root.u * 0.58

                    MouseArea {
                        anchors.fill: parent
                        anchors.margins: -4
                        cursorShape: Qt.PointingHandCursor
                        onClicked: root.askDeleteDraft()
                    }
                }
            }

            Flickable {
                Layout.fillWidth: true
                Layout.fillHeight: true
                contentWidth: width
                contentHeight: form.implicitHeight
                clip: true
                boundsBehavior: Flickable.StopAtBounds

                ColumnLayout {
                    id: form
                    width: parent.width
                    spacing: 5

                    RowLayout {
                        Layout.alignment: Qt.AlignHCenter
                        spacing: 4

                        Text {
                            text: "TIME"
                            color: root.muted
                            font.pixelSize: root.u * 0.56
                            font.letterSpacing: 1.2
                            Layout.preferredWidth: 46
                        }

                        Rectangle {
                            implicitWidth: 74
                            implicitHeight: 30
                            radius: 6
                            color: "transparent"
                            border.width: 1
                            border.color: root.lineStrong

                            RowLayout {
                                anchors.fill: parent
                                anchors.leftMargin: 2
                                anchors.rightMargin: 2
                                spacing: 0

                                Text {
                                    text: "−"
                                    color: root.accentText
                                    font.pixelSize: root.u * 0.72
                                    Layout.preferredWidth: 20
                                    horizontalAlignment: Text.AlignHCenter

                                    MouseArea {
                                        anchors.fill: parent
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.bumpTime("hour", -1)
                                    }
                                }

                                QQC2.TextField {
                                    id: hourField
                                    Layout.fillWidth: true
                                    Layout.preferredWidth: 30
                                    horizontalAlignment: Text.AlignHCenter
                                    inputMethodHints: Qt.ImhDigitsOnly
                                    selectByMouse: true
                                    color: root.ink
                                    font.pixelSize: root.u * 0.62
                                    leftPadding: 0
                                    rightPadding: 0
                                    topPadding: 0
                                    bottomPadding: 0
                                    background: Item {}
                                    onTextEdited: root.setDraftHour12(text)
                                    onEditingFinished: root.setDraftHour12(text)
                                }

                                // The field keeps the typed text while it has focus.
                                Binding {
                                    target: hourField
                                    property: "text"
                                    value: root.pad(root.draftHour12)
                                    when: !hourField.activeFocus
                                    restoreMode: Binding.RestoreBindingOrValue
                                }

                                Text {
                                    text: "+"
                                    color: root.accentText
                                    font.pixelSize: root.u * 0.72
                                    Layout.preferredWidth: 20
                                    horizontalAlignment: Text.AlignHCenter

                                    MouseArea {
                                        anchors.fill: parent
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.bumpTime("hour", 1)
                                    }
                                }
                            }
                        }

                        Text {
                            text: ":"
                            color: root.ink
                            font.pixelSize: root.u * 0.7
                        }

                        Rectangle {
                            implicitWidth: 74
                            implicitHeight: 30
                            radius: 6
                            color: "transparent"
                            border.width: 1
                            border.color: root.lineStrong

                            RowLayout {
                                anchors.fill: parent
                                anchors.leftMargin: 2
                                anchors.rightMargin: 2
                                spacing: 0

                                Text {
                                    text: "−"
                                    color: root.accentText
                                    font.pixelSize: root.u * 0.72
                                    Layout.preferredWidth: 20
                                    horizontalAlignment: Text.AlignHCenter

                                    MouseArea {
                                        anchors.fill: parent
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.bumpTime("minute", -1)
                                    }
                                }

                                QQC2.TextField {
                                    id: minuteField
                                    Layout.fillWidth: true
                                    Layout.preferredWidth: 30
                                    horizontalAlignment: Text.AlignHCenter
                                    inputMethodHints: Qt.ImhDigitsOnly
                                    selectByMouse: true
                                    color: root.ink
                                    font.pixelSize: root.u * 0.62
                                    leftPadding: 0
                                    rightPadding: 0
                                    topPadding: 0
                                    bottomPadding: 0
                                    background: Item {}
                                    onTextEdited: root.setDraftMinute(text)
                                    onEditingFinished: root.setDraftMinute(text)
                                }

                                Binding {
                                    target: minuteField
                                    property: "text"
                                    value: root.pad(root.draft !== null ? root.draft.minute : 0)
                                    when: !minuteField.activeFocus
                                    restoreMode: Binding.RestoreBindingOrValue
                                }

                                Text {
                                    text: "+"
                                    color: root.accentText
                                    font.pixelSize: root.u * 0.72
                                    Layout.preferredWidth: 20
                                    horizontalAlignment: Text.AlignHCenter

                                    MouseArea {
                                        anchors.fill: parent
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.bumpTime("minute", 1)
                                    }
                                }
                            }
                        }

                        ChoiceBar {
                            Layout.alignment: Qt.AlignVCenter
                            options: [
                                { value: "am", label: "AM" },
                                { value: "pm", label: "PM" }
                            ]
                            current: root.draftPm ? "pm" : "am"
                            accent: root.accent
                            accentInk: root.accentInk
                            ink: root.ink
                            track: Qt.rgba(root.surface2Base.r, root.surface2Base.g, root.surface2Base.b, 0.9)
                            line: root.lineStrong
                            textSize: root.u * 0.5
                            padX: 8
                            onPicked: function (value) {
                                root.setDraftMeridiem(String(value) === "pm")
                            }
                        }
                    }

                    QQC2.TextField {
                        id: labelField
                        Layout.fillWidth: true
                        implicitHeight: 30
                        text: root.draft !== null ? root.draft.label : ""
                        onTextEdited: root.setDraft({ label: text })
                        placeholderText: "Label"
                        font.pixelSize: root.u * 0.62
                        leftPadding: 6
                        rightPadding: 6
                        topPadding: 2
                        bottomPadding: 2
                    }

                    ChoiceBar {
                        Layout.alignment: Qt.AlignHCenter
                        options: [
                            { value: "weekly", label: "Week" },
                            { value: "monthDays", label: "Month days" },
                            { value: "monthWeek", label: "Nth weekday" },
                            { value: "yearly", label: "Date" }
                        ]
                        current: root.draft !== null ? (root.draft.repeat || "weekly") : ""
                        accent: root.accent
                        accentInk: root.accentInk
                        ink: root.ink
                        track: Qt.rgba(root.surface2Base.r, root.surface2Base.g, root.surface2Base.b, 0.9)
                        line: root.lineStrong
                        textSize: root.u * 0.52
                        onPicked: function (value) { root.setDraftRepeat(String(value)) }
                    }

                    QQC2.TextField {
                        visible: root.draft !== null && root.draft.repeat === "monthDays"
                        Layout.fillWidth: true
                        implicitHeight: 30
                        text: root.draft !== null ? root.draft.monthDaysText : ""
                        onTextEdited: root.setDraft({ monthDaysText: text })
                        placeholderText: "Days of month, e.g. 1, 15, 31"
                        font.pixelSize: root.u * 0.58
                        leftPadding: 6
                        rightPadding: 6
                        topPadding: 2
                        bottomPadding: 2
                    }

                    QQC2.TextField {
                        visible: root.draft !== null && root.draft.repeat === "yearly"
                        Layout.fillWidth: true
                        implicitHeight: 30
                        text: root.draft !== null ? root.draft.yearDateText : ""
                        onTextEdited: root.setDraft({ yearDateText: text })
                        placeholderText: "Month and day, e.g. 12-25"
                        font.pixelSize: root.u * 0.58
                        leftPadding: 6
                        rightPadding: 6
                        topPadding: 2
                        bottomPadding: 2
                    }

                    ChoiceBar {
                        visible: root.draft !== null && root.draft.repeat === "monthWeek"
                        Layout.alignment: Qt.AlignHCenter
                        options: [
                            { value: "1", label: "1st" },
                            { value: "2", label: "2nd" },
                            { value: "3", label: "3rd" },
                            { value: "4", label: "4th" },
                            { value: "-1", label: "last" }
                        ]
                        current: root.draft !== null && root.draft.monthWeek
                            ? String(root.draft.monthWeek.week) : ""
                        accent: root.accent
                        accentInk: root.accentInk
                        ink: root.ink
                        track: Qt.rgba(root.surface2Base.r, root.surface2Base.g, root.surface2Base.b, 0.9)
                        line: root.lineStrong
                        textSize: root.u * 0.52
                        onPicked: function (value) { root.setDraftWeek(Number(value)) }
                    }

                    RowLayout {
                        visible: root.draft !== null
                            && ((root.draft.repeat || "weekly") === "weekly"
                                || root.draft.repeat === "monthWeek")
                        Layout.alignment: Qt.AlignHCenter
                        spacing: 6

                        Repeater {
                            model: 7

                            delegate: Rectangle {
                                readonly property bool oneWeekday: root.draft !== null
                                    && root.draft.repeat === "monthWeek"
                                readonly property bool selected: root.draft !== null
                                    && (oneWeekday
                                        ? root.draft.monthWeek.day === index
                                        : root.draft.days.indexOf(index) !== -1)

                                implicitWidth: 26
                                implicitHeight: 26
                                radius: 13
                                color: selected
                                    ? root.accent
                                    : "transparent"
                                border.width: 1
                                border.color: selected
                                    ? root.accent
                                    : root.lineStrong

                                Text {
                                    anchors.centerIn: parent
                                    text: root.dayLetters[index]
                                    color: selected
                                        ? root.accentInk
                                        : root.ink
                                    font.pixelSize: root.u * 0.52
                                }

                                MouseArea {
                                    anchors.fill: parent
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: {
                                        if (root.draft === null) return;
                                        if (root.draft.repeat === "monthWeek") root.setDraftWeekDay(index);
                                        else root.toggleDraftDay(index);
                                    }
                                }
                            }
                        }
                    }

                    ChoiceBar {
                        Layout.alignment: Qt.AlignHCenter
                        options: [
                            { value: "single", label: "Single" },
                            { value: "shuffle", label: "Shuffle" },
                            { value: "cycle", label: "Cycle" }
                        ]
                        current: root.draft !== null ? root.draft.mode : ""
                        accent: root.accent
                        accentInk: root.accentInk
                        ink: root.ink
                        track: Qt.rgba(root.surface2Base.r, root.surface2Base.g, root.surface2Base.b, 0.9)
                        line: root.lineStrong
                        textSize: root.u * 0.54
                        onPicked: function (value) { root.setDraftMode(String(value)) }
                    }

                    Text {
                        Layout.alignment: Qt.AlignHCenter
                        visible: root.draft !== null && root.draft.mode !== "single"
                        text: "DURING A RING"
                        color: root.muted
                        font.pixelSize: root.u * 0.5
                        font.letterSpacing: 1.2
                    }

                    ChoiceBar {
                        Layout.alignment: Qt.AlignHCenter
                        visible: root.draft !== null && root.draft.mode !== "single"
                        options: [
                            { value: "same", label: "Same" },
                            { value: "cycle", label: "Cycle" },
                            { value: "shuffle", label: "Shuffle" }
                        ]
                        current: root.draft !== null
                            ? (root.draft.ringMode === "cycle" || root.draft.ringMode === "shuffle"
                                ? root.draft.ringMode : "same")
                            : ""
                        accent: root.accent
                        accentInk: root.accentInk
                        ink: root.ink
                        track: Qt.rgba(root.surface2Base.r, root.surface2Base.g, root.surface2Base.b, 0.9)
                        line: root.lineStrong
                        textSize: root.u * 0.52
                        onPicked: function (value) { root.setDraft({ ringMode: String(value) }) }
                    }

                    SoundRow {
                        Layout.fillWidth: true
                        caption: "ALARM SOUNDS"
                        value: root.draft !== null ? root.soundSummary(root.draft) : ""
                        ink: root.ink
                        muted: root.muted
                        accent: root.accentText
                        surface: root.surface2
                        line: root.lineStrong
                        textSize: root.u * 0.54
                        rowHeight: root.u * 1.25
                        onOpenRequested: root.openSounds("alarm")
                        onPlayRequested: root.previewAlarmSound()
                    }

                }
            }

            Rectangle {
                Layout.fillWidth: true
                implicitHeight: 38
                radius: 12
                color: root.accent

                Text {
                    anchors.centerIn: parent
                    text: "Save alarm"
                    color: root.accentInk
                    font.pixelSize: root.u * 0.6
                    font.weight: Font.Medium
                }

                MouseArea {
                    anchors.fill: parent
                    cursorShape: Qt.PointingHandCursor
                    onClicked: root.saveDraft()
                }
            }
        }

        // ----- timers page -----

        ColumnLayout {
            anchors.fill: parent
            anchors.margins: 12
            anchors.topMargin: 12 + cardItem.noticeInset
            spacing: 4
            visible: !cardItem.panelInline && root.page === "timers"

            RowLayout {
                Layout.fillWidth: true
                spacing: 6

                Text {
                    text: "‹"
                    color: root.ink
                    font.pixelSize: root.u * 0.95

                    MouseArea {
                        anchors.fill: parent
                        anchors.margins: -4
                        cursorShape: Qt.PointingHandCursor
                        onClicked: root.page = "status"
                    }
                }

                Text {
                    text: "Timers"
                    color: root.ink
                    font.pixelSize: root.u * 0.7
                    font.weight: Font.DemiBold
                }

                Item {
                    Layout.fillWidth: true
                }

                Text {
                    text: "+ Timer"
                    color: root.accentText
                    font.pixelSize: root.u * 0.58

                    MouseArea {
                        anchors.fill: parent
                        anchors.margins: -4
                        cursorShape: Qt.PointingHandCursor
                        onClicked: root.openTimerEditor()
                    }
                }


            }

            Flickable {
                Layout.fillWidth: true
                Layout.fillHeight: true
                contentWidth: width
                contentHeight: timerColumn.implicitHeight
                clip: true
                boundsBehavior: Flickable.StopAtBounds

                ColumnLayout {
                    id: timerColumn
                    width: parent.width
                    spacing: 5

                    Repeater {
                        model: root.timers

                        delegate: Item {
                            Layout.fillWidth: true
                            implicitHeight: root.rowH

                            Rectangle {
                                anchors.fill: parent
                                radius: 12
                                color: root.surface
                                border.width: 1
                                border.color: root.line
                            }

                            // A bar marks the timer that runs now.
                            Rectangle {
                                anchors.left: parent.left
                                anchors.top: parent.top
                                anchors.bottom: parent.bottom
                                anchors.leftMargin: 6
                                anchors.topMargin: 9
                                anchors.bottomMargin: 9
                                width: root.barW
                                radius: root.barW / 2
                                color: modelData.status === "running" ? root.accentText : "transparent"
                            }

                            RowLayout {
                                anchors.fill: parent
                                anchors.leftMargin: 16
                                anchors.rightMargin: 8
                                anchors.topMargin: 2
                                anchors.bottomMargin: 2
                                spacing: 6

                                Text {
                                    Layout.fillWidth: true
                                    text: modelData.label || "Timer"
                                    color: modelData.status === "done"
                                        ? root.muted
                                        : root.ink
                                    font.pixelSize: root.u * 0.62
                                    elide: Text.ElideRight
                                }

                                Text {
                                    text: modelData.status === "done"
                                        ? "done"
                                        : root.durationText(root.timerRemaining(modelData))
                                    color: modelData.status === "running"
                                        ? root.accentText
                                        : root.muted
                                    font.pixelSize: root.u * 0.6
                                    font.weight: Font.Medium
                                }

                                QQC2.ToolButton {
                                    icon.name: modelData.status === "running"
                                        ? "media-playback-pause"
                                        : "media-playback-start"
                                    implicitWidth: 30
                                    implicitHeight: 30
                                    padding: 0
                                    flat: true
                                    onClicked: root.toggleTimer(modelData.id)
                                }

                                QQC2.ToolButton {
                                    icon.name: "view-refresh"
                                    implicitWidth: 30
                                    implicitHeight: 30
                                    padding: 0
                                    flat: true
                                    onClicked: root.restartTimer(modelData.id)
                                }

                                DeleteButton {
                                    armed: root.confirmDeleteId === modelData.id
                                    danger: root.danger
                                    onClicked: root.askDelete("timer", modelData.id)
                                }
                            }
                        }
                    }

                    Text {
                        Layout.fillWidth: true
                        visible: root.timers.length === 0
                        text: "No timers yet."
                        color: root.muted
                        font.pixelSize: root.u * 0.6
                    }

                }
            }

            TabBar {
                Layout.fillWidth: true
                ink: root.ink
                line: root.line
                lineStrong: root.lineStrong
                strip: Qt.rgba(root.surface2Base.r, root.surface2Base.g, root.surface2Base.b,
                    Math.min(1, root.bgOpacity + 0.3))
                accent: root.accent
                accent2: root.accent2
                current: root.page
                onSelect: function (page) { root.page = page }
            }
        }

        // ----- stopwatch page -----

        ColumnLayout {
            anchors.fill: parent
            anchors.margins: 12
            anchors.topMargin: 12 + cardItem.noticeInset
            spacing: 4
            visible: !cardItem.panelInline && root.page === "stopwatch"

            RowLayout {
                Layout.fillWidth: true
                spacing: 6

                Text {
                    text: "‹"
                    color: root.ink
                    font.pixelSize: root.u * 0.95

                    MouseArea {
                        anchors.fill: parent
                        anchors.margins: -4
                        cursorShape: Qt.PointingHandCursor
                        onClicked: root.page = "status"
                    }
                }

                Text {
                    text: "Stopwatch"
                    color: root.ink
                    font.pixelSize: root.u * 0.68
                    font.weight: Font.DemiBold
                }

                Item {
                    Layout.fillWidth: true
                }

                Text {
                    text: "+ Stopwatch"
                    color: root.accentText
                    font.pixelSize: root.u * 0.58

                    MouseArea {
                        anchors.fill: parent
                        anchors.margins: -4
                        cursorShape: Qt.PointingHandCursor
                        onClicked: root.openWatchEditor()
                    }
                }
            }

            Flickable {
                Layout.fillWidth: true
                Layout.fillHeight: true
                contentWidth: width
                contentHeight: watchColumn.implicitHeight
                clip: true
                boundsBehavior: Flickable.StopAtBounds

                ColumnLayout {
                    id: watchColumn
                    width: parent.width
                    spacing: 5

                    Repeater {
                        model: root.stopwatches

                        delegate: Item {
                            Layout.fillWidth: true
                            implicitHeight: root.rowH

                            Rectangle {
                                anchors.fill: parent
                                radius: 12
                                color: root.surface
                                border.width: 1
                                border.color: root.line
                            }

                            // A bar marks the stopwatch that runs now.
                            Rectangle {
                                anchors.left: parent.left
                                anchors.top: parent.top
                                anchors.bottom: parent.bottom
                                anchors.leftMargin: 6
                                anchors.topMargin: 9
                                anchors.bottomMargin: 9
                                width: root.barW
                                radius: root.barW / 2
                                color: modelData.status === "running" ? root.accentText : "transparent"
                            }

                            RowLayout {
                                anchors.fill: parent
                                anchors.leftMargin: 16
                                anchors.rightMargin: 8
                                anchors.topMargin: 2
                                anchors.bottomMargin: 2
                                spacing: 6

                                Text {
                                    Layout.fillWidth: true
                                    text: modelData.label || "Stopwatch"
                                    color: root.ink
                                    font.pixelSize: root.u * 0.6
                                    elide: Text.ElideRight
                                }

                                Text {
                                    text: root.durationText(root.watchElapsed(modelData))
                                    color: modelData.status === "running"
                                        ? root.accentText
                                        : root.muted
                                    font.pixelSize: root.u * 0.6
                                    font.weight: Font.Medium
                                }

                                QQC2.ToolButton {
                                    icon.name: modelData.status === "running"
                                        ? "media-playback-pause"
                                        : "media-playback-start"
                                    implicitWidth: 30
                                    implicitHeight: 30
                                    padding: 0
                                    flat: true
                                    onClicked: root.toggleStopwatch(modelData.id)
                                }

                                QQC2.ToolButton {
                                    icon.name: "view-refresh"
                                    implicitWidth: 30
                                    implicitHeight: 30
                                    padding: 0
                                    flat: true
                                    onClicked: root.restartStopwatch(modelData.id)
                                }

                                DeleteButton {
                                    armed: root.confirmDeleteId === modelData.id
                                    danger: root.danger
                                    onClicked: root.askDelete("watch", modelData.id)
                                }
                            }
                        }
                    }

                    Text {
                        Layout.fillWidth: true
                        visible: root.stopwatches.length === 0
                        text: "No stopwatch yet."
                        color: root.muted
                        font.pixelSize: root.u * 0.6
                    }
                }
            }

            TabBar {
                Layout.fillWidth: true
                ink: root.ink
                line: root.line
                lineStrong: root.lineStrong
                strip: Qt.rgba(root.surface2Base.r, root.surface2Base.g, root.surface2Base.b,
                    Math.min(1, root.bgOpacity + 0.3))
                accent: root.accent
                accent2: root.accent2
                current: root.page
                onSelect: function (page) { root.page = page }
            }
        }

        // ----- timer editor page -----

        ColumnLayout {
            anchors.fill: parent
            anchors.margins: 12
            anchors.topMargin: 12 + cardItem.noticeInset
            spacing: 4
            visible: !cardItem.panelInline && root.page === "timerEdit"

            RowLayout {
                Layout.fillWidth: true
                spacing: 6

                Text {
                    text: "‹"
                    color: root.ink
                    font.pixelSize: root.u * 0.95

                    MouseArea {
                        anchors.fill: parent
                        anchors.margins: -4
                        cursorShape: Qt.PointingHandCursor
                        onClicked: {
                            root.timerDraft = null;
                            root.page = "timers";
                        }
                    }
                }

                Text {
                    text: "New timer"
                    color: root.ink
                    font.pixelSize: root.u * 0.68
                    font.weight: Font.DemiBold
                }

                Item {
                    Layout.fillWidth: true
                }
            }

            Flickable {
                Layout.fillWidth: true
                Layout.fillHeight: true
                contentWidth: width
                contentHeight: timerForm.implicitHeight
                clip: true
                boundsBehavior: Flickable.StopAtBounds

                ColumnLayout {
                    id: timerForm
                    width: parent.width
                    spacing: 4

                    Text {
                        Layout.fillWidth: true
                        text: "Duration (hours : minutes : seconds)"
                        color: root.muted
                        font.pixelSize: root.u * 0.52
                        horizontalAlignment: Text.AlignHCenter
                    }

                    RowLayout {
                        Layout.alignment: Qt.AlignHCenter
                        spacing: 5

                        Rectangle {
                            implicitWidth: 72
                            implicitHeight: 30
                            radius: 6
                            color: "transparent"
                            border.width: 1
                            border.color: root.lineStrong

                            RowLayout {
                                anchors.fill: parent
                                anchors.leftMargin: 2
                                anchors.rightMargin: 2
                                spacing: 0

                                Text {
                                    text: "−"
                                    color: root.accentText
                                    font.pixelSize: root.u * 0.72
                                    Layout.preferredWidth: 19
                                    horizontalAlignment: Text.AlignHCenter

                                    MouseArea {
                                        anchors.fill: parent
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.bumpTimer("hours", -1)
                                    }
                                }

                                Text {
                                    Layout.fillWidth: true
                                    text: root.timerDraft !== null ? root.pad(root.timerDraft.hours) : "00"
                                    color: root.ink
                                    font.pixelSize: root.u * 0.62
                                    horizontalAlignment: Text.AlignHCenter
                                }

                                Text {
                                    text: "+"
                                    color: root.accentText
                                    font.pixelSize: root.u * 0.72
                                    Layout.preferredWidth: 19
                                    horizontalAlignment: Text.AlignHCenter

                                    MouseArea {
                                        anchors.fill: parent
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.bumpTimer("hours", 1)
                                    }
                                }
                            }
                        }

                        Text {
                            text: ":"
                            color: root.ink
                            font.pixelSize: root.u * 0.7
                        }

                        Rectangle {
                            implicitWidth: 72
                            implicitHeight: 30
                            radius: 6
                            color: "transparent"
                            border.width: 1
                            border.color: root.lineStrong

                            RowLayout {
                                anchors.fill: parent
                                anchors.leftMargin: 2
                                anchors.rightMargin: 2
                                spacing: 0

                                Text {
                                    text: "−"
                                    color: root.accentText
                                    font.pixelSize: root.u * 0.72
                                    Layout.preferredWidth: 19
                                    horizontalAlignment: Text.AlignHCenter

                                    MouseArea {
                                        anchors.fill: parent
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.bumpTimer("minutes", -1)
                                    }
                                }

                                Text {
                                    Layout.fillWidth: true
                                    text: root.timerDraft !== null ? root.pad(root.timerDraft.minutes) : "05"
                                    color: root.ink
                                    font.pixelSize: root.u * 0.62
                                    horizontalAlignment: Text.AlignHCenter
                                }

                                Text {
                                    text: "+"
                                    color: root.accentText
                                    font.pixelSize: root.u * 0.72
                                    Layout.preferredWidth: 19
                                    horizontalAlignment: Text.AlignHCenter

                                    MouseArea {
                                        anchors.fill: parent
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.bumpTimer("minutes", 1)
                                    }
                                }
                            }
                        }

                        Text {
                            text: ":"
                            color: root.ink
                            font.pixelSize: root.u * 0.7
                        }

                        Rectangle {
                            implicitWidth: 72
                            implicitHeight: 30
                            radius: 6
                            color: "transparent"
                            border.width: 1
                            border.color: root.lineStrong

                            RowLayout {
                                anchors.fill: parent
                                anchors.leftMargin: 2
                                anchors.rightMargin: 2
                                spacing: 0

                                Text {
                                    text: "−"
                                    color: root.accentText
                                    font.pixelSize: root.u * 0.72
                                    Layout.preferredWidth: 19
                                    horizontalAlignment: Text.AlignHCenter

                                    MouseArea {
                                        anchors.fill: parent
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.bumpTimer("seconds", -1)
                                    }
                                }

                                Text {
                                    Layout.fillWidth: true
                                    text: root.timerDraft !== null ? root.pad(root.timerDraft.seconds) : "00"
                                    color: root.ink
                                    font.pixelSize: root.u * 0.62
                                    horizontalAlignment: Text.AlignHCenter
                                }

                                Text {
                                    text: "+"
                                    color: root.accentText
                                    font.pixelSize: root.u * 0.72
                                    Layout.preferredWidth: 19
                                    horizontalAlignment: Text.AlignHCenter

                                    MouseArea {
                                        anchors.fill: parent
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.bumpTimer("seconds", 1)
                                    }
                                }
                            }
                        }
                    }

                    QQC2.TextField {
                        Layout.fillWidth: true
                        implicitHeight: 32
                        text: root.timerDraft !== null ? root.timerDraft.label : ""
                        onTextEdited: root.setTimerDraft({ label: text })
                        placeholderText: "Label"
                        font.pixelSize: root.u * 0.62
                        leftPadding: 6
                        rightPadding: 6
                        topPadding: 2
                        bottomPadding: 2
                    }

                                        SoundRow {
                        Layout.fillWidth: true
                        caption: "SOUND"
                        value: root.timerDraft !== null ? root.soundLabel(root.timerDraft.sound) : ""
                        ink: root.ink
                        muted: root.muted
                        accent: root.accentText
                        surface: root.surface2
                        line: root.lineStrong
                        textSize: root.u * 0.54
                        rowHeight: root.u * 1.25
                        onOpenRequested: root.openSounds("timer")
                        onPlayRequested: root.playTimerDraftSound()
                    }

                    Rectangle {
                        Layout.fillWidth: true
                        implicitHeight: 38
                        radius: 12
                        color: root.accent

                        Text {
                            anchors.centerIn: parent
                            text: "Start timer"
                            color: root.accentInk
                            font.pixelSize: root.u * 0.6
                            font.weight: Font.Medium
                        }

                        MouseArea {
                            anchors.fill: parent
                            cursorShape: Qt.PointingHandCursor
                            onClicked: root.saveTimerDraft()
                        }
                    }
                }
            }
        }

        // ----- stopwatch editor page -----

        ColumnLayout {
            anchors.fill: parent
            anchors.margins: 12
            anchors.topMargin: 12 + cardItem.noticeInset
            spacing: 4
            visible: !cardItem.panelInline && root.page === "watchEdit"

            RowLayout {
                Layout.fillWidth: true
                spacing: 6

                Text {
                    text: "‹"
                    color: root.ink
                    font.pixelSize: root.u * 0.95

                    MouseArea {
                        anchors.fill: parent
                        anchors.margins: -4
                        cursorShape: Qt.PointingHandCursor
                        onClicked: {
                            root.watchDraft = null;
                            root.page = "stopwatch";
                        }
                    }
                }

                Text {
                    text: "New stopwatch"
                    color: root.ink
                    font.pixelSize: root.u * 0.68
                    font.weight: Font.DemiBold
                }

                Item {
                    Layout.fillWidth: true
                }
            }

            QQC2.TextField {
                Layout.fillWidth: true
                implicitHeight: 32
                text: root.watchDraft !== null ? root.watchDraft.label : ""
                onTextEdited: root.setWatchDraft({ label: text })
                placeholderText: "Label"
                font.pixelSize: root.u * 0.62
                leftPadding: 6
                rightPadding: 6
                topPadding: 2
                bottomPadding: 2
            }

            SoundRow {
                Layout.fillWidth: true
                caption: "SOUND"
                value: root.watchDraft !== null ? root.soundLabel(root.watchDraft.sound) : ""
                ink: root.ink
                muted: root.muted
                accent: root.accentText
                surface: root.surface2
                line: root.lineStrong
                textSize: root.u * 0.54
                rowHeight: root.u * 1.25
                onOpenRequested: root.openSounds("stopwatch")
                onPlayRequested: root.playWatchDraftSound()
            }

            Text {
                Layout.fillWidth: true
                text: "The sound plays when the stopwatch starts."
                color: root.muted
                font.pixelSize: root.u * 0.5
                wrapMode: Text.WordWrap
            }

            Item {
                Layout.fillHeight: true
            }

            Rectangle {
                Layout.fillWidth: true
                implicitHeight: 38
                radius: 12
                color: root.accent

                Text {
                    anchors.centerIn: parent
                    text: "Start stopwatch"
                    color: root.accentInk
                    font.pixelSize: root.u * 0.6
                    font.weight: Font.Medium
                }

                MouseArea {
                    anchors.fill: parent
                    cursorShape: Qt.PointingHandCursor
                    onClicked: root.saveWatchDraft()
                }
            }
        }

        // ----- timer done overlay -----

        Rectangle {
            anchors.fill: parent
            visible: root.ringingTimer !== null
            z: 49
            color: root.surface
            radius: 20
            border.width: 2
            border.color: root.accent

            ColumnLayout {
                anchors.fill: parent
                anchors.margins: 14
                spacing: 5

                Text {
                    text: "TIMER"
                    color: root.accentText
                    font.pixelSize: root.u * 0.55
                    font.weight: Font.Bold
                    font.letterSpacing: 1
                }

                Text {
                    Layout.fillWidth: true
                    text: root.ringingTimer !== null ? (root.ringingTimer.label || "Timer") : ""
                    color: root.ink
                    font.pixelSize: root.u * 0.95
                    font.weight: Font.DemiBold
                    elide: Text.ElideRight
                }

                Text {
                    text: "Finished"
                    color: root.muted
                    font.pixelSize: root.u * 0.66
                }

                Item {
                    Layout.fillHeight: true
                }

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 6

                    Rectangle {
                        Layout.fillWidth: true
                        implicitHeight: 38
                        radius: 12
                        color: root.accent

                        Text {
                            anchors.centerIn: parent
                            text: "Stop"
                            color: root.accentInk
                            font.pixelSize: root.u * 0.6
                            font.weight: Font.Medium
                        }

                        MouseArea {
                            anchors.fill: parent
                            cursorShape: Qt.PointingHandCursor
                            onClicked: root.stopTimerRing()
                        }
                    }

                    Rectangle {
                        Layout.fillWidth: true
                        implicitHeight: 38
                        radius: 12
                        color: root.surface2
                        border.width: 1
                        border.color: root.lineStrong

                        Text {
                            anchors.centerIn: parent
                            text: "Restart"
                            color: root.ink
                            font.pixelSize: root.u * 0.56
                        }

                        MouseArea {
                            anchors.fill: parent
                            cursorShape: Qt.PointingHandCursor
                            onClicked: root.restartRingingTimer()
                        }
                    }
                }
            }
        }

        // ----- alarm sounds overlay -----

        Rectangle {
            anchors.fill: parent
            visible: root.soundsOpen
            z: 60
            color: root.surface
            radius: 20
            border.width: 1
            border.color: root.line

            ColumnLayout {
                anchors.fill: parent
                anchors.margins: 12
                spacing: 4

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 6

                    Text {
                        text: root.soundsTitle
                        color: root.ink
                        font.pixelSize: root.u * 0.66
                        font.weight: Font.DemiBold
                    }

                    Item {
                        Layout.fillWidth: true
                    }

                    Text {
                        text: "Done"
                        color: root.accentText
                        font.pixelSize: root.u * 0.6
                        font.weight: Font.Medium

                        MouseArea {
                            anchors.fill: parent
                            anchors.margins: -4
                            cursorShape: Qt.PointingHandCursor
                            onClicked: root.soundsOpen = false
                        }
                    }
                }

                Text {
                    Layout.fillWidth: true
                    text: root.soundsHint
                    color: root.muted
                    font.pixelSize: root.u * 0.5
                    wrapMode: Text.WordWrap
                }

                Flickable {
                    Layout.fillWidth: true
                    Layout.fillHeight: true
                    contentWidth: width
                    contentHeight: soundColumn.implicitHeight
                    clip: true
                    boundsBehavior: Flickable.StopAtBounds

                    ColumnLayout {
                        id: soundColumn
                        width: parent.width
                        spacing: 6

                        Repeater {
                            model: Sounds.groups

                            delegate: ColumnLayout {
                                Layout.fillWidth: true
                                spacing: 4

                                Text {
                                    Layout.fillWidth: true
                                    Layout.topMargin: index === 0 ? 4 : 10
                                    Layout.bottomMargin: 2
                                    text: modelData.label.toUpperCase()
                                    color: root.muted
                                    font.pixelSize: root.u * 0.46
                                    font.letterSpacing: 1.2
                                }

                                Repeater {
                                    model: modelData.sounds

                                    delegate: Item {
                                        Layout.fillWidth: true
                                        implicitHeight: root.rowH

                                        readonly property bool picked: root.soundIsPicked(modelData)

                                        Rectangle {
                                            anchors.fill: parent
                                            radius: 12
                                            color: picked ? root.accentSoft : "transparent"
                                        }

                                        // The bar shows the sound is picked.
                                        Rectangle {
                                            anchors.left: parent.left
                                            anchors.top: parent.top
                                            anchors.bottom: parent.bottom
                                            anchors.leftMargin: 6
                                            anchors.topMargin: 8
                                            anchors.bottomMargin: 8
                                            width: root.barW
                                            radius: root.barW / 2
                                            color: picked ? root.accentText : "transparent"
                                        }

                                        MouseArea {
                                            anchors.fill: parent
                                            cursorShape: Qt.PointingHandCursor
                                            onClicked: root.soundPick(modelData)
                                        }

                                        RowLayout {
                                            anchors.fill: parent
                                            anchors.leftMargin: 16
                                            anchors.rightMargin: 8
                                            spacing: 8

                                            Rectangle {
                                                implicitWidth: 20
                                                implicitHeight: 20
                                                radius: root.soundsSingle ? 10 : 5
                                                color: "transparent"
                                                border.width: 1
                                                border.color: picked
                                                    ? root.accent
                                                    : root.lineStrong

                                                Rectangle {
                                                    anchors.centerIn: parent
                                                    visible: picked
                                                    width: root.soundsSingle ? 9 : 12
                                                    height: width
                                                    radius: root.soundsSingle ? 3 : 1
                                                    color: root.accent
                                                }
                                            }

                                            Text {
                                                Layout.fillWidth: true
                                                text: root.soundLabel(modelData)
                                                color: picked
                                                    ? root.ink
                                                    : root.muted
                                                font.pixelSize: root.u * 0.54
                                                elide: Text.ElideRight
                                            }

                                            Text {
                                                text: "Play"
                                                color: root.accentText
                                                font.pixelSize: root.u * 0.54
                                                font.weight: Font.Medium

                                                MouseArea {
                                                    anchors.fill: parent
                                                    anchors.margins: -3
                                                    cursorShape: Qt.PointingHandCursor
                                                    onClicked: root.playSound(modelData)
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // ----- ringing overlay -----

        Rectangle {
            anchors.fill: parent
            visible: root.ringingAlarm !== null
            z: 50
            color: root.surface
            radius: 20
            border.width: 2
            border.color: root.danger

            ColumnLayout {
                anchors.fill: parent
                anchors.margins: 14
                spacing: 5

                Text {
                    text: "ALARM"
                    color: root.danger
                    font.pixelSize: root.u * 0.55
                    font.weight: Font.Bold
                    font.letterSpacing: 1
                }

                Text {
                    Layout.fillWidth: true
                    text: root.ringingAlarm !== null ? (root.ringingAlarm.label || "Alarm") : ""
                    color: root.ink
                    font.pixelSize: root.u * 0.95
                    font.weight: Font.DemiBold
                    elide: Text.ElideRight
                }

                Text {
                    text: root.ringingAlarm !== null
                        ? root.clockText(root.ringingAlarm.at)
                        : ""
                    color: root.muted
                    font.pixelSize: root.u * 0.66
                }

                Item {
                    Layout.fillHeight: true
                }

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 6

                    Rectangle {
                        Layout.fillWidth: true
                        implicitHeight: 38
                        radius: 12
                        color: root.accent

                        Text {
                            anchors.centerIn: parent
                            text: "Dismiss"
                            color: root.accentInk
                            font.pixelSize: root.u * 0.6
                            font.weight: Font.Medium
                        }

                        MouseArea {
                            anchors.fill: parent
                            cursorShape: Qt.PointingHandCursor
                            onClicked: root.dismissRing()
                        }
                    }

                    Rectangle {
                        Layout.fillWidth: true
                        implicitHeight: 38
                        radius: 12
                        color: root.surface2
                        border.width: 1
                        border.color: root.lineStrong

                        Text {
                            anchors.centerIn: parent
                            text: "Snooze " + root.snoozeLength + " min"
                            color: root.ink
                            font.pixelSize: root.u * 0.56
                        }

                        MouseArea {
                            anchors.fill: parent
                            cursorShape: Qt.PointingHandCursor
                            onClicked: root.snoozeRing()
                        }
                    }
                }
            }
        }
    }
}
