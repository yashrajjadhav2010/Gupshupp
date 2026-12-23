import { useEffect } from 'react';
import { useApp } from '../../contexts/AppContext';
import { parsePublicShareRoute } from '../../lib/publicLinks';
import { AppTab } from '../../types';

const CANONICAL_ORIGIN = 'https://tashaan.vercel.app';

const TAB_META: Record<AppTab, { title: string; description: string }> = {
  chats: {
    title: 'Tashaan – Real-Time Chat & Social Messenger | Your Circle. Your World.',
    description:
      'Tashaan is a real-time chat and social messenger with disappearing messages, 24h Blinks, Sparks feed, Watch Parties, synced Music Jams, and voice notes.',
  },
  sparks: {
    title: 'Sparks Feed – Tashaan Social Messenger',
    description:
      'Explore Sparks on Tashaan — share photos, multi-post threads, interactive polls, and reactions in real time.',
  },
  watch: {
    title: 'Watch Party – Watch YouTube Together on Tashaan',
    description:
      'Host or join synchronized Tashaan Watch Parties to watch YouTube videos together with live chat and real-time reactions.',
  },
  explore: {
    title: 'Explore People & Channels – Tashaan',
    description:
      'Discover trending creators, broadcast channels, hashtags, and friends on Tashaan.',
  },
  profile: {
    title: 'Profile & Vault – Tashaan',
    description:
      'Manage your Tashaan profile, 24h Notes, Blinks, Sparks, and Secret Chat Vault.',
  },
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function SeoHeadSync() {
  const { activeTab, chats, activeChatId, currentUser, usersById } = useApp();

  useEffect(() => {
    if (parsePublicShareRoute(window.location.pathname, window.location.search)) {
      return;
    }

    const baseMeta = TAB_META[activeTab] || TAB_META.chats;

    const unreadCount = chats.reduce((sum, c) => {
      if (!currentUser) return sum;
      if (c.deleted_by?.includes(currentUser.id)) return sum;
      if (c.locked_by?.includes(currentUser.id) && currentUser.vault_settings?.hideLockedChats) {
        return sum;
      }
      return sum + (c.unread_counts?.[currentUser.id] || 0);
    }, 0);

    const activeChat = activeChatId ? chats.find((c) => c.id === activeChatId) : null;
    let activeChatTitle: string | null = null;
    if (activeChat && currentUser) {
      if (activeChat.is_group) {
        activeChatTitle = activeChat.group_name || 'Group Chat';
      } else {
        const otherId = activeChat.participants.find((id) => id !== currentUser.id);
        activeChatTitle = otherId ? usersById[otherId]?.display_name || null : null;
      }
    }

    const prefix = unreadCount > 0 ? `(${unreadCount > 99 ? '99+' : unreadCount}) ` : '';
    const pageTitle =
      activeTab === 'chats' && activeChatTitle
        ? `${prefix}${activeChatTitle} – Tashaan`
        : `${prefix}${baseMeta.title}`;

    document.title = pageTitle;

    const normalizedPath = window.location.pathname === '/' ? '/' : window.location.pathname.replace(/\/+$/, '');
    const canonicalUrl = `${CANONICAL_ORIGIN}${normalizedPath}`;
    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);

    upsertMeta('name', 'description', baseMeta.description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:title', baseMeta.title);
    upsertMeta('property', 'og:description', baseMeta.description);
    upsertMeta('name', 'twitter:url', canonicalUrl);
    upsertMeta('name', 'twitter:title', baseMeta.title);
    upsertMeta('name', 'twitter:description', baseMeta.description);
  }, [activeTab, chats, activeChatId, currentUser, usersById]);

  return null;
}
