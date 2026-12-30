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
 * Temporarily gates the /partners demo tab & route to the owner account
 * while iterating on the partner portal & OEM sync concept.
 */
export function canViewPartnerDemo(email?: string | null): boolean {
  if (!email) return false;
  return PARTNER_DEMO_PREVIEW_EMAILS.has(email.trim().toLowerCase());
}
