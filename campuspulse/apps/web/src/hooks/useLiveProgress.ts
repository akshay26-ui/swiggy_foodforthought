import {
  LiveProgressUpdateSchema,
  type LiveJoinEventAck,
  type LiveProgressUpdate,
} from '@campuspulse/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { getApiBaseUrl } from '../lib/api-client';
import { getStoredToken } from '../lib/auth-storage';
import { queryKeys } from '../lib/query-keys';
import {
  useEventProgressQuery,
  usePublicEventProgressQuery,
} from './useApiQueries';
import { useAuth } from './useAuth';

export type LiveConnectionState = 'connecting' | 'connected' | 'reconnecting';

export interface UseLiveProgressOptions {
  eventId: string;
  shareToken?: string | null;
}

export interface UseLiveProgressResult {
  progress: LiveProgressUpdate | undefined;
  isLoading: boolean;
  isError: boolean;
  connectionState: LiveConnectionState;
  isPollingFallback: boolean;
  pulseCount: number;
}

export function useLiveProgress(
  options: UseLiveProgressOptions,
): UseLiveProgressResult {
  const { eventId, shareToken } = options;
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [connectionState, setConnectionState] =
    useState<LiveConnectionState>('connecting');
  const [pulseCount, setPulseCount] = useState<number>(0);

  const usePublicEndpoint = !isAuthenticated && Boolean(shareToken);
  const pollingEnabled = connectionState !== 'connected';

  const privateQuery = useEventProgressQuery(
    usePublicEndpoint ? undefined : eventId,
    pollingEnabled,
  );
  const publicQuery = usePublicEventProgressQuery(
    usePublicEndpoint ? (shareToken ?? undefined) : undefined,
    pollingEnabled,
  );

  const activeQuery = usePublicEndpoint ? publicQuery : privateQuery;
  const progressQueryKey = usePublicEndpoint
    ? queryKeys.publicEventProgress(shareToken ?? '')
    : queryKeys.eventProgress(eventId);

  useEffect(() => {
    const token = isAuthenticated ? getStoredToken() : null;
    if (!token && !shareToken) {
      return;
    }

    const baseUrl = getApiBaseUrl();
    const socket: Socket = io(`${baseUrl}/live`, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10_000,
      auth: token ? { token } : { shareToken },
    });

    const handleConnect = () => {
      setConnectionState('connected');
      socket.emit(
        'event:join',
        token ? { eventId } : { shareToken },
        (ack: LiveJoinEventAck) => {
          if (!ack.ok) {
            setConnectionState('reconnecting');
          }
        },
      );
    };

    const handleDisconnect = () => {
      setConnectionState('reconnecting');
    };

    const handleConnectError = () => {
      setConnectionState('reconnecting');
    };

    const handleProgressUpdate = (rawPayload: unknown) => {
      const parsed = LiveProgressUpdateSchema.safeParse(rawPayload);
      if (!parsed.success || parsed.data.eventId !== eventId) {
        return;
      }
      const prev =
        queryClient.getQueryData<LiveProgressUpdate>(progressQueryKey);
      queryClient.setQueryData(progressQueryKey, parsed.data);
      if (prev && prev.locked !== parsed.data.locked) {
        setPulseCount((c) => c + 1);
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('progress:update', handleProgressUpdate);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('progress:update', handleProgressUpdate);
      socket.emit('event:leave', { eventId });
      socket.disconnect();
    };
  }, [eventId, isAuthenticated, progressQueryKey, queryClient, shareToken]);

  return {
    progress: activeQuery.data,
    isLoading: activeQuery.isLoading,
    isError: activeQuery.isError,
    connectionState,
    isPollingFallback: connectionState === 'reconnecting',
    pulseCount,
  };
}
