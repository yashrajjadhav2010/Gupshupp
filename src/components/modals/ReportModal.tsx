import React, { useEffect, useState } from 'react';
import { AlertTriangle, Ban, CheckCircle2, Flag, Loader2, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  REPORT_REASONS,
  ReportReason,
  ReportTargetType,
  submitModerationReport,
} from '../../services/reportService';

export interface ReportTarget {
  targetType: ReportTargetType;
  targetId: string;
  reportedUserId: string;
  reportedHandle?: string;
  reportedName?: string;
  contentPreview?: string;
}

interface ReportModalProps {
  target: ReportTarget | null;
  onClose: () => void;
  onSubmitted?: (message: string) => void;
}

const TARGET_LABEL: Record<ReportTargetType, string> = {
  user: 'Report Account',
  spark: 'Report Spark',
  blink: 'Report Blink',
  message: 'Report Message',
};

export function ReportModal({ target, onClose, onSubmitted }: ReportModalProps) {
  const { currentUser, blockedUsers, toggleBlockUser } = useApp();
  const [reason, setReason] = useState<ReportReason>('Harassment or bullying');
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setReason('Harassment or bullying');
    setDetails('');
    setAlsoBlock(false);
    setSubmitting(false);
    setSubmittedId(null);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onClose]);

  if (!target || !currentUser) return null;

  const isAlreadyBlocked = blockedUsers.some(
    (b) => b.blocker_id === currentUser.id && b.blocked_id === target.reportedUserId
  );
  const canOfferBlock =
    target.reportedUserId !== currentUser.id && !isAlreadyBlocked;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const created = await submitModerationReport({
        reporterId: currentUser.id,
        targetType: target.targetType,
        targetId: target.targetId,
        reportedUserId: target.reportedUserId,
        reason,
        details,
        contentPreview: target.contentPreview,
      });

      if (alsoBlock && canOfferBlock) {
        await toggleBlockUser(target.reportedUserId);
      }

      setSubmittedId(created.id);
      onSubmitted?.('Report submitted for safety review');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={TARGET_LABEL[target.targetType]}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl flex flex-col max-h-[90dvh] shadow-2xl overflow-hidden"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 shrink-0" />

        <header className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
              <Flag className="w-4 h-4 text-rose-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-white truncate">
                {TARGET_LABEL[target.targetType]}
              </h2>
              <p className="text-[11px] text-zinc-400 truncate">
                {target.reportedHandle
                  ? `@${target.reportedHandle}`
                  : target.reportedName || 'Safety moderation review'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="min-w-[38px] min-h-[38px] rounded-xl bg-white/[0.05] hover:bg-white/10 flex items-center justify-center text-zinc-300 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {submittedId ? (
          <div className="p-6 text-center space-y-4 pb-[max(1.75rem,env(safe-area-inset-bottom))]">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-extrabold text-white">Thanks for letting us know</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Your report has been logged for review under Tashaan Community Guidelines.
                {alsoBlock && canOfferBlock ? ' This account has also been blocked.' : ''}
              </p>
              <p className="text-[11px] font-mono text-zinc-500 pt-1">
                Reference: {submittedId}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-xs font-bold text-white hover:opacity-95 transition-opacity"
            >
              Done
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="flex-1 overflow-y-auto px-5 py-4 space-y-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
          >
            {target.contentPreview && (
              <div className="rounded-2xl bg-[#0c0e14] border border-white/10 px-3.5 py-2.5 text-xs text-zinc-300">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-0.5">
                  Reported item
                </div>
                <p className="line-clamp-2 text-zinc-200">{target.contentPreview}</p>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-bold text-zinc-200">
                Why are you reporting this?
              </div>
              <div className="space-y-1.5">
                {REPORT_REASONS.map((item) => {
                  const selected = reason === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setReason(item)}
                      className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl border text-left text-xs font-semibold flex items-center justify-between transition-colors ${
                        selected
                          ? 'bg-rose-500/15 border-rose-400/55 text-white'
                          : 'bg-[#0c0e14] border-white/10 text-zinc-300 hover:bg-white/[0.04]'
                      }`}
                    >
                      <span>{item}</span>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                          selected ? 'border-rose-400 bg-rose-500' : 'border-zinc-600'
                        }`}
                      >
                        {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="report-details-input" className="block text-xs font-bold text-zinc-200">
                Additional context (optional)
              </label>
              <textarea
                id="report-details-input"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                maxLength={350}
                rows={3}
                placeholder="Share any details that help moderators review this quickly..."
                className="w-full rounded-2xl bg-[#0c0e14] border border-white/10 focus:border-fuchsia-500 px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none resize-none"
              />
            </div>

            {canOfferBlock && (
              <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-[#0c0e14] border border-white/10 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={alsoBlock}
                  onChange={(e) => setAlsoBlock(e.target.checked)}
                  className="accent-rose-500 rounded"
                />
                <Ban className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="text-xs text-zinc-200">
                  Also block {target.reportedHandle ? `@${target.reportedHandle}` : 'this user'} immediately
                </span>
              </label>
            )}

            <div className="flex items-start gap-2 text-[11px] text-zinc-400 px-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>Reports are confidential—the reported user is not notified who submitted them.</span>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[44px] rounded-2xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 min-h-[44px] rounded-2xl bg-gradient-to-r from-rose-600 to-fuchsia-600 text-xs font-bold text-white flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <Flag className="w-3.5 h-3.5" />
                    <span>Submit Report</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
