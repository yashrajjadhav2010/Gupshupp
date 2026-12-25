import React, { useEffect, useState } from 'react';
import { Cake, Loader2, Send, Sparkles, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  BIRTHDAY_WISH_PRESETS,
  canViewerSeeBirthday,
  getBirthdayStatus,
} from '../../lib/birthdays';
import { getFollowingIdSet } from '../../lib/privacy';
import {
  containsRestrictedEmoji,
  RESTRICTED_EMOJI_ERROR,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { getUserAvatarFallback } from '../../services/avatarService';
import { BirthdayWishCardMeta, UserProfile } from '../../types';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface BirthdayWishCardModalProps {
  recipient: UserProfile | null;
  onClose: () => void;
}

export function BirthdayWishCardModal({
  recipient,
  onClose,
}: BirthdayWishCardModalProps) {
  const {
    currentUser,
    follows,
    openOrCreateDirectChat,
    sendMessage,
    setActiveChatId,
    setActiveTab,
  } = useApp();

  const [wishText, setWishText] = useState<string>(BIRTHDAY_WISH_PRESETS[0]);
  const [themeAccent, setThemeAccent] = useState<'gold' | 'violet' | 'rose'>('gold');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!recipient) return;
    setWishText(
      `Happy Birthday, ${recipient.display_name.split(' ')[0]}! Wishing you an unforgettable year ahead 🎂✨`
    );
    setThemeAccent('gold');
    setErrorMsg('');
  }, [recipient]);

  useEffect(() => {
    if (!recipient) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, recipient]);

  if (!recipient || !currentUser) return null;

  const followingIds = getFollowingIdSet(follows, currentUser.id);
  const canSee = canViewerSeeBirthday(recipient, currentUser.id, followingIds);
  const bday = recipient.vault_settings?.birthday;
  const status = canSee && bday?.date ? getBirthdayStatus(bday.date) : null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanWish = wishText.trim();
    if (!cleanWish || sending) return;
    if (containsRestrictedEmoji(cleanWish)) {
      setErrorMsg(RESTRICTED_EMOJI_ERROR);
      return;
    }
    setSending(true);
    setErrorMsg('');
    try {
      const res = await openOrCreateDirectChat(recipient.id);
      if (!res.chatId) {
        if (res.requested) {
          await openOrCreateDirectChat(recipient.id, `🎂 ${cleanWish}`);
          onClose();
          return;
        }
        setErrorMsg('Could not open chat with this user.');
        return;
      }

      const payload: BirthdayWishCardMeta = {
        recipientId: recipient.id,
        recipientName: recipient.display_name,
        senderId: currentUser.id,
        senderName: currentUser.display_name,
        wishText: cleanWish,
        zodiacEmoji: status?.zodiac.emoji,
        zodiacName: status?.zodiac.name,
        turningAge: bday?.showYear && status ? status.turningAge : null,
        themeAccent,
      };

      await sendMessage({
        chatId: res.chatId,
        text: `🎂 Happy Birthday, ${recipient.display_name.split(' ')[0]}! ${cleanWish}`,
        type: 'text',
        mediaMeta: {
          cardKind: 'birthday_wish',
          birthdayWish: payload,
        },
      });

      setActiveTab('chats');
      setActiveChatId(res.chatId);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to send birthday wish.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[72] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />

        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Cake className="w-4 h-4 text-amber-300" />
            <span>Send Birthday Card</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Recipient Preview */}
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#0c0e14] border border-white/10">
          <img
            src={recipient.avatar_url || getUserAvatarFallback(recipient.handle)}
            alt={recipient.display_name}
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-full object-cover border border-amber-400/40 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-white truncate flex items-center gap-1">
              <span className="truncate">{recipient.display_name}</span>
              <VerificationBadge tier={getUserVerificationTier(recipient)} size="xs" />
            </div>
            <div className="text-xs text-zinc-400 truncate">
              @{recipient.handle}
              {status && ` · ${status.zodiac.emoji} ${status.zodiac.name}`}
              {bday?.showYear && status ? ` · Turning ${status.turningAge}` : ''}
            </div>
          </div>
        </div>

        <form onSubmit={handleSend} className="space-y-3.5">
          {/* Card Theme Accent */}
          <div>
            <div className="text-[11px] font-semibold text-zinc-400 mb-1.5">Card Style</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'gold', label: 'Golden Cake', swatch: 'from-amber-400 to-fuchsia-500' },
                  { id: 'violet', label: 'Violet Night', swatch: 'from-violet-500 to-fuchsia-500' },
                  { id: 'rose', label: 'Rose Party', swatch: 'from-rose-500 to-amber-400' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setThemeAccent(item.id)}
                  className={`min-h-[40px] px-2.5 py-2 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    themeAccent === item.id
                      ? 'bg-white/10 border-amber-300/60 text-white'
                      : 'bg-[#0c0e14] border-white/10 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full bg-gradient-to-r ${item.swatch} shrink-0`} />
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Preset Wishes */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-zinc-400">Quick Wishes</div>
            <div className="flex flex-wrap gap-1.5">
              {BIRTHDAY_WISH_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setWishText(preset)}
                  className="text-left px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-[11px] text-zinc-200 transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
              Your Birthday Message
            </label>
            <textarea
              rows={3}
              value={wishText}
              onChange={(e) =>
                setWishText(sanitizeRestrictedInput(e.target.value, setErrorMsg).value.slice(0, 280))
              }
              placeholder="Write a birthday wish..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-400 resize-none"
            />
          </div>

          {errorMsg && (
            <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={!wishText.trim() || sending}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 via-fuchsia-600 to-violet-600 hover:brightness-110 disabled:opacity-40 text-sm font-bold text-white flex items-center justify-center gap-2 shadow-lg shadow-fuchsia-950/35 active:scale-[0.99] transition-all"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{sending ? 'Sending...' : 'Send Birthday Card'}</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
