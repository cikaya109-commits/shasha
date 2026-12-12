/** Fotohöhe auf der Profilseite: ein Drittel des Bildschirms, aber nicht winzig und nicht riesig */
export function compactPhotoHeight(windowHeight: number): number {
  return Math.round(Math.min(340, Math.max(220, windowHeight / 3)));
}
