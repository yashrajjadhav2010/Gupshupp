import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  Cake,
  Check,
  Clock,
  Eye,
  EyeOff,
  Megaphone,
  Repeat2,
  Sparkles,
  Tv,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { parseAmaNotification } from '../../lib/ama';
import { canViewerSeeBlink, isUserMentionedInBlink } from '../../lib/blinkExtras';
import { getVisibleBirthdayFriends, openBirthdayWishComposer } from '../../lib/birthdays';
import { OFFICIAL_ALERT_CATEGORIES, parseOfficialAlertNotification } from '../../lib/officialAlerts';
import { getFollowingIdSet } from '../../lib/privacy';
import { getSparkCollab } from '../../lib/sparkContent';
import { parseWatchPartyNotification } from '../../lib/watchParty';
import { getUserAvatarFallback } from '../../services/avatarService';
import { AppTab, BlinkStory, FollowRequest } from '../../types';
import { AnswerAmaModal, AmaAnswerSource } from '../blinks/AnswerAmaModal';
import { ReshareToBlinkModal } from '../blinks/ReshareToBlinkModal';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenBlink?: (authorId: string, blinkId?: string) => void;
  onOpenChat?: (chatId: string) => void;
  onNavigateTab?: (tab: AppTab) => void;
  onViewProfile?: (userId: string) => void;
  onJoinWatchParty?: (code: string) => void;
}

export function NotificationsModal({
  isOpen,
  onClose,
  onOpenBlink,
  onOpenChat,
  onNavigateTab,
  onViewProfile,
  onJoinWatchParty,
}: NotificationsModalProps) {
  const {
    currentUser,
    users,
    notifications,
    follows,
    followRequests,
    blinks,
    sparks,
    usersById,
    markAllNotificationsRead,
    followUser,
    unfollowUser,
    respondFollowRequest,
    respondSparkCollab,
    markAmaQuestionAnswered,
  } = useApp();
  const [repostBlink, setRepostBlink] = useState<BlinkStory | null>(null);
  const [answerAmaTarget, setAnswerAmaTarget] = useState<
    (AmaAnswerSource & { notificationId: string }) | null
  >(null);
  const [approvedFollowReqs, setApprovedFollowReqs] = useState<FollowRequest[]>([]);
  const [processingReqIds, setProcessingReqIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (isOpen) {
      markAllNotificationsRead();
    } else {
      setApprovedFollowReqs([]);
      setProcessingReqIds({});
    }
  }, [isOpen]);

  if (!isOpen || !currentUser) return null;

  const incomingFollowReqs = followRequests.filter(
    (r) => r.target_id === currentUser.id && r.status === 'pending'
  );
  const pendingReqIdSet = new Set(incomingFollowReqs.map((r) => r.id));
  const visibleApprovedReqs = approvedFollowReqs.filter((r) => !pendingReqIdSet.has(r.id));
  const pendingCollabSparks = sparks.filter((s) => {
    const collab = getSparkCollab(s);
    return Boolean(collab && collab.status === 'pending' && collab.userId === currentUser.id);
  });
  const followingIds = getFollowingIdSet(follows, currentUser.id);
  const birthdaySummary = getVisibleBirthdayFriends(users, currentUser.id, followingIds, {
    maxDaysAhead: 2,
  });
  const birthdaysList = [...birthdaySummary.today, ...birthdaySummary.upcoming];
  const requestedIds = new Set(
    followRequests
      .filter((r) => r.requester_id === currentUser.id && r.status === 'pending')
      .map((r) => r.target_id)
  );
  const nowMs = Date.now();

  const handleRespondRequest = async (req: FollowRequest, action: 'accepted' | 'declined') => {
    if (processingReqIds[req.id]) return;
    setProcessingReqIds((prev) => ({ ...prev, [req.id]: true }));
    try {
      if (action === 'accepted') {
        setApprovedFollowReqs((prev) => [
          req,
          ...prev.filter((r) => r.id !== req.id && r.requester_id !== req.requester_id),
        ]);
      } else {
        setApprovedFollowReqs((prev) => prev.filter((r) => r.id !== req.id));
      }
      await respondFollowRequest(req, action);
    } finally {
      setProcessingReqIds((prev) => {
        const next = { ...prev };
        delete next[req.id];
        return next;
      });
    }
  };

  const renderFollowBackButton = (targetUserId: string) => {
    const iFollow = followingIds.has(targetUserId);
    const requested = requestedIds.has(targetUserId);
    return (
      <button
        type="button"
        onClick={() => (iFollow || requested ? unfollowUser(targetUserId) : followUser(targetUserId))}
        className={`min-h-[34px] px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition-all ${
          iFollow
            ? 'bg-white/10 hover:bg-white/15 text-zinc-200 border border-white/10'
            : requested
            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
            : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white shadow-sm shadow-fuchsia-950/30'
        }`}
      >
        {iFollow ? (
          <>
            <UserCheck className="w-3.5 h-3.5" />
            <span>Following</span>
          </>
        ) : requested ? (
          <>
            <Clock className="w-3.5 h-3.5" />
            <span>Requested</span>
          </>
        ) : (
          <>
            <UserPlus className="w-3.5 h-3.5" />
            <span>Follow Back</span>
          </>
        )}
      </button>
    );
  };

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
          {/* Today & Upcoming Friend Birthdays */}
          {birthdaysList.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <Cake className="w-3.5 h-3.5 text-amber-400" />
                <span>Birthdays</span>
              </div>
              {birthdaysList.map((entry) => (
                <div
                  key={`notif_bday_${entry.user.id}`}
                  className={`flex items-center justify-between gap-2 p-3 rounded-2xl border ${
                    entry.status.isToday
                      ? 'bg-gradient-to-r from-amber-500/15 via-fuchsia-500/10 to-[#0c0e14] border-amber-400/35'
                      : 'bg-[#0c0e14] border-white/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (!onViewProfile) return;
                      onClose();
                      onViewProfile(entry.user.id);
                    }}
                    className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                  >
                    <img
                      src={entry.user.avatar_url || getUserAvatarFallback(entry.user.handle)}
                      alt={entry.user.display_name}
                      referrerPolicy="no-referrer"
                      className={`w-9 h-9 rounded-full object-cover shrink-0 ${
                        entry.status.isToday ? 'ring-2 ring-amber-400' : ''
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                        <span className="truncate">{entry.user.display_name}</span>
                        <VerificationBadge tier={getUserVerificationTier(entry.user)} size="xs" />
                      </div>
                      <div className="text-[11px] text-amber-200/90 truncate">
                        {entry.status.isToday
                          ? entry.settings.showYear
                            ? `Turning ${entry.status.turningAge} today`
                            : 'Birthday today'
                          : entry.status.isTomorrow
                          ? `Tomorrow · ${entry.status.formattedShort}`
                          : `${entry.status.formattedShort}`}{' '}
                        · {entry.status.zodiac.emoji} {entry.status.zodiac.name}
                      </div>
                    </div>
                  </button>
                  {entry.status.isToday ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        openBirthdayWishComposer(entry.user.id);
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-fuchsia-500 text-zinc-950 text-[11px] font-extrabold whitespace-nowrap shrink-0 active:scale-95 transition-all"
                    >
                      Send Wish
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-zinc-400 shrink-0 font-mono-num">
                      {entry.status.isTomorrow ? '1d' : `${entry.status.daysUntil}d`}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Pending & Recently Approved Follow Requests */}
          {(incomingFollowReqs.length > 0 || visibleApprovedReqs.length > 0) && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-zinc-400">Follow Requests</div>
              {incomingFollowReqs.map((req) => {
                const actor = usersById[req.requester_id];
                const isBusy = Boolean(processingReqIds[req.id]);
                return (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-[#0c0e14] border border-violet-500/25"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!onViewProfile || !actor) return;
                        onClose();
                        onViewProfile(actor.id);
                      }}
                      className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                    >
                      <img
                        src={actor?.avatar_url || getUserAvatarFallback(actor?.handle || 'u')}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                          <span className="truncate">{actor?.display_name || 'User'}</span>
                          <VerificationBadge tier={getUserVerificationTier(actor)} size="xs" />
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">@{actor?.handle}</div>
                      </div>
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRespondRequest(req, 'accepted')}
                        aria-label="Approve follow request"
                        className="min-h-[34px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1 active:scale-95 transition-all"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Confirm</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRespondRequest(req, 'declined')}
                        aria-label="Decline follow request"
                        className="min-h-[34px] min-w-[34px] p-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-60 text-zinc-300 flex items-center justify-center active:scale-95 transition-all"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {visibleApprovedReqs.map((req) => {
                const actor = usersById[req.requester_id];
                return (
                  <div
                    key={`approved_${req.id}`}
                    className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-[#0c0e14] border border-emerald-500/25"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!onViewProfile || !actor) return;
                        onClose();
                        onViewProfile(actor.id);
                      }}
                      className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                    >
                      <img
                        src={actor?.avatar_url || getUserAvatarFallback(actor?.handle || 'u')}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                          <span className="truncate">{actor?.display_name || 'User'}</span>
                          <VerificationBadge tier={getUserVerificationTier(actor)} size="xs" />
                        </div>
                        <div className="text-[11px] text-emerald-300/90 truncate">
                          @{actor?.handle || 'user'} · Approved
                        </div>
                      </div>
                    </button>
                    {renderFollowBackButton(req.requester_id)}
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
          birthdaysList.length === 0 &&
          incomingFollowReqs.length === 0 &&
          visibleApprovedReqs.length === 0 &&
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
                        src={sender?.avatar_url || getUserAvatarFallback(sender?.handle || 'tashaan')}
                        alt={sender?.display_name || 'Tashaan'}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-emerald-400/35 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap text-xs">
                          <span className="font-bold text-white inline-flex items-center gap-1">
                            <span>{sender?.display_name || 'Tashaan'}</span>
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
                            {officialItem.body.replace(/[*`]/g, '')}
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

              const wpNotif = parseWatchPartyNotification(n);
              if (wpNotif) {
                const hostActor = usersById[n.actor_id];
                return (
                  <div
                    key={n.id}
                    className="p-3 rounded-2xl bg-gradient-to-br from-violet-950/40 via-[#0c0e14] to-fuchsia-950/30 border border-fuchsia-500/30 space-y-2.5"
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={
                          hostActor?.avatar_url ||
                          getUserAvatarFallback(hostActor?.handle || wpNotif.hostName)
                        }
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-fuchsia-400/40 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-fuchsia-300">
                          <Tv className="w-3 h-3" />
                          <span>
                            {wpNotif.kind === 'invite'
                              ? 'Watch Party Invitation'
                              : 'Friend Live Watch Party'}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-200 mt-0.5 break-words">
                          <b className="text-white">{wpNotif.hostName}</b>{' '}
                          {wpNotif.kind === 'invite'
                            ? 'invited you to watch together in '
                            : 'started a public Watch Party: '}
                          <b className="text-fuchsia-300">“{wpNotif.roomName}”</b>
                        </p>
                        {wpNotif.videoTitle && (
                          <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                            Playing: {wpNotif.videoTitle}
                          </p>
                        )}
                        <div className="text-[10px] text-zinc-500 mt-1 font-mono-num">
                          #{wpNotif.code} · {new Date(n.created_at).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    {onJoinWatchParty && (
                      <div className="pl-12">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onJoinWatchParty(wpNotif.code);
                          }}
                          className="min-h-[34px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white text-[11px] font-bold inline-flex items-center gap-1.5 active:scale-95 transition-all"
                        >
                          <Tv className="w-3.5 h-3.5" />
                          <span>Join Watch Party</span>
                        </button>
                      </div>
                    )}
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

              const isFollowNotif =
                n.type === 'follow' &&
                Boolean(n.actor_id) &&
                n.actor_id !== currentUser.id &&
                follows.some(
                  (f) => f.follower_id === n.actor_id && f.following_id === currentUser.id
                );

              return (
                <div
                  key={n.id}
                  className="p-3 rounded-2xl bg-[#0c0e14] border border-white/5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (!onViewProfile || !actor) return;
                          onClose();
                          onViewProfile(actor.id);
                        }}
                        className="shrink-0 rounded-full"
                      >
                        <img
                          src={actor?.avatar_url || getUserAvatarFallback(actor?.handle || 'u')}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover"
                        />
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-zinc-200">
                          <button
                            type="button"
                            onClick={() => {
                              if (!onViewProfile || !actor) return;
                              onClose();
                              onViewProfile(actor.id);
                            }}
                            className="font-bold text-white inline-flex items-center gap-1 align-bottom text-left hover:underline"
                          >
                            <span>{actor?.display_name || 'Someone'}</span>
                            <VerificationBadge tier={getUserVerificationTier(actor)} size="xs" />
                          </button>{' '}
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
                    {isFollowNotif && renderFollowBackButton(n.actor_id)}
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
