import { Chat, NotificationItem, UserProfile } from '../types';
import { getUserVerificationTier } from '../components/common/VerificationBadge';
import { isOwnerAdminEmail } from './admin';

export type OfficialAlertCategory = 'feature' | 'update' | 'announcement' | 'security';
export type OfficialAlertActionTab = 'chats' | 'sparks' | 'explore' | 'profile';

export interface OfficialAlertHighlight {
  id: string;
  title: string;
  detail?: string;
  actionTab?: OfficialAlertActionTab;
}

export interface OfficialAlertMeta {
  alertId: string;
  category: OfficialAlertCategory;
  title: string;
  bannerUrl?: string;
  highlights?: OfficialAlertHighlight[];
  pollQuestion?: string;
  pollOptions?: string[];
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
  bannerUrl?: string;
  highlights?: OfficialAlertHighlight[];
  pollQuestion?: string;
  pollOptions?: string[];
  actionTab?: OfficialAlertActionTab;
  ctaLabel?: string;
  recipientCount: number;
  pushSentCount: number;
  createdAt: string;
}

export const ALERT_POLL_REACTION_PREFIX = '__alert_vote:';

export function isAlertPollReactionKey(key: string): boolean {
  return key.startsWith(ALERT_POLL_REACTION_PREFIX);
}

export function getAlertPollReactionKey(optionIndex: number): string {
  return `${ALERT_POLL_REACTION_PREFIX}${optionIndex}`;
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
  highlights?: OfficialAlertHighlight[];
  pollQuestion?: string;
  pollOptions?: string[];
  actionTab?: OfficialAlertActionTab;
  ctaLabel?: string;
}[] = [
  {
    id: 'tpl_avatar_swipe',
    category: 'feature',
    title: 'Swipe Your Profile Photo to Flip Into 3D Avatar',
    message:
      'Keep both your **Profile Photo** and **Live 3D Avatar** side by side on your profile:\n- **Swipe left or right** on your profile circle (or tap **Photo / 3D**) to reveal your 3D character\n- Tap your portrait anytime to open the **360° Interactive Viewer**\n- Customize outfits, 10 animated poses & chat stickers in **3D Avatar Studio**',
    highlights: [
      {
        id: 'hl_swipe_dual',
        title: 'Photo & 3D Avatar Together',
        detail: 'Saving your 3D avatar never replaces your photo—swipe anytime to switch.',
        actionTab: 'profile',
      },
      {
        id: 'hl_avatar_studio',
        title: 'Outfits, Poses & Animated Stickers',
        detail: 'Pick from 10 animated poses, tailored outfits & send 3D stickers in chats.',
        actionTab: 'chats',
      },
    ],
    pollQuestion: 'Which avatar feature is your favorite?',
    pollOptions: ['Swipe Photo ↔ 3D on Profile', '10 Poses & Outfits', 'Animated Chat Stickers'],
    actionTab: 'profile',
    ctaLabel: 'Try It on Your Profile',
  },
  {
    id: 'tpl_notes',
    category: 'feature',
    title: '24h Music Notes & Floating Profile Vibes are here',
    message:
      'Express yourself in **Explore** and directly above your profile photo:\n- **Double-tap any Note** to send a quick heart\n- Attach your favorite **iTunes preview track**\n- Tap a friend\'s bubble to reply straight into chat',
    highlights: [
      {
        id: 'hl_note_heart',
        title: 'Heart & Likers List on Notes',
        detail: 'Double-tap a Note card or tap the heart icon, and see who liked yours.',
        actionTab: 'explore',
      },
      {
        id: 'hl_note_music',
        title: 'Song Clips Included',
        detail: 'Search any track while posting a Note so friends hear your mood.',
        actionTab: 'profile',
      },
    ],
    pollQuestion: 'Which update should we prioritize next?',
    pollOptions: ['Video Sparks & Reels', 'Custom Chat Folders', 'Group Audio Hangouts'],
    actionTab: 'explore',
    ctaLabel: 'Try 24h Notes in Explore',
  },
  {
    id: 'tpl_release',
    category: 'update',
    title: 'Disappearing Messages & Smarter Blinks Upgrade',
    message:
      'Keep private chats effortless with **Disappearing Messages** (`24h`, `7d`, or `90d`) plus Instagram-style **Blinks**:\n- Live **Seen By & Likes** list with search\n- **One-tap emoji reactions** right inside the Blink viewer\n- Tap any Blink or Note reply in chat to jump back to it',
    highlights: [
      {
        id: 'hl_timer',
        title: 'Set a Chat Auto-Delete Timer',
        detail: 'Open Chat Details or Chat Settings to pick 24 hours, 7 days, or 90 days.',
        actionTab: 'chats',
      },
      {
        id: 'hl_blinks',
        title: 'Check Who Liked Your Blink',
        detail: 'Open your active Blink and swipe up on Views to see likers first.',
      },
    ],
    actionTab: 'chats',
    ctaLabel: 'Open Chats',
  },
  {
    id: 'tpl_security',
    category: 'security',
    title: 'Lock Sensitive Chats Inside Your Secret Vault',
    message:
      'Your privacy stays in your control with **Secret Vault** & **Private Account** protections:\n- Hide locked conversations behind a custom PIN\n- Restrict Blinks, Notes & Sparks to approved followers only\n- Remove followers anytime from your Profile list',
    highlights: [
      {
        id: 'hl_vault',
        title: 'How to Lock Any Chat',
        detail: 'Open Chat Details and tap Lock to move that thread into your Secret Vault.',
        actionTab: 'chats',
      },
      {
        id: 'hl_privacy',
        title: 'Manage Account Privacy',
        detail: 'Switch to a Private Account or review blocked & restricted users in Settings.',
        actionTab: 'profile',
      },
    ],
    actionTab: 'profile',
    ctaLabel: 'Review Privacy Controls',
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
      title: 'Official Tashaan Update',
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
      title: title || 'Official Tashaan Update',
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

export function normalizeOfficialHighlights(raw: unknown): OfficialAlertHighlight[] {
  if (!Array.isArray(raw)) return [];
  const out: OfficialAlertHighlight[] = [];
  for (let i = 0; i < raw.length && out.length < 4; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 72) : '';
    if (!title) continue;
    const detail = typeof obj.detail === 'string' ? obj.detail.trim().slice(0, 180) : undefined;
    const rawTab = obj.actionTab as OfficialAlertActionTab;
    const actionTab: OfficialAlertActionTab | undefined =
      rawTab === 'chats' || rawTab === 'sparks' || rawTab === 'explore' || rawTab === 'profile'
        ? rawTab
        : undefined;
    out.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 40) : `hl_${i}`,
      title,
      ...(detail ? { detail } : {}),
      ...(actionTab ? { actionTab } : {}),
    });
  }
  return out;
}

export function normalizeOfficialPollOptions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const clean = item.trim().slice(0, 48);
    if (clean && !out.includes(clean)) {
      out.push(clean);
    }
    if (out.length >= 4) break;
  }
  return out.length >= 2 ? out : [];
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
  const bannerUrl =
    typeof raw.bannerUrl === 'string' && /^https?:\/\//i.test(raw.bannerUrl.trim())
      ? raw.bannerUrl.trim().slice(0, 500)
      : undefined;
  const highlights = normalizeOfficialHighlights(raw.highlights);
  const pollOptions = normalizeOfficialPollOptions(raw.pollOptions);
  const pollQuestion =
    pollOptions.length >= 2 && typeof raw.pollQuestion === 'string' && raw.pollQuestion.trim()
      ? raw.pollQuestion.trim().slice(0, 120)
      : undefined;

  return {
    alertId: typeof raw.alertId === 'string' ? raw.alertId : '',
    category,
    title,
    ...(bannerUrl ? { bannerUrl } : {}),
    ...(highlights.length > 0 ? { highlights } : {}),
    ...(pollQuestion && pollOptions.length >= 2 ? { pollQuestion, pollOptions } : {}),
    actionTab,
    ctaLabel: typeof raw.ctaLabel === 'string' && raw.ctaLabel.trim() ? raw.ctaLabel.trim() : undefined,
    sentAt: typeof raw.sentAt === 'string' ? raw.sentAt : new Date().toISOString(),
  };
}

export function isOfficialAlertSenderEligible(
  user?: { is_verified?: boolean; badges?: string[] } | null
): boolean {
  return getUserVerificationTier(user) === 'gupshup';
}

export function canUserSendOfficialAlert(
  user?: UserProfile | null,
  authenticatedEmail?: string | null
): boolean {
  if (!user) return false;
  if (isOfficialAlertSenderEligible(user)) return true;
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
