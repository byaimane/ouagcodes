// ============================================================================
// PayPal "Buy Now" checkout URLs (no API credentials needed).
//   Sends the buyer straight to PayPal's checkout for an exact amount.
//   NOTE: this collects money; it does not verify payment back to the app.
// ============================================================================

export interface PaypalBuyNowOptions {
  /** Seller PayPal email / business. */
  business: string;
  amountCents: number;
  currency: string;
  itemName: string;
  itemNumber?: string;
  /** Optional: pre-made PayPal hosted button id (overrides amount). */
  hostedButtonId?: string;
  /** Sandbox for testing. */
  sandbox?: boolean;
  returnUrl?: string;
  cancelUrl?: string;
  /** PayPal IPN listener (optional; no verification implemented here). */
  notifyUrl?: string;
}

export function paypalBuyNowUrl(opts: PaypalBuyNowOptions): string {
  const base = opts.sandbox ? 'https://www.sandbox.paypal.com' : 'https://www.paypal.com';
  const params = new URLSearchParams();

  if (opts.hostedButtonId) {
    params.set('cmd', '_s-xclick');
    params.set('hosted_button_id', opts.hostedButtonId);
  } else {
    params.set('cmd', '_xclick');
    params.set('business', opts.business);
    params.set('item_name', opts.itemName.slice(0, 127));
    if (opts.itemNumber) params.set('item_number', opts.itemNumber.slice(0, 127));
    params.set('amount', (opts.amountCents / 100).toFixed(2));
    params.set('currency_code', opts.currency.toUpperCase());
    params.set('no_shipping', '1');
  }
  if (opts.returnUrl) params.set('return', opts.returnUrl);
  if (opts.cancelUrl) params.set('cancel_return', opts.cancelUrl);
  if (opts.notifyUrl) params.set('notify_url', opts.notifyUrl);

  return `${base}/cgi-bin/webscr?${params.toString()}`;
}

/** Extract PayPal business identity from a payment method's `details`. */
export function paypalBusinessFrom(details: Record<string, unknown>): string | null {
  const b = details.paypal_business ?? details.paypal_email ?? details.business ?? details.email;
  return typeof b === 'string' && b.trim() ? b.trim() : null;
}

export function paypalSandbox(details: Record<string, unknown>): boolean {
  return Boolean(details.paypal_sandbox);
}

export function paypalHostedButtonId(details: Record<string, unknown>): string | null {
  const id = details.hosted_button_id;
  return typeof id === 'string' && id.trim() ? id.trim() : null;
}
