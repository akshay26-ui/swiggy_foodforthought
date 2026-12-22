import {
  ApproveQuoteResponseSchema,
  AuthResponseSchema,
  CaptainEventDetailResponseSchema,
  CaptainEventsListResponseSchema,
  CaptainReconciliationResponseSchema,
  CloseShiftResponseSchema,
  EventAnalyticsResponseSchema,
  EventDetailResponseSchema,
  EventListResponseSchema,
  EventMenuResponseSchema,
  GetQuotesResponseSchema,
  InstamartCheckoutResponseSchema,
  LiveProgressUpdateSchema,
  MarkBatchReceivedResponseSchema,
  MyParticipantResponseSchema,
  MyPassResponseSchema,
  NegotiateEventResponseSchema,
  PantryGroupResponseSchema,
  PantryGroupsListResponseSchema,
  PantryItemActionResponseSchema,
  PantrySuggestionResponseSchema,
  PaymentResponseSchema,
  PublicEventResponseSchema,
  PublishEventResponseSchema,
  QuoteMealsResponseSchema,
  RecommendationResponseSchema,
  RescueActionResponseSchema,
  RescueItemsListResponseSchema,
  ScanPickupResponseSchema,
  SelectMealResponseSchema,
  type ApproveQuoteRequest,
  type CreateEventRequest,
  type DemoPaymentScenario,
  type DisposeRescueItemRequest,
  type EvaluateRescueChecklistRequest,
  type InitiatePaymentRequest,
  type InstamartCheckoutRequest,
  type LoginRequest,
  type MarkBatchReceivedRequest,
  type PaymentCallbackRequest,
  type ReconcileShelfStableSurplusRequest,
  type RegisterRequest,
  type ScanPickupRequest,
  type SelectMealRequest,
} from '@campuspulse/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../lib/api-client';
import { queryKeys } from '../lib/query-keys';
import { useAuth } from './useAuth';

export function useLoginMutation() {
  const { setSession } = useAuth();

  return useMutation({
    mutationFn: (payload: LoginRequest) =>
      apiRequest('/auth/login', {
        method: 'POST',
        body: payload,
        schema: AuthResponseSchema,
        token: null,
      }),
    onSuccess: (data) => {
      setSession(data);
    },
  });
}

export function useRegisterMutation() {
  const { setSession } = useAuth();

  return useMutation({
    mutationFn: (payload: RegisterRequest) =>
      apiRequest('/auth/register', {
        method: 'POST',
        body: payload,
        schema: AuthResponseSchema,
        token: null,
      }),
    onSuccess: (data) => {
      setSession(data);
    },
  });
}

export function useEventsQuery() {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.events,
    queryFn: ({ signal }) =>
      apiRequest('/events', {
        schema: EventListResponseSchema,
        signal,
      }),
    enabled: isAuthenticated,
  });
}

export function useEventQuery(id: string | undefined) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.eventDetail(id ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${id}`, {
        schema: EventDetailResponseSchema,
        signal,
      }),
    enabled: isAuthenticated && Boolean(id),
  });
}

export function useEventAnalyticsQuery(id: string | undefined) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.eventAnalytics(id ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${id}/analytics`, {
        schema: EventAnalyticsResponseSchema,
        signal,
      }),
    enabled: isAuthenticated && Boolean(id),
  });
}

export function useEventProgressQuery(
  eventId: string | undefined,
  pollingEnabled: boolean,
) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.eventProgress(eventId ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${eventId}/progress`, {
        schema: LiveProgressUpdateSchema,
        signal,
      }),
    enabled: isAuthenticated && Boolean(eventId),
    refetchInterval: pollingEnabled ? 10_000 : false,
  });
}

export function usePublicEventProgressQuery(
  shareToken: string | undefined,
  pollingEnabled: boolean,
) {
  return useQuery({
    queryKey: queryKeys.publicEventProgress(shareToken ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/public/events/${shareToken}/progress`, {
        schema: LiveProgressUpdateSchema,
        token: null,
        signal,
      }),
    enabled: Boolean(shareToken),
    refetchInterval: pollingEnabled ? 10_000 : false,
  });
}

export function usePublicEventQuery(shareToken: string | undefined) {
  return useQuery({
    queryKey: queryKeys.publicEvent(shareToken ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/public/events/${shareToken}`, {
        schema: PublicEventResponseSchema,
        token: null,
        signal,
      }),
    enabled: Boolean(shareToken),
  });
}

export function useCreateEventMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateEventRequest) =>
      apiRequest('/events', {
        method: 'POST',
        body: payload,
        schema: EventDetailResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.events });
    },
  });
}

export function usePublishEventMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (eventId: string) =>
      apiRequest(`/events/${eventId}/publish`, {
        method: 'POST',
        schema: PublishEventResponseSchema,
      }),
    onSuccess: (_data, eventId) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.events });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.eventDetail(eventId),
      });
    },
  });
}

export function useEventQuotesQuery(eventId: string | undefined) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.eventQuotes(eventId ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${eventId}/quotes`, {
        schema: GetQuotesResponseSchema,
        signal,
      }),
    enabled: isAuthenticated && Boolean(eventId),
  });
}

export function useEventRecommendationQuery(
  eventId: string | undefined,
  enabled: boolean,
) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.eventRecommendation(eventId ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${eventId}/recommendation`, {
        schema: RecommendationResponseSchema,
        signal,
      }),
    enabled: isAuthenticated && Boolean(eventId) && enabled,
    retry: false,
  });
}

export function useQuoteMealsQuery(
  eventId: string | undefined,
  quoteId: string | null,
) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.quoteMeals(eventId ?? '', quoteId ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${eventId}/quotes/${quoteId}/meals`, {
        schema: QuoteMealsResponseSchema,
        signal,
      }),
    enabled: isAuthenticated && Boolean(eventId) && Boolean(quoteId),
  });
}

export function useEventMenuQuery(eventId: string | undefined) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.eventMenu(eventId ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${eventId}/menu`, {
        schema: EventMenuResponseSchema,
        signal,
      }),
    enabled: isAuthenticated && Boolean(eventId),
  });
}

export function useNegotiateEventMutation(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      apiRequest(`/events/${eventId}/negotiate`, {
        method: 'POST',
        schema: NegotiateEventResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.events });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.eventDetail(eventId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.eventQuotes(eventId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.eventRecommendation(eventId),
      });
    },
  });
}

export function useApproveQuoteMutation(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ApproveQuoteRequest) =>
      apiRequest(`/events/${eventId}/approve-quote`, {
        method: 'POST',
        body: payload,
        schema: ApproveQuoteResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.events });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.eventDetail(eventId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.eventQuotes(eventId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.eventMenu(eventId),
      });
    },
  });
}

export function useMyParticipantQuery(eventId: string | undefined) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.myParticipant(eventId ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${eventId}/my-participant`, {
        schema: MyParticipantResponseSchema,
        signal,
      }),
    enabled: isAuthenticated && Boolean(eventId),
  });
}

export function useMyPassQuery(eventId: string | undefined, enabled: boolean) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.myPass(eventId ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/passes/me?eventId=${encodeURIComponent(eventId ?? '')}`, {
        schema: MyPassResponseSchema,
        signal,
      }),
    enabled: isAuthenticated && Boolean(eventId) && enabled,
    retry: false,
  });
}

export function useRegeneratePassMutation(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      apiRequest('/passes/regenerate', {
        method: 'POST',
        body: { eventId },
        schema: MyPassResponseSchema,
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.myPass(eventId), data);
    },
  });
}

export function useSelectMealMutation(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: {
      participantOrEventId: string;
      body: SelectMealRequest;
    }) =>
      apiRequest(`/participants/${payload.participantOrEventId}/select-meal`, {
        method: 'POST',
        body: payload.body,
        schema: SelectMealResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.myParticipant(eventId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.eventDetail(eventId),
      });
    },
  });
}

export function useInitiatePaymentMutation() {
  return useMutation({
    mutationFn: (payload: {
      body: InitiatePaymentRequest;
      idempotencyKey: string;
      scenario: DemoPaymentScenario;
    }) =>
      apiRequest('/payments/initiate', {
        method: 'POST',
        body: payload.body,
        headers: {
          'Idempotency-Key': payload.idempotencyKey,
          'X-Demo-Scenario': payload.scenario,
        },
        schema: PaymentResponseSchema,
      }),
  });
}

export function usePaymentCallbackMutation(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: PaymentCallbackRequest) =>
      apiRequest('/payments/simulate-callback', {
        method: 'POST',
        body,
        schema: PaymentResponseSchema,
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.payment(data.payment.id), data);
      if (data.payment.status === 'SUCCESS') {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.myParticipant(eventId),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.eventDetail(eventId),
        });
        void queryClient.invalidateQueries({ queryKey: queryKeys.events });
      }
    },
  });
}

export function useCaptainEventsQuery() {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.captainEvents,
    queryFn: ({ signal }) =>
      apiRequest('/captain/events', {
        schema: CaptainEventsListResponseSchema,
        signal,
      }),
    enabled: isAuthenticated,
  });
}

export function useCaptainEventDetailQuery(eventId: string | undefined) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.captainEventDetail(eventId ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/captain/events/${eventId}`, {
        schema: CaptainEventDetailResponseSchema,
        signal,
      }),
    enabled: isAuthenticated && Boolean(eventId),
  });
}

export function useCaptainReconciliationQuery(eventId: string | undefined) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.captainReconciliation(eventId ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/captain/events/${eventId}/reconciliation`, {
        schema: CaptainReconciliationResponseSchema,
        signal,
      }),
    enabled: isAuthenticated && Boolean(eventId),
  });
}

export function useCloseShiftMutation(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      apiRequest(`/captain/events/${eventId}/close-shift`, {
        method: 'POST',
        schema: CloseShiftResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.captainEvents });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.captainEventDetail(eventId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.captainReconciliation(eventId),
      });
    },
  });
}

export function useMarkBatchReceivedMutation(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: MarkBatchReceivedRequest) =>
      apiRequest(`/captain/events/${eventId}/receive`, {
        method: 'POST',
        body,
        schema: MarkBatchReceivedResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.captainEvents });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.captainEventDetail(eventId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.captainReconciliation(eventId),
      });
    },
  });
}

export function useScanPickupMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: ScanPickupRequest) =>
      apiRequest('/pickup/scan', {
        method: 'POST',
        body,
        schema: ScanPickupResponseSchema,
      }),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.captainEvents });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.captainEventDetail(variables.eventId),
      });
    },
  });
}

export function useRescueItemsQuery() {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.rescueItems,
    queryFn: ({ signal }) =>
      apiRequest('/rescue-rack/items', {
        schema: RescueItemsListResponseSchema,
        signal,
      }),
    enabled: isAuthenticated,
  });
}

export function useEvaluateRescueChecklistMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: {
      itemId: string;
      body: EvaluateRescueChecklistRequest;
    }) =>
      apiRequest(`/rescue-rack/items/${payload.itemId}/checklist`, {
        method: 'POST',
        body: payload.body,
        schema: RescueActionResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.rescueItems });
    },
  });
}

export function useClaimRescueItemMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (itemId: string) =>
      apiRequest(`/rescue-rack/items/${itemId}/claim`, {
        method: 'POST',
        schema: RescueActionResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.rescueItems });
    },
  });
}

export function useDisposeRescueItemMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: { itemId: string; body: DisposeRescueItemRequest }) =>
      apiRequest(`/rescue-rack/items/${payload.itemId}/dispose`, {
        method: 'POST',
        body: payload.body,
        schema: RescueActionResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.rescueItems });
    },
  });
}

export function usePantryGroupsQuery() {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.pantryGroups,
    queryFn: ({ signal }) =>
      apiRequest('/pantry/groups', {
        schema: PantryGroupsListResponseSchema,
        signal,
      }),
    enabled: isAuthenticated,
  });
}

export function usePantryGroupQuery(groupId: string | undefined) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.pantryGroup(groupId ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/pantry/${groupId}`, {
        schema: PantryGroupResponseSchema,
        signal,
      }),
    enabled: isAuthenticated && Boolean(groupId),
  });
}

export function usePantrySuggestionsQuery(groupId: string | undefined) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.pantrySuggestions(groupId ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/pantry/${groupId}/suggestions`, {
        schema: PantrySuggestionResponseSchema,
        signal,
      }),
    enabled: isAuthenticated && Boolean(groupId),
  });
}

export function useInstamartCheckoutMutation(groupId: string) {
  return useMutation({
    mutationFn: (body: InstamartCheckoutRequest) =>
      apiRequest(`/pantry/${groupId}/instamart-checkout`, {
        method: 'POST',
        body,
        schema: InstamartCheckoutResponseSchema,
      }),
  });
}

export function useReconcileSurplusMutation(groupId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: ReconcileShelfStableSurplusRequest) =>
      apiRequest(`/pantry/${groupId}/reconcile-surplus`, {
        method: 'POST',
        body,
        schema: PantryItemActionResponseSchema,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.pantryGroup(groupId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.pantrySuggestions(groupId),
      });
    },
  });
}

export function usePaymentStatusQuery(
  paymentId: string | null,
  pollingEnabled: boolean,
) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: queryKeys.payment(paymentId ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/payments/${paymentId}`, {
        schema: PaymentResponseSchema,
        signal,
      }),
    enabled: isAuthenticated && Boolean(paymentId),
    refetchInterval: (query) => {
      if (!pollingEnabled) return false;
      const status = query.state.data?.payment.status;
      if (status === 'SUCCESS' || status === 'FAILED') return false;
      return 1000;
    },
  });
}
