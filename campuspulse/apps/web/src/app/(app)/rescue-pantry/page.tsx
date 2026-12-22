'use client';

import React, { useCallback, useState } from 'react';
import {
  EventListResponseSchema,
  GenerateRescueItemsResponseSchema,
  InstamartCheckoutResponseSchema,
  PantryConsumptionResponseSchema,
  PantryGroupResponseSchema,
  PantryGroupsListResponseSchema,
  PantryItemActionResponseSchema,
  PantrySuggestionResponseSchema,
  RescueActionResponseSchema,
  RescueItemsListResponseSchema,
  type EvaluateRescueChecklistRequest,
  type PantryLowStockEvent,
} from '@campuspulse/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Minus, Plus, ShieldCheck, ShoppingBag, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { usePantryAlerts } from '@/components/providers/LiveSocketProvider';
import { useThemeToast } from '@/components/providers/ThemeToastProvider';
import { AuthGate } from '@/components/ui/AuthGate';
import { Button, SimulatedBadge, SkeletonBlock, StatusChip } from '@/components/ui/primitives';
import { ApiClientError, apiRequest, getErrorMessage } from '@/lib/api-client';

const DEFAULT_CHECKLIST: EvaluateRescueChecklistRequest = {
  served: false,
  opened: false,
  withinTimeTempWindow: true,
  sealedAndLabelled: true,
  withinShelfLife: true,
};

export default function RescuePantryPage() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { showToast } = useThemeToast();

  const [selectedEventId, setSelectedEventId] = useState('');
  const [selectedGroupId] = useState('');
  const [checklists, setChecklists] = useState<Record<string, EvaluateRescueChecklistRequest>>({});
  const [disposeReasons, setDisposeReasons] = useState<Record<string, string>>({});
  const [newItem, setNewItem] = useState({ name: '', quantity: 4, reorderPoint: 2, unit: 'packs' });
  const [surplus, setSurplus] = useState({
    name: 'Sealed Biscuit Packs',
    quantity: 3,
    unit: 'packets',
    reorderPoint: 2,
    isShelfStable: true,
    sealedAndPackaged: true,
  });
  const [lastCheckout, setLastCheckout] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const canManageRescue =
    user?.role === 'ORGANISER' || user?.role === 'CAPTAIN' || user?.role === 'ADMIN';
  const canManagePantry = user?.role === 'PANTRY_MANAGER' || user?.role === 'ADMIN';

  const handleLowStockAlert = useCallback(
    (ev: PantryLowStockEvent) => {
      showToast('warn', `Low stock alert: ${ev.name} (${ev.quantity} ${ev.unit} left).`);
      void queryClient.invalidateQueries({ queryKey: ['pantry-group', ev.groupId] });
      void queryClient.invalidateQueries({ queryKey: ['pantry-suggestions', ev.groupId] });
    },
    [queryClient, showToast],
  );
  usePantryAlerts(handleLowStockAlert);

  const eventsQuery = useQuery({
    queryKey: ['events', user?.id ?? 'anon'],
    enabled: isAuthenticated,
    queryFn: ({ signal }) =>
      apiRequest('/events', { schema: EventListResponseSchema, signal }),
  });

  const eventsList = eventsQuery.data?.events ?? [];
  const activeEventId = selectedEventId || eventsList[0]?.id || '';

  const rescueQuery = useQuery({
    queryKey: ['rescue-items', activeEventId],
    enabled: Boolean(isAuthenticated),
    queryFn: ({ signal }) =>
      apiRequest(
        activeEventId
          ? `/rescue-rack/items?eventId=${encodeURIComponent(activeEventId)}`
          : '/rescue-rack/items',
        { schema: RescueItemsListResponseSchema, signal },
      ),
  });

  const groupsQuery = useQuery({
    queryKey: ['pantry-groups'],
    enabled: isAuthenticated,
    queryFn: ({ signal }) =>
      apiRequest('/pantry/groups', { schema: PantryGroupsListResponseSchema, signal }),
  });

  const groups = groupsQuery.data?.groups ?? [];
  const activeGroupId = selectedGroupId || groups[0]?.id || '';

  const groupDetailQuery = useQuery({
    queryKey: ['pantry-group', activeGroupId],
    enabled: Boolean(isAuthenticated && activeGroupId),
    queryFn: ({ signal }) =>
      apiRequest(`/pantry/${activeGroupId}`, { schema: PantryGroupResponseSchema, signal }),
  });

  const suggestionsQuery = useQuery({
    queryKey: ['pantry-suggestions', activeGroupId],
    enabled: Boolean(isAuthenticated && activeGroupId),
    queryFn: ({ signal }) =>
      apiRequest(`/pantry/${activeGroupId}/suggestions`, {
        schema: PantrySuggestionResponseSchema,
        signal,
      }),
  });

  if (authLoading) return <SkeletonBlock className="h-96" />;

  if (!isAuthenticated) {
    return (
      <AuthGate
        allowedRoles={['PANTRY_MANAGER', 'ORGANISER', 'CAPTAIN', 'ADMIN']}
        title="Sign in to access Rescue Rack & Pantry"
        description="Run the 5-point FSSAI surplus gate, manage Hostel Pantry CRUD with live low-stock alerts, reconcile shelf-stable surplus, and execute simulated Instamart checkout."
      />
    );
  }

  const runAction = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
      await queryClient.invalidateQueries({ queryKey: ['rescue-items'] });
      await queryClient.invalidateQueries({ queryKey: ['pantry-group', activeGroupId] });
      await queryClient.invalidateQueries({ queryKey: ['pantry-suggestions', activeGroupId] });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        showToast('error', `Role ${user?.role} cannot perform this action. Switch account in Environment Controls.`);
      } else {
        showToast('error', getErrorMessage(err));
      }
    } finally {
      setBusy(null);
    }
  };

  const rescueItems = rescueQuery.data?.items ?? [];
  const pantryItems = groupDetailQuery.data?.items ?? [];
  const suggestedItems = suggestionsQuery.data?.items ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#eaeae7] pb-6 dark:border-[#2a2c38]">
        <div>
          <SimulatedBadge label={rescueQuery.data?.banner ?? 'Demo only — simulated recovery & Instamart'} />
          <h1 className="font-display mt-2 text-3xl font-bold tracking-[-0.025em]">Pantry &amp; Rescue Rack</h1>
          <p className="mt-1 text-sm text-[#5d6070] dark:text-[#9a9da8]">
            5-point FSSAI safety checklist + real PostgreSQL Hostel Pantry inventory &amp; simulated Instamart refill.
          </p>
        </div>
      </div>

      <section className="panel p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Rescue Rack (5-point checklist)</h2>
            <p className="text-xs text-[#5d6070] dark:text-[#9a9da8]">
              An item is eligible only when unserved, unopened, inside the time-temp window, sealed &amp; labelled, and within shelf life.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {eventsList.length > 0 ? (
              <select
                aria-label="Event for rescue rack"
                value={activeEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="h-9 rounded-[8px] border border-[#dcdcd8] bg-white px-2.5 text-xs dark:border-[#343644] dark:bg-[#181920]"
              >
                {eventsList.map((ev) => (
                  <option key={ev.id} value={ev.id}>{ev.name}</option>
                ))}
              </select>
            ) : null}
            <Button
              size="sm"
              variant="primary"
              disabled={!canManageRescue || !activeEventId}
              loading={busy === 'generate'}
              onClick={() =>
                void runAction('generate', async () => {
                  const res = await apiRequest(`/rescue-rack/events/${activeEventId}/generate`, {
                    method: 'POST',
                    schema: GenerateRescueItemsResponseSchema,
                  });
                  showToast('success', `Generated ${res.createdCount} rescue item(s) from unclaimed meals.`);
                })
              }
            >
              Generate unclaimed surplus
            </Button>
          </div>
        </div>

        {rescueItems.length === 0 ? (
          <div className="mt-4 rounded-[10px] border border-dashed border-[#dcdcd8] p-6 text-center text-sm text-[#5d6070]">
            No rescue items yet. Click <strong>Generate unclaimed surplus</strong> after an event batch is placed or closed.
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {rescueItems.map((item) => {
              const draft = checklists[item.id] ?? item.checklist ?? DEFAULT_CHECKLIST;
              const setField = (field: keyof EvaluateRescueChecklistRequest, val: boolean | string) => {
                setChecklists((prev) => ({
                  ...prev,
                  [item.id]: { ...draft, [field]: val },
                }));
              };
              return (
                <div key={item.id} className="rounded-[12px] border border-[#eaeae7] p-4 dark:border-[#2a2c38]">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{item.mealName ?? 'Surplus Meal'}</span>
                        <span className="font-mono text-xs text-[#5d6070]">×{item.quantity}</span>
                      </div>
                      <div className="text-xs text-[#5d6070] dark:text-[#9a9da8]">
                        {item.eventName ?? 'Campus event'}
                      </div>
                    </div>
                    <StatusChip status={item.eligibilityStatus} />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3 lg:grid-cols-5">
                    {(
                      [
                        ['served', 'Served (must be off)'],
                        ['opened', 'Opened (must be off)'],
                        ['withinTimeTempWindow', 'Time-temp safe'],
                        ['sealedAndLabelled', 'Sealed & labelled'],
                        ['withinShelfLife', 'Within shelf life'],
                      ] as const
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className="flex cursor-pointer items-center gap-2 rounded-[8px] bg-[#fafaf8] px-2.5 py-2 dark:bg-[#23252f]"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(draft[key])}
                          onChange={(e) => setField(key, e.target.checked)}
                          className="h-3.5 w-3.5 accent-[#1b7f4b]"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!canManageRescue}
                      loading={busy === `chk-${item.id}`}
                      onClick={() =>
                        void runAction(`chk-${item.id}`, async () => {
                          const res = await apiRequest(`/rescue-rack/items/${item.id}/checklist`, {
                            method: 'POST',
                            body: {
                              served: Boolean(draft.served),
                              opened: Boolean(draft.opened),
                              withinTimeTempWindow: Boolean(draft.withinTimeTempWindow),
                              sealedAndLabelled: Boolean(draft.sealedAndLabelled),
                              withinShelfLife: Boolean(draft.withinShelfLife),
                            },
                            schema: RescueActionResponseSchema,
                          });
                          showToast(
                            res.item.eligibilityStatus === 'ELIGIBLE' ? 'success' : 'warn',
                            res.item.eligibilityStatus === 'ELIGIBLE'
                              ? 'Passed 5-point gate — now ELIGIBLE.'
                              : `Marked INELIGIBLE: ${(res.failureReasons ?? []).join(', ')}`,
                          );
                        })
                      }
                    >
                      <ShieldCheck className="h-3.5 w-3.5" /> Evaluate checklist
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={item.eligibilityStatus !== 'ELIGIBLE'}
                      loading={busy === `claim-${item.id}`}
                      onClick={() =>
                        void runAction(`claim-${item.id}`, async () => {
                          await apiRequest(`/rescue-rack/items/${item.id}/claim`, {
                            method: 'POST',
                            schema: RescueActionResponseSchema,
                          });
                          showToast('success', 'Rescue item claimed.');
                        })
                      }
                    >
                      Claim eligible item
                    </Button>
                    <input
                      aria-label="Disposal reason"
                      placeholder="Disposal reason"
                      value={disposeReasons[item.id] ?? ''}
                      onChange={(e) => setDisposeReasons((p) => ({ ...p, [item.id]: e.target.value }))}
                      className="h-9 w-44 rounded-[8px] border border-[#dcdcd8] bg-white px-2.5 text-xs dark:border-[#343644] dark:bg-[#121214]"
                    />
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={!canManageRescue || !item.checklist || item.eligibilityStatus === 'CLAIMED' || item.eligibilityStatus === 'DISPOSED'}
                      title={!item.checklist ? 'Evaluate checklist first' : undefined}
                      loading={busy === `disp-${item.id}`}
                      onClick={() =>
                        void runAction(`disp-${item.id}`, async () => {
                          await apiRequest(`/rescue-rack/items/${item.id}/dispose`, {
                            method: 'POST',
                            body: { reason: disposeReasons[item.id]?.trim() || 'Failed safety gate' },
                            schema: RescueActionResponseSchema,
                          });
                          showToast('info', 'Item logged as disposed.');
                        })
                      }
                    >
                      Dispose
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
        <section className="space-y-4 rounded-[16px] border border-[#0d7a5f]/25 bg-[#f2faf7] p-6 dark:border-[#0d7a5f]/40 dark:bg-[#0d1f1a]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#0b4d3c] dark:text-[#6ee7b7]">
                {groupDetailQuery.data?.name ?? 'Hostel Pantry'}
              </h2>
              <p className="text-xs text-[#35574d] dark:text-[#9cc7b8]">
                {pantryItems.filter((i) => i.lowStock).length} low-stock item(s) · Mutations require PANTRY_MANAGER or ADMIN
              </p>
            </div>
            <SimulatedBadge label="Instamart mode" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#0d7a5f]/20 font-medium text-[#35574d] dark:text-[#9cc7b8]">
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 px-2">Qty</th>
                  <th className="py-2 px-2">Reorder</th>
                  <th className="py-2 px-2">Status</th>
                  <th className="py-2 pl-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0d7a5f]/15">
                {pantryItems.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3 font-semibold">{p.name}</td>
                    <td className="tabular py-2.5 px-2">{p.quantity} {p.unit}</td>
                    <td className="tabular py-2.5 px-2">{p.reorderPoint}</td>
                    <td className="py-2.5 px-2 font-semibold">
                      <span className={p.lowStock ? 'text-[#c62828] dark:text-[#fca5a5]' : 'text-[#0d7a5f] dark:text-[#6ee7b7]'}>
                        {p.lowStock ? 'Low stock' : 'Available'}
                      </span>
                    </td>
                    <td className="py-2.5 pl-2">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          disabled={!canManagePantry || p.quantity <= 0}
                          aria-label={`Consume 1 ${p.name}`}
                          onClick={() =>
                            void runAction(`cons-${p.id}`, async () => {
                              const res = await apiRequest(`/pantry/${activeGroupId}/consumption`, {
                                method: 'POST',
                                body: { itemId: p.id, quantity: 1 },
                                schema: PantryConsumptionResponseSchema,
                              });
                              showToast(
                                res.lowStockTriggered ? 'warn' : 'info',
                                `Consumed 1 ${p.unit} of ${p.name}.${res.lowStockTriggered ? ' Low-stock alert triggered!' : ''}`,
                              );
                            })
                          }
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] border border-[#0d7a5f]/25 bg-white disabled:opacity-40 dark:bg-[#132922]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={!canManagePantry}
                          aria-label={`Add 1 ${p.name}`}
                          onClick={() =>
                            void runAction(`inc-${p.id}`, async () => {
                              await apiRequest(`/pantry/${activeGroupId}/items/${p.id}`, {
                                method: 'PATCH',
                                body: { quantity: p.quantity + 1 },
                                schema: PantryItemActionResponseSchema,
                              });
                            })
                          }
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] border border-[#0d7a5f]/25 bg-white disabled:opacity-40 dark:bg-[#132922]"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={!canManagePantry}
                          aria-label={`Delete ${p.name}`}
                          onClick={() =>
                            void runAction(`del-${p.id}`, async () => {
                              await apiRequest(`/pantry/${activeGroupId}/items/${p.id}`, {
                                method: 'DELETE',
                              });
                              showToast('info', `Deleted ${p.name}.`);
                            })
                          }
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] border border-[#c62828]/30 bg-white text-[#c62828] disabled:opacity-40 dark:bg-[#132922]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction('add-item', async () => {
                await apiRequest(`/pantry/${activeGroupId}/items`, {
                  method: 'POST',
                  body: newItem,
                  schema: PantryItemActionResponseSchema,
                });
                setNewItem({ name: '', quantity: 4, reorderPoint: 2, unit: 'packs' });
                showToast('success', 'Pantry item created.');
              });
            }}
            className="grid gap-2 border-t border-[#0d7a5f]/20 pt-4 sm:grid-cols-5"
          >
            <input
              required
              placeholder="New item name"
              value={newItem.name}
              onChange={(e) => setNewItem((p) => ({ ...p, name: e.target.value }))}
              className="h-9 rounded-[8px] border border-[#0d7a5f]/25 bg-white px-2.5 text-xs sm:col-span-2 dark:bg-[#132922]"
            />
            <input
              type="number"
              min={0}
              aria-label="Quantity"
              value={newItem.quantity}
              onChange={(e) => setNewItem((p) => ({ ...p, quantity: Number(e.target.value) }))}
              className="h-9 rounded-[8px] border border-[#0d7a5f]/25 bg-white px-2.5 text-xs dark:bg-[#132922]"
            />
            <input
              required
              placeholder="Unit"
              value={newItem.unit}
              onChange={(e) => setNewItem((p) => ({ ...p, unit: e.target.value }))}
              className="h-9 rounded-[8px] border border-[#0d7a5f]/25 bg-white px-2.5 text-xs dark:bg-[#132922]"
            />
            <Button type="submit" size="sm" variant="instamart" disabled={!canManagePantry} loading={busy === 'add-item'}>
              Add item
            </Button>
          </form>
        </section>

        <div className="space-y-6">
          <section className="panel p-5">
            <h3 className="inline-flex items-center gap-1.5 text-base font-bold">
              <ShoppingBag className="h-4 w-4 text-[#0d7a5f]" /> AI refill suggestion
            </h3>
            {suggestionsQuery.data ? (
              <p className="mt-1 text-[11px] text-[#5d6070]">{suggestionsQuery.data.label}</p>
            ) : null}
            {suggestedItems.length === 0 ? (
              <p className="mt-3 text-xs text-[#5d6070]">All items stocked above reorder points.</p>
            ) : (
              <div className="mt-3 space-y-2 text-xs">
                {suggestedItems.map((item) => (
                  <div key={item.itemId} className="flex items-center justify-between border-b border-[#eaeae7] pb-2 dark:border-[#2a2c38]">
                    <span className="font-semibold">{item.name}</span>
                    <span className="tabular font-mono">{item.quantity} {item.unit}</span>
                  </div>
                ))}
                <Button
                  variant="instamart"
                  className="mt-2 w-full"
                  disabled={!canManagePantry}
                  loading={busy === 'checkout'}
                  onClick={() =>
                    void runAction('checkout', async () => {
                      const res = await apiRequest(`/pantry/${activeGroupId}/instamart-checkout`, {
                        method: 'POST',
                        body: { items: suggestedItems },
                        schema: InstamartCheckoutResponseSchema,
                      });
                      setLastCheckout(`${res.cartId} · ${res.banner}`);
                      showToast('success', res.message);
                    })
                  }
                >
                  Simulated Instamart checkout
                </Button>
              </div>
            )}
            {lastCheckout ? (
              <div className="mt-3 rounded-[8px] bg-[#f2faf7] p-2.5 font-mono text-[10px] text-[#0b4d3c] dark:bg-[#132922] dark:text-[#6ee7b7]">
                {lastCheckout}
              </div>
            ) : null}
          </section>

          <section className="panel space-y-3 p-5">
            <h3 className="text-base font-bold">Reconcile shelf-stable surplus</h3>
            <input
              aria-label="Surplus item name"
              value={surplus.name}
              onChange={(e) => setSurplus((s) => ({ ...s, name: e.target.value }))}
              className="h-9 w-full rounded-[8px] border border-[#dcdcd8] bg-white px-2.5 text-xs dark:border-[#343644] dark:bg-[#121214]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={1}
                aria-label="Surplus quantity"
                value={surplus.quantity}
                onChange={(e) => setSurplus((s) => ({ ...s, quantity: Number(e.target.value) }))}
                className="h-9 rounded-[8px] border border-[#dcdcd8] bg-white px-2.5 text-xs dark:border-[#343644] dark:bg-[#121214]"
              />
              <input
                aria-label="Surplus unit"
                value={surplus.unit}
                onChange={(e) => setSurplus((s) => ({ ...s, unit: e.target.value }))}
                className="h-9 rounded-[8px] border border-[#dcdcd8] bg-white px-2.5 text-xs dark:border-[#343644] dark:bg-[#121214]"
              />
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={surplus.isShelfStable}
                onChange={(e) => setSurplus((s) => ({ ...s, isShelfStable: e.target.checked }))}
                className="h-3.5 w-3.5 accent-[#0d7a5f]"
              />
              Shelf-stable item
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={surplus.sealedAndPackaged}
                onChange={(e) => setSurplus((s) => ({ ...s, sealedAndPackaged: e.target.checked }))}
                className="h-3.5 w-3.5 accent-[#0d7a5f]"
              />
              Sealed &amp; factory packaged
            </label>
            <Button
              size="sm"
              variant="secondary"
              className="w-full"
              disabled={!canManagePantry || !activeGroupId}
              loading={busy === 'surplus'}
              onClick={() =>
                void runAction('surplus', async () => {
                  const res = await apiRequest(`/pantry/${activeGroupId}/reconcile-surplus`, {
                    method: 'POST',
                    body: surplus,
                    schema: PantryItemActionResponseSchema,
                  });
                  showToast('success', `Reconciled ${res.item.name} (${res.item.quantity} ${res.item.unit}).`);
                })
              }
            >
              Add sealed surplus to pantry
            </Button>
          </section>
        </div>
      </div>
    </div>
  );
}
