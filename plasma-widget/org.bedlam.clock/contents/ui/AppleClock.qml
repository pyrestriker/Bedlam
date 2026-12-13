import QtQuick
import org.kde.kirigami as Kirigami

/**
 * The Apple of Discord as a small clock: a golden apple with a stem and a leaf,
 * and the hour and minute hands on its face.
 */
Item {
    id: icon

    property int hours: 0
    property int minutes: 0
    property color hourHandColor: "#33200a"
    property color minuteHandColor: "#120b02"
    property color goldLight: "#ffe9a8"
    property color goldMid: "#f2c14e"
    property color goldDark: "#a86f14"
    property color stemColor: "#6b4a1b"
    property color leafColor: "#9dc46a"

    implicitWidth: Kirigami.Units.iconSizes.smallMedium
    implicitHeight: implicitWidth

    onHoursChanged: face.requestPaint()
    onMinutesChanged: face.requestPaint()
    onWidthChanged: face.requestPaint()
    onHeightChanged: face.requestPaint()

    Canvas {
        id: face
        anchors.fill: parent

        onPaint: {
            var ctx = getContext("2d");
            var w = width;
            var h = height;
            var s = Math.min(w, h);
            if (s <= 0) {
                return;
            }

            ctx.clearRect(0, 0, w, h);
            ctx.save();
            ctx.translate((w - s) / 2, (h - s) / 2);

            var cx = s / 2;
            var cy = s / 2;

            // Apple body: two lobes with a dip at the top and a round bottom.
            ctx.beginPath();
            ctx.moveTo(cx, cy - 0.30 * s);
            ctx.bezierCurveTo(cx - 0.10 * s, cy - 0.56 * s, cx - 0.54 * s, cy - 0.50 * s, cx - 0.47 * s, cy - 0.04 * s);
            ctx.bezierCurveTo(cx - 0.44 * s, cy + 0.36 * s, cx - 0.18 * s, cy + 0.50 * s, cx, cy + 0.40 * s);
            ctx.bezierCurveTo(cx + 0.18 * s, cy + 0.50 * s, cx + 0.44 * s, cy + 0.36 * s, cx + 0.47 * s, cy - 0.04 * s);
            ctx.bezierCurveTo(cx + 0.54 * s, cy - 0.50 * s, cx + 0.10 * s, cy - 0.56 * s, cx, cy - 0.30 * s);
            ctx.closePath();

            var gold = ctx.createLinearGradient(cx - 0.5 * s, cy - 0.6 * s, cx + 0.5 * s, cy + 0.5 * s);
            gold.addColorStop(0, icon.goldLight);
            gold.addColorStop(0.55, icon.goldMid);
            gold.addColorStop(1, icon.goldDark);
            ctx.fillStyle = gold;
            ctx.fill();
            ctx.lineWidth = Math.max(1, 0.03 * s);
            ctx.strokeStyle = icon.goldDark;
            ctx.stroke();

            // Stem.
            ctx.beginPath();
            ctx.moveTo(cx, cy - 0.32 * s);
            ctx.quadraticCurveTo(cx + 0.03 * s, cy - 0.46 * s, cx + 0.10 * s, cy - 0.52 * s);
            ctx.lineWidth = Math.max(1, 0.055 * s);
            ctx.lineCap = "round";
            ctx.strokeStyle = icon.stemColor;
            ctx.stroke();

            // Leaf, drawn as a squashed circle so the code only needs arc().
            ctx.save();
            ctx.translate(cx + 0.20 * s, cy - 0.45 * s);
            ctx.rotate(-0.55);
            ctx.scale(1, 0.46);
            ctx.beginPath();
            ctx.arc(0, 0, 0.14 * s, 0, 2 * Math.PI);
            ctx.restore();
            ctx.fillStyle = icon.leafColor;
            ctx.fill();

            // Hands on the face of the apple. A tapered shape keeps a clear
            // direction at 22 pixels. The hour hand is short and wide, the
            // minute hand long and thin, so the two never merge into one dash.
            var fx = cx;
            var fy = cy + 0.02 * s;
            var minuteAngle = (icon.minutes / 60) * 2 * Math.PI - Math.PI / 2;
            var hourAngle = (((icon.hours % 12) + icon.minutes / 60) / 12) * 2 * Math.PI - Math.PI / 2;

            function hand(angle, length, halfWidth, tail) {
                var dx = Math.cos(angle);
                var dy = Math.sin(angle);
                var nx = -dy;
                var ny = dx;
                ctx.beginPath();
                ctx.moveTo(fx + nx * halfWidth, fy + ny * halfWidth);
                ctx.lineTo(fx + dx * length, fy + dy * length);
                ctx.lineTo(fx - nx * halfWidth, fy - ny * halfWidth);
                ctx.lineTo(fx - dx * tail, fy - dy * tail);
                ctx.closePath();
                ctx.fill();
            }

            // Short and wide against long and thin: the two lengths differ by
            // more than double, so the hands stay apart even at 22 pixels.
            ctx.fillStyle = icon.hourHandColor;
            hand(hourAngle, 0.23 * s, Math.max(1.2, 0.075 * s), 0);

            // The tail crosses the hub, so this hand reads as one long line.
            ctx.fillStyle = icon.minuteHandColor;
            hand(minuteAngle, 0.46 * s, Math.max(0.8, 0.032 * s), 0.14 * s);

            // Hub, so the two hands meet at a clear point.
            ctx.beginPath();
            ctx.arc(fx, fy, Math.max(0.9, 0.04 * s), 0, 2 * Math.PI);
            ctx.fillStyle = icon.minuteHandColor;
            ctx.fill();

            ctx.restore();
        }
    }
}
