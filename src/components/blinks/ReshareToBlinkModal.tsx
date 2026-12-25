import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Flame,
  Globe,
  Loader2,
  Music2,
  Repeat2,
  Star,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  buildBlinkRepostPayload,
  buildSparkResharePayload,
  encodeBlinkResharePayload,
  isCloseFriendsBlink,
} from '../../lib/blinkExtras';
import { BLINK_GRADIENTS } from '../../lib/constants';
import { applyMentionSuggestion, getActiveMentionQuery } from '../../lib/mentions';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { BlinkStory, MusicTrack, SparkPost, UserProfile } from '../../types';
import { MusicPickerModal } from '../chat/MusicPickerModal';
import { MentionSuggestionList } from '../common/MentionAutocomplete';
import { BlinkReshareCard } from './BlinkReshareCard';
import { CloseFriendsModal } from './CloseFriendsModal';

export type ReshareToBlinkSource =
  | { kind: 'blink'; blink: BlinkStory }
  | { kind: 'spark'; spark: SparkPost };

interface ReshareToBlinkModalProps {
  source: ReshareToBlinkSource | null;
  onClose: () => void;
  onPublished?: (blink: BlinkStory) => void;
}

const MAX_NOTE_CHARS = 140;

export function ReshareToBlinkModal({ source, onClose, onPublished }: ReshareToBlinkModalProps) {
  const { currentUser, usersById, createBlink } = useApp();
  const [gradientStyle, setGradientStyle] = useState(BLINK_GRADIENTS[0]);
  const [commentary, setCommentary] = useState('');
  const [cursorPos, setCursorPos] = useState(0);
  const [musicTrack, setMusicTrack] = useState<MusicTrack | null>(null);
  const [showMusicModal, setShowMusicModal] = useState(false);
  const [closeFriendsOnly, setCloseFriendsOnly] = useState(false);
  const [showCloseFriendsModal, setShowCloseFriendsModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [publishedSuccess, setPublishedSuccess] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const sourceId = source ? (source.kind === 'blink' ? source.blink.id : source.spark.id) : null;

  useEffect(() => {
    if (!source) return;
    setCommentary('');
    setCursorPos(0);
    setPublishedSuccess(false);
    if (source.kind === 'blink') {
      setGradientStyle(source.blink.gradient_style || BLINK_GRADIENTS[0]);
      setMusicTrack(source.blink.music_track || null);
      setCloseFriendsOnly(isCloseFriendsBlink(source.blink));
    } else {
      setGradientStyle(BLINK_GRADIENTS[0]);
      setMusicTrack(source.spark.music_track || null);
      setCloseFriendsOnly(false);
    }
  }, [source?.kind, sourceId]);

  const payload = useMemo(() => {
    if (!source) return null;
    if (source.kind === 'blink') {
      return buildBlinkRepostPayload(source.blink, usersById[source.blink.author_id]);
    }
    return buildSparkResharePayload(source.spark, usersById[source.spark.author_id], usersById);
  }, [source, usersById]);

  if (!source || !payload || !currentUser) return null;

  const closeFriendsCount = currentUser.vault_settings?.closeFriendsIds?.length || 0;
  const activeMention = getActiveMentionQuery(commentary, cursorPos);

  const handleSelectMention = (u: UserProfile) => {
    if (!activeMention) return;
    const { nextText, nextCursor } = applyMentionSuggestion(
      commentary,
      activeMention.startIndex,
      activeMention.endIndex,
      u.handle,
      MAX_NOTE_CHARS
    );
    setCommentary(nextText);
    setCursorPos(nextCursor);
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const handlePublish = async () => {
    if (submitting) return;
    if (containsRestrictedEmoji(commentary)) {
      notifyRestrictedEmoji();
      return;
    }
    setSubmitting(true);
    try {
      const encodedPayload = encodeBlinkResharePayload(payload);
      const notifyTargetId =
        payload.kind === 'blink_repost' ? payload.originalAuthorId : payload.authorId;
      const notifyMessage =
        payload.kind === 'blink_repost'
          ? 'reposted your Blink to their story'
          : 'shared your Spark to their Blink';

      const created = await createBlink({
        mediaType: 'text',
        imageUrl: encodedPayload,
        textContent: commentary.trim(),
        gradientStyle,
        fontStyle: 'bold',
        moodTag: payload.kind === 'blink_repost' ? '🔁 Repost' : '🔥 Spark',
        closeFriendsOnly,
        mentions: [],
        musicTrack,
        reshareNotify:
          notifyTargetId && notifyTargetId !== currentUser.id
            ? { recipientId: notifyTargetId, message: notifyMessage }
            : null,
      });

      if (created) {
        setPublishedSuccess(true);
        window.setTimeout(() => {
          onPublished?.(created);
          onClose();
        }, 450);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isBlinkRepost = source.kind === 'blink';

  return (
    <div
      onClick={onClose}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[90] bg-black/85 backdrop-blur-xl flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[92dvh] overflow-y-auto shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            {isBlinkRepost ? (
              <Repeat2 className="w-4 h-4 text-fuchsia-400" />
            ) : (
              <Flame className="w-4 h-4 text-fuchsia-400" />
            )}
            <span>{isBlinkRepost ? 'Add Mentioned Blink to Story' : 'Share Spark to Blink'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live 9:13 Blink Story Preview */}
        <div
          className={`relative w-full aspect-[9/12] rounded-3xl overflow-hidden border border-white/15 bg-gradient-to-br ${gradientStyle} flex flex-col items-center justify-center p-4 gap-3 select-none`}
        >
          {musicTrack && (
            <div className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-[11px] font-semibold text-fuchsia-200 max-w-[180px] truncate flex items-center gap-1">
              <Music2 className="w-3 h-3 shrink-0" />
              <span className="truncate">{musicTrack.title}</span>
            </div>
          )}

          <div className="w-full scale-[0.92] origin-center">
            <BlinkReshareCard payload={payload} interactive={false} />
          </div>

          {commentary.trim() && (
            <div className="relative z-10 max-w-[92%] px-3.5 py-1.5 rounded-2xl bg-black/55 backdrop-blur-md border border-white/15 text-xs font-bold text-white text-center shadow-lg">
              {commentary}
            </div>
          )}
        </div>

        {/* Backdrop Gradient Swatches */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          {BLINK_GRADIENTS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGradientStyle(g)}
              aria-label="Choose background gradient"
              className={`w-7 h-7 rounded-full bg-gradient-to-br ${g} shrink-0 border-2 transition-transform ${
                gradientStyle === g ? 'border-white scale-110' : 'border-transparent'
              }`}
            />
          ))}
        </div>

        {/* Optional Note + Mention Suggestions */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={commentary}
              onChange={(e) => {
                const { value: next } = sanitizeRestrictedInput(e.target.value.slice(0, MAX_NOTE_CHARS));
                setCommentary(next);
                setCursorPos(e.target.selectionStart ?? next.length);
              }}
              onClick={(e) => setCursorPos(e.currentTarget.selectionStart ?? commentary.length)}
              onKeyUp={(e) => setCursorPos(e.currentTarget.selectionStart ?? commentary.length)}
              placeholder="Add a caption or shoutout... (@ to mention)"
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
            />
            <span className="text-[11px] font-mono-num text-zinc-500 shrink-0">
              {commentary.length}/{MAX_NOTE_CHARS}
            </span>
          </div>
          {activeMention && (
            <MentionSuggestionList
              query={activeMention.query}
              excludeUserId={currentUser.id}
              onSelect={handleSelectMention}
            />
          )}
        </div>

        {/* Music Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMusicModal(true)}
            className="flex-1 min-h-[40px] py-2 px-3 rounded-xl bg-[#0c0e14] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1.5 hover:border-fuchsia-500/40 transition-colors"
          >
            <Music2 className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <span className="truncate">
              {musicTrack ? `${musicTrack.title} · Change` : 'Add Song'}
            </span>
          </button>
          {musicTrack && (
            <button
              type="button"
              onClick={() => setMusicTrack(null)}
              aria-label="Remove song"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#0c0e14] border border-white/10 text-zinc-400 hover:text-rose-400"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Audience Selector */}
        <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-2 space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setCloseFriendsOnly(false)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                !closeFriendsOnly
                  ? 'bg-white/15 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Everyone</span>
            </button>
            <button
              type="button"
              onClick={() => setCloseFriendsOnly(true)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                closeFriendsOnly
                  ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Star className="w-3.5 h-3.5 fill-current" />
              <span>Close Friends ({closeFriendsCount})</span>
            </button>
          </div>
          {closeFriendsOnly && (
            <div className="flex items-center justify-between gap-2 px-1 text-[11px]">
              <span className="text-zinc-400">
                {closeFriendsCount > 0
                  ? 'Only your Close Friends will see this Blink.'
                  : 'Add friends to your Close Friends list.'}
              </span>
              <button
                type="button"
                onClick={() => setShowCloseFriendsModal(true)}
                className="text-emerald-400 hover:text-emerald-300 font-bold whitespace-nowrap shrink-0"
              >
                Edit list
              </button>
            </div>
          )}
        </div>

        {/* Publish CTA */}
        <button
          type="button"
          disabled={submitting || publishedSuccess}
          onClick={() => void handlePublish()}
          className={`w-full min-h-[46px] py-3 rounded-2xl disabled:opacity-70 text-white text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-all ${
            publishedSuccess
              ? 'bg-emerald-600'
              : closeFriendsOnly
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600'
              : 'bg-gradient-to-r from-violet-600 to-fuchsia-600'
          }`}
        >
          {publishedSuccess ? (
            <>
              <Check className="w-4 h-4" />
              <span>Added to your Blink!</span>
            </>
          ) : submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Sharing to Blink...</span>
            </>
          ) : (
            <>
              {closeFriendsOnly ? (
                <Star className="w-3.5 h-3.5 fill-current" />
              ) : isBlinkRepost ? (
                <Repeat2 className="w-4 h-4" />
              ) : (
                <Flame className="w-4 h-4" />
              )}
              <span>
                {isBlinkRepost
                  ? closeFriendsOnly
                    ? 'Repost to Close Friends (24h)'
                    : 'Add to Your Blink (24h)'
                  : closeFriendsOnly
                  ? 'Share Spark to Close Friends (24h)'
                  : 'Share Spark to Blink (24h)'}
              </span>
            </>
          )}
        </button>
      </div>

      <MusicPickerModal
        isOpen={showMusicModal}
        onClose={() => setShowMusicModal(false)}
        onSelect={(track) => setMusicTrack(track)}
        selectedTrackId={musicTrack?.id}
      />

      <CloseFriendsModal
        isOpen={showCloseFriendsModal}
        onClose={() => setShowCloseFriendsModal(false)}
      />
    </div>
  );
}
