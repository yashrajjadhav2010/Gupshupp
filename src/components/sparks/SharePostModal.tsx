import React, { useState } from 'react';
import { Check, ChevronRight, Download, ImageDown, Loader2, Send, Sparkles, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getSparkPrimaryImageUrl, getSparkSummaryText, parseSparkContent } from '../../lib/sparkContent';
import { getGroupAvatarFallback, getUserAvatarFallback } from '../../services/avatarService';
import { SparkPost } from '../../types';
import { ReshareToBlinkModal } from '../blinks/ReshareToBlinkModal';
import {
  canUserPostToChannel,
  getChatVerificationTier,
  VerificationBadge,
} from '../common/VerificationBadge';
import {
  downloadCleanSparkPhoto,
  generateWatermarkedSparkCard,
} from './WatermarkShareService';

interface SharePostModalProps {
  spark: SparkPost | null;
  onClose: () => void;
}

export function SharePostModal({ spark, onClose }: SharePostModalProps) {
  const { currentUser, chats, usersById, sendMessage } = useApp();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [showShareToBlink, setShowShareToBlink] = useState(false);
  const [downloadingCard, setDownloadingCard] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState('');

  if (!spark || !currentUser) return null;

  const visibleChats = chats.filter((c) => !c.deleted_by?.includes(currentUser.id));
  const sparkParsed = parseSparkContent(spark.image_url);
  const primaryPhoto =
    sparkParsed.kind === 'photo'
      ? sparkParsed.imageUrl
      : sparkParsed.kind === 'carousel'
      ? sparkParsed.slides[0]?.imageUrl
      : '';
  const sparkAuthor = usersById[spark.author_id];

  const handleDownloadWatermarked = async () => {
    if (downloadingCard) return;
    setDownloadingCard(true);
    setDownloadStatus('');
    try {
      const { dataUrl, filename } = await generateWatermarkedSparkCard(spark, sparkAuthor);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setDownloadStatus('Watermarked card saved!');
      window.setTimeout(() => setDownloadStatus(''), 2500);
    } catch {
      setDownloadStatus('Could not export card right now');
    } finally {
      setDownloadingCard(false);
    }
  };

  const handleDownloadCleanPhoto = async () => {
    if (!primaryPhoto) return;
    await downloadCleanSparkPhoto(
      primaryPhoto,
      `tashaan-photo-${sparkAuthor?.handle || 'spark'}.jpg`
    );
    setDownloadStatus('Photo download started');
    window.setTimeout(() => setDownloadStatus(''), 2500);
  };

  const toggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleShare = async () => {
    if (selectedIds.length === 0 || sending) return;
    setSending(true);
    try {
      const parsed = parseSparkContent(spark.image_url);
      const summaryText = getSparkSummaryText(spark);
      const coverUrl = getSparkPrimaryImageUrl(spark.image_url);
      for (const cid of selectedIds) {
        await sendMessage({
          chatId: cid,
          text: summaryText,
          type: 'spark_share',
          mediaUrl: coverUrl,
          mediaMeta: {
            sparkId: spark.id,
            authorId: spark.author_id,
            sparkKind: parsed.kind,
            sparkThemeId:
              parsed.kind === 'photo' || parsed.kind === 'carousel' ? undefined : parsed.themeId,
            pollOptionsCount: parsed.kind === 'poll' ? parsed.poll.options.length : undefined,
            threadCount: parsed.kind === 'thread' ? parsed.items.length : undefined,
            slideCount: parsed.kind === 'carousel' ? parsed.slides.length : undefined,
          },
        });
      }
      setSelectedIds([]);
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 flex flex-col max-h-[82dvh] sm:max-h-[75dvh] shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-2.5 shrink-0" />
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <span className="text-sm font-bold text-white">Share Spark</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share sheet"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Share to 24h Blink (Story) Option */}
        <button
          type="button"
          onClick={() => setShowShareToBlink(true)}
          className="mt-3 w-full p-3 rounded-2xl bg-gradient-to-r from-violet-600/20 via-fuchsia-600/20 to-pink-600/20 hover:from-violet-600/30 hover:via-fuchsia-600/30 hover:to-pink-600/30 border border-fuchsia-500/35 flex items-center justify-between gap-3 active:scale-[0.99] transition-all shrink-0"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full p-[2px] bg-gradient-to-tr from-violet-500 via-fuchsia-500 to-amber-400 shrink-0">
              <div className="w-full h-full rounded-full bg-[#11121A] flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-fuchsia-300" />
              </div>
            </div>
            <div className="text-left min-w-0">
              <div className="text-xs font-bold text-white truncate">Add Spark to your Blink</div>
              <div className="text-[11px] text-zinc-300 truncate">
                Reshare as a 24h story card with music & caption
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-fuchsia-300 shrink-0" />
        </button>

        {/* Download / Watermark Share Row */}
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 shrink-0">
          <button
            type="button"
            disabled={downloadingCard}
            onClick={() => void handleDownloadWatermarked()}
            className={`min-h-[42px] px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-bold text-white flex items-center justify-center gap-1.5 active:scale-[0.99] transition-all ${
              primaryPhoto ? '' : 'sm:col-span-2'
            }`}
          >
            {downloadingCard ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-fuchsia-400" />
            ) : (
              <Download className="w-3.5 h-3.5 text-fuchsia-400" />
            )}
            <span>Download Watermarked Card</span>
          </button>

          {primaryPhoto && (
            <button
              type="button"
              onClick={() => void handleDownloadCleanPhoto()}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1.5 active:scale-[0.99] transition-all"
            >
              <ImageDown className="w-3.5 h-3.5 text-sky-400" />
              <span>Save Photo</span>
            </button>
          )}
        </div>

        {downloadStatus && (
          <div className="mt-2 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300 text-center shrink-0">
            {downloadStatus}
          </div>
        )}

        <div className="pt-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
          Send to Chat
        </div>

        <div className="flex-1 overflow-y-auto py-2 space-y-1.5">
          {visibleChats.map((c) => {
            const otherId = !c.is_group
              ? c.participants.find((id) => id !== currentUser.id) || ''
              : '';
            const other = otherId ? usersById[otherId] : null;
            const name = c.is_group ? c.group_name || 'Group' : other?.display_name || 'Chat';
            const avatar = c.is_group
              ? c.group_avatar || getGroupAvatarFallback(name)
              : other?.avatar_url || getUserAvatarFallback(other?.handle || 'u');
            const picked = selectedIds.includes(c.id);
            const canPost = canUserPostToChannel(c, currentUser.id);

            return (
              <button
                key={c.id}
                type="button"
                disabled={!canPost}
                onClick={() => canPost && toggle(c.id)}
                className={`w-full min-h-[52px] flex items-center justify-between gap-3 p-2.5 rounded-2xl border active:scale-[0.99] transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                  picked
                    ? 'bg-violet-600/20 border-violet-500/50'
                    : 'bg-[#0c0e14] border-white/5'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={avatar}
                    alt={name}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover"
                  />
                  <span className="text-xs font-semibold text-white truncate flex items-center gap-1 min-w-0">
                    <span className="truncate">{name}</span>
                    <VerificationBadge
                      tier={getChatVerificationTier(c, usersById, currentUser.id)}
                      size="xs"
                    />
                  </span>
                </div>
                {!canPost ? (
                  <span className="text-[11px] font-semibold text-zinc-400 shrink-0">
                    Admins only
                  </span>
                ) : (
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                      picked ? 'bg-fuchsia-600 border-fuchsia-400 text-white' : 'border-white/20'
                    }`}
                  >
                    {picked && <Check className="w-3 h-3" />}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={selectedIds.length === 0 || sending}
          onClick={handleShare}
          className="mt-2 w-full min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>Send to {selectedIds.length} chat{selectedIds.length === 1 ? '' : 's'}</span>
        </button>
      </div>

      <ReshareToBlinkModal
        source={showShareToBlink ? { kind: 'spark', spark } : null}
        onClose={() => setShowShareToBlink(false)}
        onPublished={() => {
          setShowShareToBlink(false);
          onClose();
        }}
      />
    </div>
  );
}
