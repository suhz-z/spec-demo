/** Demo-flow steps where customer details are captured or payment is simulated. */
export const ACCOUNT_REQUIRED_FLOW_STEPS = new Set([
  "details",
  "review",
  "payment",
  "payment/pending",
  "payment/failed",
  "payment/taken",
  "confirmation",
]);

/**
 * Only same-site absolute paths may be used after sign-in. A protocol-relative
 * URL (`//example.com`) is rejected to avoid an open redirect.
 */
export function safeNextPath(value: string | undefined | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}
