import type { SimulatedDeliveryStatus } from '@campuspulse/shared';

export interface BatchOrderManifest {
  eventId: string;
  batchId: string;
  batchKey: string;
  restaurantId: string;
  lockedCount: number;
  unitPrice: number;
  totalBatchPrice: number;
  venue: string;
  deliveryTime: string;
}

export interface PlaceBatchOrderResult {
  externalRef: string;
  status: 'PLACED';
  simulated: true;
  provider: 'SIMULATED_SWIGGY';
  message: string;
}

export interface TrackDeliveryUpdate {
  externalRef: string;
  status: SimulatedDeliveryStatus;
  simulated: true;
  provider: 'SIMULATED_DELIVERY';
  message: string;
  updatedAt: string;
}

export interface TrackDeliveryOptions {
  /**
   * Optional callback invoked each time the simulated delivery advances
   * (PLACED -> IN_TRANSIT -> DELIVERED_TO_CAMPUS).
   */
  onStatusChange?: (update: TrackDeliveryUpdate) => void | Promise<void>;
}

/**
 * Adapter interface for simulated batch order placement and simulated delivery
 * tracking. No live external Swiggy ordering is performed by the MVP adapter.
 */
export interface SwiggyOrderAdapter {
  placeBatchOrder(manifest: BatchOrderManifest): Promise<PlaceBatchOrderResult>;
  trackDelivery(
    externalRef: string,
    options?: TrackDeliveryOptions,
  ): Promise<TrackDeliveryUpdate>;
  dispose?(): void;
}
