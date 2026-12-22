export const queryKeys = {
  me: ['auth', 'me'] as const,
  events: ['events'] as const,
  eventDetail: (id: string) => ['events', 'detail', id] as const,
  eventAnalytics: (id: string) => ['events', 'analytics', id] as const,
  eventProgress: (id: string) => ['events', 'progress', id] as const,
  publicEvent: (shareToken: string) =>
    ['events', 'public', shareToken] as const,
  publicEventProgress: (shareToken: string) =>
    ['events', 'public', shareToken, 'progress'] as const,
  eventQuotes: (eventId: string) => ['events', 'quotes', eventId] as const,
  eventRecommendation: (eventId: string) =>
    ['events', 'recommendation', eventId] as const,
  quoteMeals: (eventId: string, quoteId: string) =>
    ['events', 'quotes', eventId, quoteId, 'meals'] as const,
  eventMenu: (eventId: string) => ['events', 'menu', eventId] as const,
  myParticipant: (eventId: string) =>
    ['events', 'my-participant', eventId] as const,
  myPass: (eventId: string) => ['passes', 'me', eventId] as const,
  captainEvents: ['captain', 'events'] as const,
  captainEventDetail: (eventId: string) =>
    ['captain', 'events', eventId] as const,
  captainReconciliation: (eventId: string) =>
    ['captain', 'events', eventId, 'reconciliation'] as const,
  rescueItems: ['rescue-rack', 'items'] as const,
  pantryGroups: ['pantry', 'groups'] as const,
  pantryGroup: (groupId: string) => ['pantry', 'group', groupId] as const,
  pantrySuggestions: (groupId: string) =>
    ['pantry', 'suggestions', groupId] as const,
  payment: (paymentId: string) => ['payments', paymentId] as const,
};
