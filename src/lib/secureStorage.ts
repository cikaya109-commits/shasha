import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Speicher für die Anmeldung (Login-Sitzung).
 * Auf dem Handy im verschlüsselten Schlüsselbund (iOS Keychain / Android
 * Keystore), nicht im normalen App-Speicher. Weil dort ein Eintrag nur
 * ca. 2 KB fassen soll, wird ein langer Wert in Stücke geteilt.
 */
type KV = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

export const CHUNK_SIZE = 1800;

/** Macht aus einem einfachen Speicher einen, der lange Werte in Stücken ablegt. */
export function chunkedStorage(base: KV, chunkSize = CHUNK_SIZE): KV {
  const countKey = (key: string) => `${key}.n`;
  const partKey = (key: string, i: number) => `${key}.${i}`;

  async function removeItem(key: string) {
    const n = Number((await base.getItem(countKey(key))) ?? 0);
    for (let i = 0; i < n; i++) await base.removeItem(partKey(key, i));
    await base.removeItem(countKey(key));
  }

  return {
    async getItem(key) {
      const raw = await base.getItem(countKey(key));
      if (raw === null) return null;
      const n = Number(raw);
      const parts: string[] = [];
      for (let i = 0; i < n; i++) {
        const part = await base.getItem(partKey(key, i));
        if (part === null) return null; // unvollständig → wie nicht vorhanden
        parts.push(part);
      }
      return parts.join('');
    },
    async setItem(key, value) {
      await removeItem(key);
      const n = Math.max(1, Math.ceil(value.length / chunkSize));
      for (let i = 0; i < n; i++) await base.setItem(partKey(key, i), value.slice(i * chunkSize, (i + 1) * chunkSize));
      await base.setItem(countKey(key), String(n));
    },
    removeItem,
  };
}

/** Schlüsselnamen für SecureStore dürfen nur Buchstaben, Ziffern, . - _ enthalten. */
const safeKey = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, '_');

const secureBase: KV = {
  getItem: (k) => SecureStore.getItemAsync(safeKey(k)),
  setItem: (k, v) => SecureStore.setItemAsync(safeKey(k), v),
  removeItem: (k) => SecureStore.deleteItemAsync(safeKey(k)),
};

const webBase: KV = {
  getItem: async (k) => (typeof localStorage === 'undefined' ? null : localStorage.getItem(k)),
  setItem: async (k, v) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(k, v);
  },
  removeItem: async (k) => {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(k);
  },
};

export const sessionStorage: KV = Platform.OS === 'web' ? webBase : chunkedStorage(secureBase);
