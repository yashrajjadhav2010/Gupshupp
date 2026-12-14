import { ChatAmaBoxData, NotificationItem } from '../types';

export const AMA_NOTIFICATION_ENTITY_ID = 'gupshup:ama:v1';
export const AMA_MESSAGE_PREFIX = 'gupshup:ama:v1:';
export const DEFAULT_AMA_PROMPT = 'Send me anonymous messages!';

export const AMA_PROMPT_PRESETS = [
  'Send me anonymous messages!',
  'Honest first impression of me?',
  'Drop a song that fits my vibe 🎧',
  'Tell me something you never said out loud 🤫',
  'Ask me anything — 100% anonymous',
] as const;

export const AMA_ICEBREAKER_QUESTIONS = [
  "What's your honest first impression of me?",
  'Drop a song that reminds you of me 🎧',
  "One thing you've always wanted to tell me?",
  'Rate my vibe 1–10 and explain 👀',
  'What is a hot take you only admit anonymously?',
  'Who is your comfort person right now?',
] as const;

export interface AmaNotificationPayload {
  id: string;
  question: string;
  prompt: string;
  answered: boolean;
  answeredBlinkId?: string;
}

export interface AmaInboxItem extends AmaNotificationPayload {
  notificationId: string;
  isRead: boolean;
  createdAt: string;
}

export function encodeAmaNotificationMessage(payload: AmaNotificationPayload): string {
  return `${AMA_MESSAGE_PREFIX}${JSON.stringify({
    id: payload.id,
    question: payload.question.trim().slice(0, 180),
    prompt: (payload.prompt || DEFAULT_AMA_PROMPT).trim().slice(0, 90),
    answered: Boolean(payload.answered),
    ...(payload.answeredBlinkId ? { answeredBlinkId: payload.answeredBlinkId } : {}),
  })}`;
}

export function isAmaNotification(
  notif?: Pick<NotificationItem, 'entity_id' | 'message'> | null
): boolean {
  if (!notif) return false;
  return (
    notif.entity_id === AMA_NOTIFICATION_ENTITY_ID ||
    Boolean(notif.message && notif.message.startsWith(AMA_MESSAGE_PREFIX))
  );
}

export function parseAmaNotification(notif: NotificationItem): AmaInboxItem | null {
  if (!isAmaNotification(notif)) return null;
  if (!notif.message || !notif.message.startsWith(AMA_MESSAGE_PREFIX)) return null;
  try {
    const raw = JSON.parse(notif.message.slice(AMA_MESSAGE_PREFIX.length)) as Record<
      string,
      unknown
    >;
    const question = typeof raw.question === 'string' ? raw.question.trim() : '';
    if (!question) return null;
    return {
      notificationId: notif.id,
      id: typeof raw.id === 'string' && raw.id ? raw.id : notif.id,
      question,
      prompt:
        typeof raw.prompt === 'string' && raw.prompt.trim()
          ? raw.prompt.trim()
          : DEFAULT_AMA_PROMPT,
      answered: Boolean(raw.answered),
      answeredBlinkId:
        typeof raw.answeredBlinkId === 'string' && raw.answeredBlinkId
          ? raw.answeredBlinkId
          : undefined,
      isRead: Boolean(notif.is_read),
      createdAt: notif.created_at,
    };
  } catch {
    return null;
  }
}

export function parseChatAmaBox(mediaMeta?: Record<string, any> | null): ChatAmaBoxData | null {
  if (!mediaMeta || mediaMeta.cardKind !== 'ama_box' || !mediaMeta.amaBox) return null;
  const raw = mediaMeta.amaBox as Record<string, unknown>;
  if (typeof raw.prompt !== 'string') return null;
  const questions = Array.isArray(raw.questions)
    ? raw.questions
        .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === 'object'))
        .map((q) => ({
          id: typeof q.id === 'string' ? q.id : `cq_${Math.random().toString(36).slice(2, 8)}`,
          text: typeof q.text === 'string' ? q.text : '',
          createdAt:
            typeof q.createdAt === 'string' ? q.createdAt : new Date().toISOString(),
          answeredBlinkId:
            typeof q.answeredBlinkId === 'string' ? q.answeredBlinkId : undefined,
        }))
        .filter((q) => q.text.trim().length > 0)
    : [];

  return {
    id: typeof raw.id === 'string' ? raw.id : 'ama_box',
    prompt: raw.prompt.trim() || DEFAULT_AMA_PROMPT,
    hostId: typeof raw.hostId === 'string' ? raw.hostId : '',
    hostName: typeof raw.hostName === 'string' ? raw.hostName : 'Friend',
    questions,
    createdAt:
      typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
  };
}
