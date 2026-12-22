import { randomBytes } from 'node:crypto';
import {
  SIMULATED_INSTAMART_BANNER,
  type InstamartCheckoutResponse,
  type PantryBasketItem,
} from '@campuspulse/shared';
import type { InstamartAdapter } from './instamart-adapter.js';

/**
 * Simulated Instamart adapter that returns a fake cart ID and explicit
 * simulated: true confirmation. Places no real order.
 */
export class SimulatedInstamartAdapter implements InstamartAdapter {
  async checkoutBasket(
    items: PantryBasketItem[],
  ): Promise<InstamartCheckoutResponse> {
    const suffix = randomBytes(4).toString('hex').toUpperCase();
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

    return {
      simulated: true,
      provider: 'SIMULATED_INSTAMART',
      banner: SIMULATED_INSTAMART_BANNER,
      cartId: `SIM-INSTA-${suffix}`,
      message: SIMULATED_INSTAMART_BANNER,
      itemCount,
      checkedOutAt: new Date().toISOString(),
    };
  }
}
