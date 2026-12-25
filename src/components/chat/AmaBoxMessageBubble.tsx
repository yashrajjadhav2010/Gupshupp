import React, { useState } from 'react';
import { Check, EyeOff, Send, Sparkles } from 'lucide-react';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { ChatAmaBoxData, ChatAmaQuestion } from '../../types';

interface AmaBoxMessageBubbleProps {
  amaBox: ChatAmaBoxData;
  currentUserId: string;
  onSubmitQuestion: (text: string) => Promise<boolean>;
  onAnswerToBlink: (question: ChatAmaQuestion) => void;
}

export function AmaBoxMessageBubble({
  amaBox,
  currentUserId,
  onSubmitQuestion,
  onAnswerToBlink,
}: AmaBoxMessageBubbleProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sentNotice, setSentNotice] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const isHost = amaBox.hostId === currentUserId;
  const questions = amaBox.questions || [];
  const visibleQuestions = expanded ? questions : questions.slice(0, 3);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim().slice(0, 180);
    if (!clean || sending) return;
    if (containsRestrictedEmoji(clean)) {
      notifyRestrictedEmoji();
      return;
    }
    setSending(true);
    try {
      const ok = await onSubmitQuestion(clean);
      if (ok) {
        setDraft('');
        setSentNotice(true);
        window.setTimeout(() => setSentNotice(false), 2000);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-[264px] sm:w-[298px] rounded-2xl overflow-hidden bg-[#0c0e17] border border-fuchsia-500/30 shadow-xl text-left"
    >
      {/* NGL Header */}
      <div className="px-3.5 py-3 bg-gradient-to-r from-rose-500 via-fuchsia-600 to-violet-600 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-white/90 inline-flex items-center gap-1">
            <EyeOff className="w-3 h-3" />
            <span>Anonymous Q&amp;A Box</span>
          </span>
          <span className="text-[10px] font-mono-num text-white/85">
            {questions.length} {questions.length === 1 ? 'q' : 'qs'}
          </span>
        </div>
        <h4 className="text-sm font-extrabold text-white leading-snug break-words">
          {amaBox.prompt}
        </h4>
        <div className="text-[10px] text-white/80">Opened by {amaBox.hostName}</div>
      </div>

      <div className="p-3 space-y-3">
        {/* Submit Anonymous Question Form */}
        <form onSubmit={handleSubmit} className="space-y-1.5">
          {sentNotice ? (
            <div className="min-h-[38px] rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs font-bold text-emerald-300 flex items-center justify-center gap-1.5">
              <Check className="w-4 h-4" />
              <span>Sent anonymously!</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(sanitizeRestrictedInput(e.target.value.slice(0, 180)).value)}
                placeholder="Ask anonymously..."
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-400"
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                aria-label="Send anonymous question"
                className="min-w-[38px] min-h-[38px] rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white flex items-center justify-center active:scale-95 transition-all shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </form>

        {/* Questions List */}
        {questions.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-white/10">
            {visibleQuestions.map((q) => (
              <div
                key={q.id}
                className="rounded-xl bg-white/[0.05] border border-white/10 p-2.5 space-y-1.5"
              >
                <p className="text-xs font-semibold text-white leading-snug break-words">
                  “{q.text}”
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-zinc-500">Anonymous</span>
                  {(isHost || !amaBox.hostId) && (
                    <button
                      type="button"
                      onClick={() => onAnswerToBlink(q)}
                      className="text-[11px] font-bold text-fuchsia-300 hover:text-fuchsia-200 inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{q.answeredBlinkId ? 'Answer Again' : 'Answer on Blink'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
            {questions.length > 3 && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="w-full py-1 text-[11px] font-semibold text-zinc-400 hover:text-white transition-colors"
              >
                {expanded ? 'Show fewer' : `View all ${questions.length} questions`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
