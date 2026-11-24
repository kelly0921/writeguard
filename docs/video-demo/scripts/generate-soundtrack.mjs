import {mkdir, writeFile} from "node:fs/promises";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const output = join(root, "public", "writeguard-ambient.wav");
const sampleRate = 44_100;
const durationSeconds = 104;
const sampleCount = sampleRate * durationSeconds;
const dataSize = sampleCount * 2;
const buffer = Buffer.alloc(44 + dataSize);

buffer.write("RIFF", 0);
buffer.writeUInt32LE(36 + dataSize, 4);
buffer.write("WAVE", 8);
buffer.write("fmt ", 12);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20);
buffer.writeUInt16LE(1, 22);
buffer.writeUInt32LE(sampleRate, 24);
buffer.writeUInt32LE(sampleRate * 2, 28);
buffer.writeUInt16LE(2, 32);
buffer.writeUInt16LE(16, 34);
buffer.write("data", 36);
buffer.writeUInt32LE(dataSize, 40);

const transitions = [0, 2.27, 20.27, 33, 53.27, 68.87, 79.77, 93.2, 99.33];
const tone = (frequency, time) => Math.sin(Math.PI * 2 * frequency * time);
const smoothPulse = (time, center, width) => {
  const distance = Math.abs(time - center);
  if (distance >= width) return 0;
  const phase = 1 - distance / width;
  return phase * phase * (3 - 2 * phase);
};

for (let index = 0; index < sampleCount; index += 1) {
  const time = index / sampleRate;
  const intro = Math.min(1, time / 2.5);
  const outro = Math.min(1, (durationSeconds - time) / 3.5);
  const envelope = Math.max(0, Math.min(intro, outro));
  const slow = 0.45 + 0.55 * Math.sin(Math.PI * 2 * 0.055 * time);
  const pad =
    tone(110, time) * 0.42 +
    tone(164.81, time) * 0.22 +
    tone(220, time) * 0.12 +
    tone(329.63, time) * 0.05;
  const pulsePhase = time % 2;
  const pulseEnvelope = Math.exp(-pulsePhase * 4.2);
  const pulse = tone(55, time) * pulseEnvelope * 0.38;
  const shimmer = tone(659.25, time) * (0.5 + 0.5 * tone(0.09, time)) * 0.025;
  let accent = 0;
  for (const transition of transitions) {
    accent += tone(440, time) * smoothPulse(time, transition + 0.08, 0.13) * 0.17;
    accent += tone(660, time) * smoothPulse(time, transition + 0.16, 0.18) * 0.09;
  }
  const sample = envelope * (pad * (0.04 + slow * 0.017) + pulse * 0.055 + shimmer + accent);
  const clipped = Math.max(-1, Math.min(1, sample));
  buffer.writeInt16LE(Math.round(clipped * 32767), 44 + index * 2);
}

await mkdir(dirname(output), {recursive: true});
await writeFile(output, buffer);
console.log(`Generated ${output} (${durationSeconds}s, mono PCM).`);
