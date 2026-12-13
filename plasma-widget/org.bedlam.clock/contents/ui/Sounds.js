.pragma library

// One table for the whole widget: each sound's id, the label the user sees, and
// the section it sits in. The card and the settings page both read this file,
// so the lists cannot drift apart.
//
// A sound outside the System section ships inside the package. The System
// sounds come from the freedesktop sound theme.

var sounds = [
    { id: "alarm-clock-elapsed", label: "Alarm clock", group: "System" },
    { id: "bell", label: "Water Drop", group: "System" },
    { id: "complete", label: "Complete", group: "System" },
    { id: "message", label: "Message", group: "System" },
    { id: "message-new-instant", label: "New message", group: "System" },
    { id: "dialog-warning", label: "Warning", group: "System" },
    { id: "dialog-error", label: "Error", group: "System" },
    { id: "phone-incoming-call", label: "Phone", group: "System" },
    { id: "service-login", label: "Login", group: "System" },
    { id: "service-logout", label: "Logout", group: "System" },

    { id: "bell-toll", label: "Bell", group: "Bells" },
    { id: "app-bell", label: "Ringing bell", group: "Bells" },
    { id: "app-chime", label: "Chime", group: "Bells" },

    { id: "cartoon-car-horn", label: "Car horn", group: "Cartoon" },
    { id: "cartoon-crash", label: "Crash", group: "Cartoon" },
    { id: "cartoon-boing", label: "Boing", group: "Cartoon" },
    { id: "cartoon-slide-whistle", label: "Slide whistle", group: "Cartoon" },
    { id: "cartoon-anvil", label: "Anvil drop", group: "Cartoon" },
    { id: "cartoon-sad-trombone", label: "Sad trombone", group: "Cartoon" },

    { id: "rude-death-whistle", label: "Death whistle", group: "App sounds" },
    { id: "app-beep", label: "Digital beep", group: "App sounds" },
    { id: "app-pulse", label: "Soft pulse", group: "App sounds" },
    { id: "app-chirp", label: "Chirp", group: "App sounds" },
    { id: "app-birds", label: "Birdsong", group: "App sounds" },
    { id: "app-siren", label: "Siren", group: "App sounds" },
    { id: "app-klaxon", label: "Klaxon", group: "App sounds" },
    { id: "app-marimba", label: "Marimba", group: "App sounds" },
    { id: "app-buzzer", label: "Buzzer", group: "App sounds" },
    { id: "app-foghorn", label: "Foghorn", group: "App sounds" },
    { id: "app-train-whistle", label: "Train whistle", group: "App sounds" },
    { id: "app-seagulls", label: "Seagulls", group: "App sounds" },
    { id: "app-airhorn", label: "Air horn", group: "App sounds" },
    { id: "app-jackhammer", label: "Jackhammer", group: "App sounds" },
    { id: "app-smoke-alarm", label: "Smoke alarm", group: "App sounds" },
    { id: "app-drum-and-bass", label: "Drum & bass", group: "App sounds" },
    { id: "app-old-telephone", label: "Old telephone", group: "App sounds" },
    { id: "app-sonar", label: "Sonar ping", group: "App sounds" },
    { id: "app-music-box", label: "Music box", group: "App sounds" },
    { id: "app-triple-beep", label: "Triple beep", group: "App sounds" },
    { id: "app-cuckoo", label: "Cuckoo", group: "App sounds" }
];

// The lists the pages use, built from the table above.
var names = [];
var labels = [];
var groups = [];
var byId = {};

for (var i = 0; i < sounds.length; i++) {
    var sound = sounds[i];
    names.push(sound.id);
    labels.push(sound.label);
    byId[sound.id] = sound;

    var group = null;
    for (var g = 0; g < groups.length; g++) {
        if (groups[g].label === sound.group) group = groups[g];
    }
    if (group === null) {
        group = { label: sound.group, sounds: [] };
        groups.push(group);
    }
    group.sounds.push(sound.id);
}

// The whole list before the app sounds were added. An alarm saved back then
// holds exactly these ids, so it means "all sounds".
var oldAll = [
    "alarm-clock-elapsed", "bell", "complete", "message", "message-new-instant",
    "dialog-warning", "dialog-error", "phone-incoming-call", "service-login", "service-logout",
    "bell-toll", "rude-death-whistle",
    "cartoon-car-horn", "cartoon-crash", "cartoon-boing",
    "cartoon-slide-whistle", "cartoon-anvil", "cartoon-sad-trombone"
];

/** True when a saved sound list is the whole old list. */
function isOldAll(list) {
    if (!Array.isArray(list) || list.length !== oldAll.length) return false;
    for (var i = 0; i < oldAll.length; i++) {
        if (list.indexOf(oldAll[i]) === -1) return false;
    }
    return true;
}

/** The label for a sound id, or the id itself when it is unknown. */
function label(name) {
    var sound = byId[name];
    return sound ? sound.label : name;
}

/** True when the sound file ships inside the package. */
function isPackage(name) {
    var sound = byId[name];
    return sound ? sound.group !== "System" : false;
}

/** The file to play for a sound id. */
function file(name) {
    if (isPackage(name)) {
        var url = String(Qt.resolvedUrl("../sounds/" + name + ".ogg"));
        return url.indexOf("file://") === 0 ? url.slice(7) : url;
    }
    return "/usr/share/sounds/freedesktop/stereo/" + name + ".oga";
}
