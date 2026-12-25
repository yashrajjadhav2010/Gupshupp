import { UserProfile } from '../types';

export const OWNER_ADMIN_EMAIL = 'yashrajart1999@gmail.com';
export const OWNER_ADMIN_EMAILS = [
  'yashrajart1999@gmail.com',
  'joshipari186@gmail.com',
] as const;

export function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

export function isOwnerAdminEmail(email?: string | null): boolean {
  const normalized = normalizeEmail(email);
  return Boolean(normalized && (OWNER_ADMIN_EMAILS as readonly string[]).includes(normalized));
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
