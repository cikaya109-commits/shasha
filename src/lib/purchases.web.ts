/** Im Browser gibt es keine Käufe: Gold kauft man in der App (Apple/Google). */
export const STORE_AVAILABLE = false;
export type StorePackage = {
  identifier: string;
  packageType: string;
  product: { price: number; priceString: string; introPrice: null };
};
export type BuyResult = 'ok' | 'cancelled' | 'pending' | 'error';
export const loadPackages = async (_userId: string): Promise<StorePackage[] | null> => null;
export const buy = async (_userId: string, _pkg: StorePackage): Promise<BuyResult> => 'error';
export const restore = async (_userId: string): Promise<boolean> => false;
export const manageSubscription = async (): Promise<void> => {};
export const forgetStoreUser = async (): Promise<void> => {};
