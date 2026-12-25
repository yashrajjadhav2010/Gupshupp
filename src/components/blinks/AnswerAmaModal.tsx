import React, { useEffect, useState } from 'react';
import { Check, EyeOff, Globe, Loader2, Music2, Sparkles, Star, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { AmaAnswerBlinkPayload, encodeBlinkResharePayload } from '../../lib/blinkExtras';
import { BLINK_GRADIENTS } from '../../lib/constants';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { BlinkStory, MusicTrack } from '../../types';
import { MusicPickerModal } from '../chat/MusicPickerModal';
import { BlinkReshareCard } from './BlinkReshareCard';
import { CloseFriendsModal } from './CloseFriendsModal';

export interface AmaAnswerSource {
  questionId: string;
  questionText: string;
  promptText?: string;
}

interface AnswerAmaModalProps {
  source: AmaAnswerSource | null;
  onClose: () => void;
  onPublished?: (blink: BlinkStory) => Promise<void> | void;
}

const MAX_ANSWER_CHARS = 220;

export function AnswerAmaModal({ source, onClose, onPublished }: AnswerAmaModalProps) {
  const { currentUser, createBlink } = useApp();
  const [answerText, setAnswerText] = useState('');
  const [gradientStyle, setGradientStyle] = useState(BLINK_GRADIENTS[0]);
  const [musicTrack, setMusicTrack] = useState<MusicTrack | null>(null);
  const [showMusicModal, setShowMusicModal] = useState(false);
  const [closeFriendsOnly, setCloseFriendsOnly] = useState(false);
  const [showCloseFriendsModal, setShowCloseFriendsModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [publishedSuccess, setPublishedSuccess] = useState(false);

  useEffect(() => {
    if (!source) return;
    setAnswerText('');
    setGradientStyle(BLINK_GRADIENTS[Math.floor(Math.random() * BLINK_GRADIENTS.length)] || BLINK_GRADIENTS[0]);
    setMusicTrack(null);
    setCloseFriendsOnly(false);
    setPublishedSuccess(false);
  }, [source?.questionId]);

  if (!source || !currentUser) return null;

  const closeFriendsCount = currentUser.vault_settings?.closeFriendsIds?.length || 0;

  const previewPayload: AmaAnswerBlinkPayload = {
    kind: 'ama_answer',
    questionId: source.questionId,
    questionText: source.questionText,
    promptText: source.promptText,
    answerText: answerText.trim() || 'Tap below to write your answer...',
    recipientId: currentUser.id,
    recipientHandle: currentUser.handle,
    recipientName: currentUser.display_name,
    recipientAvatar: currentUser.avatar_url || '',
  };

  const handlePublish = async () => {
    const cleanAnswer = answerText.trim().slice(0, MAX_ANSWER_CHARS);
    if (!cleanAnswer || submitting) return;
    if (containsRestrictedEmoji(cleanAnswer)) {
      notifyRestrictedEmoji();
      return;
    }
    setSubmitting(true);
    try {
      const payload: AmaAnswerBlinkPayload = {
        ...previewPayload,
        answerText: cleanAnswer,
      };
      const created = await createBlink({
        mediaType: 'text',
        imageUrl: encodeBlinkResharePayload(payload),
        textContent: '',
        gradientStyle,
        fontStyle: 'bold',
        moodTag: '🤫 Q&A',
        closeFriendsOnly,
        mentions: [],
        musicTrack,
      });

      if (created) {
        await onPublished?.(created);
        setPublishedSuccess(true);
        window.setTimeout(() => {
          onClose();
        }, 450);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[92] bg-black/85 backdrop-blur-xl flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[92dvh] overflow-y-auto shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <EyeOff className="w-4 h-4 text-fuchsia-400" />
            <span>Answer Anon Q&amp;A on Blink</span>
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

        {/* Live Blink Card Preview */}
        <div
          className={`relative w-full aspect-[9/11] rounded-3xl overflow-hidden border border-white/15 bg-gradient-to-br ${gradientStyle} flex flex-col items-center justify-center p-4 select-none`}
        >
          {musicTrack && (
            <div className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-[11px] font-semibold text-fuchsia-200 max-w-[180px] truncate flex items-center gap-1">
              <Music2 className="w-3 h-3 shrink-0" />
              <span className="truncate">{musicTrack.title}</span>
            </div>
          )}
          <div className="w-full scale-[0.92] origin-center">
            <BlinkReshareCard payload={previewPayload} interactive={false} />
          </div>
        </div>

        {/* Gradient Picker */}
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

        {/* Reply Input */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-400">
            <span>Your Reply</span>
            <span className="font-mono-num">
              {answerText.length}/{MAX_ANSWER_CHARS}
            </span>
          </div>
          <textarea
            rows={2}
            value={answerText}
            onChange={(e) => setAnswerText(sanitizeRestrictedInput(e.target.value.slice(0, MAX_ANSWER_CHARS)).value)}
            placeholder="Write your reply to share on your 24h Blink..."
            autoFocus
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500 resize-none"
          />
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

        {/* Audience Toggle */}
        <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-2 space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setCloseFriendsOnly(false)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                !closeFriendsOnly ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-zinc-200'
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
                  ? 'Only your Close Friends will see this reply.'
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

        <button
          type="button"
          disabled={!answerText.trim() || submitting || publishedSuccess}
          onClick={() => void handlePublish()}
          className={`w-full min-h-[46px] py-3 rounded-2xl disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-all ${
            publishedSuccess
              ? 'bg-emerald-600'
              : closeFriendsOnly
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600'
              : 'bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-500'
          }`}
        >
          {publishedSuccess ? (
            <>
              <Check className="w-4 h-4" />
              <span>Posted to your Blink!</span>
            </>
          ) : submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Posting Answer...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Post Answer to Blink (24h)</span>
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
