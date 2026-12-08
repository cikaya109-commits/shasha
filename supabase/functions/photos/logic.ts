/**
 * Reine Regeln der Foto-Serverfunktion (ohne Server-Abhängigkeiten, darum testbar).
 */
export const MAX_PHOTOS = 6;
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
export const MIN_SIDE = 320;
export const FULL_MAX_SIDE = 1600;
/** So wenige Bildpunkte behält die unscharfe Version – daraus lässt sich das Gesicht nicht zurückrechnen. */
export const BLUR_TINY_WIDTH = 16;
export const BLUR_OUT_WIDTH = 480;
export const ALLOWED_TYPES = ['image/jpeg', 'image/png'];

export type UploadCheck = { ok: true } | { ok: false; error: 'unsupported_type' | 'too_large' | 'empty' };

export function checkUpload(contentType: string | null, size: number): UploadCheck {
  const type = (contentType ?? '').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_TYPES.includes(type)) return { ok: false, error: 'unsupported_type' };
  if (size <= 0) return { ok: false, error: 'empty' };
  if (size > MAX_UPLOAD_BYTES) return { ok: false, error: 'too_large' };
  return { ok: true };
}

/** Grösse so verkleinern, dass die längere Seite höchstens `max` ist (nie vergrössern). */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height };
  const f = max / longest;
  return { width: Math.max(1, Math.round(width * f)), height: Math.max(1, Math.round(height * f)) };
}

export function scaleToWidth(width: number, height: number, target: number): { width: number; height: number } {
  return { width: target, height: Math.max(1, Math.round((height / width) * target)) };
}

export function isTooSmall(width: number, height: number): boolean {
  return Math.min(width, height) < MIN_SIDE;
}

/** Nächste freie Position (0 = Hauptfoto). */
export function nextPosition(existing: number[]): number | null {
  for (let i = 0; i < MAX_PHOTOS; i++) if (!existing.includes(i)) return i;
  return null;
}

/** Positionen nach dem Löschen lückenlos neu vergeben (Reihenfolge bleibt). */
export function compactPositions<T extends { id: string; position: number }>(rows: T[]): { id: string; position: number }[] {
  return [...rows].sort((a, b) => a.position - b.position).map((r, i) => ({ id: r.id, position: i }));
}

// ---------------------------------------------------------------
// Unschärfe: Bildpunkte (RGBA) auf wenige Felder mitteln, weich
// vergrössern und mehrfach weichzeichnen. Ergebnis: nur Farbflächen,
// kein Gesicht und keine Kanten mehr.
// ---------------------------------------------------------------
export type Bitmap = { data: Uint8ClampedArray; width: number; height: number };

/** Verkleinern durch Mitteln aller Bildpunkte eines Felds (keine Pixel-Treppen). */
export function areaDownscale(src: Bitmap, tw: number, th: number): Bitmap {
  const out = new Uint8ClampedArray(tw * th * 4);
  for (let ty = 0; ty < th; ty++) {
    const y0 = Math.floor((ty * src.height) / th);
    const y1 = Math.max(y0 + 1, Math.floor(((ty + 1) * src.height) / th));
    for (let tx = 0; tx < tw; tx++) {
      const x0 = Math.floor((tx * src.width) / tw);
      const x1 = Math.max(x0 + 1, Math.floor(((tx + 1) * src.width) / tw));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * src.width + x) * 4;
          r += src.data[i]; g += src.data[i + 1]; b += src.data[i + 2]; a += src.data[i + 3]; n++;
        }
      }
      const o = (ty * tw + tx) * 4;
      out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = a / n;
    }
  }
  return { data: out, width: tw, height: th };
}

/** Weich vergrössern (bilinear). */
export function bilinearUpscale(src: Bitmap, tw: number, th: number): Bitmap {
  const out = new Uint8ClampedArray(tw * th * 4);
  const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v));
  for (let y = 0; y < th; y++) {
    const sy = clamp(((y + 0.5) * src.height) / th - 0.5, src.height - 1);
    const y0 = Math.floor(sy), y1 = Math.min(src.height - 1, y0 + 1), fy = sy - y0;
    for (let x = 0; x < tw; x++) {
      const sx = clamp(((x + 0.5) * src.width) / tw - 0.5, src.width - 1);
      const x0 = Math.floor(sx), x1 = Math.min(src.width - 1, x0 + 1), fx = sx - x0;
      for (let c = 0; c < 4; c++) {
        const p = (yy: number, xx: number) => src.data[(yy * src.width + xx) * 4 + c];
        const top = p(y0, x0) * (1 - fx) + p(y0, x1) * fx;
        const bottom = p(y1, x0) * (1 - fx) + p(y1, x1) * fx;
        out[(y * tw + x) * 4 + c] = top * (1 - fy) + bottom * fy;
      }
    }
  }
  return { data: out, width: tw, height: th };
}

/** Kastenweichzeichner, waagrecht und senkrecht (an den Rändern gespiegelt). */
export function boxBlur(img: Bitmap, radius: number): Bitmap {
  const { width: w, height: h } = img;
  const pass = (src: Uint8ClampedArray, horizontal: boolean) => {
    const out = new Uint8ClampedArray(src.length);
    const len = horizontal ? w : h, lines = horizontal ? h : w, size = radius * 2 + 1;
    const idx = (line: number, k: number) => {
      const kk = k < 0 ? -k : k >= len ? 2 * len - k - 2 : k;
      const safe = Math.min(len - 1, Math.max(0, kk));
      return (horizontal ? line * w + safe : safe * w + line) * 4;
    };
    for (let line = 0; line < lines; line++) {
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        for (let k = -radius; k <= radius; k++) sum += src[idx(line, k) + c];
        for (let k = 0; k < len; k++) {
          out[idx(line, k) + c] = sum / size;
          sum += src[idx(line, k + radius + 1) + c] - src[idx(line, k - radius) + c];
        }
      }
    }
    return out;
  };
  return { data: pass(pass(img.data, true), false), width: w, height: h };
}

/** Die unscharfe Version, wie sie andere vor dem Match sehen. */
export function blurredVersion(src: Bitmap): Bitmap {
  const tiny = scaleToWidth(src.width, src.height, BLUR_TINY_WIDTH);
  const out = scaleToWidth(src.width, src.height, BLUR_OUT_WIDTH);
  let img = bilinearUpscale(areaDownscale(src, tiny.width, tiny.height), out.width, out.height);
  const radius = Math.round(out.width / BLUR_TINY_WIDTH / 2);
  for (let i = 0; i < 3; i++) img = boxBlur(img, radius);
  return img;
}

// ---------------------------------------------------------------
// Bild-Bombe verhindern: Grösse aus dem Dateikopf lesen, BEVOR das Bild entpackt wird
// ---------------------------------------------------------------
export const MAX_PIXELS = 40_000_000;
export const MAX_UPLOADS_PER_DAY = 30;

/** Breite und Höhe aus dem Kopf einer JPEG- oder PNG-Datei (null = unbekannt/kaputt). */
export function imageDimensions(b: Uint8Array): { width: number; height: number } | null {
  // PNG: Signatur, dann IHDR mit Breite/Höhe (je 4 Bytes)
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return { width: v.getUint32(16), height: v.getUint32(20) };
  }
  // JPEG: Abschnitte durchgehen bis zum «Start of Frame»
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      if (marker === 0xff) {
        i++;
        continue;
      }
      const len = (b[i + 2] << 8) | b[i + 3];
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) return { height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8] };
      if (len < 2) return null;
      i += 2 + len;
    }
  }
  return null;
}

export type SizeCheck = { ok: true } | { ok: false; error: 'unreadable' | 'too_many_pixels' };

export function checkDimensions(dim: { width: number; height: number } | null): SizeCheck {
  if (!dim || dim.width <= 0 || dim.height <= 0) return { ok: false, error: 'unreadable' };
  if (dim.width * dim.height > MAX_PIXELS) return { ok: false, error: 'too_many_pixels' };
  return { ok: true };
}

/** Neue Supabase-Schlüssel: Umgebungsvariable mit JSON {"default": "..."}; sonst der alte Name. */
export function pickKey(jsonKeys: string | undefined, legacy: string | undefined): string | undefined {
  if (jsonKeys) {
    try {
      const parsed = JSON.parse(jsonKeys) as Record<string, string>;
      const value = parsed.default ?? Object.values(parsed)[0];
      if (value) return value;
    } catch {
      /* weiter mit dem alten Namen */
    }
  }
  return legacy;
}

// ---------------------------------------------------------------
// Herkunft (CORS): Die Handy-App schickt keine «Origin». Browser schon – dann nur erlaubte Seiten
// (Vorschau auf dem eigenen Rechner, später die eigene Webseite). Fremde Webseiten werden abgewiesen.
// ---------------------------------------------------------------
export const DEFAULT_ALLOWED_ORIGINS = ['http://localhost:4173', 'http://localhost:8081'];

export function allowedOrigins(env: string | undefined): string[] {
  const list = (env ?? '').split(',').map((o) => o.trim()).filter((o) => /^https?:\/\/[^/\s]+$/.test(o));
  return list.length ? list : DEFAULT_ALLOWED_ORIGINS;
}

/** null = keine Origin (Handy-App) oder erlaubt; 'forbidden' = fremde Webseite. */
export function checkOrigin(origin: string | null, allowed: string[]): 'ok' | 'forbidden' {
  if (!origin) return 'ok';
  return allowed.includes(origin) ? 'ok' : 'forbidden';
}

export function corsHeaders(origin: string | null, allowed: string[], methods: string): Record<string, string> {
  const base: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': methods,
    Vary: 'Origin',
  };
  return origin && allowed.includes(origin) ? { ...base, 'Access-Control-Allow-Origin': origin } : base;
}
