# Bedlam

An alarm clock that never wakes you the same way twice.

Bedlam is a web app and a KDE Plasma 6 widget. Both use the same 40 sounds.

## Why it fights alarm fatigue

An alarm that plays the same sound every morning stops working. Your ear learns the sound and
fades it out, so you sleep through it.

Bedlam changes the sound:

- **40 sounds** in four groups: System, Bells, Cartoon and App sounds.
- **Single** keeps one sound.
- **Shuffle** picks a new sound at each ring.
- **Cycle** walks the list in order, so a sound waits a long time before it comes back.

Each alarm keeps its own list of sounds and its own mode. The ring also starts quiet and grows
louder, so you get a warning before the full volume.

## KDE Plasma 6 widget

Get the widget from the [releases page](https://github.com/pyrestriker/Bedlam/releases/latest).

Install a release:

```sh
tar xf bedlam-0.1.0.tar.gz
kpackagetool6 -t Plasma/Applet --install org.bedlam.clock
```

Update an installed copy:

```sh
kpackagetool6 -t Plasma/Applet --upgrade org.bedlam.clock
```

Then right-click your panel or desktop, pick **Add Widgets**, and add **Bedlam**.

## Screenshots

The Plasma 6 widget. The screenshots use example reminders.

![The Bedlam widget on a desktop](screenshots/status.png)

| Alarms | Edit an alarm |
| --- | --- |
| ![Alarm list](screenshots/alarms.png) | ![Alarm editor](screenshots/alarm-editor.png) |

| Timers | Stopwatch |
| --- | --- |
| ![Timers](screenshots/timers.png) | ![Stopwatch](screenshots/stopwatch.png) |

## Web app

Open the live app at [bedlam-o0o98g.freebuff.site](https://bedlam-o0o98g.freebuff.site).

To run it locally:

```sh
bun install
bun run dev
```

Open the address that Vite prints. `bun run build` writes the static site to `dist/`.

The page must stay open to ring. Install it as an app so it gets its own window.

## Repository layout

- `src/` - web app (React, TypeScript, Vite).
- `plasma-widget/org.bedlam.clock/` - the Plasma 6 widget source. `contents/ui/Sounds.js` holds
  the sound list for both the widget and its settings page.
- `scripts/render-widget-sounds.ts` - renders the widget sounds and sets their loudness.
- `scripts/package-widget.sh` - builds the release archive.

## Build a release

```sh
bun run build
bun run render:sounds        # only when the sound definitions change
bash scripts/package-widget.sh
```

The archive lands in `dist/bedlam-<version>.tar.gz`. Attach it to a GitHub release with the same
version as `plasma-widget/org.bedlam.clock/metadata.json`.

## Credits

Made by [AceMcCrank](https://github.com/pyrestriker). If Bedlam helps you wake up, you can
[buy me a coffee on Ko-fi](https://ko-fi.com/acemccrank).

Sound recordings and their licences are listed in
[public/sounds/CREDITS.md](public/sounds/CREDITS.md).

## Licence

MIT. See [LICENSE](LICENSE).
