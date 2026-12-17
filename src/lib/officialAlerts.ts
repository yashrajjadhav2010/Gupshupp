import { Chat, NotificationItem, UserProfile } from '../types';
import { getUserVerificationTier } from '../components/common/VerificationBadge';
import { isOwnerAdminEmail } from './admin';

export type OfficialAlertCategory = 'feature' | 'update' | 'announcement' | 'security';
export type OfficialAlertActionTab = 'chats' | 'sparks' | 'explore' | 'profile';

export interface OfficialAlertMeta {
  alertId: string;
  category: OfficialAlertCategory;
  title: string;
  actionTab?: OfficialAlertActionTab;
  ctaLabel?: string;
  sentAt: string;
}

export interface OfficialAlertRecord {
  id: string;
  senderId: string;
  senderHandle: string;
  senderName: string;
  senderAvatar: string;
  actorUserId: string;
  category: OfficialAlertCategory;
  title: string;
  message: string;
  actionTab?: OfficialAlertActionTab;
  ctaLabel?: string;
  recipientCount: number;
  pushSentCount: number;
  createdAt: string;
}

export interface OfficialAlertCategoryMeta {
  id: OfficialAlertCategory;
  label: string;
  kicker: string;
  accentText: string;
  dotClass: string;
  surfaceClass: string;
}

export const OFFICIAL_ALERT_NOTIF_PREFIX = 'gupshup:official_alert:v1:';

export const OFFICIAL_ALERT_CATEGORIES: Record<OfficialAlertCategory, OfficialAlertCategoryMeta> = {
  feature: {
    id: 'feature',
    label: 'New Feature',
    kicker: 'NEW FEATURE',
    accentText: 'text-fuchsia-300',
    dotClass: 'bg-fuchsia-400',
    surfaceClass: 'bg-fuchsia-500/12 border-fuchsia-400/30',
  },
  update: {
    id: 'update',
    label: 'App Update',
    kicker: 'APP UPDATE',
    accentText: 'text-emerald-300',
    dotClass: 'bg-emerald-400',
    surfaceClass: 'bg-emerald-500/12 border-emerald-400/30',
  },
  announcement: {
    id: 'announcement',
    label: 'Announcement',
    kicker: 'OFFICIAL NOTICE',
    accentText: 'text-violet-300',
    dotClass: 'bg-violet-400',
    surfaceClass: 'bg-violet-500/12 border-violet-400/30',
  },
  security: {
    id: 'security',
    label: 'Security & Privacy',
    kicker: 'SECURITY ALERT',
    accentText: 'text-amber-300',
    dotClass: 'bg-amber-400',
    surfaceClass: 'bg-amber-500/12 border-amber-400/30',
  },
};

export const OFFICIAL_ALERT_TEMPLATES: {
  id: string;
  category: OfficialAlertCategory;
  title: string;
  message: string;
  actionTab?: OfficialAlertActionTab;
  ctaLabel?: string;
}[] = [
  {
    id: 'tpl_notes',
    category: 'feature',
    title: 'Explore 24h Notes & Floating Profile Notes',
    message:
      'Share quick 24-hour thoughts with music in Explore or float a Note directly above your profile photo just like Instagram.',
    actionTab: 'explore',
    ctaLabel: 'Open Explore',
  },
  {
    id: 'tpl_release',
    category: 'update',
    title: 'GupShup v2.6 Performance & Audio Upgrade',
    message:
      'We upgraded voice calls, chat streak shields, and offline message caching for faster sync on any network.',
    actionTab: 'chats',
    ctaLabel: 'View Chats',
  },
  {
    id: 'tpl_security',
    category: 'security',
    title: 'Protect Your Chats with Secret Vault PIN',
    message:
      'Long-press or open Chat Details on any conversation to lock it inside your private Secret Vault with custom PIN protection.',
    actionTab: 'profile',
    ctaLabel: 'Review Privacy',
  },
];

export interface ParsedOfficialAlertNotification {
  notificationId: string;
  alertId: string;
  category: OfficialAlertCategory;
  title: string;
  body: string;
  chatId?: string;
  actionTab?: OfficialAlertActionTab;
  ctaLabel?: string;
  isRead: boolean;
  createdAt: string;
}

export function encodeOfficialAlertNotification(payload: {
  alertId: string;
  category: OfficialAlertCategory;
  title: string;
  body: string;
  chatId?: string;
  actionTab?: OfficialAlertActionTab;
  ctaLabel?: string;
}): string {
  return `${OFFICIAL_ALERT_NOTIF_PREFIX}${JSON.stringify({
    alertId: payload.alertId,
    category: payload.category,
    title: payload.title.trim().slice(0, 100),
    body: payload.body.trim().slice(0, 260),
    ...(payload.chatId ? { chatId: payload.chatId } : {}),
    ...(payload.actionTab ? { actionTab: payload.actionTab } : {}),
    ...(payload.ctaLabel ? { ctaLabel: payload.ctaLabel.trim().slice(0, 36) } : {}),
  })}`;
}

export function parseOfficialAlertNotification(
  notif?: NotificationItem | null
): ParsedOfficialAlertNotification | null {
  if (!notif) return null;
  if (
    notif.type !== 'official_alert' &&
    !(notif.message && notif.message.startsWith(OFFICIAL_ALERT_NOTIF_PREFIX))
  ) {
    return null;
  }
  if (!notif.message?.startsWith(OFFICIAL_ALERT_NOTIF_PREFIX)) {
    return {
      notificationId: notif.id,
      alertId: notif.id,
      category: 'announcement',
      title: 'Official GupShup Update',
      body: notif.message || '',
      chatId: notif.entity_id || undefined,
      isRead: Boolean(notif.is_read),
      createdAt: notif.created_at,
    };
  }
  try {
    const raw = JSON.parse(
      notif.message.slice(OFFICIAL_ALERT_NOTIF_PREFIX.length)
    ) as Record<string, unknown>;
    const title = typeof raw.title === 'string' ? raw.title.trim() : '';
    const body = typeof raw.body === 'string' ? raw.body.trim() : '';
    if (!title && !body) return null;
    const rawCat = raw.category as OfficialAlertCategory;
    const category: OfficialAlertCategory = OFFICIAL_ALERT_CATEGORIES[rawCat]
      ? rawCat
      : 'announcement';
    const rawTab = raw.actionTab as OfficialAlertActionTab;
    const actionTab: OfficialAlertActionTab | undefined =
      rawTab === 'chats' || rawTab === 'sparks' || rawTab === 'explore' || rawTab === 'profile'
        ? rawTab
        : undefined;
    return {
      notificationId: notif.id,
      alertId: typeof raw.alertId === 'string' && raw.alertId ? raw.alertId : notif.id,
      category,
      title: title || 'Official GupShup Update',
      body,
      chatId:
        typeof raw.chatId === 'string' && raw.chatId
          ? raw.chatId
          : notif.entity_id || undefined,
      actionTab,
      ctaLabel: typeof raw.ctaLabel === 'string' && raw.ctaLabel ? raw.ctaLabel : undefined,
      isRead: Boolean(notif.is_read),
      createdAt: notif.created_at,
    };
  } catch {
    return null;
  }
}

export function getOfficialAlertMeta(
  mediaMeta?: Record<string, any> | null
): OfficialAlertMeta | null {
  if (!mediaMeta || !mediaMeta.officialAlert || typeof mediaMeta.officialAlert !== 'object') {
    return null;
  }
  const raw = mediaMeta.officialAlert as Record<string, unknown>;
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!title) return null;
  const rawCat = raw.category as OfficialAlertCategory;
  const category: OfficialAlertCategory = OFFICIAL_ALERT_CATEGORIES[rawCat]
    ? rawCat
    : 'announcement';
  const rawTab = raw.actionTab as OfficialAlertActionTab;
  const actionTab: OfficialAlertActionTab | undefined =
    rawTab === 'chats' || rawTab === 'sparks' || rawTab === 'explore' || rawTab === 'profile'
      ? rawTab
      : undefined;

  return {
    alertId: typeof raw.alertId === 'string' ? raw.alertId : '',
    category,
    title,
    actionTab,
    ctaLabel: typeof raw.ctaLabel === 'string' && raw.ctaLabel.trim() ? raw.ctaLabel.trim() : undefined,
    sentAt: typeof raw.sentAt === 'string' ? raw.sentAt : new Date().toISOString(),
  };
}

export function canUserSendOfficialAlert(
  user?: UserProfile | null,
  authenticatedEmail?: string | null
): boolean {
  if (!user) return false;
  if (getUserVerificationTier(user) === 'gupshup') return true;
  return Boolean(user.is_admin || isOwnerAdminEmail(authenticatedEmail || user.email));
}

export function canUserPostInOfficialThread(
  chat: Pick<Chat, 'is_group' | 'admins' | 'nicknames'>,
  user?: UserProfile | null,
  authenticatedEmail?: string | null
): boolean {
  if (!user) return false;
  if (chat.admins?.includes(user.id)) return true;
  return canUserSendOfficialAlert(user, authenticatedEmail);
}

export function formatOfficialInboxDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}
