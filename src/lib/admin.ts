import { UserProfile } from '../types';

export const OWNER_ADMIN_EMAIL = 'yashrajart1999@gmail.com';

export function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

export function isOwnerAdminEmail(email?: string | null): boolean {
  return normalizeEmail(email) === OWNER_ADMIN_EMAIL;
}

export function canAccessAdminPanel(options: {
  isPreviewMode: boolean;
  authenticatedEmail?: string | null;
  currentUser?: UserProfile | null;
}): boolean {
  if (options.isPreviewMode) return false;
  if (!options.currentUser) return false;
  // Rely strictly on the authenticated Clerk session email when provided,
  // falling back to currentUser.email only if no session email prop exists.
  const emailToVerify =
    options.authenticatedEmail !== undefined
      ? options.authenticatedEmail
      : options.currentUser.email;
  return isOwnerAdminEmail(emailToVerify);
}
