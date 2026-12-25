import React, { useEffect, useState } from 'react';
import {
  Copy,
  Eye,
  Flag,
  Forward,
  Pencil,
  Pin,
  Plus,
  Reply,
  RotateCcw,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { QUICK_REACTION_EMOJIS } from '../../lib/constants';
import { isAlertPollReactionKey } from '../../lib/officialAlerts';
import { containsRestrictedEmoji, notifyRestrictedEmoji } from '../../lib/restrictedEmoji';
import { useApp } from '../../contexts/AppContext';
import {
  AVATAR_REACTION_MOODS,
  AvatarStickerPreset,
  getTagReactionText,
  isAvatarReactionKey,
  isTagReactionKey,
  loadCustomAvatarConfig,
  loadCustomQuickReactions,
  saveCustomQuickReactions,
} from '../../services/avatarStickerService';
import { Message } from '../../types';
import { AnimatedEmoji } from '../common/AnimatedEmoji';
import { AnimatedEmojiPicker } from './AnimatedEmojiPicker';
import { CustomAvatarSvg } from './AvatarStickerStudio';

const MOOD_TO_EXPRESSION: Record<
  string,
  { eye: AvatarStickerPreset['eyeStyle']; mouth: AvatarStickerPreset['mouthStyle'] }
> = {
  love: { eye: 'heart', mouth: 'smile' },
  laugh: { eye: 'laugh', mouth: 'laugh' },
  fire: { eye: 'happy', mouth: 'grin' },
  shock: { eye: 'shock', mouth: 'o' },
  sad: { eye: 'sleepy', mouth: 'o' },
  crown: { eye: 'wink', mouth: 'smirk' },
  skull: { eye: 'laugh', mouth: 'laugh' },
  vibe: { eye: 'cool', mouth: 'cat' },
};

interface ReactionWheelOverlayProps {
  message: Message | null;
  isMine: boolean;
  currentUserId: string;
  onClose: () => void;
  onReact: (emoji: string) => void;
  onReply: () => void;
  replyLabel?: string;
  canPin?: boolean;
  onCopy: () => void;
  onPin: () => void;
  onForward: () => void;
  isStarred?: boolean;
  onToggleStar?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onReport?: () => void;
  onInspectReactions?: () => void;
  onOpenMessageInfo?: () => void;
}

export function ReactionWheelOverlay({
  message,
  isMine,
  currentUserId,
  onClose,
  onReact,
  onReply,
  replyLabel = 'Reply',
  canPin = true,
  onCopy,
  onPin,
  onForward,
  isStarred = false,
  onToggleStar,
  onEdit,
  onDelete,
  onReport,
  onInspectReactions,
  onOpenMessageInfo,
}: ReactionWheelOverlayProps) {
  const [showFullPicker, setShowFullPicker] = useState(false);
  const [customTagInput, setCustomTagInput] = useState('');
  const [pinNewToQuickBar, setPinNewToQuickBar] = useState(true);
  const [quickItems, setQuickItems] = useState<string[]>(() =>
    loadCustomQuickReactions(currentUserId, QUICK_REACTION_EMOJIS).filter(
      (item) => !containsRestrictedEmoji(item)
    )
  );

  useEffect(() => {
    setQuickItems(
      loadCustomQuickReactions(currentUserId, QUICK_REACTION_EMOJIS).filter(
        (item) => !containsRestrictedEmoji(item)
      )
    );
    setCustomTagInput('');
    setShowFullPicker(false);
  }, [currentUserId, message?.id]);

  const { currentUser } = useApp();

  if (!message) return null;

  const reactionEntries = Object.entries(message.reactions || {}).filter(
    ([key, userIds]) => !isAlertPollReactionKey(key) && Array.isArray(userIds) && userIds.length > 0
  );
  const totalReactions = reactionEntries.reduce((sum, [, uids]) => sum + uids.length, 0);

  const avatarConfig =
    currentUser?.id === currentUserId && currentUser.vault_settings?.customAvatar
      ? currentUser.vault_settings.customAvatar
      : loadCustomAvatarConfig(currentUserId);

  const addQuickBarItem = (key: string) => {
    if (containsRestrictedEmoji(key)) return;
    setQuickItems((prev) => {
      const next = [key, ...prev.filter((item) => item !== key && !containsRestrictedEmoji(item))].slice(0, 8);
      saveCustomQuickReactions(currentUserId, next);
      return next;
    });
  };

  const resetQuickBar = () => {
    saveCustomQuickReactions(currentUserId, QUICK_REACTION_EMOJIS);
    setQuickItems(QUICK_REACTION_EMOJIS);
  };

  const handleCustomTagSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (containsRestrictedEmoji(customTagInput)) {
      notifyRestrictedEmoji();
      return;
    }
    const clean = customTagInput.trim().toUpperCase().slice(0, 8);
    if (!clean) return;
    const key = `tag:${clean}`;
    if (pinNewToQuickBar) addQuickBarItem(key);
    onReact(key);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-sm bg-[#0f1018] sm:bg-transparent border-t sm:border-t-0 border-white/10 rounded-t-3xl sm:rounded-none px-3 pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-0 space-y-2.5 max-h-[88dvh] overflow-y-auto no-scrollbar"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-1" />

        {/* Highlighted Message Context Snippet */}
        <div className="px-3 py-2.5 rounded-2xl bg-[#151721]/95 border border-white/15 shadow-xl flex items-stretch gap-2.5">
          <span
            aria-hidden="true"
            className={`w-[3px] rounded-full shrink-0 ${
              isMine ? 'bg-fuchsia-400' : 'bg-violet-400'
            }`}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              <span>{isMine ? 'Your message' : 'Selected message'}</span>
              <span className="font-mono-num">
                {new Date(message.created_at).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
            <p className="text-xs text-zinc-100 mt-0.5 line-clamp-2 break-words">
              {message.is_deleted
                ? 'Deleted message'
                : message.is_hidden && !message.revealed_by?.includes(currentUserId)
                ? `${message.hidden_emoji || '👀'} Hidden spoiler message`
                : message.is_view_once
                ? '👁️ View-once message'
                : message.text?.trim()
                ? message.text
                : message.type === 'voice'
                ? '🎤 Voice note'
                : message.type === 'music'
                ? `🎵 ${message.music_track?.title || 'Shared song'}`
                : message.type === 'sticker'
                ? '✨ Sticker'
                : message.type === 'gif'
                ? 'GIF'
                : message.type === 'doodle'
                ? '🎨 Hand-drawn doodle'
                : message.type === 'image'
                ? '📷 Photo'
                : message.type === 'poll'
                ? `📊 ${message.poll_data?.question || 'Poll'}`
                : 'Message'}
            </p>
          </div>
        </div>

        {/* Customizable Quick Reactions Bar */}
        <div className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-2xl bg-[#151721] border border-white/15 shadow-2xl overflow-x-auto no-scrollbar">
          {quickItems.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                onReact(key);
                onClose();
              }}
              className={`min-h-[40px] rounded-xl hover:bg-white/10 flex items-center justify-center active:scale-90 sm:hover:scale-110 transition-transform shrink-0 ${
                isTagReactionKey(key)
                  ? 'px-2 text-[10px] font-black tracking-wide text-fuchsia-200 bg-fuchsia-500/20 border border-fuchsia-400/35'
                  : 'min-w-[38px] text-xl'
              }`}
            >
              {isTagReactionKey(key) ? (
                <span>{getTagReactionText(key)}</span>
              ) : isAvatarReactionKey(key) ? (
                <AnimatedEmoji
                  emoji={AVATAR_REACTION_MOODS.find((m) => `avatar:${m.id}` === key)?.emoji || '😎'}
                  size="sm"
                />
              ) : (
                <AnimatedEmoji emoji={key} size="md" />
              )}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowFullPicker((s) => !s)}
            aria-label={showFullPicker ? 'Hide customizer' : 'More emojis & custom reaction'}
            className="min-w-[38px] min-h-[40px] rounded-xl bg-white/10 hover:bg-white/20 text-zinc-200 flex items-center justify-center active:scale-95 transition-transform shrink-0"
          >
            {showFullPicker ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          </button>
        </div>

        {/* Avatar Reactions Strip */}
        <div className="px-2.5 py-2 rounded-2xl bg-[#151721] border border-white/15 shadow-2xl space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-400 px-0.5">
            <span className="flex items-center gap-1 text-fuchsia-300">
              <Sparkles className="w-3 h-3" />
              <span>Avatar Reactions</span>
            </span>
            <span className="text-[10px] text-zinc-500">Tap to react as your avatar</span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {AVATAR_REACTION_MOODS.map((mood) => {
              const expr = MOOD_TO_EXPRESSION[mood.id] || { eye: 'happy', mouth: 'smile' };
              return (
                <button
                  key={mood.id}
                  type="button"
                  title={`React: ${mood.label}`}
                  onClick={() => {
                    onReact(`avatar:${mood.id}`);
                    onClose();
                  }}
                  className="group relative min-w-[44px] min-h-[44px] p-1 rounded-xl bg-white/[0.04] hover:bg-fuchsia-500/20 border border-white/10 hover:border-fuchsia-400/50 flex flex-col items-center justify-center active:scale-90 transition-all shrink-0"
                >
                  <CustomAvatarSvg
                    config={avatarConfig}
                    eyeStyle={expr.eye}
                    mouthStyle={expr.mouth}
                    size={32}
                    className="rounded-full"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 leading-none drop-shadow">
                    <AnimatedEmoji emoji={mood.emoji} size="xs" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {showFullPicker && (
          <div className="space-y-2.5">
            {/* Custom Word / Tag Reaction Creator + Pin Option */}
            <form
              onSubmit={handleCustomTagSubmit}
              className="p-2.5 rounded-2xl bg-[#151721] border border-white/15 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-zinc-300 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-fuchsia-400" />
                  <span>Custom Reaction Tag</span>
                </span>
                <button
                  type="button"
                  onClick={resetQuickBar}
                  className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Bar</span>
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={customTagInput}
                  maxLength={8}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  placeholder="SLAY, REAL, OMG..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-[#0c0e14] border border-white/10 focus:border-fuchsia-500 text-xs font-bold uppercase text-white placeholder:text-zinc-500 placeholder:normal-case focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!customTagInput.trim()}
                  className="min-h-[34px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-xs font-bold text-white disabled:opacity-40 shrink-0"
                >
                  Send
                </button>
              </div>
              <label className="flex items-center gap-2 text-[11px] text-zinc-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={pinNewToQuickBar}
                  onChange={(e) => setPinNewToQuickBar(e.target.checked)}
                  className="accent-fuchsia-500 rounded"
                />
                <span>Pin chosen emoji or tag to my quick bar</span>
              </label>
            </form>

            <div className="h-[260px] sm:h-[295px] rounded-2xl overflow-hidden shadow-2xl">
              <AnimatedEmojiPicker
                compact
                onSelect={(emoji) => {
                  if (containsRestrictedEmoji(emoji)) {
                    notifyRestrictedEmoji();
                    return;
                  }
                  if (pinNewToQuickBar) addQuickBarItem(emoji);
                  onReact(emoji);
                  onClose();
                }}
              />
            </div>
          </div>
        )}

        {/* Action Sheet */}
        <div className="rounded-2xl bg-[#11121A] border border-white/15 overflow-hidden shadow-2xl divide-y divide-white/5">
          {totalReactions > 0 && onInspectReactions && (
            <button
              type="button"
              onClick={() => {
                onInspectReactions();
                onClose();
              }}
              className="w-full min-h-[48px] px-4 py-3 text-left text-sm font-medium text-zinc-100 hover:bg-white/5 active:bg-white/10 flex items-center justify-between gap-3"
            >
              <span className="flex items-center gap-3">
                <Users className="w-4 h-4 text-fuchsia-400" />
                <span>View Reactions</span>
              </span>
              <span className="text-xs font-mono-num text-zinc-400">{totalReactions}</span>
            </button>
          )}
          {onOpenMessageInfo && !message.is_deleted && (
            <button
              type="button"
              onClick={() => {
                onOpenMessageInfo();
                onClose();
              }}
              className="w-full min-h-[48px] px-4 py-3 text-left text-sm font-medium text-zinc-100 hover:bg-white/5 active:bg-white/10 flex items-center gap-3"
            >
              <Eye className="w-4 h-4 text-sky-400" />
              <span>Message Info &amp; Seen By</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onReply();
              onClose();
            }}
            className="w-full min-h-[48px] px-4 py-3 text-left text-sm font-medium text-zinc-100 hover:bg-white/5 active:bg-white/10 flex items-center gap-3"
          >
            <Reply className="w-4 h-4 text-violet-400" />
            <span>{replyLabel}</span>
          </button>
          {message.text && (
            <button
              type="button"
              onClick={() => {
                onCopy();
                onClose();
              }}
              className="w-full min-h-[48px] px-4 py-3 text-left text-sm font-medium text-zinc-100 hover:bg-white/5 active:bg-white/10 flex items-center gap-3"
            >
              <Copy className="w-4 h-4 text-zinc-400" />
              <span>Copy Text</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onForward();
              onClose();
            }}
            className="w-full min-h-[48px] px-4 py-3 text-left text-sm font-medium text-zinc-100 hover:bg-white/5 active:bg-white/10 flex items-center gap-3"
          >
            <Forward className="w-4 h-4 text-sky-400" />
            <span>Forward</span>
          </button>
          {onToggleStar && !message.is_deleted && (
            <button
              type="button"
              onClick={() => {
                onToggleStar();
                onClose();
              }}
              className="w-full min-h-[48px] px-4 py-3 text-left text-sm font-medium text-zinc-100 hover:bg-white/5 active:bg-white/10 flex items-center gap-3"
            >
              <Star
                className={`w-4 h-4 ${
                  isStarred ? 'text-amber-400 fill-amber-400' : 'text-amber-400'
                }`}
              />
              <span>{isStarred ? 'Unstar Message' : 'Star Message'}</span>
            </button>
          )}
          {canPin && (
            <button
              type="button"
              onClick={() => {
                onPin();
                onClose();
              }}
              className="w-full min-h-[48px] px-4 py-3 text-left text-sm font-medium text-zinc-100 hover:bg-white/5 active:bg-white/10 flex items-center gap-3"
            >
              <Pin className="w-4 h-4 text-amber-400" />
              <span>Pin in Chat</span>
            </button>
          )}
          {isMine && !message.is_deleted && message.type === 'text' && onEdit && (
            <button
              type="button"
              onClick={() => {
                onEdit();
                onClose();
              }}
              className="w-full min-h-[48px] px-4 py-3 text-left text-sm font-medium text-zinc-100 hover:bg-white/5 active:bg-white/10 flex items-center gap-3"
            >
              <Pencil className="w-4 h-4 text-emerald-400" />
              <span>Edit Message</span>
            </button>
          )}
          {isMine && !message.is_deleted && onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete();
                onClose();
              }}
              className="w-full min-h-[48px] px-4 py-3 text-left text-sm font-medium text-rose-400 hover:bg-rose-500/10 active:bg-rose-500/20 flex items-center gap-3"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Message</span>
            </button>
          )}
          {!isMine && !message.is_deleted && onReport && (
            <button
              type="button"
              onClick={() => {
                onReport();
                onClose();
              }}
              className="w-full min-h-[48px] px-4 py-3 text-left text-sm font-medium text-rose-400 hover:bg-rose-500/10 active:bg-rose-500/20 flex items-center gap-3"
            >
              <Flag className="w-4 h-4" />
              <span>Report Message</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
