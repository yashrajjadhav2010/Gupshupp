import React, {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  BarChart3,
  CalendarClock,
  Clock,
  EyeOff,
  ImagePlus,
  Loader2,
  Megaphone,
  Mic,
  Palette,
  Plus,
  Send,
  Smile,
  Sparkles,
  X,
} from 'lucide-react';
import { Message, UserProfile } from '../../types';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  RESTRICTED_EMOJI_ERROR,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { ExpressiveDrawerTab } from './ExpressiveMediaDrawer';
import { VoiceRecorder } from './VoiceRecorder';
import { AnimatedEmoji } from '../common/AnimatedEmoji';

export interface ChatComposerHandle {
  appendText: (snippet: string) => void;
  setText: (value: string) => void;
  getText: () => string;
  clearText: () => void;
  focus: () => void;
}

interface ChatComposerProps {
  chatId: string;
  canPostInMainFeed: boolean;
  isOfficialUpdates: boolean;
  otherUser: UserProfile | null;
  usersById: Record<string, UserProfile>;
  replyTo: Message | null;
  editingMsg: Message | null;
  stagedPhoto: { file: File; previewUrl: string } | null;
  uploadingImage: boolean;
  uploadError: string;
  isHiddenMode: boolean;
  hiddenEmoji: string;
  isViewOnceMode: boolean;
  showToolsMenu: boolean;
  showDrawer: boolean;
  drawerTab: ExpressiveDrawerTab;
  recordingVoice: boolean;
  onViewProfile: (userId: string) => void;
  onToggleChatDetails: () => void;
  onClearUploadError: () => void;
  onToggleViewOnce: () => void;
  onClearStagedPhoto: () => void;
  onStagePhotoFile: (file: File) => void;
  onCancelReplyOrModes: () => void;
  onCycleHiddenEmoji: () => void;
  onToggleToolsMenu: () => void;
  onCloseToolsMenu: () => void;
  onToggleEmojiDrawer: () => void;
  onOpenDoodleModal: () => void;
  onOpenPollModal: () => void;
  onOpenEventModal: () => void;
  onOpenScheduleModal: () => void;
  onToggleHiddenMode: () => void;
  onOpenAmaBoxModal: () => void;
  onSetRecordingVoice: (val: boolean) => void;
  onSendVoice: (url: string, duration: number, waveform: number[]) => Promise<void>;
  onSendMessageText: (trimmedText: string) => Promise<void>;
  onSendStagedPhotoWithCaption: (caption: string) => Promise<void>;
  onSaveEditText: (trimmedText: string) => Promise<void>;
  onSendTyping: (chatId: string, isTyping: boolean) => void;
  onRestrictedEmoji?: (message: string) => void;
}

const TYPING_THROTTLE_MS = 1500;
const TYPING_IDLE_TIMEOUT_MS = 2500;

export const ChatComposer = memo(
  forwardRef<ChatComposerHandle, ChatComposerProps>(function ChatComposer(
    {
      chatId,
      canPostInMainFeed,
      isOfficialUpdates,
      otherUser,
      usersById,
      replyTo,
      editingMsg,
      stagedPhoto,
      uploadingImage,
      uploadError,
      isHiddenMode,
      hiddenEmoji,
      isViewOnceMode,
      showToolsMenu,
      showDrawer,
      drawerTab,
      recordingVoice,
      onViewProfile,
      onToggleChatDetails,
      onClearUploadError,
      onToggleViewOnce,
      onClearStagedPhoto,
      onStagePhotoFile,
      onCancelReplyOrModes,
      onCycleHiddenEmoji,
      onToggleToolsMenu,
      onCloseToolsMenu,
      onToggleEmojiDrawer,
      onOpenDoodleModal,
      onOpenPollModal,
      onOpenEventModal,
      onOpenScheduleModal,
      onToggleHiddenMode,
      onOpenAmaBoxModal,
      onSetRecordingVoice,
      onSendVoice,
      onSendMessageText,
      onSendStagedPhotoWithCaption,
      onSaveEditText,
      onSendTyping,
      onRestrictedEmoji,
    },
    ref
  ) {
    const [text, setText] = useState('');
    const textRef = useRef('');
    textRef.current = text;
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);
    const typingTimeoutRef = useRef<number | null>(null);
    const lastTypingSentAtRef = useRef<number>(0);
    const typingActiveRef = useRef<boolean>(false);
    const resizeRafRef = useRef<number | null>(null);
    const lastHeightPxRef = useRef<number>(0);

    const scheduleResize = useCallback((nextValue?: string) => {
      const ta = textareaRef.current;
      if (!ta) return;
      const val = nextValue !== undefined ? nextValue : ta.value;

      // Fast path for empty/single-line short text: skip forced layout reflow if already default height
      if (!val || (!val.includes('\n') && val.length < 24 && lastHeightPxRef.current <= 44)) {
        if (lastHeightPxRef.current !== 0) {
          ta.style.height = '';
          lastHeightPxRef.current = 0;
        }
        return;
      }

      if (resizeRafRef.current !== null) {
        window.cancelAnimationFrame(resizeRafRef.current);
      }
      resizeRafRef.current = window.requestAnimationFrame(() => {
        resizeRafRef.current = null;
        const node = textareaRef.current;
        if (!node) return;
        node.style.height = 'auto';
        const nextHeight = Math.min(112, node.scrollHeight);
        node.style.height = `${nextHeight}px`;
        lastHeightPxRef.current = nextHeight;
      });
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        appendText: (snippet: string) => {
          const { value: cleanSnippet } = sanitizeRestrictedInput(snippet, onRestrictedEmoji);
          if (!cleanSnippet) return;
          setText((prev) => {
            const next = prev + cleanSnippet;
            textRef.current = next;
            scheduleResize(next);
            return next;
          });
        },
        setText: (value: string) => {
          const { value: cleanVal } = sanitizeRestrictedInput(value, onRestrictedEmoji);
          textRef.current = cleanVal;
          setText(cleanVal);
          scheduleResize(cleanVal);
        },
        getText: () => textRef.current,
        clearText: () => {
          textRef.current = '';
          setText('');
          scheduleResize('');
        },
        focus: () => {
          textareaRef.current?.focus();
        },
      }),
      [onRestrictedEmoji, scheduleResize]
    );

    // Clear pending typing timers on chat change or unmount
    useEffect(() => {
      lastTypingSentAtRef.current = 0;
      typingActiveRef.current = false;
      return () => {
        if (typingTimeoutRef.current !== null) {
          window.clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = null;
        }
        if (resizeRafRef.current !== null) {
          window.cancelAnimationFrame(resizeRafRef.current);
          resizeRafRef.current = null;
        }
      };
    }, [chatId]);

    const emitTypingThrottled = useCallback(
      (hasText: boolean) => {
        const now = Date.now();
        if (hasText) {
          if (!typingActiveRef.current || now - lastTypingSentAtRef.current >= TYPING_THROTTLE_MS) {
            onSendTyping(chatId, true);
            lastTypingSentAtRef.current = now;
            typingActiveRef.current = true;
          }
          if (typingTimeoutRef.current !== null) {
            window.clearTimeout(typingTimeoutRef.current);
          }
          typingTimeoutRef.current = window.setTimeout(() => {
            if (typingActiveRef.current) {
              onSendTyping(chatId, false);
              typingActiveRef.current = false;
            }
          }, TYPING_IDLE_TIMEOUT_MS);
        } else {
          if (typingTimeoutRef.current !== null) {
            window.clearTimeout(typingTimeoutRef.current);
            typingTimeoutRef.current = null;
          }
          if (typingActiveRef.current) {
            onSendTyping(chatId, false);
            typingActiveRef.current = false;
            lastTypingSentAtRef.current = 0;
          }
        }
      },
      [chatId, onSendTyping]
    );

    const handleInputChange = (val: string) => {
      const { value: cleanVal } = sanitizeRestrictedInput(val, onRestrictedEmoji);
      setText(cleanVal);
      scheduleResize(cleanVal);
      emitTypingThrottled(cleanVal.trim().length > 0);
    };

    const handleSendText = async (e?: React.FormEvent) => {
      e?.preventDefault();
      if (containsRestrictedEmoji(text)) {
        const cleaned = sanitizeRestrictedInput(text, onRestrictedEmoji).value;
        setText(cleaned);
        scheduleResize(cleaned);
        notifyRestrictedEmoji();
        return;
      }
      const trimmed = text.trim();

      if (stagedPhoto) {
        if (containsRestrictedEmoji(trimmed)) {
          notifyRestrictedEmoji();
          onRestrictedEmoji?.(RESTRICTED_EMOJI_ERROR);
          return;
        }
        setText('');
        scheduleResize('');
        emitTypingThrottled(false);
        await onSendStagedPhotoWithCaption(trimmed);
        return;
      }

      if (!trimmed) return;

      if (editingMsg) {
        setText('');
        scheduleResize('');
        emitTypingThrottled(false);
        await onSaveEditText(trimmed);
        return;
      }

      setText('');
      scheduleResize('');
      emitTypingThrottled(false);
      await onSendMessageText(trimmed);
    };

    const hasDraft = text.length > 0 || Boolean(stagedPhoto);
    const canSubmit = text.trim().length > 0 || Boolean(stagedPhoto);

    return (
      <footer className="relative z-20 bg-[#08090f]/95 md:bg-[#08090f]/92 md:backdrop-blur-xl border-t border-white/10 px-2.5 sm:px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2">
        {!canPostInMainFeed ? (
          <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl bg-[#111420] border border-white/[0.08]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <Megaphone className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {isOfficialUpdates ? 'Official Tashaan Updates' : 'Announcement Mode — Admins Only'}
                </div>
                <div className="text-[11px] text-zinc-400 truncate">
                  {isOfficialUpdates
                    ? `Official announcements from @${otherUser?.handle || 'tashaan'}. You can react or comment.`
                    : 'React to updates, vote in polls, or tap Comment on any post.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (isOfficialUpdates && otherUser) {
                  onViewProfile(otherUser.id);
                } else {
                  onToggleChatDetails();
                }
              }}
              className="min-h-[34px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-semibold text-zinc-200 whitespace-nowrap shrink-0"
            >
              {isOfficialUpdates ? 'Official Profile' : 'Channel Info'}
            </button>
          </div>
        ) : (
          <>
            {uploadError && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
                <span className="truncate">{uploadError}</span>
                <button
                  type="button"
                  onClick={onClearUploadError}
                  className="text-rose-300 hover:text-white shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Staged Photo Preview Strip */}
            {stagedPhoto && (
              <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-2xl bg-[#151721] border border-white/10">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={stagedPhoto.previewUrl}
                    alt="Photo preview"
                    className="w-12 h-12 rounded-xl object-cover border border-white/15 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {stagedPhoto.file.name || 'Photo ready to send'}
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      Add an optional caption below or send now
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={onToggleViewOnce}
                    aria-label="Toggle View Once"
                    className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold border flex items-center gap-1 transition-colors ${
                      isViewOnceMode
                        ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                        : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>1×</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClearStagedPhoto}
                    aria-label="Remove photo"
                    className="min-w-[34px] min-h-[34px] rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Active Reply / Edit / Spoiler / View-Once Strip */}
            {(replyTo || editingMsg || isHiddenMode || isViewOnceMode) && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#151721] border border-white/10 text-xs">
                <div className="flex items-stretch gap-2 min-w-0 flex-1 overflow-hidden">
                  <span
                    className={`w-[3px] rounded-full shrink-0 ${
                      editingMsg ? 'bg-emerald-400' : 'bg-fuchsia-400'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1 overflow-hidden">
                    {editingMsg ? (
                      <span className="text-emerald-300 font-semibold truncate">
                        Editing: {editingMsg.text}
                      </span>
                    ) : replyTo ? (
                      <span className="text-zinc-200 truncate">
                        Replying to{' '}
                        <span className="font-bold text-fuchsia-300">
                          {usersById[replyTo.sender_id]?.display_name || 'User'}
                        </span>
                        <span className="text-zinc-400"> · {replyTo.text || replyTo.type}</span>
                      </span>
                    ) : null}

                    {isHiddenMode && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 font-semibold">
                        Spoiler {hiddenEmoji}
                        <button
                          type="button"
                          onClick={onCycleHiddenEmoji}
                          className="underline ml-1"
                        >
                          change
                        </button>
                      </span>
                    )}

                    {isViewOnceMode && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-300 font-semibold">
                        <EyeOff className="w-3 h-3" />
                        View-Once Active
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onCancelReplyOrModes}
                  aria-label="Cancel reply or mode"
                  className="text-zinc-400 hover:text-white shrink-0 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Composer Tools Popover */}
            {showToolsMenu && (
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2 p-2.5 rounded-2xl bg-[#11121A]/98 md:backdrop-blur-2xl border border-white/12 shadow-2xl">
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => {
                    onCloseToolsMenu();
                    fileInputRef.current?.click();
                  }}
                  className="min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl hover:bg-white/[0.06] active:scale-95 transition-colors text-[11px] font-semibold text-zinc-200 whitespace-nowrap disabled:opacity-50"
                >
                  <span className="w-8 h-8 rounded-xl bg-pink-500/15 border border-pink-400/25 flex items-center justify-center">
                    {uploadingImage ? (
                      <Loader2 className="w-4 h-4 animate-spin text-fuchsia-400" />
                    ) : (
                      <ImagePlus className="w-4 h-4 text-pink-400" />
                    )}
                  </span>
                  <span>Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseToolsMenu();
                    onOpenDoodleModal();
                  }}
                  className="min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl hover:bg-white/[0.06] active:scale-95 transition-colors text-[11px] font-semibold text-zinc-200 whitespace-nowrap"
                >
                  <span className="w-8 h-8 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/25 flex items-center justify-center">
                    <Palette className="w-4 h-4 text-fuchsia-400" />
                  </span>
                  <span>Doodle</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseToolsMenu();
                    onOpenPollModal();
                  }}
                  className="min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl hover:bg-white/[0.06] active:scale-95 transition-colors text-[11px] font-semibold text-zinc-200 whitespace-nowrap"
                >
                  <span className="w-8 h-8 rounded-xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center">
                    <BarChart3 className="w-4 h-4 text-violet-400" />
                  </span>
                  <span>Poll</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseToolsMenu();
                    onOpenEventModal();
                  }}
                  className="min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl hover:bg-white/[0.06] active:scale-95 transition-colors text-[11px] font-semibold text-zinc-200 whitespace-nowrap"
                >
                  <span className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center">
                    <CalendarClock className="w-4 h-4 text-amber-400" />
                  </span>
                  <span>Event</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseToolsMenu();
                    onOpenScheduleModal();
                  }}
                  className="min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl hover:bg-white/[0.06] active:scale-95 transition-colors text-[11px] font-semibold text-zinc-200 whitespace-nowrap"
                >
                  <span className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/25 flex items-center justify-center">
                    <Clock className="w-4 h-4 text-sky-400" />
                  </span>
                  <span>Schedule</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseToolsMenu();
                    onToggleHiddenMode();
                  }}
                  className={`min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl active:scale-95 transition-colors text-[11px] font-semibold whitespace-nowrap ${
                    isHiddenMode
                      ? 'bg-amber-500/20 border border-amber-400/40 text-amber-200'
                      : 'hover:bg-white/[0.06] text-zinc-200'
                  }`}
                >
                  <span className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center">
                    <AnimatedEmoji emoji={hiddenEmoji} size="sm" animate="hover" />
                  </span>
                  <span>Spoiler</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseToolsMenu();
                    onToggleViewOnce();
                  }}
                  className={`min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl active:scale-95 transition-colors text-[11px] font-semibold whitespace-nowrap ${
                    isViewOnceMode
                      ? 'bg-rose-500/20 border border-rose-400/40 text-rose-200'
                      : 'hover:bg-white/[0.06] text-zinc-200'
                  }`}
                >
                  <span className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-400/25 flex items-center justify-center">
                    <EyeOff className="w-4 h-4 text-rose-400" />
                  </span>
                  <span>View Once</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseToolsMenu();
                    onOpenAmaBoxModal();
                  }}
                  className="min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl hover:bg-white/[0.06] active:scale-95 transition-colors text-[11px] font-semibold text-zinc-200 whitespace-nowrap"
                >
                  <span className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                  </span>
                  <span>Anon Q&amp;A</span>
                </button>
              </div>
            )}

            {recordingVoice ? (
              <VoiceRecorder
                onCancel={() => onSetRecordingVoice(false)}
                onSendVoice={onSendVoice}
              />
            ) : (
              <form onSubmit={handleSendText} className="flex items-end gap-1.5 sm:gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onStagePhotoFile(f);
                    e.target.value = '';
                  }}
                  className="hidden"
                />

                <div
                  key="composer-bar"
                  className="flex-1 min-w-0 flex items-end bg-[#151721] border border-white/10 focus-within:border-violet-500/80 transition-colors duration-150 rounded-2xl gap-1 pl-1.5 pr-1.5"
                >
                  <div className="flex items-center gap-0.5 pb-1 shrink-0">
                    <button
                      type="button"
                      onClick={onToggleToolsMenu}
                      title="More Chat Tools"
                      aria-label="More Chat Tools"
                      className={`w-8 h-8 flex items-center justify-center rounded-xl active:scale-95 transition-colors shrink-0 ${
                        showToolsMenu
                          ? 'bg-violet-600 text-white'
                          : 'text-zinc-300 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <Plus className={`w-4 h-4 transition-transform ${showToolsMenu ? 'rotate-45' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={onToggleEmojiDrawer}
                      title="Emoji, GIFs, Music & Games"
                      aria-label="Emoji, GIFs, Music & Games"
                      className={`w-8 h-8 flex items-center justify-center rounded-xl active:scale-95 transition-colors shrink-0 ${
                        showDrawer && drawerTab === 'emoji'
                          ? 'bg-fuchsia-600 text-white'
                          : showDrawer
                          ? 'bg-fuchsia-600/80 text-white'
                          : 'text-zinc-300 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <Smile className="w-4 h-4" />
                    </button>
                  </div>

                  <textarea
                    ref={textareaRef}
                    key="composer-input"
                    rows={1}
                    value={text}
                    onChange={(e) => handleInputChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendText();
                      }
                    }}
                    placeholder={
                      stagedPhoto
                        ? 'Add a caption...'
                        : editingMsg
                        ? 'Edit message...'
                        : isHiddenMode
                        ? 'Write a hidden spoiler message...'
                        : 'Message...'
                    }
                    className="flex-1 min-w-0 bg-transparent py-2.5 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none resize-none max-h-28 overflow-y-auto leading-snug"
                  />

                  {!hasDraft && (
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      title="Send photo"
                      aria-label="Send photo"
                      className="mb-1 w-8 h-8 flex items-center justify-center rounded-xl text-zinc-400 hover:text-pink-300 hover:bg-white/10 active:scale-95 transition-colors shrink-0 disabled:opacity-50"
                    >
                      <ImagePlus className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {canSubmit ? (
                  <button
                    type="submit"
                    disabled={uploadingImage}
                    aria-label="Send message"
                    className="min-w-[44px] min-h-[42px] px-3.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white hover:opacity-95 active:scale-95 transition-opacity flex items-center justify-center shrink-0 disabled:opacity-60"
                  >
                    {uploadingImage ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSetRecordingVoice(true)}
                    title="Record Voice Note"
                    aria-label="Record Voice Note"
                    className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-2xl bg-[#151721] border border-white/[0.07] text-zinc-300 hover:text-fuchsia-400 active:scale-95 transition-colors shrink-0"
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                )}
              </form>
            )}
          </>
        )}
      </footer>
    );
  })
);
