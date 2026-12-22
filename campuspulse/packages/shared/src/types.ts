import type { z } from 'zod';
import type {
  AnalyticsFunnelStageKeySchema,
  AnalyticsFunnelStageSchema,
  EventAnalyticsKpisSchema,
  EventAnalyticsResponseSchema,
  FinancialSeparationSchema,
  OnTimeHandoverStatusSchema,
} from './analytics.js';
import type {
  AuthResponseSchema,
  LoginRequestSchema,
  MeResponseSchema,
  PublicUserSchema,
  RegisterRequestSchema,
} from './auth.js';
import type {
  ApiErrorBodySchema,
  ApiErrorSchema,
  DbHealthResponseSchema,
  HealthResponseSchema,
  IdParamSchema,
  RescueChecklistSchema,
  SimulationMetaSchema,
  TierPriceSchema,
  VegNonVegSplitSchema,
} from './common.js';
import type {
  DemoFastForwardRequestSchema,
  DemoFastForwardResponseSchema,
  DemoResetClearedCountsSchema,
  DemoResetResponseSchema,
} from './demo.js';
import type {
  BatchStatusSchema,
  EventStatusSchema,
  MealSlotSchema,
  ParticipantStatusSchema,
  PaymentStatusSchema,
  PickupPassStatusSchema,
  QuoteStatusSchema,
  RescueEligibilityStatusSchema,
  SimulatedIntegrationSchema,
  UserRoleSchema,
} from './enums.js';
import type {
  AutoOrderCheckCodeSchema,
  AutoOrderTriggerResponseSchema,
  CreateEventRequestSchema,
  DeadlineCheckJobResultSchema,
  DeadlineEventActionSchema,
  DeadlineEventOutcomeSchema,
  EventBatchSummarySchema,
  EventConfigSchema,
  EventDetailResponseSchema,
  EventListResponseSchema,
  EventMenuResponseSchema,
  EventProgressResponseSchema,
  EventSummarySchema,
  LiveBatchUpdateSchema,
  LiveJoinEventAckSchema,
  LiveJoinEventRequestSchema,
  LiveProgressUpdateSchema,
  MealSlotItemSchema,
  MenuMealItemSchema,
  PublicEventResponseSchema,
  PublicEventSummarySchema,
  PublicEventsListResponseSchema,
  PublishEventResponseSchema,
  ShareTokenParamSchema,
  SimulatedDeliveryStatusSchema,
  TriggerBatchOrderResponseSchema,
  ValidationCheckResultSchema,
} from './events.js';
import type {
  CreatePantryItemRequestSchema,
  InstamartCheckoutRequestSchema,
  InstamartCheckoutResponseSchema,
  PantryBasketItemSchema,
  PantryConsumptionResponseSchema,
  PantryGroupResponseSchema,
  PantryGroupsListResponseSchema,
  PantryGroupSummarySchema,
  PantryItemActionResponseSchema,
  PantryItemSchema,
  PantryLowStockEventSchema,
  PantrySuggestionResponseSchema,
  ReconcileShelfStableSurplusRequestSchema,
  RecordPantryConsumptionRequestSchema,
  UpdatePantryItemRequestSchema,
} from './pantry.js';
import type {
  MealAllowanceBreakdownSchema,
  MyParticipantResponseSchema,
  ParticipantSchema,
  RegisterParticipantRequestSchema,
  RegisterParticipantResponseSchema,
  SelectMealRequestSchema,
  SelectMealResponseSchema,
} from './participants.js';
import type {
  DemoPaymentScenarioSchema,
  InitiatePaymentRequestSchema,
  PaymentCallbackRequestSchema,
  PaymentResponseSchema,
  PaymentSchema,
  SimulatePaymentRequestSchema,
  SimulatePaymentResponseSchema,
} from './payments.js';
import type {
  CaptainAssignedEventSchema,
  CaptainEventDetailResponseSchema,
  CaptainEventsListResponseSchema,
  CaptainManifestResponseSchema,
  CaptainReconciliationResponseSchema,
  CloseShiftResponseSchema,
  ManifestMealItemSchema,
  MarkBatchReceivedRequestSchema,
  MarkBatchReceivedResponseSchema,
  MyPassQuerySchema,
  MyPassResponseSchema,
  PickupPassSchema,
  PickupRecordSchema,
  ReconciliationIncidentSchema,
  RegeneratePassRequestSchema,
  ScanPickupRequestSchema,
  ScanPickupResponseSchema,
  SealedPackItemSchema,
} from './pickup.js';
import type {
  ApproveQuoteRequestSchema,
  ApproveQuoteResponseSchema,
  CounterOfferHistorySchema,
  GetQuotesResponseSchema,
  NegotiateQuotesRequestSchema,
  NegotiateQuotesResponseSchema,
  QuoteMealsResponseSchema,
  QuoteRecommendationSchema,
  RecommendationResponseSchema,
  RecommendationResultSchema,
  RestaurantQuoteSchema,
  ScoredQuoteSchema,
  ScoreDimensionsSchema,
  VendorBidDetailsSchema,
} from './quotes.js';
import type {
  DisposeRescueItemRequestSchema,
  EvaluateRescueChecklistRequestSchema,
  GenerateRescueItemsResponseSchema,
  RescueActionResponseSchema,
  RescueItemSchema,
  RescueItemsListResponseSchema,
} from './rescue-rack.js';
import type {
  NegotiateEventResponseSchema,
  RfqPayloadSchema,
  RfqRecordSchema,
  RfqResponseSchema,
} from './rfq.js';
import type {
  SimulatedAdapterResponseFieldsSchema,
  SimulatedProviderSchema,
} from './simulation.js';

// Enums
export type UserRole = z.infer<typeof UserRoleSchema>;
export type EventStatus = z.infer<typeof EventStatusSchema>;
export type MealSlot = z.infer<typeof MealSlotSchema>;
export type QuoteStatus = z.infer<typeof QuoteStatusSchema>;
export type ParticipantStatus = z.infer<typeof ParticipantStatusSchema>;
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;
export type BatchStatus = z.infer<typeof BatchStatusSchema>;
export type PickupPassStatus = z.infer<typeof PickupPassStatusSchema>;
export type RescueEligibilityStatus = z.infer<
  typeof RescueEligibilityStatusSchema
>;
export type SimulatedIntegration = z.infer<typeof SimulatedIntegrationSchema>;

// Analytics
export type AnalyticsFunnelStageKey = z.infer<
  typeof AnalyticsFunnelStageKeySchema
>;
export type AnalyticsFunnelStage = z.infer<typeof AnalyticsFunnelStageSchema>;
export type OnTimeHandoverStatus = z.infer<typeof OnTimeHandoverStatusSchema>;
export type EventAnalyticsKpis = z.infer<typeof EventAnalyticsKpisSchema>;
export type FinancialSeparation = z.infer<typeof FinancialSeparationSchema>;
export type EventAnalyticsResponse = z.infer<
  typeof EventAnalyticsResponseSchema
>;

// Auth
export type PublicUser = z.infer<typeof PublicUserSchema>;
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;
export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type AuthResponse = z.infer<typeof AuthResponseSchema>;
export type MeResponse = z.infer<typeof MeResponseSchema>;

// Common
export type IdParam = z.infer<typeof IdParamSchema>;
export type SimulationMeta = z.infer<typeof SimulationMetaSchema>;
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
export type DbHealthResponse = z.infer<typeof DbHealthResponseSchema>;
export type ApiErrorBody = z.infer<typeof ApiErrorBodySchema>;
export type ApiError = z.infer<typeof ApiErrorSchema>;
export type VegNonVegSplit = z.infer<typeof VegNonVegSplitSchema>;
export type TierPrice = z.infer<typeof TierPriceSchema>;
export type RescueChecklist = z.infer<typeof RescueChecklistSchema>;

// Events
export type ShareTokenParam = z.infer<typeof ShareTokenParamSchema>;
export type EventConfig = z.infer<typeof EventConfigSchema>;
export type MealSlotItem = z.infer<typeof MealSlotItemSchema>;
export type CreateEventRequest = z.infer<typeof CreateEventRequestSchema>;
export type EventSummary = z.infer<typeof EventSummarySchema>;
export type EventDetailResponse = z.infer<typeof EventDetailResponseSchema>;
export type EventListResponse = z.infer<typeof EventListResponseSchema>;
export type PublishEventResponse = z.infer<typeof PublishEventResponseSchema>;
export type PublicEventResponse = z.infer<typeof PublicEventResponseSchema>;
export type PublicEventSummary = z.infer<typeof PublicEventSummarySchema>;
export type PublicEventsListResponse = z.infer<
  typeof PublicEventsListResponseSchema
>;
export type MenuMealItem = z.infer<typeof MenuMealItemSchema>;
export type EventMenuResponse = z.infer<typeof EventMenuResponseSchema>;
export type EventProgressResponse = z.infer<typeof EventProgressResponseSchema>;
export type EventBatchSummary = z.infer<typeof EventBatchSummarySchema>;
export type TriggerBatchOrderResponse = z.infer<
  typeof TriggerBatchOrderResponseSchema
>;
export type AutoOrderCheckCode = z.infer<typeof AutoOrderCheckCodeSchema>;
export type ValidationCheckResult = z.infer<typeof ValidationCheckResultSchema>;
export type AutoOrderTriggerResponse = z.infer<
  typeof AutoOrderTriggerResponseSchema
>;
export type SimulatedDeliveryStatus = z.infer<
  typeof SimulatedDeliveryStatusSchema
>;
export type LiveBatchUpdate = z.infer<typeof LiveBatchUpdateSchema>;
export type DeadlineEventAction = z.infer<typeof DeadlineEventActionSchema>;
export type DeadlineEventOutcome = z.infer<typeof DeadlineEventOutcomeSchema>;
export type DeadlineCheckJobResult = z.infer<
  typeof DeadlineCheckJobResultSchema
>;
export type LiveProgressUpdate = z.infer<typeof LiveProgressUpdateSchema>;
export type LiveJoinEventRequest = z.infer<typeof LiveJoinEventRequestSchema>;
export type LiveJoinEventAck = z.infer<typeof LiveJoinEventAckSchema>;

// Quotes
export type CounterOfferHistory = z.infer<typeof CounterOfferHistorySchema>;
export type VendorBidDetails = z.infer<typeof VendorBidDetailsSchema>;
export type NegotiateQuotesRequest = z.infer<
  typeof NegotiateQuotesRequestSchema
>;
export type RestaurantQuote = z.infer<typeof RestaurantQuoteSchema>;
export type QuoteRecommendation = z.infer<typeof QuoteRecommendationSchema>;
export type NegotiateQuotesResponse = z.infer<
  typeof NegotiateQuotesResponseSchema
>;
export type GetQuotesResponse = z.infer<typeof GetQuotesResponseSchema>;
export type ApproveQuoteRequest = z.infer<typeof ApproveQuoteRequestSchema>;
export type ApproveQuoteResponse = z.infer<typeof ApproveQuoteResponseSchema>;
export type QuoteMealsResponse = z.infer<typeof QuoteMealsResponseSchema>;
export type ScoreDimensions = z.infer<typeof ScoreDimensionsSchema>;
export type ScoredQuote = z.infer<typeof ScoredQuoteSchema>;
export type RecommendationResult = z.infer<typeof RecommendationResultSchema>;
export type RecommendationResponse = z.infer<
  typeof RecommendationResponseSchema
>;

// Simulation
export type SimulatedProvider = z.infer<typeof SimulatedProviderSchema>;
export type SimulatedAdapterResponseFields = z.infer<
  typeof SimulatedAdapterResponseFieldsSchema
>;
export type DemoResetClearedCounts = z.infer<
  typeof DemoResetClearedCountsSchema
>;
export type DemoResetResponse = z.infer<typeof DemoResetResponseSchema>;
export type DemoFastForwardRequest = z.infer<
  typeof DemoFastForwardRequestSchema
>;
export type DemoFastForwardResponse = z.infer<
  typeof DemoFastForwardResponseSchema
>;

// RFQ / PulseAI
export type RfqPayload = z.infer<typeof RfqPayloadSchema>;
export type RfqRecord = z.infer<typeof RfqRecordSchema>;
export type RfqResponse = z.infer<typeof RfqResponseSchema>;
export type NegotiateEventResponse = z.infer<
  typeof NegotiateEventResponseSchema
>;

// Participants
export type RegisterParticipantRequest = z.infer<
  typeof RegisterParticipantRequestSchema
>;
export type SelectMealRequest = z.infer<typeof SelectMealRequestSchema>;
export type Participant = z.infer<typeof ParticipantSchema>;
export type RegisterParticipantResponse = z.infer<
  typeof RegisterParticipantResponseSchema
>;
export type MealAllowanceBreakdown = z.infer<
  typeof MealAllowanceBreakdownSchema
>;
export type SelectMealResponse = z.infer<typeof SelectMealResponseSchema>;
export type MyParticipantResponse = z.infer<typeof MyParticipantResponseSchema>;

// Payments
export type DemoPaymentScenario = z.infer<typeof DemoPaymentScenarioSchema>;
export type InitiatePaymentRequest = z.infer<
  typeof InitiatePaymentRequestSchema
>;
export type PaymentCallbackRequest = z.infer<
  typeof PaymentCallbackRequestSchema
>;
export type PaymentResponse = z.infer<typeof PaymentResponseSchema>;
export type SimulatePaymentRequest = z.infer<
  typeof SimulatePaymentRequestSchema
>;
export type Payment = z.infer<typeof PaymentSchema>;
export type SimulatePaymentResponse = z.infer<
  typeof SimulatePaymentResponseSchema
>;

// Pickup
export type ManifestMealItem = z.infer<typeof ManifestMealItemSchema>;
export type CaptainManifestResponse = z.infer<
  typeof CaptainManifestResponseSchema
>;
export type ScanPickupRequest = z.infer<typeof ScanPickupRequestSchema>;
export type PickupPass = z.infer<typeof PickupPassSchema>;
export type PickupRecord = z.infer<typeof PickupRecordSchema>;
export type ScanPickupResponse = z.infer<typeof ScanPickupResponseSchema>;

// Rescue Rack
export type RescueItem = z.infer<typeof RescueItemSchema>;
export type RescueItemsListResponse = z.infer<
  typeof RescueItemsListResponseSchema
>;
export type GenerateRescueItemsResponse = z.infer<
  typeof GenerateRescueItemsResponseSchema
>;
export type EvaluateRescueChecklistRequest = z.infer<
  typeof EvaluateRescueChecklistRequestSchema
>;
export type DisposeRescueItemRequest = z.infer<
  typeof DisposeRescueItemRequestSchema
>;
export type RescueActionResponse = z.infer<typeof RescueActionResponseSchema>;

// Pantry
export type PantryItem = z.infer<typeof PantryItemSchema>;
export type PantryGroupResponse = z.infer<typeof PantryGroupResponseSchema>;
export type CreatePantryItemRequest = z.infer<
  typeof CreatePantryItemRequestSchema
>;
export type UpdatePantryItemRequest = z.infer<
  typeof UpdatePantryItemRequestSchema
>;
export type RecordPantryConsumptionRequest = z.infer<
  typeof RecordPantryConsumptionRequestSchema
>;
export type PantryLowStockEvent = z.infer<typeof PantryLowStockEventSchema>;
export type PantryItemActionResponse = z.infer<
  typeof PantryItemActionResponseSchema
>;
export type PantryConsumptionResponse = z.infer<
  typeof PantryConsumptionResponseSchema
>;
export type PantryGroupSummary = z.infer<typeof PantryGroupSummarySchema>;
export type PantryGroupsListResponse = z.infer<
  typeof PantryGroupsListResponseSchema
>;
export type PantryBasketItem = z.infer<typeof PantryBasketItemSchema>;
export type PantrySuggestionResponse = z.infer<
  typeof PantrySuggestionResponseSchema
>;
export type InstamartCheckoutRequest = z.infer<
  typeof InstamartCheckoutRequestSchema
>;
export type InstamartCheckoutResponse = z.infer<
  typeof InstamartCheckoutResponseSchema
>;
export type ReconcileShelfStableSurplusRequest = z.infer<
  typeof ReconcileShelfStableSurplusRequestSchema
>;
export type MyPassQuery = z.infer<typeof MyPassQuerySchema>;
export type RegeneratePassRequest = z.infer<typeof RegeneratePassRequestSchema>;
export type MyPassResponse = z.infer<typeof MyPassResponseSchema>;
export type CaptainAssignedEvent = z.infer<typeof CaptainAssignedEventSchema>;
export type CaptainEventsListResponse = z.infer<
  typeof CaptainEventsListResponseSchema
>;
export type SealedPackItem = z.infer<typeof SealedPackItemSchema>;
export type CaptainEventDetailResponse = z.infer<
  typeof CaptainEventDetailResponseSchema
>;
export type MarkBatchReceivedRequest = z.infer<
  typeof MarkBatchReceivedRequestSchema
>;
export type MarkBatchReceivedResponse = z.infer<
  typeof MarkBatchReceivedResponseSchema
>;
export type ReconciliationIncident = z.infer<
  typeof ReconciliationIncidentSchema
>;
export type CaptainReconciliationResponse = z.infer<
  typeof CaptainReconciliationResponseSchema
>;
export type CloseShiftResponse = z.infer<typeof CloseShiftResponseSchema>;
