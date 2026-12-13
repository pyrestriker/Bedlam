/**
 * Renders the app's sounds into the widget package as OGG files.
 *
 *   bun run render:sounds            every app sound the widget ships
 *   bun run render:sounds cuckoo     one sound, for tuning
 *
 * The script uses the app's own sound code, with the same limiter and soft clip
 * the app plays through, so a file sounds like the app.
 *
 * Loudness: every file is set so its loudest 0.4 s of sound is about as loud as
 * the others. A sound with sharp peaks gets a limiter, so it can be raised
 * without going over full scale. A sound that is only short bursts, like
 * Seagulls, cannot go as high as a steady one without distortion; it lands a
 * few decibels lower.
 *
 * Needs ffmpeg on the PATH. After a run, install the package again:
 *   kpackagetool6 -t Plasma/Applet --upgrade plasma-widget/org.bedlam.clock
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { OfflineAudioContext } from "node-web-audio-api";
import { SOUND_LIST, SOUNDS } from "../src/sounds.ts";

const SR = 44100;
const TAIL = 0.25;
// Loudness of the loudest 0.4 s of sound, and the most it may reach.
const TARGET = 0.22;
const MAX = 0.24;
// The limiter keeps peaks under this. The OGG encoder can push a peak a little
// higher, so the files keep some headroom and never clip.
const LIMIT = 0.9;

// These sounds already have files in the package under their own names, from an
// earlier run. They are not rebuilt here.
const skip = new Set([
  "deathWhistle",
  "carHorn",
  "crash",
  "boing",
  "slideWhistle",
  "anvil",
  "sadTrombone",
]);

const outDir = fileURLToPath(
  new URL("../plasma-widget/org.bedlam.clock/contents/sounds/", import.meta.url),
);

/** The file name in the package for an app sound, for example app-train-whistle. */
function fileName(id: string): string {
  return "app-" + id.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

/** The same limiter and soft clip the app uses, so a file sounds like the app. */
function chain(ctx: OfflineAudioContext, level: number): AudioNode {
  const out = ctx.createGain();
  out.gain.value = level;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -1.5;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.1;
  const clip = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const x = (i / 1023) * 2 - 1;
    const a = Math.abs(x);
    curve[i] = a <= 0.9 ? x : Math.sign(x) * (0.9 + 0.1 * Math.tanh((a - 0.9) / 0.1));
  }
  clip.curve = curve;
  clip.oversample = "2x";
  out.connect(limiter);
  limiter.connect(clip);
  clip.connect(ctx.destination);
  return out as unknown as AudioNode;
}

function peakOf(data: Float32Array): number {
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  return peak;
}

/** The loudest 0.4 s of the sound, in rms. */
function loudestWindow(data: Float32Array): number {
  const win = Math.floor(SR * 0.4);
  const hop = Math.floor(SR * 0.1);
  let best = 0;
  for (let start = 0; start + win <= data.length; start += hop) {
    let sum = 0;
    for (let i = start; i < start + win; i++) sum += data[i] * data[i];
    best = Math.max(best, Math.sqrt(sum / win));
  }
  return best;
}

function scaled(data: Float32Array, gain: number): Float32Array {
  const out = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = data[i] * gain;
  return out;
}

function writeWav(path: string, data: Float32Array): void {
  const fade = Math.floor(SR * 0.02);
  const pcm = Buffer.alloc(data.length * 2);
  for (let i = 0; i < data.length; i++) {
    let v = data[i];
    if (i > data.length - fade) v *= (data.length - i) / fade;
    v = Math.max(-1, Math.min(1, v));
    pcm.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(SR, 24);
  header.writeUInt32LE(SR * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  writeFileSync(path, Buffer.concat([header, pcm]));
}

function readWav(path: string): Float32Array {
  const raw = execFileSync(
    "ffmpeg",
    ["-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", String(SR), "-"],
    { maxBuffer: 64 * 1024 * 1024 },
  );
  return new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
}

async function render(id: string): Promise<Float32Array> {
  const sound = SOUNDS[id];
  if (!sound) throw new Error("Unknown sound: " + id);
  const length = Math.ceil(SR * (sound.loop + TAIL));
  const ctx = new OfflineAudioContext(1, length, SR);
  const out = chain(ctx, sound.level ?? 1);
  sound.schedule(ctx as unknown as AudioContext, out, 0.01);
  const buffer = await ctx.startRendering();
  return Float32Array.from(buffer.getChannelData(0));
}

async function main(): Promise<void> {
  const wanted = process.argv.slice(2);
  const ids = SOUND_LIST.map((sound) => sound.id).filter(
    (id) => !skip.has(id) && (wanted.length === 0 || wanted.includes(id)),
  );
  if (ids.length === 0) {
    console.error("No sound matches: " + wanted.join(", "));
    process.exit(1);
  }

  const tmp = mkdtempSync(join(tmpdir(), "bedlam-sounds-"));
  try {
    for (const id of ids) {
      const data = await render(id);
      const gain = TARGET / loudestWindow(data);
      let out: Float32Array;

      if (peakOf(data) * gain <= LIMIT) {
        out = scaled(data, gain);
      } else {
        // Sharp peaks: raise the sound, then let a limiter hold the peaks down.
        const raw = join(tmp, id + "-raw.wav");
        const limited = join(tmp, id + "-limited.wav");
        writeWav(raw, data);
        execFileSync("ffmpeg", [
          "-y", "-v", "error", "-i", raw,
          "-af",
          "volume=" + (20 * Math.log10(gain)).toFixed(2) + "dB,alimiter=limit=" + LIMIT
            + ":attack=1:release=10:level=false",
          limited,
        ]);
        out = readWav(limited);
        const loud = loudestWindow(out);
        if (loud > MAX) out = scaled(out, MAX / loud);
      }

      const wav = join(tmp, id + ".wav");
      const ogg = join(outDir, fileName(id) + ".ogg");
      writeWav(wav, out);
      execFileSync("ffmpeg", ["-y", "-v", "error", "-i", wav, "-c:a", "libvorbis", "-q:a", "5", "-ac", "1", ogg]);
      console.log(
        fileName(id) + ".ogg",
        "peak",
        peakOf(out).toFixed(2),
        "loud400",
        loudestWindow(out).toFixed(3),
      );
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  console.log("wrote " + ids.length + " file(s) to " + outDir);
}

await main();
