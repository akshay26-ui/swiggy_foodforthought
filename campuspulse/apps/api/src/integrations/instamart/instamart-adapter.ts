import type {
  InstamartCheckoutResponse,
  PantryBasketItem,
} from '@campuspulse/shared';

/**
 * Adapter interface for simulated Instamart pantry checkout.
 * No live external Instamart order is placed by the MVP adapter.
 */
export interface InstamartAdapter {
  checkoutBasket(items: PantryBasketItem[]): Promise<InstamartCheckoutResponse>;
}
