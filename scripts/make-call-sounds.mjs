#!/usr/bin/env node
/**
 * Erzeugt die Anruf-Töne selbst (keine fremden Rechte):
 *   assets/sounds/ring.wav      Klingelton beim Angerufenen (sanfter Dreiklang, 3 s, läuft in Schleife)
 *   assets/sounds/ringback.wav  Freiton beim Anrufer (425 Hz, 1 s Ton / 4 s Pause wie in Europa)
 *   node scripts/make-call-sounds.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const RATE = 22050;
const out = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'assets', 'sounds');

function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

// Klingelton: zwei Mal der Dreiklang E5–G#5–B5 (glockenartig, abklingend), dann Pause
function ring() {
  const s = new Float32Array(RATE * 3);
  const notes = [659.25, 830.61, 987.77];
  for (const start of [0, 0.9]) {
    notes.forEach((f, n) => {
      const t0 = start + n * 0.14;
      for (let i = 0; i < RATE * 1.1; i++) {
        const t = i / RATE;
        const idx = Math.floor((t0 + t) * RATE);
        if (idx >= s.length) break;
        const env = Math.min(1, t / 0.005) * Math.exp(-t * 4);
        s[idx] += 0.22 * env * (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * 2 * f * t) + 0.1 * Math.sin(2 * Math.PI * 3 * f * t));
      }
    });
  }
  return s;
}

// Freiton: 425 Hz, 1 s an (weiche Kanten), 4 s aus, leise
function ringback() {
  const s = new Float32Array(RATE * 5);
  for (let i = 0; i < RATE; i++) {
    const t = i / RATE;
    const edge = Math.min(1, t / 0.02, (1 - t) / 0.02);
    s[i] = 0.25 * edge * Math.sin(2 * Math.PI * 425 * t);
  }
  return s;
}

fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'ring.wav'), wav(ring()));
fs.writeFileSync(path.join(out, 'ringback.wav'), wav(ringback()));
console.log('ring.wav und ringback.wav geschrieben');
