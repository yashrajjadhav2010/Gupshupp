import { BlinkHighlightItem, BlinkStory, UserProfile } from '../types';

export const CLOSE_FRIENDS_MOOD_PREFIX = '__cf__|';

export function encodeBlinkMoodTag(moodTag: string | undefined, closeFriendsOnly: boolean): string {
  const clean = (moodTag || '').replace(CLOSE_FRIENDS_MOOD_PREFIX, '').trim();
  return closeFriendsOnly ? `${CLOSE_FRIENDS_MOOD_PREFIX}${clean}` : clean;
}

export function isCloseFriendsBlink(blink?: Pick<BlinkStory, 'mood_tag'> | null): boolean {
  return Boolean(blink?.mood_tag && blink.mood_tag.startsWith(CLOSE_FRIENDS_MOOD_PREFIX));
}

export function getBlinkDisplayMood(blink?: Pick<BlinkStory, 'mood_tag'> | null): string {
  if (!blink?.mood_tag) return '';
  return blink.mood_tag.startsWith(CLOSE_FRIENDS_MOOD_PREFIX)
    ? blink.mood_tag.slice(CLOSE_FRIENDS_MOOD_PREFIX.length)
    : blink.mood_tag;
}

export function canViewerSeeBlink(
  blink: BlinkStory,
  viewerId: string | null | undefined,
  author?: UserProfile | null
): boolean {
  if (!isCloseFriendsBlink(blink)) return true;
  if (!viewerId) return false;
  if (blink.author_id === viewerId) return true;
  const cfIds = author?.vault_settings?.closeFriendsIds || [];
  return cfIds.includes(viewerId);
}

export function blinkToHighlightItem(blink: BlinkStory): BlinkHighlightItem {
  return {
    id: blink.id,
    media_type: blink.media_type,
    image_url: blink.image_url || null,
    text_content: blink.text_content || '',
    gradient_style: blink.gradient_style || 'from-violet-600 via-fuchsia-600 to-pink-500',
    font_style: blink.font_style || 'bold',
    mood_tag: getBlinkDisplayMood(blink),
    music_track: blink.music_track || null,
    created_at: blink.created_at,
  };
}
