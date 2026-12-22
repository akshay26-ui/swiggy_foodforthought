'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  LiveBatchUpdateSchema,
  LiveProgressUpdateSchema,
  PantryLowStockEventSchema,
  type LiveBatchUpdate,
  type LiveJoinEventAck,
  type LiveProgressUpdate,
  type PantryLowStockEvent,
} from '@campuspulse/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { apiRequest, getSocketBaseUrl } from '@/lib/api-client';
import { useAuth } from './AuthProvider';

export type LiveConnectionState = 'connecting' | 'connected' | 'offline';

export function useLiveProgress(options: {
  eventId?: string | null;
  shareToken?: string | null;
}): {
  progress: LiveProgressUpdate | undefined;
  batchUpdate: LiveBatchUpdate | null;
  connectionState: LiveConnectionState;
  isPollingFallback: boolean;
} {
  const { eventId, shareToken } = options;
  const { user, token } = useAuth();
  const queryClient = useQueryClient();
  const [connectionState, setConnectionState] = useState<LiveConnectionState>('offline');
  const [batchUpdate, setBatchUpdate] = useState<LiveBatchUpdate | null>(null);

  const canJoinByJwt = Boolean(
    token && user && (user.role === 'STUDENT' || user.role === 'ORGANISER'),
  );
  const usePublicEndpoint = !token && Boolean(shareToken);
  const pollingEnabled = Boolean(eventId || shareToken) && connectionState !== 'connected';

  const progressKeyScope = usePublicEndpoint ? 'public-event-progress' : 'event-progress';
  const progressKeyId = usePublicEndpoint ? (shareToken ?? '') : (eventId ?? '');
  const progressKey = useMemo(
    () => [progressKeyScope, progressKeyId] as const,
    [progressKeyScope, progressKeyId],
  );

  const progressQuery = useQuery({
    queryKey: progressKey,
    enabled: Boolean(usePublicEndpoint ? shareToken : token && eventId),
    refetchInterval: pollingEnabled ? 10_000 : false,
    queryFn: ({ signal }) => {
      if (usePublicEndpoint && shareToken) {
        return apiRequest(`/public/events/${encodeURIComponent(shareToken)}/progress`, {
          schema: LiveProgressUpdateSchema,
          token: null,
          signal,
        });
      }
      return apiRequest(`/events/${eventId}/progress`, {
        schema: LiveProgressUpdateSchema,
        signal,
      });
    },
  });

  const useShareAuth = !token || (!canJoinByJwt && Boolean(shareToken));
  const canConnectSocket = Boolean(eventId || shareToken) && (!useShareAuth || Boolean(shareToken));

  useEffect(() => {
    if (!canConnectSocket) return;

    const socket: Socket = io(`${getSocketBaseUrl()}/live`, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10_000,
      auth: useShareAuth ? { shareToken } : { token },
    });

    const handleConnect = () => {
      const joinPayload = canJoinByJwt && eventId ? { eventId } : shareToken ? { shareToken } : null;
      if (!joinPayload) {
        setConnectionState('offline');
        return;
      }
      socket.emit('event:join', joinPayload, (ack: LiveJoinEventAck) => {
        setConnectionState(ack.ok ? 'connected' : 'offline');
      });
    };

    const handleDisconnect = () => setConnectionState('offline');
    const handleConnectError = () => setConnectionState('offline');

    const handleProgress = (raw: unknown) => {
      const parsed = LiveProgressUpdateSchema.safeParse(raw);
      if (!parsed.success) return;
      if (eventId && parsed.data.eventId !== eventId) return;
      queryClient.setQueryData(progressKey, parsed.data);
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['public-events'] });
    };

    const handleBatch = (raw: unknown) => {
      const parsed = LiveBatchUpdateSchema.safeParse(raw);
      if (!parsed.success) return;
      if (eventId && parsed.data.eventId !== eventId) return;
      setBatchUpdate(parsed.data);
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['event-detail', parsed.data.eventId] });
      void queryClient.invalidateQueries({ queryKey: ['my-pass', parsed.data.eventId] });
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('progress:update', handleProgress);
    socket.on('batch:update', handleBatch);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('progress:update', handleProgress);
      socket.off('batch:update', handleBatch);
      if (eventId) socket.emit('event:leave', { eventId });
      socket.disconnect();
    };
  }, [canConnectSocket, useShareAuth, eventId, shareToken, token, canJoinByJwt, queryClient, progressKey]);

  const effectiveConnectionState: LiveConnectionState = canConnectSocket ? connectionState : 'offline';

  return {
    progress: progressQuery.data,
    batchUpdate,
    connectionState: effectiveConnectionState,
    isPollingFallback: effectiveConnectionState !== 'connected' && Boolean(eventId || shareToken),
  };
}

export function usePantryAlerts(
  onLowStock: (event: PantryLowStockEvent) => void,
): void {
  const { token } = useAuth();

  useEffect(() => {
    if (!token) return;

    const socket: Socket = io(`${getSocketBaseUrl()}/live`, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      auth: { token },
    });

    const handleLowStock = (raw: unknown) => {
      const parsed = PantryLowStockEventSchema.safeParse(raw);
      if (parsed.success) onLowStock(parsed.data);
    };

    socket.on('pantry:low-stock', handleLowStock);

    return () => {
      socket.off('pantry:low-stock', handleLowStock);
      socket.disconnect();
    };
  }, [token, onLowStock]);
}
