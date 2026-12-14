import React, { useEffect, useRef, useState } from 'react';
import {
  AtSign,
  BarChart3,
  Flame,
  ImagePlus,
  Loader2,
  MapPin,
  MessageSquareText,
  Music2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { applyMentionSuggestion, getActiveMentionQuery } from '../../lib/mentions';
import {
  encodeSparkPollPayload,
  encodeSparkTextPayload,
  getSparkTheme,
  SPARK_THEMES,
  SparkPostKind,
} from '../../lib/sparkContent';
import { getUserAvatarFallback } from '../../services/avatarService';
import { uploadImageToCloudinary } from '../../services/cloudinaryService';
import { MusicTrack, UserProfile } from '../../types';
import { MusicPickerModal } from '../chat/MusicPickerModal';
import { MentionSuggestionList } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface SparkCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialHashtag?: string | null;
}

type MentionableField = 'text' | 'caption' | 'pollQuestion';

const MAX_TEXT_POST_CHARS = 500;
const MAX_CAPTION_CHARS = 220;
const MAX_POLL_QUESTION_CHARS = 160;

export function SparkCreatorModal({ isOpen, onClose, initialHashtag }: SparkCreatorModalProps) {
  const { currentUser, createSpark, setActiveTab } = useApp();
  const [postKind, setPostKind] = useState<SparkPostKind>('photo');

  // Photo state
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // Twitter-style text post state
  const [textContent, setTextContent] = useState('');

  // Poll post state
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [themeId, setThemeId] = useState(SPARK_THEMES[0].id);

  // Shared metadata
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [musicTrack, setMusicTrack] = useState<MusicTrack | null>(null);
  const [musicModalOpen, setMusicModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Mention autocomplete state
  const [activeField, setActiveField] = useState<MentionableField | null>(null);
  const [cursorPos, setCursorPos] = useState<number>(0);
  const textRef = useRef<HTMLTextAreaElement | null>(null);
  const captionRef = useRef<HTMLTextAreaElement | null>(null);
  const pollQuestionRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen || !initialHashtag) return;
    const clean = initialHashtag.replace(/^#/, '').trim();
    if (!clean) return;
    const tagToken = `#${clean} `;
    setPostKind('text');
    setTextContent((prev) => (prev.trim() ? prev : tagToken));
    setCaption((prev) => (prev.trim() ? prev : tagToken));
  }, [initialHashtag, isOpen]);

  if (!isOpen) return null;

  const activeTheme = getSparkTheme(themeId);
  const cleanedPollOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
  const charsRemaining = MAX_TEXT_POST_CHARS - textContent.length;

  const activeFieldValue =
    activeField === 'text'
      ? textContent
      : activeField === 'caption'
      ? caption
      : activeField === 'pollQuestion'
      ? pollQuestion
      : '';

  const activeMention = activeField ? getActiveMentionQuery(activeFieldValue, cursorPos) : null;

  const handleSelectMention = (user: UserProfile) => {
    if (!activeField || !activeMention) return;
    const maxLen =
      activeField === 'text'
        ? MAX_TEXT_POST_CHARS
        : activeField === 'caption'
        ? MAX_CAPTION_CHARS
        : MAX_POLL_QUESTION_CHARS;

    const { nextText, nextCursor } = applyMentionSuggestion(
      activeFieldValue,
      activeMention.startIndex,
      activeMention.endIndex,
      user.handle,
      maxLen
    );

    if (activeField === 'text') setTextContent(nextText);
    else if (activeField === 'caption') setCaption(nextText);
    else setPollQuestion(nextText);

    setCursorPos(nextCursor);
    requestAnimationFrame(() => {
      const el =
        activeField === 'text'
          ? textRef.current
          : activeField === 'caption'
          ? captionRef.current
          : pollQuestionRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleTriggerMention = (field: MentionableField) => {
    const currentVal =
      field === 'text' ? textContent : field === 'caption' ? caption : pollQuestion;
    const maxLen =
      field === 'text'
        ? MAX_TEXT_POST_CHARS
        : field === 'caption'
        ? MAX_CAPTION_CHARS
        : MAX_POLL_QUESTION_CHARS;

    const el =
      field === 'text'
        ? textRef.current
        : field === 'caption'
        ? captionRef.current
        : pollQuestionRef.current;

    const insertPos =
      activeField === field && typeof el?.selectionStart === 'number'
        ? el.selectionStart
        : currentVal.length;
    const before = currentVal.slice(0, insertPos);
    const after = currentVal.slice(insertPos);
    const needsSpace = before.length > 0 && !/[\s([{"']$/.test(before);
    const addition = needsSpace ? ' @' : '@';
    const nextVal = `${before}${addition}${after}`.slice(0, maxLen);
    const nextCursor = Math.min(nextVal.length, before.length + addition.length);

    if (field === 'text') setTextContent(nextVal);
    else if (field === 'caption') setCaption(nextVal);
    else setPollQuestion(nextVal);

    setActiveField(field);
    setCursorPos(nextCursor);

    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const canSubmit =
    !submitting &&
    (postKind === 'photo'
      ? Boolean(imageUrl)
      : postKind === 'text'
      ? textContent.trim().length > 0
      : pollQuestion.trim().length > 0 && cleanedPollOptions.length >= 2);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const url = await uploadImageToCloudinary(file);
      setImageUrl(url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload photo');
    } finally {
      setUploading(false);
    }
  };

  const resetForm = () => {
    setImageUrl('');
    setUploadError('');
    setTextContent('');
    setPollQuestion('');
    setPollOptions(['', '']);
    setAllowMultiple(false);
    setThemeId(SPARK_THEMES[0].id);
    setCaption('');
    setLocation('');
    setMusicTrack(null);
    setPostKind('photo');
    setActiveField(null);
    setCursorPos(0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      let encodedMediaUrl = imageUrl;
      if (postKind === 'text') {
        encodedMediaUrl = encodeSparkTextPayload({
          text: textContent,
          themeId: 'obsidian-slate',
          fontStyle: 'sans',
        });
      } else if (postKind === 'poll') {
        encodedMediaUrl = encodeSparkPollPayload({
          themeId,
          poll: {
            question: pollQuestion.trim(),
            allowMultiple,
            options: cleanedPollOptions.map((text, idx) => ({
              id: `opt_${Date.now()}_${idx}`,
              text,
              votes: [],
            })),
          },
        });
      }

      await createSpark({
        imageUrl: encodedMediaUrl,
        caption: postKind === 'text' ? '' : caption,
        location,
        musicTrack,
      });
      resetForm();
      setActiveTab('sparks');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const submitLabel =
    postKind === 'photo'
      ? 'Publish Photo Spark'
      : postKind === 'text'
      ? 'Post'
      : 'Publish Poll';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full sm:max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[92dvh] overflow-y-auto shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Flame className="w-4 h-4 text-fuchsia-400" />
            <span>Creator Studio</span>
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

        {/* Creator Post Mode Switcher */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#0a0c12] border border-white/10">
          {(
            [
              { id: 'photo' as SparkPostKind, label: 'Photo', icon: ImagePlus },
              { id: 'text' as SparkPostKind, label: 'Text', icon: MessageSquareText },
              { id: 'poll' as SparkPostKind, label: 'Poll', icon: BarChart3 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = postKind === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setPostKind(tab.id);
                  setActiveField(null);
                }}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  active
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-md'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mode 1: Photo Post */}
        {postKind === 'photo' && (
          <>
            <label className="block cursor-pointer rounded-2xl border border-dashed border-white/20 hover:border-fuchsia-400/60 bg-[#0c0e14] overflow-hidden aspect-[4/5] max-h-[40dvh] sm:max-h-[340px] w-full flex items-center justify-center relative">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Spark upload"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center space-y-2 p-6">
                  {uploading ? (
                    <Loader2 className="w-8 h-8 animate-spin text-fuchsia-400 mx-auto" />
                  ) : (
                    <ImagePlus className="w-8 h-8 text-fuchsia-400 mx-auto" />
                  )}
                  <div className="text-xs font-semibold text-zinc-300">
                    {uploading ? 'Compressing & uploading...' : 'Tap to choose photo'}
                  </div>
                </div>
              )}
              <input type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />
            </label>

            {uploadError && (
              <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
                {uploadError}
              </div>
            )}
          </>
        )}

        {/* Mode 2: Twitter/X-style Text Post */}
        {postKind === 'text' && (
          <div className="space-y-1.5">
            <div className="rounded-2xl bg-[#0a0c12] border border-white/[0.1] p-4 space-y-3">
              <div className="flex items-start gap-3">
                <img
                  src={
                    currentUser?.avatar_url ||
                    getUserAvatarFallback(currentUser?.handle || 'user')
                  }
                  alt={currentUser?.display_name || 'You'}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover border border-white/15 shrink-0 mt-0.5"
                />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-bold text-white truncate">
                      {currentUser?.display_name || 'You'}
                    </span>
                    <VerificationBadge tier={getUserVerificationTier(currentUser)} size="xs" />
                    <span className="text-xs text-zinc-500 truncate">
                      @{currentUser?.handle || 'user'}
                    </span>
                  </div>
                  <textarea
                    ref={textRef}
                    rows={5}
                    value={textContent}
                    onFocus={(e) => {
                      setActiveField('text');
                      setCursorPos(e.target.selectionStart ?? e.target.value.length);
                    }}
                    onChange={(e) => {
                      const val = e.target.value.slice(0, MAX_TEXT_POST_CHARS);
                      setTextContent(val);
                      setActiveField('text');
                      setCursorPos(e.target.selectionStart ?? val.length);
                    }}
                    onClick={(e) => {
                      setActiveField('text');
                      setCursorPos(e.currentTarget.selectionStart ?? textContent.length);
                    }}
                    onKeyUp={(e) => {
                      setCursorPos(e.currentTarget.selectionStart ?? textContent.length);
                    }}
                    placeholder="What's happening? Type @ to mention someone..."
                    className="w-full bg-transparent text-left text-base sm:text-[15px] leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:outline-none resize-none"
                  />
                </div>
              </div>

              <div className="pt-2.5 border-t border-white/[0.08] flex items-center justify-between gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleTriggerMention('text')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 font-semibold transition-colors"
                >
                  <AtSign className="w-3 h-3" />
                  <span>Mention</span>
                </button>
                <span
                  className={`font-mono-num font-semibold ${
                    charsRemaining <= 0
                      ? 'text-rose-400'
                      : charsRemaining <= 40
                      ? 'text-amber-400'
                      : 'text-zinc-400'
                  }`}
                >
                  {textContent.length}/{MAX_TEXT_POST_CHARS}
                </span>
              </div>
            </div>

            {activeField === 'text' && activeMention && (
              <MentionSuggestionList
                query={activeMention.query}
                onSelect={handleSelectMention}
                excludeUserId={currentUser?.id}
                placement="below"
              />
            )}
          </div>
        )}

        {/* Mode 3: Poll Post */}
        {postKind === 'poll' && (
          <div className="space-y-3">
            <div
              className={`rounded-2xl ${activeTheme.bgClass} border border-white/15 p-4 space-y-3`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                    Poll Question
                  </label>
                  <button
                    type="button"
                    onClick={() => handleTriggerMention('pollQuestion')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/35 hover:bg-black/55 border border-white/15 text-[11px] font-semibold text-white/90 transition-colors"
                  >
                    <AtSign className="w-3 h-3 text-sky-300" />
                    <span>Mention</span>
                  </button>
                </div>
                <input
                  ref={pollQuestionRef}
                  type="text"
                  value={pollQuestion}
                  onFocus={(e) => {
                    setActiveField('pollQuestion');
                    setCursorPos(e.target.selectionStart ?? e.target.value.length);
                  }}
                  onChange={(e) => {
                    const val = e.target.value.slice(0, MAX_POLL_QUESTION_CHARS);
                    setPollQuestion(val);
                    setActiveField('pollQuestion');
                    setCursorPos(e.target.selectionStart ?? val.length);
                  }}
                  onClick={(e) => {
                    setActiveField('pollQuestion');
                    setCursorPos(e.currentTarget.selectionStart ?? pollQuestion.length);
                  }}
                  onKeyUp={(e) => {
                    setCursorPos(e.currentTarget.selectionStart ?? pollQuestion.length);
                  }}
                  placeholder="Ask your audience something... (@ to mention)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-base sm:text-sm font-semibold text-white placeholder:text-white/45 focus:outline-none focus:border-white/50"
                />
                {activeField === 'pollQuestion' && activeMention && (
                  <MentionSuggestionList
                    query={activeMention.query}
                    onSelect={handleSelectMention}
                    excludeUserId={currentUser?.id}
                    placement="below"
                  />
                )}
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                  Options
                </label>
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={opt}
                      onFocus={() => setActiveField(null)}
                      onChange={(e) =>
                        setPollOptions((prev) =>
                          prev.map((v, i) => (i === idx ? e.target.value.slice(0, 80) : v))
                        )
                      }
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 px-3.5 py-2 rounded-xl bg-black/35 border border-white/15 text-base sm:text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-white/50"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove option ${idx + 1}`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-black/30 hover:bg-rose-500/25 text-white/70 hover:text-rose-200 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}

                {pollOptions.length < 5 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions((prev) => [...prev, ''])}
                    className="w-full min-h-[38px] px-3 py-2 rounded-xl border border-dashed border-white/25 hover:border-white/50 text-xs font-semibold text-white/85 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Option ({pollOptions.length}/5)</span>
                  </button>
                )}
              </div>

              <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer select-none">
                <span className="text-xs font-medium text-white/85">
                  Allow multiple choices
                </span>
                <input
                  type="checkbox"
                  checked={allowMultiple}
                  onChange={(e) => setAllowMultiple(e.target.checked)}
                  className="w-4 h-4 accent-fuchsia-500 rounded"
                />
              </label>
            </div>

            {/* Poll Backdrop Swatches */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-zinc-400">Card Backdrop</span>
              <div className="flex items-center gap-1.5">
                {SPARK_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    title={t.name}
                    aria-label={`${t.name} theme`}
                    className={`w-6 h-6 rounded-full ${t.swatchClass} transition-transform ${
                      themeId === t.id
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-[#11121A] scale-105'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Caption for Photo & Poll (Text post already uses main tweet box) */}
        {postKind !== 'text' && (
          <div className="space-y-1.5">
            <div className="rounded-2xl bg-[#0c0e14] border border-white/10 focus-within:border-violet-500 transition-colors overflow-hidden">
              <textarea
                ref={captionRef}
                rows={2}
                value={caption}
                onFocus={(e) => {
                  setActiveField('caption');
                  setCursorPos(e.target.selectionStart ?? e.target.value.length);
                }}
                onChange={(e) => {
                  const val = e.target.value.slice(0, MAX_CAPTION_CHARS);
                  setCaption(val);
                  setActiveField('caption');
                  setCursorPos(e.target.selectionStart ?? val.length);
                }}
                onClick={(e) => {
                  setActiveField('caption');
                  setCursorPos(e.currentTarget.selectionStart ?? caption.length);
                }}
                onKeyUp={(e) => {
                  setCursorPos(e.currentTarget.selectionStart ?? caption.length);
                }}
                placeholder={
                  postKind === 'photo'
                    ? 'Write a caption... (@ to mention someone)'
                    : 'Add context for your poll (optional, @ to mention)...'
                }
                className="w-full px-4 pt-2.5 pb-1 bg-transparent text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none resize-none"
              />
              <div className="px-3 pb-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleTriggerMention('caption')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/[0.06] hover:bg-sky-500/20 border border-white/10 hover:border-sky-500/30 text-[11px] font-semibold text-sky-300 transition-colors"
                >
                  <AtSign className="w-3 h-3" />
                  <span>Mention</span>
                </button>
                <span className="text-[11px] font-mono-num text-zinc-500">
                  {caption.length}/{MAX_CAPTION_CHARS}
                </span>
              </div>
            </div>

            {activeField === 'caption' && activeMention && (
              <MentionSuggestionList
                query={activeMention.query}
                onSelect={handleSelectMention}
                excludeUserId={currentUser?.id}
                placement="below"
              />
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div className="relative">
            <MapPin className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location"
              className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
            />
          </div>

          <button
            type="button"
            onClick={() => setMusicModalOpen(true)}
            className="min-h-[42px] px-3 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 truncate"
          >
            <Music2 className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
            <span className="truncate">{musicTrack ? musicTrack.title : 'Add Music'}</span>
          </button>
        </div>

        <button
          type="submit"
          disabled={!canSubmit}
          className="w-full min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{submitLabel}</span>
        </button>
      </form>

      <MusicPickerModal
        isOpen={musicModalOpen}
        onClose={() => setMusicModalOpen(false)}
        onSelect={(t) => setMusicTrack(t)}
        selectedTrackId={musicTrack?.id}
      />
    </div>
  );
}
