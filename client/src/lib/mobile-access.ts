const MOBILE_APP_PREVIEW_EMAILS = new Set(["jacoblukose373@gmail.com"]);
const PARTNER_DEMO_PREVIEW_EMAILS = new Set(["jacoblukose373@gmail.com"]);

/**
 * Temporarily gates the web "Mobile app" preview tab & /mobile route
 * until the native apps launch publicly.
 */
export function canViewMobileApp(email?: string | null): boolean {
  if (!email) return false;
  return MOBILE_APP_PREVIEW_EMAILS.has(email.trim().toLowerCase());
}

/**
 * Gates direct /partners demo access to the owner account while the
 * nav tab stays hidden during iteration.
 */
export function canViewPartnerDemo(email?: string | null): boolean {
  if (!email) return false;
  return PARTNER_DEMO_PREVIEW_EMAILS.has(email.trim().toLowerCase());
}
