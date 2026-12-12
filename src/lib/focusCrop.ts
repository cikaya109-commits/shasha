/**
 * Zuschnitt wie «cover»: Das Foto füllt den Rahmen und wird mittig zugeschnitten (wie bisher).
 * Ist bekannt, wo das Gesicht ist, wird das Bild nur so weit verschoben, dass der ganze Kopf
 * (mit Haaren oder Kopftuch) und das Kinn im Rahmen bleiben. Ohne Angabe: einfach mittig.
 */
export type FaceSpan = { top: number; bottom: number } | null;

/** Etwas Platz über dem Gesichts-Rahmen (Haare/Kopftuch) und unter dem Kinn – Anteil der Rahmenhöhe. */
export const HEAD_ABOVE = 0.15;
export const CHIN_BELOW = 0.05;

export function focusCrop(
  box: { width: number; height: number },
  img: { width: number; height: number },
  face: FaceSpan = null,
): { width: number; height: number; left: number; top: number } {
  if (box.width <= 0 || box.height <= 0 || img.width <= 0 || img.height <= 0) {
    return { width: box.width, height: box.height, left: 0, top: 0 };
  }
  const scale = Math.max(box.width / img.width, box.height / img.height);
  const width = img.width * scale;
  const height = img.height * scale;
  const left = (box.width - width) / 2;
  const minTop = box.height - height; // ganz nach oben geschoben (Bildunterkante am Rahmen)
  let top = minTop / 2; // mittig

  if (face && face.bottom > face.top && face.top >= 0 && face.bottom <= 1) {
    const fh = face.bottom - face.top;
    const headTop = Math.max(0, face.top - HEAD_ABOVE * fh) * height; // in Bildpunkten im skalierten Bild
    const chin = Math.min(1, face.bottom + CHIN_BELOW * fh) * height;
    // Kinn abgeschnitten? → Bild nach oben schieben
    if (top + chin > box.height) top = box.height - chin;
    // Kopf abgeschnitten? → nach unten schieben (Kopf hat Vorrang vor dem Kinn)
    if (top + headTop < 0) top = -headTop;
  }
  top = Math.min(0, Math.max(minTop, top)) + 0; // nie über den Bildrand hinaus (+0: kein -0)
  return { width, height, left, top };
}

/** Gesichtslage aus einem Foto-Link (fehlt bei alten Servern → null). */
export function faceOf(p: { faceTop?: number | null; faceBottom?: number | null } | null | undefined): FaceSpan {
  const t = p?.faceTop, b = p?.faceBottom;
  return typeof t === 'number' && typeof b === 'number' && b > t ? { top: t, bottom: b } : null;
}
