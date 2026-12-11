/** Was der Zurück-Pfeil im Profil-Assistenten tut. */
export type SetupBack = 'previous' | 'profile' | 'cancel';

export function setupBack(step: number, complete: boolean): SetupBack {
  if (step > 1) return 'previous';
  // Fertiges Profil (bearbeiten): zurück zum Profil. Neu dabei: Anmeldung abbrechen (mit Rückfrage).
  return complete ? 'profile' : 'cancel';
}

/** «Anmeldung abbrechen» gibt es bei neuer Anmeldung auf allen Schritten, nicht beim Bearbeiten eines fertigen Profils. */
export const canCancelSetup = (complete: boolean) => !complete;
