import { createSupabaseAdminClient } from './supabase/admin';

// ============================================================================
// Offers + payment methods (admin-managed; service-role reads)
// ============================================================================

export type BillingPeriod = 'one_time' | 'monthly' | 'yearly';

export interface Offer {
  id: string;
  title: string;
  description: string | null;
  price_cents: number;
  currency: string;
  billing_period: BillingPeriod;
  features: string[];
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export type PaymentMethodKind = 'paypal' | 'bank' | 'card' | 'crypto' | 'other';

export interface PaymentMethod {
  id: string;
  kind: PaymentMethodKind;
  label: string;
  instructions: string | null;
  details: Record<string, unknown>;
  payment_url: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export async function getActiveOffers(): Promise<Offer[]> {
  const admin = createSupabaseAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from('offers')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });
  return (data ?? []) as Offer[];
}

export async function getActivePaymentMethods(): Promise<PaymentMethod[]> {
  const admin = createSupabaseAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from('payment_methods')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });
  return (data ?? []) as PaymentMethod[];
}

/** Human-readable price, e.g. "$9.99", "Free". */
export function formatPrice(cents: number, currency: string): string {
  if (cents === 0) return 'Free';
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency.toUpperCase()}`;
  }
}

export function billingPeriodSuffix(p: BillingPeriod): string {
  return p === 'monthly' ? '/mo' : p === 'yearly' ? '/yr' : '';
}
