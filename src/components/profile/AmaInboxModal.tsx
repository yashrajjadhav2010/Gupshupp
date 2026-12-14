import React, { useMemo, useState } from 'react';
import { Check, EyeOff, MessageSquareQuote, Sparkles, Trash2, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  AMA_PROMPT_PRESETS,
  AmaInboxItem,
  DEFAULT_AMA_PROMPT,
  parseAmaNotification,
} from '../../lib/ama';
import { AnswerAmaModal, AmaAnswerSource } from '../blinks/AnswerAmaModal';

interface AmaInboxModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AmaInboxModal({ isOpen, onClose }: AmaInboxModalProps) {
  const {
    currentUser,
    notifications,
    updateVaultSettings,
    markAmaQuestionAnswered,
    deleteAmaQuestion,
  } = useApp();

  const [promptDraft, setPromptDraft] = useState(
    currentUser?.vault_settings?.amaPrompt || DEFAULT_AMA_PROMPT
  );
  const [savedPromptNotice, setSavedPromptNotice] = useState(false);
  const [answerTarget, setAnswerTarget] = useState<
    (AmaAnswerSource & { notificationId: string }) | null
  >(null);

  const amaItems = useMemo(() => {
    const out: AmaInboxItem[] = [];
    for (const n of notifications) {
      const parsed = parseAmaNotification(n);
      if (parsed) out.push(parsed);
    }
    return out.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [notifications]);

  if (!isOpen || !currentUser) return null;

  const amaEnabled = currentUser.vault_settings?.amaEnabled !== false;
  const unansweredCount = amaItems.filter((q) => !q.answered).length;

  const handleSavePrompt = async (nextPrompt: string) => {
    const clean = nextPrompt.trim().slice(0, 90) || DEFAULT_AMA_PROMPT;
    setPromptDraft(clean);
    await updateVaultSettings({ amaPrompt: clean });
    setSavedPromptNotice(true);
    window.setTimeout(() => setSavedPromptNotice(false), 1800);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col max-h-[88dvh] shadow-2xl space-y-4"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />

        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-rose-500 via-fuchsia-600 to-amber-500 flex items-center justify-center shrink-0">
              <EyeOff className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                Anonymous Q&amp;A Inbox
              </h3>
              <p className="text-[11px] text-zinc-400 truncate">
                {unansweredCount > 0
                  ? `${unansweredCount} new anonymous ${unansweredCount === 1 ? 'question' : 'questions'}`
                  : 'True anonymity — sender identity is never saved'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Anonymous Q&A Inbox"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Box Settings */}
        <div className="rounded-2xl bg-[#0c0e15] border border-white/10 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold text-white">Accept Profile Questions</div>
              <div className="text-[11px] text-zinc-400 truncate">
                Let friends drop anonymous messages on your profile
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={amaEnabled}
              onClick={() => void updateVaultSettings({ amaEnabled: !amaEnabled })}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                amaEnabled ? 'bg-fuchsia-600' : 'bg-white/15'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  amaEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {amaEnabled && (
            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-zinc-300">
                  Your Box Prompt
                </label>
                {savedPromptNotice && (
                  <span className="text-[11px] font-semibold text-emerald-400 inline-flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    Saved
                  </span>
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSavePrompt(promptDraft);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={promptDraft}
                  onChange={(e) => setPromptDraft(e.target.value.slice(0, 90))}
                  placeholder={DEFAULT_AMA_PROMPT}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                />
                <button
                  type="submit"
                  className="min-h-[36px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white shrink-0"
                >
                  Save
                </button>
              </form>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {AMA_PROMPT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => void handleSavePrompt(preset)}
                    className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-fuchsia-500/20 border border-white/10 text-[11px] text-zinc-300 hover:text-white whitespace-nowrap shrink-0 transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Questions List */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
          {amaItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 py-10 px-4 text-center space-y-2">
              <MessageSquareQuote className="w-7 h-7 text-fuchsia-400 mx-auto" />
              <p className="text-xs font-bold text-white">No anonymous questions yet</p>
              <p className="text-[11px] text-zinc-400 max-w-xs mx-auto">
                Friends visiting your profile can send you anonymous questions — reply straight to
                your Blink anytime.
              </p>
            </div>
          ) : (
            amaItems.map((item) => (
              <div
                key={item.notificationId}
                className={`rounded-2xl border p-3.5 space-y-2.5 ${
                  item.answered
                    ? 'bg-[#0c0e14]/70 border-white/10'
                    : 'bg-gradient-to-br from-fuchsia-950/35 via-[#11121A] to-violet-950/25 border-fuchsia-500/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-fuchsia-300">
                      <EyeOff className="w-3 h-3 shrink-0" />
                      <span>Anonymous</span>
                      <span className="text-zinc-500 font-normal normal-case">
                        · {new Date(item.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-white leading-snug break-words">
                      “{item.question}”
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteAmaQuestion(item.notificationId)}
                    title="Delete question"
                    aria-label="Delete anonymous question"
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-400 truncate">
                    {item.answered ? 'Answered on Blink' : 'Waiting for your reply'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setAnswerTarget({
                        notificationId: item.notificationId,
                        questionId: item.id,
                        questionText: item.question,
                        promptText: item.prompt,
                      })
                    }
                    className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 active:scale-95 transition-all shrink-0 ${
                      item.answered
                        ? 'bg-white/10 hover:bg-white/15 text-zinc-200'
                        : 'bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-500 text-white shadow-md shadow-fuchsia-600/25'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{item.answered ? 'Answer Again' : 'Answer on Blink'}</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <AnswerAmaModal
        source={answerTarget}
        onClose={() => setAnswerTarget(null)}
        onPublished={async (blink) => {
          if (answerTarget?.notificationId) {
            await markAmaQuestionAnswered(answerTarget.notificationId, blink.id);
          }
        }}
      />
    </div>
  );
}
