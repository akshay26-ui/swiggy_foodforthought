import { randomBytes } from 'node:crypto';
import type { SimulatedDeliveryStatus } from '@campuspulse/shared';
import type {
  BatchOrderManifest,
  PlaceBatchOrderResult,
  SwiggyOrderAdapter,
  TrackDeliveryOptions,
  TrackDeliveryUpdate,
} from './swiggy-adapter.js';

export const DEFAULT_SIMULATED_DELIVERY_STEP_MS = 15_000;

export const SIMULATED_CONFIRMATION_MESSAGE =
  'Simulated Swiggy confirmation — no real order was placed' as const;

const STATUS_MESSAGES: Readonly<Record<SimulatedDeliveryStatus, string>> = {
  PLACED: SIMULATED_CONFIRMATION_MESSAGE,
  IN_TRANSIT:
    'Simulated delivery in transit to campus — no real courier dispatched',
  DELIVERED_TO_CAMPUS:
    'Simulated delivery completed at campus receiving point — demo only',
};

const NEXT_STATUS: Readonly<
  Record<SimulatedDeliveryStatus, SimulatedDeliveryStatus | null>
> = {
  PLACED: 'IN_TRANSIT',
  IN_TRANSIT: 'DELIVERED_TO_CAMPUS',
  DELIVERED_TO_CAMPUS: null,
};

interface TrackedOrderState {
  externalRef: string;
  status: SimulatedDeliveryStatus;
  updatedAt: string;
  listeners: Set<(update: TrackDeliveryUpdate) => void | Promise<void>>;
  timers: NodeJS.Timeout[];
  started: boolean;
}

export interface SimulatedSwiggyAdapterOptions {
  /**
   * Delay in milliseconds per simulated status step
   * (PLACED -> IN_TRANSIT -> DELIVERED_TO_CAMPUS).
   * Defaults to 15,000 ms (within the 10–20s demo window).
   */
  stepDelayMs?: number;
}

/**
 * Simulated adapter for demo batch order confirmation and timer-based delivery
 * progression. Explicitly marked simulated: true; performs no live Swiggy API calls.
 */
export class SimulatedSwiggyAdapter implements SwiggyOrderAdapter {
  private readonly stepDelayMs: number;
  private readonly orders = new Map<string, TrackedOrderState>();

  constructor(options: SimulatedSwiggyAdapterOptions = {}) {
    this.stepDelayMs =
      options.stepDelayMs ?? DEFAULT_SIMULATED_DELIVERY_STEP_MS;
  }

  async placeBatchOrder(
    manifest: BatchOrderManifest,
  ): Promise<PlaceBatchOrderResult> {
    void manifest;
    const randomSuffix = randomBytes(4).toString('hex').toUpperCase();
    const externalRef = `SIM-${randomSuffix}`;
    const updatedAt = new Date().toISOString();

    this.orders.set(externalRef, {
      externalRef,
      status: 'PLACED',
      updatedAt,
      listeners: new Set(),
      timers: [],
      started: false,
    });

    return {
      externalRef,
      status: 'PLACED',
      simulated: true,
      provider: 'SIMULATED_SWIGGY',
      message: SIMULATED_CONFIRMATION_MESSAGE,
    };
  }

  async trackDelivery(
    externalRef: string,
    options?: TrackDeliveryOptions,
  ): Promise<TrackDeliveryUpdate> {
    let state = this.orders.get(externalRef);
    if (!state) {
      state = {
        externalRef,
        status: 'PLACED',
        updatedAt: new Date().toISOString(),
        listeners: new Set(),
        timers: [],
        started: false,
      };
      this.orders.set(externalRef, state);
    }

    if (options?.onStatusChange) {
      state.listeners.add(options.onStatusChange);
    }

    if (!state.started && state.status !== 'DELIVERED_TO_CAMPUS') {
      state.started = true;
      this.scheduleNextStep(state);
    }

    return this.toUpdate(state);
  }

  dispose(): void {
    for (const state of this.orders.values()) {
      for (const timer of state.timers) {
        clearTimeout(timer);
      }
      state.timers = [];
      state.listeners.clear();
    }
  }

  private scheduleNextStep(state: TrackedOrderState): void {
    const next = NEXT_STATUS[state.status];
    if (!next) return;

    const timer = setTimeout(() => {
      state.status = next;
      state.updatedAt = new Date().toISOString();
      const update = this.toUpdate(state);

      for (const listener of state.listeners) {
        void Promise.resolve(listener(update)).catch(() => {
          // Listener errors are handled by caller logging.
        });
      }

      if (NEXT_STATUS[next] !== null) {
        this.scheduleNextStep(state);
      }
    }, this.stepDelayMs);

    // Avoid keeping Node alive solely for demo timers in CLI/scripts
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
    state.timers.push(timer);
  }

  private toUpdate(state: TrackedOrderState): TrackDeliveryUpdate {
    return {
      externalRef: state.externalRef,
      status: state.status,
      simulated: true,
      provider: 'SIMULATED_DELIVERY',
      message: STATUS_MESSAGES[state.status],
      updatedAt: state.updatedAt,
    };
  }
}
