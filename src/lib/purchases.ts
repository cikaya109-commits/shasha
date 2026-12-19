/**
 * Käufe über RevenueCat (nur iPhone/Android). Die App kauft und stellt wieder her;
 * Gold freischalten tut aber nur der Server (Meldung von RevenueCat bzw. syncPlan()).
 * Die Schlüssel hier sind öffentliche App-Schlüssel von RevenueCat (keine Geheimnisse).
 */
import { Platform } from 'react-native';
import Purchases, { PURCHASES_ERROR_CODE, type PurchasesPackage } from 'react-native-purchases';

const API_KEY = Platform.select({
  // Öffentlicher App-Schlüssel von RevenueCat (App Store) – kein Geheimnis, steckt in jeder App
  ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || 'appl_ATWQzmxWrFgeqwZHOMjdqgYipwM',
  android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || 'goog_VBHRGEteznjascOoOfAVseDwsHA',
});

export const STORE_AVAILABLE = !!API_KEY;
export type StorePackage = PurchasesPackage;

let configuredFor: string | null = null;

/** Mit dem eigenen Konto verbinden (App-Konto-ID in RevenueCat = Supabase-Benutzer-ID) */
async function ready(userId: string): Promise<boolean> {
  if (!API_KEY) return false;
  if (configuredFor === null) {
    Purchases.configure({ apiKey: API_KEY, appUserID: userId });
    configuredFor = userId;
  } else if (configuredFor !== userId) {
    await Purchases.logIn(userId);
    configuredFor = userId;
  }
  return true;
}

export async function loadPackages(userId: string): Promise<StorePackage[] | null> {
  try {
    if (!(await ready(userId))) return null;
    const offerings = await Purchases.getOfferings();
    return offerings.current?.availablePackages ?? [];
  } catch {
    return null;
  }
}

/** Pakete eines bestimmten Angebots (z. B. «gift» für Gold-Geschenke) */
export async function loadOfferingPackages(userId: string, offering: string): Promise<StorePackage[] | null> {
  try {
    if (!(await ready(userId))) return null;
    const offerings = await Purchases.getOfferings();
    return offerings.all[offering]?.availablePackages ?? [];
  } catch {
    return null;
  }
}

export type BuyResult = 'ok' | 'cancelled' | 'pending' | 'error';

export async function buy(userId: string, pkg: StorePackage): Promise<BuyResult> {
  try {
    if (!(await ready(userId))) return 'error';
    await Purchases.purchasePackage(pkg);
    return 'ok';
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return 'cancelled';
    if (code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return 'pending';
    return 'error';
  }
}

export async function restore(userId: string): Promise<boolean> {
  try {
    if (!(await ready(userId))) return false;
    await Purchases.restorePurchases();
    return true;
  } catch {
    return false;
  }
}

/** Abo verwalten/kündigen: öffnet die Abo-Seite von Apple bzw. Google */
export async function manageSubscription(): Promise<void> {
  try {
    await Purchases.showManageSubscriptions();
  } catch {
    /* nichts zu tun */
  }
}

/** Beim Abmelden die Verbindung zum Konto lösen */
export async function forgetStoreUser(): Promise<void> {
  if (configuredFor === null) return;
  try {
    await Purchases.logOut();
  } catch {
    /* anonym war schon */
  }
  configuredFor = null;
}
