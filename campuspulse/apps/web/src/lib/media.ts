export interface DisplayTier {
  label: string;
  minParticipants: number;
  pricePerMeal: number;
}

export const DEFAULT_TIERS: DisplayTier[] = [
  { label: 'Base', minParticipants: 1, pricePerMeal: 160 },
  { label: '50+', minParticipants: 50, pricePerMeal: 150 },
  { label: '100+', minParticipants: 100, pricePerMeal: 140 },
  { label: '150+', minParticipants: 150, pricePerMeal: 125 },
];

export function resolveMealImage(name: string, isVeg: boolean): string {
  const lower = name.toLowerCase();
  if (lower.includes('dosa') || lower.includes('idli') || lower.includes('uttapam') || lower.includes('sambar')) {
    return '/images/meal-dosa.jpg';
  }
  if (lower.includes('biryani') || lower.includes('pulao') || lower.includes('fried rice') || lower.includes('rice')) {
    return '/images/meal-biryani.jpg';
  }
  if (lower.includes('jain') || lower.includes('bisi') || lower.includes('dal') || lower.includes('wrap') || lower.includes('noodle')) {
    return '/images/meal-jain.jpg';
  }
  if (!isVeg) {
    return '/images/meal-biryani.jpg';
  }
  return '/images/meal-thali.jpg';
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatEventDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function getIdempotencyKey(prefix = 'cp-pay'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`.slice(0, 120);
}
