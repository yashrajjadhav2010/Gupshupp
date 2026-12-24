import React from 'react';
import { ArrowLeftRight, ArrowUpRight, MapPin, Sparkles, Users } from 'lucide-react';
import {
  RECAP_2026_CHAPTERS,
  RECAP_2026_THEMES,
  normalizeRecap2026Payload,
  openGroupRecap2026Viewer,
  openRecap2026Viewer,
  resolveRecap2026Personality,
} from '../../lib/recap2026';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { Recap2026GroupCardMeta, Recap2026Payload } from '../../types';

interface Recap2026MessageBubbleProps {
  recap: Recap2026Payload;
  caption?: string;
  chatId?: string;
  viewerAllowCompare?: boolean;
}

export function Recap2026MessageBubble({
  recap: rawRecap,
  caption,
  chatId,
  viewerAllowCompare,
}: Recap2026MessageBubbleProps) {
  const recap = normalizeRecap2026Payload(rawRecap);
  const theme = RECAP_2026_THEMES[recap.themeId] || RECAP_2026_THEMES.violet_prism;
  const isLight = Boolean(theme.isLight);
  const personality = resolveRecap2026Personality(recap);
  const coverPhoto =
    recap.unforgettable?.favoritePhotoUrl ||
    recap.moments.find((m) => Boolean(m.photoUrl))?.photoUrl;
  const sharedChapterMeta = recap.sharedChapterId
    ? RECAP_2026_CHAPTERS.find((c) => c.id === recap.sharedChapterId)
    : undefined;

  const summaryParts: string[] = [];
  if (recap.moments.length > 0) {
    summaryParts.push(`${recap.moments.length} moment${recap.moments.length === 1 ? '' : 's'}`);
  }
  if (recap.places.length > 0) {
    summaryParts.push(`${recap.places.length} place${recap.places.length === 1 ? '' : 's'}`);
  }
  if (recap.shoutouts.length > 0) {
    summaryParts.push(`${recap.shoutouts.length} shoutout${recap.shoutouts.length === 1 ? '' : 's'}`);
  }

  return (
    <div
      className={`w-[272px] sm:w-[308px] rounded-2xl border overflow-hidden shadow-xl ${theme.cardClass} ${theme.borderClass}`}
    >
      {coverPhoto ? (
        <div className="relative h-32 overflow-hidden">
          <img
            src={optimizeCloudinaryUrl(coverPhoto, { width: 640 })}
            alt={recap.headline}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
          <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between gap-2 text-[10px] font-bold text-violet-200 uppercase tracking-wider">
            <span className="truncate">
              {sharedChapterMeta
                ? `${sharedChapterMeta.kicker} · ${sharedChapterMeta.shortLabel}`
                : `2026 Recap · ${personality.meta.title}`}
            </span>
            {recap.moodEmoji && <span className="text-sm">{recap.moodEmoji}</span>}
          </div>
        </div>
      ) : (
        <div className={`h-1.5 w-full bg-gradient-to-r ${theme.swatchClass}`} />
      )}

      <div className="p-3.5 space-y-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={recap.authorAvatar || getUserAvatarFallback(recap.authorHandle)}
            alt={recap.authorName}
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-full object-cover border border-white/20 shrink-0"
          />
          <div className="min-w-0 flex-1">
            {!coverPhoto && (
              <div className={`text-[10px] font-bold uppercase tracking-wider truncate ${theme.accentTextClass}`}>
                {sharedChapterMeta
                  ? `${sharedChapterMeta.kicker} · ${sharedChapterMeta.shortLabel}`
                  : `2026 Recap · ${personality.meta.title}`}
              </div>
            )}
            <div
              className={`text-sm font-black leading-snug truncate ${
                isLight ? 'text-stone-950' : 'text-white'
              }`}
            >
              {sharedChapterMeta ? sharedChapterMeta.title : recap.headline}
            </div>
            <div
              className={`text-[11px] truncate ${
                isLight ? 'text-stone-600' : 'text-zinc-400'
              }`}
            >
              By {recap.authorName.split(' ')[0]} · @{recap.authorHandle}
            </div>
          </div>
        </div>

        {caption && caption.trim() && caption.trim() !== recap.headline && (
          <p
            className={`text-xs leading-relaxed line-clamp-2 ${
              isLight ? 'text-stone-800' : 'text-violet-100/85'
            }`}
          >
            {caption}
          </p>
        )}

        {(summaryParts.length > 0 || recap.places.length > 0 || (recap.allowStatComparison && viewerAllowCompare)) && (
          <div
            className={`text-[11px] space-y-1 pt-1.5 border-t ${
              isLight ? 'border-stone-900/10 text-stone-700' : 'border-white/10 text-zinc-300'
            }`}
          >
            {summaryParts.length > 0 && <div>{summaryParts.join(' · ')}</div>}
            {recap.places.length > 0 && (
              <div className="flex items-center gap-1 truncate">
                <MapPin className={`w-3 h-3 shrink-0 ${theme.accentTextClass}`} />
                <span className="truncate">{recap.places.slice(0, 3).join(', ')}</span>
              </div>
            )}
            {recap.allowStatComparison && viewerAllowCompare && (
              <div className={`flex items-center gap-1 font-semibold ${theme.accentTextClass}`}>
                <ArrowLeftRight className="w-3 h-3 shrink-0" />
                <span>Mutual 2026 stat comparison ready</span>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openRecap2026Viewer(recap, {
              initialChapterId: recap.sharedChapterId,
              sourceChatId: chatId,
            });
          }}
          className={`w-full min-h-[42px] px-3.5 rounded-xl text-xs font-extrabold flex items-center justify-between gap-2 hover:brightness-105 active:scale-[0.98] transition-all ${theme.buttonClass}`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{sharedChapterMeta ? 'Open Chapter' : 'Open 2026 Story'}</span>
          </span>
          <ArrowUpRight className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </div>
  );
}

interface GroupRecap2026MessageBubbleProps {
  groupRecap: Recap2026GroupCardMeta;
}

export function GroupRecap2026MessageBubble({ groupRecap }: GroupRecap2026MessageBubbleProps) {
  const theme = RECAP_2026_THEMES[groupRecap.themeId] || RECAP_2026_THEMES.violet_prism;
  const isLight = Boolean(theme.isLight);

  return (
    <div
      className={`w-[272px] sm:w-[308px] rounded-2xl border overflow-hidden shadow-xl ${theme.cardClass} ${theme.borderClass}`}
    >
      <div className={`h-1.5 w-full bg-gradient-to-r ${theme.swatchClass}`} />
      <div className="p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
          <span className={theme.accentTextClass}>2026 Group Recap</span>
          {groupRecap.includeMemberCount !== false && (
            <span className={isLight ? 'text-stone-600' : 'text-zinc-400'}>
              {groupRecap.memberCount} members
            </span>
          )}
        </div>

        <div>
          <div
            className={`text-sm font-black leading-snug ${
              isLight ? 'text-stone-950' : 'text-white'
            }`}
          >
            {groupRecap.title}
          </div>
          <p
            className={`text-xs mt-1 leading-relaxed line-clamp-2 ${
              isLight ? 'text-stone-700' : 'text-violet-100/80'
            }`}
          >
            {groupRecap.summaryLine}
          </p>
        </div>

        {groupRecap.highlights.length > 0 && (
          <div className="text-[11px] text-zinc-300 space-y-0.5 pt-1 border-t border-white/10">
            {groupRecap.highlights.slice(0, 2).map((hl) => (
              <div key={hl} className="truncate">
                · {hl}
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openGroupRecap2026Viewer(groupRecap);
          }}
          className={`w-full min-h-[40px] px-3.5 rounded-xl text-xs font-extrabold flex items-center justify-between gap-2 hover:brightness-105 active:scale-[0.98] transition-all ${theme.buttonClass}`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>Open Group Recap</span>
          </span>
          <ArrowUpRight className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </div>
  );
}
