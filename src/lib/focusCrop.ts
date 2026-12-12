/**
 * Zuschnitt wie «cover», aber mit Blick nach oben: Bei Porträts sitzt das Gesicht
 * meist im oberen Drittel. Mittiges Zuschneiden schneidet sonst den Kopf ab.
 * focusY = welcher Teil des Bildes (0 = oben, 1 = unten) möglichst in der Mitte bleibt.
 */
export const FACE_FOCUS_Y = 0.3;

export function focusCrop(
  box: { width: number; height: number },
  img: { width: number; height: number },
  focusY = FACE_FOCUS_Y,
): { width: number; height: number; left: number; top: number } {
  if (box.width <= 0 || box.height <= 0 || img.width <= 0 || img.height <= 0) {
    return { width: box.width, height: box.height, left: 0, top: 0 };
  }
  const scale = Math.max(box.width / img.width, box.height / img.height);
  const width = img.width * scale;
  const height = img.height * scale;
  const left = (box.width - width) / 2;
  // Fokuspunkt in die Mitte der Box schieben, aber nie über den Bildrand hinaus
  const wanted = box.height / 2 - focusY * height;
  const top = Math.min(0, Math.max(box.height - height, wanted));
  return { width, height, left, top };
}
