import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Bell, Check, Eye, EyeOff, Megaphone, Repeat2, Sparkles, Users, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { parseAmaNotification } from '../../lib/ama';
import { canViewerSeeBlink, isUserMentionedInBlink } from '../../lib/blinkExtras';
import { OFFICIAL_ALERT_CATEGORIES, parseOfficialAlertNotification } from '../../lib/officialAlerts';
import { getFollowingIdSet } from '../../lib/privacy';
import { getSparkCollab } from '../../lib/sparkContent';
import { getUserAvatarFallback } from '../../services/avatarService';
import { AppTab, BlinkStory } from '../../types';
import { AnswerAmaModal, AmaAnswerSource } from '../blinks/AnswerAmaModal';
import { ReshareToBlinkModal } from '../blinks/ReshareToBlinkModal';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenBlink?: (authorId: string, blinkId?: string) => void;
  onOpenChat?: (chatId: string) => void;
  onNavigateTab?: (tab: AppTab) => void;
}

export function NotificationsModal({
  isOpen,
  onClose,
  onOpenBlink,
  onOpenChat,
  onNavigateTab,
}: NotificationsModalProps) {
  const {
    currentUser,
    notifications,
    follows,
    followRequests,
    blinks,
    sparks,
    usersById,
    markAllNotificationsRead,
    respondFollowRequest,
    respondSparkCollab,
    markAmaQuestionAnswered,
  } = useApp();
  const [repostBlink, setRepostBlink] = useState<BlinkStory | null>(null);
  const [answerAmaTarget, setAnswerAmaTarget] = useState<
    (AmaAnswerSource & { notificationId: string }) | null
  >(null);

  useEffect(() => {
    if (isOpen) {
      markAllNotificationsRead();
    }
  }, [isOpen]);

  if (!isOpen || !currentUser) return null;

  const incomingFollowReqs = followRequests.filter(
    (r) => r.target_id === currentUser.id && r.status === 'pending'
  );
  const pendingCollabSparks = sparks.filter((s) => {
    const collab = getSparkCollab(s);
    return Boolean(collab && collab.status === 'pending' && collab.userId === currentUser.id);
  });
  const followingIds = getFollowingIdSet(follows, currentUser.id);
  const nowMs = Date.now();

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col max-h-[84dvh] shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-3" />
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Bell className="w-4 h-4 text-fuchsia-400" />
            <span>Notifications</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-3 space-y-3">
          {/* Pending Follow Requests */}
          {incomingFollowReqs.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-zinc-400">Follow Requests</div>
              {incomingFollowReqs.map((req) => {
                const actor = usersById[req.requester_id];
                return (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-[#0c0e14] border border-violet-500/25"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={actor?.avatar_url || getUserAvatarFallback(actor?.handle || 'u')}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                          <span className="truncate">{actor?.display_name || 'User'}</span>
                          <VerificationBadge tier={getUserVerificationTier(actor)} size="xs" />
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">@{actor?.handle}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => respondFollowRequest(req, 'accepted')}
                        className="p-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => respondFollowRequest(req, 'declined')}
                        className="p-2 rounded-xl bg-white/10 text-zinc-300"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pending Co-Author Collab Invites */}
          {pendingCollabSparks.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-violet-300 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>Co-Author Collab Invites</span>
              </div>
              {pendingCollabSparks.map((sp) => {
                const inviter = usersById[sp.author_id];
                return (
                  <div
                    key={`collab_${sp.id}`}
                    className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-[#0c0e14] border border-violet-500/30"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={inviter?.avatar_url || getUserAvatarFallback(inviter?.handle || 'u')}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          @{inviter?.handle || 'user'} invited you
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {sp.caption || 'Accept to show this Spark on both profiles'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void respondSparkCollab(sp, 'accepted')}
                        className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-[11px] font-bold"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => void respondSparkCollab(sp, 'declined')}
                        className="p-2 rounded-xl bg-white/10 text-zinc-300"
                        aria-label="Decline collab"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* General Notifications */}
          {notifications.length === 0 &&
          incomingFollowReqs.length === 0 &&
          pendingCollabSparks.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              You are all caught up!
            </div>
          ) : (
            notifications.map((n) => {
              const officialItem = parseOfficialAlertNotification(n);
              if (officialItem) {
                const sender = usersById[n.actor_id];
                const cat = OFFICIAL_ALERT_CATEGORIES[officialItem.category];
                return (
                  <div
                    key={n.id}
                    className="p-3 rounded-2xl bg-gradient-to-br from-emerald-950/35 via-[#0c0e14] to-violet-950/25 border border-emerald-500/25 space-y-2.5"
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={sender?.avatar_url || getUserAvatarFallback(sender?.handle || 'gupshup')}
                        alt={sender?.display_name || 'GupShup'}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-emerald-400/35 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap text-xs">
                          <span className="font-bold text-white inline-flex items-center gap-1">
                            <span>{sender?.display_name || 'GupShup'}</span>
                            <VerificationBadge tier="gupshup" size="xs" />
                          </span>
                          <span className={`font-bold text-[10px] uppercase tracking-wider ${cat.accentText}`}>
                            · {cat.label}
                          </span>
                        </div>
                        <p className="text-xs font-extrabold text-white mt-1 break-words">
                          {officialItem.title}
                        </p>
                        {officialItem.body && (
                          <p className="text-xs text-zinc-300 mt-0.5 line-clamp-2 break-words">
                            {officialItem.body}
                          </p>
                        )}
                        <div className="text-[10px] text-zinc-500 mt-1 font-mono-num">
                          {new Date(n.created_at).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pl-12 flex-wrap">
                      {officialItem.chatId && onOpenChat && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenChat(officialItem.chatId!);
                          }}
                          className="min-h-[34px] px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-[11px] font-bold inline-flex items-center gap-1.5 active:scale-95 transition-all"
                        >
                          <Megaphone className="w-3.5 h-3.5" />
                          <span>Open Official Chat</span>
                        </button>
                      )}
                      {officialItem.actionTab && onNavigateTab && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onNavigateTab(officialItem.actionTab!);
                          }}
                          className="min-h-[34px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-[11px] font-semibold inline-flex items-center gap-1 active:scale-95 transition-all"
                        >
                          <span>{officialItem.ctaLabel || 'Explore'}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              }

              const amaItem = parseAmaNotification(n);
              if (amaItem) {
                return (
                  <div
                    key={n.id}
                    className="p-3 rounded-2xl bg-gradient-to-br from-fuchsia-950/35 via-[#0c0e14] to-violet-950/25 border border-fuchsia-500/25 space-y-2.5"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-rose-500 via-fuchsia-600 to-amber-500 flex items-center justify-center shrink-0">
                        <EyeOff className="w-4 h-4 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-zinc-200">
                          <b className="text-white">Anonymous Q&amp;A</b>{' '}
                          <span className="text-zinc-400">sent you a question:</span>
                        </p>
                        <p className="text-xs font-bold text-white mt-1 break-words">
                          “{amaItem.question}”
                        </p>
                        <div className="text-[10px] text-zinc-500 mt-1 font-mono-num">
                          {new Date(n.created_at).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pl-12">
                      <span className="text-[11px] text-zinc-400">
                        {amaItem.answered ? 'Answered on Blink' : '100% anonymous'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setAnswerAmaTarget({
                            notificationId: amaItem.notificationId,
                            questionId: amaItem.id,
                            questionText: amaItem.question,
                            promptText: amaItem.prompt,
                          })
                        }
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 active:scale-95 transition-all ${
                          amaItem.answered
                            ? 'bg-white/10 hover:bg-white/15 text-zinc-200'
                            : 'bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-500 text-white'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{amaItem.answered ? 'Answer Again' : 'Answer on Blink'}</span>
                      </button>
                    </div>
                  </div>
                );
              }

              const actor = usersById[n.actor_id];
              const mentionedBlink =
                n.type === 'blink_mention' && n.entity_id
                  ? blinks.find(
                      (b) =>
                        b.id === n.entity_id &&
                        new Date(b.expires_at).getTime() > nowMs &&
                        canViewerSeeBlink(b, currentUser.id, usersById[b.author_id], followingIds, usersById)
                    ) || null
                  : null;
              const blinkAuthor = mentionedBlink ? usersById[mentionedBlink.author_id] : null;
              const canRepostMention =
                Boolean(mentionedBlink) &&
                (!blinkAuthor?.is_private || mentionedBlink!.author_id === currentUser.id) &&
                (isUserMentionedInBlink(mentionedBlink, currentUser) ||
                  (mentionedBlink!.author_id !== currentUser.id &&
                    n.message.toLowerCase().includes('mentioned')));

              return (
                <div
                  key={n.id}
                  className="p-3 rounded-2xl bg-[#0c0e14] border border-white/5 space-y-2.5"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={actor?.avatar_url || getUserAvatarFallback(actor?.handle || 'u')}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-zinc-200">
                        <b className="text-white inline-flex items-center gap-1 align-bottom">
                          <span>{actor?.display_name || 'Someone'}</span>
                          <VerificationBadge tier={getUserVerificationTier(actor)} size="xs" />
                        </b>{' '}
                        {n.message.startsWith('whispered privately') ? (
                          <span className="inline-flex items-center gap-1 text-fuchsia-300 font-medium">
                            <EyeOff className="w-3 h-3 inline shrink-0" />
                            <span>{n.message}</span>
                          </span>
                        ) : (
                          n.message
                        )}
                      </p>
                      <div className="text-[10px] text-zinc-500 mt-0.5 font-mono-num">
                        {new Date(n.created_at).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {mentionedBlink && (
                    <div className="flex items-center gap-2 pl-12">
                      {onOpenBlink && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenBlink(mentionedBlink.author_id, mentionedBlink.id);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5 text-zinc-300" />
                          <span>View Blink</span>
                        </button>
                      )}
                      {canRepostMention && (
                        <button
                          type="button"
                          onClick={() => setRepostBlink(mentionedBlink)}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white text-[11px] font-bold inline-flex items-center gap-1.5 active:scale-95 transition-all"
                        >
                          <Repeat2 className="w-3.5 h-3.5" />
                          <span>Add to your Blink</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <ReshareToBlinkModal
        source={repostBlink ? { kind: 'blink', blink: repostBlink } : null}
        onClose={() => setRepostBlink(null)}
      />

      <AnswerAmaModal
        source={answerAmaTarget}
        onClose={() => setAnswerAmaTarget(null)}
        onPublished={async (blink) => {
          if (answerAmaTarget?.notificationId) {
            await markAmaQuestionAnswered(answerAmaTarget.notificationId, blink.id);
          }
        }}
      />
    </div>
  );
}
