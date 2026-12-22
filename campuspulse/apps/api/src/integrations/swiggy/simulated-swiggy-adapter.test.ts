import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  SIMULATED_CONFIRMATION_MESSAGE,
  SimulatedSwiggyAdapter,
} from './simulated-swiggy-adapter.js';
import type { TrackDeliveryUpdate } from './swiggy-adapter.js';

describe('SimulatedSwiggyAdapter', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns simulated confirmation payload with SIM- externalRef', async () => {
    const adapter = new SimulatedSwiggyAdapter({ stepDelayMs: 12_000 });
    const result = await adapter.placeBatchOrder({
      eventId: '11111111-1111-4111-8111-111111111111',
      batchId: '22222222-2222-4222-8222-222222222222',
      batchKey: '11111111-1111-4111-8111-111111111111-BATCH-1',
      restaurantId: '33333333-3333-4333-8333-333333333333',
      lockedCount: 150,
      unitPrice: 125,
      totalBatchPrice: 18_750,
      venue: 'Main Auditorium',
      deliveryTime: '20:45',
    });

    expect(result.simulated).toBe(true);
    expect(result.provider).toBe('SIMULATED_SWIGGY');
    expect(result.status).toBe('PLACED');
    expect(result.externalRef).toMatch(/^SIM-[A-F0-9]{8}$/);
    expect(result.message).toBe(SIMULATED_CONFIRMATION_MESSAGE);
    adapter.dispose();
  });

  it('progresses delivery through PLACED -> IN_TRANSIT -> DELIVERED_TO_CAMPUS on timer', async () => {
    vi.useFakeTimers();
    const adapter = new SimulatedSwiggyAdapter({ stepDelayMs: 10_000 });
    const confirmation = await adapter.placeBatchOrder({
      eventId: '11111111-1111-4111-8111-111111111111',
      batchId: '22222222-2222-4222-8222-222222222222',
      batchKey: '11111111-1111-4111-8111-111111111111-BATCH-1',
      restaurantId: '33333333-3333-4333-8333-333333333333',
      lockedCount: 100,
      unitPrice: 140,
      totalBatchPrice: 14_000,
      venue: 'Main Auditorium',
      deliveryTime: '20:45',
    });

    const updates: TrackDeliveryUpdate[] = [];
    const initial = await adapter.trackDelivery(confirmation.externalRef, {
      onStatusChange: (update) => {
        updates.push(update);
      },
    });
    expect(initial.status).toBe('PLACED');
    expect(initial.simulated).toBe(true);
    expect(initial.provider).toBe('SIMULATED_DELIVERY');

    await vi.advanceTimersByTimeAsync(10_000);
    expect(updates).toHaveLength(1);
    expect(updates[0]?.status).toBe('IN_TRANSIT');
    expect(updates[0]?.simulated).toBe(true);

    await vi.advanceTimersByTimeAsync(10_000);
    expect(updates).toHaveLength(2);
    expect(updates[1]?.status).toBe('DELIVERED_TO_CAMPUS');
    expect(updates[1]?.simulated).toBe(true);

    // No further transitions after DELIVERED_TO_CAMPUS
    await vi.advanceTimersByTimeAsync(30_000);
    expect(updates).toHaveLength(2);
    adapter.dispose();
  });
});
