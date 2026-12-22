'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CaptainEventDetailResponseSchema,
  CaptainEventsListResponseSchema,
  CaptainReconciliationResponseSchema,
  CloseShiftResponseSchema,
  MarkBatchReceivedResponseSchema,
  ScanPickupResponseSchema,
  type CaptainEventDetailResponse,
} from '@campuspulse/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  QrCode,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useThemeToast } from '@/components/providers/ThemeToastProvider';
import { AuthGate } from '@/components/ui/AuthGate';
import { Button, DietaryDot, SimulatedBadge, SkeletonBlock, StatusChip } from '@/components/ui/primitives';
import { ApiClientError, apiRequest, downloadAuthenticatedCsv, getErrorMessage } from '@/lib/api-client';

export default function CaptainPage() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { showToast } = useThemeToast();

  const [selectedEventId, setSelectedEventId] = useState('');
  const [confirmedOverride, setConfirmedOverride] = useState<string[] | null>(null);
  const [shortfallCount, setShortfallCount] = useState(0);
  const [shortfallNotes, setShortfallNotes] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [scanResult, setScanResult] = useState<{ ok: boolean; code: string; message: string } | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);

  const canOperate = user?.role === 'CAPTAIN' || user?.role === 'ADMIN';

  const eventsQuery = useQuery({
    queryKey: ['captain-events', user?.id ?? 'anon'],
    enabled: Boolean(isAuthenticated && canOperate),
    queryFn: ({ signal }) =>
      apiRequest('/captain/events', {
        schema: CaptainEventsListResponseSchema,
        signal,
      }),
  });

  const assigned = eventsQuery.data?.events ?? [];
  const activeEventId = selectedEventId || assigned[0]?.eventId || '';

  const detailQuery = useQuery<CaptainEventDetailResponse>({
    queryKey: ['captain-event-detail', activeEventId],
    enabled: Boolean(canOperate && activeEventId),
    refetchInterval: (query) => {
      const status = query.state.data?.event.eventStatus;
      return status === 'ORDER_PLACED' || status === 'IN_TRANSIT' ? 5000 : false;
    },
    queryFn: ({ signal }) =>
      apiRequest(`/captain/events/${activeEventId}`, {
        schema: CaptainEventDetailResponseSchema,
        signal,
      }),
  });

  const reconQuery = useQuery({
    queryKey: ['captain-reconciliation', activeEventId],
    enabled: Boolean(canOperate && activeEventId),
    queryFn: ({ signal }) =>
      apiRequest(`/captain/events/${activeEventId}/reconciliation`, {
        schema: CaptainReconciliationResponseSchema,
        signal,
      }),
  });

  const confirmedPackIds =
    confirmedOverride ?? detailQuery.data?.sealedPacks.map((p) => p.id) ?? [];

  const processScan = async (token: string) => {
    if (!activeEventId || !token.trim()) return;
    setBusy('scan');
    try {
      const res = await apiRequest('/pickup/scan', {
        method: 'POST',
        body: { eventId: activeEventId, token: token.trim() },
        schema: ScanPickupResponseSchema,
      });
      setScanResult({
        ok: true,
        code: res.status,
        message: `${res.mealName ?? 'Meal'} collected (pass ${res.pass.id.slice(0, 8)}…).`,
      });
      showToast('success', `${res.mealName ?? 'Meal'} handover verified.`);
      await queryClient.invalidateQueries({ queryKey: ['captain-event-detail', activeEventId] });
      await queryClient.invalidateQueries({ queryKey: ['captain-reconciliation', activeEventId] });
    } catch (err) {
      const code = err instanceof ApiClientError ? err.code : 'SCAN_FAILED';
      const message = getErrorMessage(err, 'QR verification failed.');
      setScanResult({ ok: false, code, message });
      showToast('error', `${code}: ${message}`);
    } finally {
      setBusy(null);
    }
  };

  useEffect(() => {
    if (!cameraOn || !activeEventId) return;
    let active = true;
    const startCam = async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (!active) return;
        const qr = new Html5Qrcode('cp-qr-reader');
        scannerRef.current = qr;
        await qr.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            if (!active) return;
            setManualToken(decodedText);
            void processScan(decodedText);
          },
          () => {},
        );
      } catch {
        if (active) {
          setCameraOn(false);
          showToast('warn', 'Camera unavailable — paste a signed QR token below.');
        }
      }
    };
    void startCam();
    return () => {
      active = false;
      if (scannerRef.current) {
        scannerRef.current
          .stop()
          .catch(() => {})
          .finally(() => {
            try {
              scannerRef.current?.clear();
            } catch {
              // ignore cleanup errors
            }
            scannerRef.current = null;
          });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraOn, activeEventId]);

  if (authLoading) return <SkeletonBlock className="h-96" />;

  if (!isAuthenticated || !canOperate) {
    return (
      <AuthGate
        allowedRoles={['CAPTAIN', 'ADMIN']}
        title="Campus Captain access required"
        description="Sign in as Captain 1 or Admin to inspect assigned batches, verify sealed packs, scan single-use HMAC QR passes, reconcile handovers, and export CSV manifests."
      />
    );
  }

  const detail = detailQuery.data ?? null;
  const recon = reconQuery.data ?? null;
  const allPacksConfirmed = Boolean(
    detail && detail.sealedPacks.every((p) => confirmedPackIds.includes(p.id)),
  );

  const handleReceive = async () => {
    if (!activeEventId) return;
    setBusy('receive');
    try {
      const res = await apiRequest(`/captain/events/${activeEventId}/receive`, {
        method: 'POST',
        body: {
          confirmedPackIds,
          allPacksConfirmed,
          shortfallCount,
          shortfallNotes: shortfallNotes.trim() || undefined,
        },
        schema: MarkBatchReceivedResponseSchema,
      });
      await queryClient.invalidateQueries({ queryKey: ['captain-event-detail', activeEventId] });
      await queryClient.invalidateQueries({ queryKey: ['captain-reconciliation', activeEventId] });
      await queryClient.invalidateQueries({ queryKey: ['captain-events'] });
      showToast('success', `Batch marked received (${res.eventStatus}).`);
    } catch (err) {
      showToast('error', getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const handleCloseShift = async () => {
    if (!activeEventId) return;
    setBusy('close');
    try {
      const res = await apiRequest(`/captain/events/${activeEventId}/close-shift`, {
        method: 'POST',
        schema: CloseShiftResponseSchema,
      });
      await queryClient.invalidateQueries({ queryKey: ['captain-event-detail', activeEventId] });
      await queryClient.invalidateQueries({ queryKey: ['captain-reconciliation', activeEventId] });
      await queryClient.invalidateQueries({ queryKey: ['captain-events'] });
      showToast('success', `Shift closed! ${res.unclaimed} unclaimed meals ready for Rescue Rack.`);
    } catch (err) {
      showToast('error', getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const handleExportCsv = async () => {
    if (!activeEventId) return;
    setBusy('csv');
    try {
      const filename = await downloadAuthenticatedCsv(
        `/captain/events/${activeEventId}/export.csv`,
        'manifest-pickups.csv',
      );
      showToast('success', `Downloaded ${filename}.`);
    } catch (err) {
      showToast('error', getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#eaeae7] pb-6 dark:border-[#2a2c38]">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {detail ? <StatusChip status={detail.event.eventStatus} /> : null}
            <SimulatedBadge label="Delivery simulated · HMAC QR verification live" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-bold tracking-[-0.025em]">Campus Captain Desk</h1>
            {assigned.length > 1 ? (
              <select
                aria-label="Select assigned event"
                value={activeEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="h-9 rounded-[8px] border border-[#dcdcd8] bg-white px-2.5 text-xs font-medium dark:border-[#343644] dark:bg-[#181920]"
              >
                {assigned.map((ev) => (
                  <option key={ev.eventId} value={ev.eventId}>
                    {ev.name} ({ev.eventStatus})
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          {detail ? (
            <p className="mt-1 text-sm text-[#5d6070] dark:text-[#9a9da8]">
              {detail.event.name} · {detail.event.venue} · Delivery {detail.event.deliveryTime}
            </p>
          ) : null}
        </div>
        {detail ? (
          <Button size="sm" variant="secondary" loading={busy === 'csv'} onClick={() => void handleExportCsv()}>
            <Download className="h-3.5 w-3.5" /> Export manifest CSV
          </Button>
        ) : null}
      </div>

      {!detail || !detail.event.batchId ? (
        <div className="panel space-y-2 p-8">
          <h2 className="text-lg font-bold">Waiting for batch order dispatch</h2>
          <p className="max-w-[56ch] text-sm text-[#5d6070] dark:text-[#9a9da8]">
            Once an assigned event reaches threshold (or Admin fast-forwards to 150 locked orders) and a batch is created, sealed packs and manifest totals appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="space-y-6">
            <section className="panel p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Receive batch &amp; sealed packs</h2>
                <span className="font-mono text-xs text-[#5d6070]">{detail.event.batchKey}</span>
              </div>

              <div className="mt-4 divide-y divide-[#eaeae7] rounded-[10px] border border-[#eaeae7] dark:divide-[#2a2c38] dark:border-[#2a2c38]">
                {detail.sealedPacks.map((pack) => {
                  const checked = confirmedPackIds.includes(pack.id);
                  return (
                    <label
                      key={pack.id}
                      className="flex cursor-pointer items-center justify-between px-3.5 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...confirmedPackIds, pack.id]
                              : confirmedPackIds.filter((id) => id !== pack.id);
                            setConfirmedOverride(next);
                          }}
                          className="h-4 w-4 accent-[#1b7f4b]"
                        />
                        <DietaryDot type={pack.isVeg ? 'veg' : 'non-veg'} />
                        <span className="font-medium">{pack.mealName}</span>
                      </div>
                      <span className="tabular font-mono font-bold">×{pack.quantity}</span>
                    </label>
                  );
                })}
              </div>

              {!allPacksConfirmed ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label htmlFor="cap-shortfall" className="text-xs font-medium text-[#5d6070]">
                    Shortfall count
                    <input
                      id="cap-shortfall"
                      type="number"
                      min={1}
                      value={shortfallCount}
                      onChange={(e) => setShortfallCount(Number(e.target.value))}
                      className="mt-1 h-9 w-full rounded-[8px] border border-[#dcdcd8] bg-white px-3 text-sm text-[#282c3f] dark:border-[#343644] dark:bg-[#121214] dark:text-white"
                    />
                  </label>
                  <label htmlFor="cap-notes" className="text-xs font-medium text-[#5d6070]">
                    Shortfall notes (required)
                    <input
                      id="cap-notes"
                      value={shortfallNotes}
                      onChange={(e) => setShortfallNotes(e.target.value)}
                      placeholder="Describe missing or damaged packs"
                      className="mt-1 h-9 w-full rounded-[8px] border border-[#dcdcd8] bg-white px-3 text-sm text-[#282c3f] dark:border-[#343644] dark:bg-[#121214] dark:text-white"
                    />
                  </label>
                </div>
              ) : null}

              <Button
                className="mt-4 w-full"
                variant="primary"
                disabled={detail.event.eventStatus !== 'IN_TRANSIT'}
                loading={busy === 'receive'}
                onClick={() => void handleReceive()}
              >
                {detail.receivedAt || detail.event.eventStatus === 'RECEIVED' || detail.event.eventStatus === 'COMPLETED'
                  ? `Batch status: ${detail.event.eventStatus}`
                  : detail.event.eventStatus === 'ORDER_PLACED'
                    ? 'Waiting for IN_TRANSIT delivery (~15s)…'
                    : 'Mark batch received'}
              </Button>
            </section>

            <div className="panel grid grid-cols-3 divide-x divide-[#eaeae7] text-center dark:divide-[#2a2c38]">
              <div className="p-4">
                <div className="text-[11px] text-[#5d6070]">Locked</div>
                <div className="tabular mt-1 font-mono text-2xl font-bold">{detail.manifest.totalLocked}</div>
              </div>
              <div className="p-4">
                <div className="text-[11px] text-[#5d6070]">Collected</div>
                <div className="tabular mt-1 font-mono text-2xl font-bold text-[#1b7f4b]">
                  {detail.manifest.totalCollected}
                </div>
              </div>
              <div className="p-4">
                <div className="text-[11px] text-[#5d6070]">Remaining</div>
                <div className="tabular mt-1 font-mono text-2xl font-bold text-[#fc8019]">
                  {detail.manifest.totalRemaining}
                </div>
              </div>
            </div>

            {recon && recon.incidents.length > 0 ? (
              <div className="panel p-5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#c62828]">
                  <AlertTriangle className="h-3.5 w-3.5" /> Reconciliation incidents ({recon.incidents.length})
                </div>
                <ul className="mt-3 space-y-2 text-xs">
                  {recon.incidents.map((inc) => (
                    <li key={inc.code} className="rounded-[8px] bg-[#feeeee] p-2.5 text-[#8e1b1b] dark:bg-[#2d1313] dark:text-[#fca5a5]">
                      <div className="font-mono font-bold">{inc.code} (×{inc.count})</div>
                      <div className="mt-0.5">{inc.message}</div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <section className="panel space-y-5 p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">Scan student QR pass</h2>
              <Button size="sm" variant={cameraOn ? 'danger' : 'secondary'} onClick={() => setCameraOn((v) => !v)}>
                {cameraOn ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
                {cameraOn ? 'Stop camera' : 'Open camera'}
              </Button>
            </div>
            {cameraOn ? <div id="cp-qr-reader" className="overflow-hidden rounded-[10px] border border-[#282c3f]" /> : null}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void processScan(manualToken);
              }}
              className="flex gap-2"
            >
              <input
                id="qr-token-input"
                name="qrToken"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="Paste signed pickup payload (passId.eventId.sig)"
                aria-label="QR pickup token"
                className="h-10 flex-1 rounded-[10px] border border-[#dcdcd8] bg-white px-3 font-mono text-xs text-[#282c3f] dark:border-[#343644] dark:bg-[#121214] dark:text-white"
              />
              <Button type="submit" variant="primary" loading={busy === 'scan'}>
                <QrCode className="h-4 w-4" /> Verify
              </Button>
            </form>

            <Button
              size="sm"
              variant="secondary"
              onClick={() => void processScan('tampered-invalid-payload-000000.badsig')}
            >
              Test invalid HMAC signature
            </Button>

            {scanResult ? (
              <div
                role="alert"
                className={`flex items-start gap-2.5 rounded-[10px] p-4 text-sm font-medium ${
                  scanResult.ok
                    ? 'bg-[#eaf7f0] text-[#14532d] dark:bg-[#0f291c] dark:text-[#86efac]'
                    : 'bg-[#feeeee] text-[#8e1b1b] dark:bg-[#2d1313] dark:text-[#fca5a5]'
                }`}
              >
                {scanResult.ok ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0" />}
                <div>
                  <div className="font-mono text-[11px] font-bold uppercase">{scanResult.code}</div>
                  <div>{scanResult.message}</div>
                </div>
              </div>
            ) : null}

            {recon ? (
              <div className="space-y-3 border-t border-[#eaeae7] pt-4 dark:border-[#2a2c38]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold">Shift reconciliation</span>
                  <span className={recon.balanced ? 'font-semibold text-[#1b7f4b]' : 'font-semibold text-[#c62828]'}>
                    {recon.balanced ? 'Balanced' : 'Unbalanced'}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="rounded-[8px] bg-[#fafaf8] p-2 dark:bg-[#23252f]">
                    <div className="text-[10px] text-[#5d6070]">Received</div>
                    <div className="font-mono font-bold">{recon.received}</div>
                  </div>
                  <div className="rounded-[8px] bg-[#fafaf8] p-2 dark:bg-[#23252f]">
                    <div className="text-[10px] text-[#5d6070]">Locked</div>
                    <div className="font-mono font-bold">{recon.locked}</div>
                  </div>
                  <div className="rounded-[8px] bg-[#fafaf8] p-2 dark:bg-[#23252f]">
                    <div className="text-[10px] text-[#5d6070]">Collected</div>
                    <div className="font-mono font-bold text-[#1b7f4b]">{recon.collected}</div>
                  </div>
                  <div className="rounded-[8px] bg-[#fafaf8] p-2 dark:bg-[#23252f]">
                    <div className="text-[10px] text-[#5d6070]">Unclaimed</div>
                    <div className="font-mono font-bold text-[#fc8019]">{recon.unclaimed}</div>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="instamart"
                  disabled={!recon.canCloseShift}
                  loading={busy === 'close'}
                  onClick={() => void handleCloseShift()}
                >
                  {recon.closedAt ? 'Shift closed' : 'Close shift & complete event'}
                </Button>
              </div>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}
