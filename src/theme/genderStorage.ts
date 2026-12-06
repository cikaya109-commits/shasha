import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Gender } from './tokens';

/**
 * Merkt sich auf dem Handy die Wahl «Ich bin eine Frau / ein Mann» für das
 * Farbschema. Ab Etappe 2 kommt das Geschlecht verbindlich aus dem Profil
 * (und kann dann nicht mehr frei geändert werden).
 */
const KEY = 'shasha.gender';

export function parseGender(value: string | null | undefined): Gender | null {
  return value === 'female' || value === 'male' ? value : null;
}

export async function loadGender(): Promise<Gender | null> {
  try {
    return parseGender(await AsyncStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export async function saveGender(gender: Gender): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, gender);
  } catch {
    // Speichern ist nur Komfort – Fehler hier dürfen die App nicht stoppen.
  }
}
