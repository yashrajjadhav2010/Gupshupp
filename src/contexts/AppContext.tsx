import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppTab,
  AvatarFrameId,
  BirthdaySettings,
  BlinkComment,
  BlinkHighlight,
  BlinkHighlightItem,
  BlinkStory,
  BlinkYouTubeClip,
  BlockedUser,
  Chat,
  ChatEventData,
  ChatFilterTab,
  EventRsvpStatus,
  FollowRelation,
  FollowRequest,
  GameData,
  GameType,
  GameVariant,
  JamPlaylist,
  JamPlaylistThemeId,
  JamPlaylistTrack,
  Message,
  MessageRequest,
  MessageType,
  MusicTrack,
  NotificationItem,
  PollData,
  ProfileAuraId,
  ProfileTitleId,
  ReplyPreview,
  RewardBadgeId,
  ScheduledSpark,
  SparkAudience,
  SparkCollection,
  SparkComment,
  SparkCommentPolicy,
  SparkDraft,
  SparkPost,
  StarredMessageEntry,
  UserNote,
  UserProfile,
  UserRewardsData,
  VaultSettings,
} from '../types';
import {
  isClerkConfigured,
  isSupabaseConfigured,
  sendPresenceOfflineKeepalive,
  supabase,
} from '../lib/supabase';
import {
  isUserActuallyOnline,
  PRESENCE_HEARTBEAT_INTERVAL_MS,
} from '../lib/presence';
import { isOwnerAdminEmail } from '../lib/admin';
import { markBirthdayCompletedLocally } from '../lib/birthdays';
import { setLocallyLikedNoteId } from '../lib/notes';
import {
  CANDLE_EMOJI,
  containsRestrictedEmoji,
  getEffectiveRestrictedEmojis,
  normalizeEmojiKey,
  normalizeRestrictedEmojiList,
  notifyRestrictedEmoji,
  RESTRICTED_EMOJI_ERROR,
  setActiveUserRestrictedEmojis,
  stripRestrictedEmoji,
} from '../lib/restrictedEmoji';
import {
  DISAPPEARING_SET_AT_KEY,
  DISAPPEARING_SET_BY_KEY,
  DISAPPEARING_TIMER_KEY,
  formatDisappearingDuration,
  getChatDisappearingSeconds,
  isMessageDisappeared,
} from '../lib/disappearingMessages';
import {
  PREVIEW_BLINKS,
  PREVIEW_CHATS,
  PREVIEW_FOLLOWS,
  PREVIEW_ME_ID,
  PREVIEW_MESSAGES,
  PREVIEW_NOTIFICATIONS,
  PREVIEW_REQUESTS,
  PREVIEW_SPARKS,
  PREVIEW_SPARK_COMMENTS,
  PREVIEW_USERS,
} from '../data/previewSeed';
import { getUserAvatarFallback } from '../services/avatarService';
import { detectEmbeddedGifUrl } from '../services/giphyService';
import { syncPushPrefsToServer, triggerRemoteWebPush } from '../services/pushService';
import { playReceiveChime, playSendChime, showBrowserNotification } from '../services/soundService';
import {
  applyStreakShieldToChat,
  computeUpdatedChatStreak,
  readChatStreak,
  STREAK_NICKNAME_KEY,
} from '../services/streakService';
import {
  applyInviteeReferralReward,
  applyInviterReferralReward,
  claimDailyCheckInReward,
  createDefaultRewards,
  evaluateChatStreakRewards,
  evaluateMatchRewards,
  reconcileRewardsUnlocks,
  REFERRAL_REWARD_SHIELDS,
  REFERRAL_REWARD_XP,
  RewardGrantSummary,
} from '../lib/rewards';
import {
  clearPendingReferralRef,
  getPendingReferralRef,
  normalizePublicHandle,
} from '../lib/publicLinks';
import { hashPin } from '../services/vaultCrypto';
import {
  BROADCAST_CHAT_KEY,
  getChatVerificationTier,
  GUPSHUP_BADGE_MARKER,
  GUPSHUP_CHAT_VALUE,
  isChatBroadcastMode,
  LEGACY_GUPSHUP_BADGE_MARKER,
  OFFICIAL_BADGE_MARKER,
  OFFICIAL_CHAT_KEY,
  OFFICIAL_UPDATES_THREAD_KEY,
  VerificationTier,
} from '../components/common/VerificationBadge';
import {
  encodeOfficialAlertNotification,
  getAlertPollReactionKey,
  isAlertPollReactionKey,
  isOfficialAlertSenderEligible,
  normalizeOfficialHighlights,
  normalizeOfficialPollOptions,
  OfficialAlertActionTab,
  OfficialAlertCategory,
  OfficialAlertHighlight,
  OfficialAlertRecord,
} from '../lib/officialAlerts';
import {
  buildInvitePreviewFromChat,
  extractInviteCodeFromInput,
  generateInviteCode,
  GroupInviteConfig,
  GroupJoinRequest,
  INVITE_CONFIG_KEY,
  INVITE_REQUESTS_KEY,
  PublicGroupInvitePreview,
  readGroupInviteConfig,
  readGroupJoinRequests,
} from '../lib/groupInvites';
import {
  encodeSparkPollPayload,
  encodeSparkRepostPayload,
  getSparkCollab,
  getSparkCommentPolicy,
  getSparkPhotoTags,
  isSparkAuthorOrCollab,
  parseSparkContent,
  toggleSparkPollVote,
  updateSparkCollabInImageUrl,
  updateSparkControlsInImageUrl,
} from '../lib/sparkContent';
import { BOT_PLAYER_ID, createInitialGameData, GAME_CATALOG } from '../lib/gameEngine';
import {
  getMentionChatPreviewText,
  MentionChatCardData,
  resolveMentionedUsers,
} from '../lib/mentions';
import {
  BlinkSticker,
  buildBlinkYouTubeClipEntry,
  encodeBlinkMoodTag,
  getBlinkCoverImageUrl,
  getBlinkMentionChips,
  isBlinkStickerEntry,
  normalizeBlinkYouTubeClip,
} from '../lib/blinkExtras';
import { encodeSparkCommentBody, parseSparkCommentBody } from '../lib/commentMeta';
import { normalizeHiddenWordList } from '../lib/safetyFilters';
import {
  AMA_NOTIFICATION_ENTITY_ID,
  DEFAULT_AMA_PROMPT,
  encodeAmaNotificationMessage,
  parseAmaNotification,
  parseChatAmaBox,
} from '../lib/ama';
import {
  ChatSyncMeta,
  clearUserOfflineCache,
  deleteCachedMessage,
  enqueueOutboxMessage,
  getAllCachedMessagesGrouped,
  getAllChatSyncMeta,
  getCachedChatMessages,
  getChatSyncMeta,
  getOfflineCacheStats as readOfflineCacheStats,
  getOutboxMessages,
  loadWorkspaceSnapshot,
  OfflineCacheStats,
  OutboxQueueItem,
  putCachedMessages,
  removeOutboxMessage,
  saveChatSyncMeta,
  saveWorkspaceSnapshot,
} from '../services/offlineCacheService';

interface SendMessageInput {
  chatId: string;
  text: string;
  type?: MessageType;
  mediaUrl?: string | null;
  mediaMeta?: Record<string, any> | null;
  musicTrack?: MusicTrack | null;
  pollData?: PollData | null;
  gameData?: GameData | null;
  replyTo?: ReplyPreview | null;
  isHidden?: boolean;
  hiddenEmoji?: string;
  isViewOnce?: boolean;
  scheduledFor?: string | null;
  silent?: boolean;
  preserveDeletedBy?: boolean;
}

interface AppContextValue {
  isPreviewMode: boolean;
  previewOnboarding: boolean;
  setPreviewOnboarding: (val: boolean) => void;
  resetPreviewData: () => void;
  currentUser: UserProfile | null;
  authUserId: string | null;
  loadingProfile: boolean;
  profileServerSynced: boolean;
  profileSyncError: string | null;
  users: UserProfile[];
  usersById: Record<string, UserProfile>;
  chats: Chat[];
  activeChatId: string | null;
  setActiveChatId: (id: string | null) => void;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  chatFilter: ChatFilterTab;
  setChatFilter: (f: ChatFilterTab) => void;
  messagesByChat: Record<string, Message[]>;
  hasMoreMessagesByChat: Record<string, boolean>;
  loadChatMessages: (chatId: string, loadMore?: boolean) => Promise<void>;
  messageRequests: MessageRequest[];
  notifications: NotificationItem[];
  sparks: SparkPost[];
  sparkCommentsBySpark: Record<string, SparkComment[]>;
  blinks: BlinkStory[];
  hasMoreBlinks: boolean;
  loadingMoreBlinks: boolean;
  loadMoreBlinks: () => Promise<void>;
  loadAuthorBlinks: (authorId: string) => Promise<void>;
  blinkCommentsByBlink: Record<string, BlinkComment[]>;
  follows: FollowRelation[];
  followRequests: FollowRequest[];
  blockedUsers: BlockedUser[];
  onlineUserIds: Set<string>;
  isUserOnline: (userOrId?: UserProfile | string | null) => boolean;
  markCurrentUserOffline: () => Promise<void>;
  typingByChat: Record<string, string[]>;
  sendTyping: (chatId: string, isTyping: boolean) => void;
  soundEnabled: boolean;
  setSoundEnabled: (val: boolean) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (val: boolean | ((p: boolean) => boolean)) => void;
  showChatDetails: boolean;
  setShowChatDetails: (val: boolean | ((p: boolean) => boolean)) => void;
  isOnlineNetwork: boolean;
  pendingOutboxCount: number;
  isSyncingOutbox: boolean;
  getOfflineCacheStats: () => Promise<OfflineCacheStats>;
  clearOfflineCache: () => Promise<void>;
  vaultUnlocked: boolean;
  setVaultUnlocked: (val: boolean) => void;
  pendingDeleteChat: { chatId: string; title: string } | null;
  undoDeleteChat: () => void;
  lastStreakCelebration: { chatId: string; count: number; timestamp: number } | null;
  clearStreakCelebration: () => void;
  syncClerkUser: (clerkUser: {
    id: string;
    email?: string;
    fullName?: string;
    imageUrl?: string;
    username?: string;
  }) => Promise<void>;
  completeOnboarding: (payload: {
    handle: string;
    display_name: string;
    avatar_url: string;
    bio: string;
    vibe: string;
    interests: string[];
    birthday?: BirthdaySettings;
  }) => Promise<void>;
  updateCurrentUser: (patch: Partial<UserProfile>) => Promise<void>;
  checkUsernameAvailable: (handle: string) => Promise<boolean>;
  openOrCreateDirectChat: (
    targetUserId: string,
    initialText?: string,
    options?: { stayOnCurrentScreen?: boolean }
  ) => Promise<{ chatId?: string; requested?: boolean }>;
  createGroupChat: (payload: {
    name: string;
    description?: string;
    avatarUrl?: string;
    participantIds: string[];
    broadcastMode?: boolean;
  }) => Promise<Chat | null>;
  updateChatSettings: (chatId: string, patch: Partial<Chat>) => Promise<void>;
  togglePinChat: (chatId: string) => Promise<void>;
  toggleLockChat: (chatId: string) => Promise<void>;
  deleteChatWithUndo: (chatId: string) => void;
  markChatRead: (chatId: string) => Promise<void>;
  sendMessage: (input: SendMessageInput) => Promise<Message | null>;
  editMessage: (messageId: string, chatId: string, newText: string) => Promise<void>;
  deleteMessage: (messageId: string, chatId: string) => Promise<void>;
  toggleReaction: (message: Message, emoji: string) => Promise<void>;
  revealHiddenMessage: (message: Message) => Promise<void>;
  markViewOnceViewed: (message: Message) => Promise<void>;
  votePoll: (message: Message, optionId: string) => Promise<void>;
  voteOfficialAlertPoll: (message: Message, optionIndex: number) => Promise<void>;
  respondToChatEvent: (message: Message, status: EventRsvpStatus) => Promise<void>;
  updateGameMove: (message: Message, nextGameData: GameData) => Promise<void>;
  startInChatGame: (
    chatId: string,
    gameType: GameType,
    options?: { variant?: GameVariant; vsBot?: boolean; botDifficulty?: 'casual' | 'pro' }
  ) => Promise<void>;
  forwardMessage: (message: Message, targetChatIds: string[]) => Promise<void>;
  respondMessageRequest: (
    req: MessageRequest,
    action: 'accepted' | 'declined' | 'block'
  ) => Promise<void>;
  followUser: (targetUserId: string) => Promise<void>;
  unfollowUser: (targetUserId: string) => Promise<void>;
  removeFollower: (followerUserId: string) => Promise<void>;
  respondFollowRequest: (
    req: FollowRequest,
    action: 'accepted' | 'declined'
  ) => Promise<void>;
  toggleBlockUser: (targetUserId: string) => Promise<void>;
  toggleMuteUser: (targetUserId: string) => Promise<boolean>;
  toggleRestrictUser: (targetUserId: string) => Promise<boolean>;
  toggleFavoriteUser: (targetUserId: string) => Promise<boolean>;
  updateHiddenWords: (words: string[]) => Promise<void>;
  setBreakReminderMinutes: (minutes: 0 | 10 | 20 | 30 | 60) => Promise<void>;
  createSpark: (payload: {
    imageUrl: string;
    caption: string;
    location?: string;
    musicTrack?: MusicTrack | null;
  }) => Promise<SparkPost | null>;
  updateSparkControls: (
    spark: SparkPost,
    patch: { hideLikes?: boolean; commentPolicy?: SparkCommentPolicy; audience?: SparkAudience }
  ) => Promise<void>;
  deleteSpark: (sparkId: string) => Promise<void>;
  togglePinSpark: (sparkId: string) => Promise<'pinned' | 'unpinned' | 'limit'>;
  toggleArchiveSpark: (sparkId: string) => Promise<boolean>;
  toggleHideFeedLikeCounts: () => Promise<void>;
  saveSparkDraft: (
    draft: Omit<SparkDraft, 'id' | 'updatedAt'> & { id?: string }
  ) => Promise<SparkDraft | null>;
  deleteSparkDraft: (draftId: string) => Promise<void>;
  scheduleSpark: (
    item: Omit<ScheduledSpark, 'id' | 'createdAt'>
  ) => Promise<ScheduledSpark | null>;
  cancelScheduledSpark: (id: string) => Promise<void>;
  publishScheduledSparkNow: (id: string) => Promise<SparkPost | null>;
  loadArchivedBlinks: () => Promise<BlinkStory[]>;
  respondSparkCollab: (spark: SparkPost, action: 'accepted' | 'declined') => Promise<void>;
  repostSpark: (originalSpark: SparkPost, quoteText?: string) => Promise<SparkPost | null>;
  toggleSparkLike: (spark: SparkPost) => Promise<void>;
  voteSparkPoll: (spark: SparkPost, optionId: string) => Promise<void>;
  loadSparkComments: (sparkId: string) => Promise<void>;
  addSparkComment: (
    sparkId: string,
    text: string,
    parentId?: string | null,
    whisper?: boolean,
    gifUrl?: string | null
  ) => Promise<void>;
  approveRestrictedComment: (sparkId: string, comment: SparkComment) => Promise<void>;
  deleteSparkComment: (sparkId: string, comment: SparkComment) => Promise<void>;
  toggleSparkCommentLike: (sparkId: string, comment: SparkComment) => Promise<void>;
  togglePinSparkComment: (
    sparkId: string,
    comment: SparkComment
  ) => Promise<'pinned' | 'unpinned' | 'limit'>;
  createBlink: (payload: {
    mediaType: 'image' | 'text';
    imageUrl?: string;
    textContent?: string;
    gradientStyle?: string;
    fontStyle?: 'sans' | 'serif' | 'mono' | 'bold';
    moodTag?: string;
    closeFriendsOnly?: boolean;
    mentions?: BlinkStory['mentions'];
    musicTrack?: MusicTrack | null;
    youtubeClip?: Omit<BlinkYouTubeClip, 'userId' | 'blinkId'> | null;
    reshareNotify?: { recipientId: string; message: string } | null;
  }) => Promise<BlinkStory | null>;
  deleteBlink: (blinkId: string) => Promise<void>;
  markBlinkViewed: (blink: BlinkStory) => Promise<void>;
  toggleBlinkLike: (blink: BlinkStory) => Promise<void>;
  interactWithBlinkSticker: (
    blink: BlinkStory,
    stickerId: string,
    action:
      | { type: 'poll_vote'; optionId: string }
      | { type: 'slider_score'; value: number }
      | { type: 'question_reply'; text: string; anonymous?: boolean }
      | { type: 'countdown_toggle' }
      | { type: 'quiz_answer'; optionId: string }
      | { type: 'link_click' }
  ) => Promise<void>;
  loadBlinkComments: (blinkId: string) => Promise<void>;
  addBlinkComment: (blinkId: string, text: string) => Promise<void>;
  toggleCloseFriend: (userId: string) => Promise<void>;
  saveBlinkToHighlight: (
    item: BlinkHighlightItem,
    target: { highlightId?: string; newTitle?: string }
  ) => Promise<void>;
  removeHighlightItem: (highlightId: string, itemId: string) => Promise<void>;
  deleteHighlight: (highlightId: string) => Promise<void>;
  starredMessages: StarredMessageEntry[];
  isMessageStarred: (messageId: string) => boolean;
  toggleStarMessage: (message: Message) => Promise<void>;
  pendingJumpMessage: { chatId: string; messageId: string } | null;
  jumpToChatMessage: (chatId: string, messageId: string) => void;
  clearPendingJumpMessage: () => void;
  savedSparkIds: string[];
  savedCollections: SparkCollection[];
  toggleSaveSpark: (sparkId: string) => Promise<boolean>;
  createSparkCollection: (name: string, initialSparkId?: string) => Promise<SparkCollection | null>;
  deleteSparkCollection: (collectionId: string) => Promise<void>;
  toggleSparkInCollection: (collectionId: string, sparkId: string) => Promise<void>;
  jamPlaylists: JamPlaylist[];
  createJamPlaylist: (
    name: string,
    initialTracks?: Omit<JamPlaylistTrack, 'addedAt'>[],
    options?: { description?: string; themeId?: JamPlaylistThemeId }
  ) => Promise<JamPlaylist | null>;
  renameJamPlaylist: (playlistId: string, name: string) => Promise<void>;
  updateJamPlaylistMeta: (
    playlistId: string,
    patch: {
      name?: string;
      description?: string;
      themeId?: JamPlaylistThemeId;
      pinned?: boolean;
    }
  ) => Promise<void>;
  deleteJamPlaylist: (playlistId: string) => Promise<void>;
  duplicateJamPlaylist: (playlistId: string) => Promise<JamPlaylist | null>;
  addTrackToJamPlaylist: (
    playlistId: string,
    track: Omit<JamPlaylistTrack, 'addedAt'>
  ) => Promise<boolean>;
  removeTrackFromJamPlaylist: (playlistId: string, videoId: string) => Promise<void>;
  reorderTrackInJamPlaylist: (
    playlistId: string,
    videoId: string,
    direction: 'up' | 'down'
  ) => Promise<void>;
  toggleTrackInJamPlaylist: (
    playlistId: string,
    track: Omit<JamPlaylistTrack, 'addedAt'>
  ) => Promise<boolean>;
  markJamPlaylistPlayed: (playlistId: string) => Promise<void>;
  saveExternalJamPlaylist: (payload: {
    name: string;
    description?: string;
    themeId?: JamPlaylistThemeId;
    tracks: Omit<JamPlaylistTrack, 'addedAt'>[];
  }) => Promise<JamPlaylist | null>;
  publishNote: (payload: {
    text: string;
    themeId: string;
    musicTrack?: MusicTrack | null;
  }) => Promise<void>;
  clearNote: () => Promise<void>;
  toggleNoteLike: (targetUserId: string) => Promise<boolean>;
  markAllNotificationsRead: () => Promise<void>;
  setVaultPin: (pin: string) => Promise<void>;
  updateVaultSettings: (patch: Partial<VaultSettings>) => Promise<void>;
  unlockAllChats: () => Promise<void>;
  toggleUserVerified: (targetUserId: string, verified: boolean) => Promise<void>;
  setUserVerificationTier: (targetUserId: string, tier: VerificationTier) => Promise<void>;
  setUserRestrictedEmojis: (targetUserId: string, emojis: string[]) => Promise<void>;
  setUserCandleEmojiRestricted: (targetUserId: string, restricted: boolean) => Promise<void>;
  toggleChatOfficialChannel: (
    chatId: string,
    official: boolean | 'none' | 'official' | 'gupshup',
    currentNicknames?: Record<string, string>
  ) => Promise<void>;
  toggleChatBroadcastMode: (
    chatId: string,
    broadcast: boolean,
    currentNicknames?: Record<string, string>
  ) => Promise<void>;
  setChatDisappearingTimer: (chatId: string, seconds: number) => Promise<void>;
  sendAnonymousQuestion: (
    targetUserId: string,
    questionText: string,
    promptText?: string
  ) => Promise<boolean>;
  markAmaQuestionAnswered: (notificationId: string, blinkId?: string) => Promise<void>;
  deleteAmaQuestion: (notificationId: string) => Promise<void>;
  userRewards: UserRewardsData;
  lastRewardBanner: RewardGrantSummary | null;
  clearLastRewardBanner: () => void;
  recordGameMatchOutcome: (params: {
    matchKey: string;
    gameType: GameType;
    outcome: 'win' | 'loss' | 'draw';
    vsBot?: boolean;
  }) => Promise<RewardGrantSummary>;
  equipAvatarFrame: (frameId: AvatarFrameId) => Promise<void>;
  equipRewardBadge: (badgeId: RewardBadgeId | null) => Promise<void>;
  equipProfileTitle: (titleId: ProfileTitleId) => Promise<void>;
  equipProfileAura: (auraId: ProfileAuraId) => Promise<void>;
  claimDailyReward: () => Promise<{
    ok: boolean;
    alreadyClaimedToday?: boolean;
    dayNumber?: number;
    summary?: RewardGrantSummary;
  }>;
  useStreakShield: (chatId: string) => Promise<{
    ok: boolean;
    mode?: 'rescue_missed' | 'protect_today';
    error?: string;
  }>;
  claimReferralInvite: (refCode: string) => Promise<{
    ok: boolean;
    alreadyClaimed?: boolean;
    inviter?: { id: string; handle: string; display_name: string; avatar_url?: string };
    summary?: RewardGrantSummary;
    error?: string;
  }>;
  updatePushPreferences: (
    patch: Partial<{
      pushEnabled: boolean;
      pushMessages: boolean;
      pushCalls: boolean;
      pushGamesAndStreaks: boolean;
      pushSocial: boolean;
      maskNotifications: boolean;
      pushSubscriptions: unknown[];
    }>
  ) => Promise<void>;
  submitChatAmaQuestion: (message: Message, questionText: string) => Promise<boolean>;
  markChatAmaQuestionAnswered: (
    message: Message,
    questionId: string,
    blinkId?: string
  ) => Promise<void>;
  generateOrUpdateGroupInvite: (
    chatId: string,
    options?: { resetCode?: boolean; enabled?: boolean; requireApproval?: boolean }
  ) => Promise<GroupInviteConfig | null>;
  lookupGroupInvite: (
    codeOrUrl: string
  ) => Promise<{ invite: PublicGroupInvitePreview | null; error?: string }>;
  requestOrJoinGroupByInvite: (
    codeOrUrl: string,
    note?: string
  ) => Promise<{
    status: 'joined' | 'pending' | 'already_member' | 'error';
    chatId?: string;
    invite?: PublicGroupInvitePreview;
    error?: string;
  }>;
  fetchGroupJoinRequests: (chatId: string) => Promise<GroupJoinRequest[]>;
  resolveGroupJoinRequest: (
    chatId: string,
    requesterId: string,
    action: 'approve' | 'decline'
  ) => Promise<boolean>;
  sendOfficialAlertBroadcast: (payload: {
    senderUserId?: string;
    category: OfficialAlertCategory;
    title: string;
    message: string;
    bannerUrl?: string;
    highlights?: OfficialAlertHighlight[];
    pollQuestion?: string;
    pollOptions?: string[];
    actionTab?: OfficialAlertActionTab;
    ctaLabel?: string;
    sendPush?: boolean;
  }) => Promise<{
    ok: boolean;
    recipientCount?: number;
    pushSentCount?: number;
    alert?: OfficialAlertRecord;
    error?: string;
  }>;
  pushLocalNotification: (item: NotificationItem) => void;
  refreshWorkspaceData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const MESSAGES_PAGE_SIZE = 20;
const DELTA_SYNC_LIMIT = 50;
const BLINKS_PAGE_SIZE = 10;
const BLINK_METADATA_COLS =
  'id, author_id, media_type, text_content, gradient_style, font_style, mood_tag, mentions, music_track, likes, viewers_data, expires_at, created_at';
const PREVIEW_STORAGE_KEY = 'gupshup_preview_state_v1';

interface StoredPreviewState {
  users: UserProfile[];
  chats: Chat[];
  messagesByChat: Record<string, Message[]>;
  messageRequests: MessageRequest[];
  notifications: NotificationItem[];
  sparks: SparkPost[];
  sparkCommentsBySpark: Record<string, SparkComment[]>;
  blinks: BlinkStory[];
  blinkCommentsByBlink: Record<string, BlinkComment[]>;
  follows: FollowRelation[];
  followRequests: FollowRequest[];
  blockedUsers: BlockedUser[];
}

function loadInitialPreviewState(): StoredPreviewState {
  try {
    const raw = localStorage.getItem(PREVIEW_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as StoredPreviewState;
    }
  } catch {
    // Ignore corrupt cache
  }
  return {
    users: PREVIEW_USERS,
    chats: PREVIEW_CHATS,
    messagesByChat: PREVIEW_MESSAGES,
    messageRequests: PREVIEW_REQUESTS,
    notifications: PREVIEW_NOTIFICATIONS,
    sparks: PREVIEW_SPARKS,
    sparkCommentsBySpark: PREVIEW_SPARK_COMMENTS,
    blinks: PREVIEW_BLINKS,
    blinkCommentsByBlink: {},
    follows: PREVIEW_FOLLOWS,
    followRequests: [],
    blockedUsers: [],
  };
}

function resolvePreviewUserId(users: UserProfile[]): string {
  try {
    const param = new URLSearchParams(window.location.search).get('previewUser')?.trim();
    if (param && users.some((u) => u.id === param)) {
      return param;
    }
  } catch {
    // Ignore URL errors
  }
  return PREVIEW_ME_ID;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const isPreviewMode = !isClerkConfigured || !isSupabaseConfigured;
  const initialPreview = useMemo(
    () => (isPreviewMode ? loadInitialPreviewState() : null),
    [isPreviewMode]
  );
  const resolvedPreviewId = useMemo(
    () => (isPreviewMode && initialPreview ? resolvePreviewUserId(initialPreview.users) : PREVIEW_ME_ID),
    [initialPreview, isPreviewMode]
  );

  const [previewOnboarding, setPreviewOnboarding] = useState(false);
  const [authUserId, setAuthUserId] = useState<string | null>(
    isPreviewMode ? resolvedPreviewId : null
  );
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(
    isPreviewMode
      ? initialPreview!.users.find((u) => u.id === resolvedPreviewId) || PREVIEW_USERS[0]
      : null
  );
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileServerSynced, setProfileServerSynced] = useState<boolean>(isPreviewMode);
  const [profileSyncError, setProfileSyncError] = useState<string | null>(null);

  const [users, setUsers] = useState<UserProfile[]>(initialPreview?.users || []);
  const [chats, setChats] = useState<Chat[]>(initialPreview?.chats || []);
  const [activeChatId, setRawActiveChatId] = useState<string | null>(
    isPreviewMode
      ? resolvedPreviewId === PREVIEW_ME_ID
        ? 'chat_zara'
        : initialPreview!.chats.find((c) => c.participants.includes(resolvedPreviewId))?.id || null
      : null
  );

  const chatOpenSyncQueueRef = useRef<Promise<void>>(Promise.resolve());
  const recordedSessionChatsRef = useRef<Set<string>>(new Set());

  const recordChatOpenEvent = useCallback(
    (id: string) => {
      if (!id) return;
      const openedAt = new Date().toISOString();
      const me =
        currentUserRef.current ||
        usersRef.current.find((u) => u.id === authUserId) ||
        usersRef.current[0];
      const viewerId =
        me?.id ||
        authUserId ||
        (typeof window !== 'undefined' ? localStorage.getItem('tashaan_active_user_id') : null) ||
        '';
      if (!viewerId) return;

      recordedSessionChatsRef.current.add(`${viewerId}:${id}`);

      const chat = chatsRef.current.find((c) => c.id === id);
      const isGroup = Boolean(chat?.is_group);
      const targetUserId =
        chat && !chat.is_group
          ? chat.participants.find((p) => p !== viewerId) || null
          : null;
      const targetUser = targetUserId
        ? usersRef.current.find((u) => u.id === targetUserId) || null
        : null;
      const targetName = isGroup
        ? chat?.group_name || 'Group Chat'
        : targetUser?.display_name || targetUser?.handle || undefined;

      try {
        const storageKey = 'tashaan_chat_open_logs_v1';
        const raw = localStorage.getItem(storageKey);
        const logs: Array<{
          viewerUserId: string;
          chatId: string;
          targetUserId?: string | null;
          targetName?: string;
          isGroup?: boolean;
          openedAt: string;
        }> = raw ? JSON.parse(raw) : [];
        logs.push({
          viewerUserId: viewerId,
          chatId: id,
          targetUserId,
          targetName,
          isGroup,
          openedAt,
        });
        localStorage.setItem(storageKey, JSON.stringify(logs.slice(-3000)));
      } catch {
        // ignore storage quota errors
      }

      const curVault = (me?.vault_settings || {}) as VaultSettings;
      const curStats = curVault.chatOpenStats || {};
      const prevEntry = curStats[id];
      const nextCount = (prevEntry?.openCount || 0) + 1;
      const nextEntry = {
        chatId: id,
        targetUserId: targetUserId ?? prevEntry?.targetUserId ?? null,
        targetName: targetName || prevEntry?.targetName,
        isGroup: isGroup || prevEntry?.isGroup || false,
        openCount: nextCount,
        lastOpenedAt: openedAt,
      };

      setCurrentUser((prev) => {
        if (!prev || prev.id !== viewerId) return prev;
        const prevVault = (prev.vault_settings || {}) as VaultSettings;
        return {
          ...prev,
          vault_settings: {
            ...prevVault,
            chatOpenStats: {
              ...(prevVault.chatOpenStats || {}),
              [id]: {
                ...nextEntry,
                openCount: Math.max(
                  nextCount,
                  (prevVault.chatOpenStats?.[id]?.openCount || 0) + 1
                ),
              },
            },
          },
        };
      });
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== viewerId) return u;
          const uVault = (u.vault_settings || {}) as VaultSettings;
          const uPrev = uVault.chatOpenStats?.[id];
          return {
            ...u,
            vault_settings: {
              ...uVault,
              chatOpenStats: {
                ...(uVault.chatOpenStats || {}),
                [id]: {
                  ...nextEntry,
                  openCount: Math.max(nextCount, (uPrev?.openCount || 0) + 1),
                },
              },
            },
          };
        })
      );

      if (typeof fetch !== 'undefined') {
        void fetch('/api/chat-opens', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            viewerUserId: viewerId,
            chatId: id,
            targetUserId,
            targetName,
            isGroup,
            openedAt,
            openCountHint: nextCount,
          }),
        }).catch(() => {
          // ignore network errors
        });
      }

      if (!isPreviewMode && isSupabaseConfigured && authUserId && authUserId === viewerId) {
        chatOpenSyncQueueRef.current = chatOpenSyncQueueRef.current
          .then(async () => {
            const { data: freshRow } = await supabase
              .from('users')
              .select('vault_settings')
              .eq('id', authUserId)
              .maybeSingle();
            const freshVault = (
              (freshRow as { vault_settings?: VaultSettings } | null)?.vault_settings ||
              (currentUserRef.current?.vault_settings as VaultSettings | undefined) ||
              {}
            ) as VaultSettings;
            const freshStats = freshVault.chatOpenStats || {};
            const freshPrev = freshStats[id];
            const mergedVault: VaultSettings = {
              ...freshVault,
              chatOpenStats: {
                ...freshStats,
                [id]: {
                  chatId: id,
                  targetUserId: targetUserId ?? freshPrev?.targetUserId ?? null,
                  targetName: targetName || freshPrev?.targetName,
                  isGroup: isGroup || freshPrev?.isGroup || false,
                  openCount: Math.max(nextCount, (freshPrev?.openCount || 0) + 1),
                  lastOpenedAt: openedAt,
                },
              },
            };
            await supabase
              .from('users')
              .update({ vault_settings: mergedVault, updated_at: openedAt })
              .eq('id', authUserId);
          })
          .catch(() => {
            // ignore background sync failures
          });
      }
    },
    [authUserId, isPreviewMode]
  );

  const setActiveChatId = useCallback(
    (id: string | null) => {
      const prevId = activeChatIdRef.current;
      activeChatIdRef.current = id;
      setRawActiveChatId(id);

      const me =
        currentUserRef.current ||
        usersRef.current.find((u) => u.id === authUserId) ||
        usersRef.current[0];
      const viewerId = me?.id || authUserId || '';
      if (
        id &&
        (id !== prevId || (viewerId && !recordedSessionChatsRef.current.has(`${viewerId}:${id}`)))
      ) {
        recordChatOpenEvent(id);
      }
    },
    [authUserId, recordChatOpenEvent]
  );

  useEffect(() => {
    const uid = currentUser?.id || authUserId;
    if (!uid || !activeChatId) return;
    if (!recordedSessionChatsRef.current.has(`${uid}:${activeChatId}`)) {
      recordChatOpenEvent(activeChatId);
    }
  }, [activeChatId, authUserId, currentUser?.id, recordChatOpenEvent]);
  const [activeTab, setActiveTab] = useState<AppTab>('chats');
  const [chatFilter, setChatFilter] = useState<ChatFilterTab>('All');

  const [messagesByChat, setMessagesByChat] = useState<Record<string, Message[]>>(
    initialPreview?.messagesByChat || {}
  );
  const [hasMoreMessagesByChat, setHasMoreMessagesByChat] = useState<Record<string, boolean>>({});
  const [messageRequests, setMessageRequests] = useState<MessageRequest[]>(
    initialPreview?.messageRequests || []
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    initialPreview?.notifications || []
  );
  const [sparks, setSparks] = useState<SparkPost[]>(initialPreview?.sparks || []);
  const [sparkCommentsBySpark, setSparkCommentsBySpark] = useState<
    Record<string, SparkComment[]>
  >(initialPreview?.sparkCommentsBySpark || {});
  const [blinks, setBlinks] = useState<BlinkStory[]>(initialPreview?.blinks || []);
  const [hasMoreBlinks, setHasMoreBlinks] = useState<boolean>(false);
  const [loadingMoreBlinks, setLoadingMoreBlinks] = useState<boolean>(false);
  const [blinkCommentsByBlink, setBlinkCommentsByBlink] = useState<
    Record<string, BlinkComment[]>
  >(initialPreview?.blinkCommentsByBlink || {});
  const [follows, setFollows] = useState<FollowRelation[]>(initialPreview?.follows || []);
  const [followRequests, setFollowRequests] = useState<FollowRequest[]>(
    initialPreview?.followRequests || []
  );
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>(
    initialPreview?.blockedUsers || []
  );

  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(
    isPreviewMode ? new Set([PREVIEW_ME_ID, 'u_zara', 'u_kabir']) : new Set()
  );
  const [presenceSynced, setPresenceSynced] = useState<boolean>(isPreviewMode);
  const [presenceNowMs, setPresenceNowMs] = useState<number>(() => Date.now());
  const [typingByChat, setTypingByChat] = useState<Record<string, string[]>>({});
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('gupshup_sound_enabled');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showChatDetails, setShowChatDetails] = useState(false);
  const [isOnlineNetwork, setIsOnlineNetwork] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingOutboxCount, setPendingOutboxCount] = useState(0);
  const [isSyncingOutbox, setIsSyncingOutbox] = useState(false);
  const [vaultUnlocked, setVaultUnlocked] = useState(false);

  const [pendingDeleteChat, setPendingDeleteChat] = useState<{
    chatId: string;
    title: string;
  } | null>(null);
  const [lastStreakCelebration, setLastStreakCelebration] = useState<{
    chatId: string;
    count: number;
    timestamp: number;
  } | null>(null);
  const clearStreakCelebration = useCallback(() => setLastStreakCelebration(null), []);
  const [lastRewardBanner, setLastRewardBanner] = useState<RewardGrantSummary | null>(null);
  const clearLastRewardBanner = useCallback(() => setLastRewardBanner(null), []);

  useEffect(() => {
    setActiveUserRestrictedEmojis(getEffectiveRestrictedEmojis(currentUser?.vault_settings));
  }, [currentUser?.vault_settings]);
  const deleteTimerRef = useRef<number | null>(null);
  const presenceChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const presenceJoinedAtRef = useRef<Record<string, number>>({});
  const presenceLeftAtRef = useRef<Record<string, number>>({});
  const presencePrevIdsRef = useRef<Set<string>>(new Set());
  const isSigningOutRef = useRef<boolean>(false);
  const lastSelfReassertRef = useRef<number>(0);
  const typingTimersRef = useRef<Record<string, number>>({});
  const soundEnabledRef = useRef(soundEnabled);
  const currentUserRef = useRef<UserProfile | null>(null);
  const authenticatedEmailRef = useRef<string | null>(null);
  const chatsRef = useRef<Chat[]>(chats);
  const usersRef = useRef<UserProfile[]>(users);
  const onlineUserIdsRef = useRef<Set<string>>(onlineUserIds);
  const messagesByChatRef = useRef<Record<string, Message[]>>(messagesByChat);
  const chatSyncMetaRef = useRef<Record<string, ChatSyncMeta>>({});
  const syncedChatIdsRef = useRef<Set<string>>(new Set());
  const prevPersistedMsgRefs = useRef<Map<string, Message[]>>(new Map());
  const flushingOutboxRef = useRef(false);
  const activeChatIdRef = useRef<string | null>(activeChatId);
  const activeTabRef = useRef<AppTab>(activeTab);
  const prevOnlineRef = useRef<boolean>(isOnlineNetwork);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    chatsRef.current = chats;
  }, [chats]);

  useEffect(() => {
    usersRef.current = users;
  }, [users]);

  useEffect(() => {
    onlineUserIdsRef.current = onlineUserIds;
  }, [onlineUserIds]);

  useEffect(() => {
    messagesByChatRef.current = messagesByChat;
  }, [messagesByChat]);

  useEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  // Write-through cache: persist only newly added or updated chat messages into IndexedDB
  useEffect(() => {
    if (isPreviewMode || !authUserId) return;
    const prevMap = prevPersistedMsgRefs.current;
    const dirtyMessages: Message[] = [];

    for (const [chatId, list] of Object.entries(messagesByChat) as [string, Message[]][]) {
      const prevList = prevMap.get(chatId);
      if (prevList !== list) {
        prevMap.set(chatId, list);
        if (list.length > 0) {
          if (!prevList || prevList.length === 0) {
            dirtyMessages.push(...list);
          } else {
            const prevSet = new Set(prevList);
            for (const m of list) {
              if (!prevSet.has(m)) dirtyMessages.push(m);
            }
          }
        }
      }
    }

    if (dirtyMessages.length === 0) return;
    const timer = window.setTimeout(() => {
      void putCachedMessages(authUserId, dirtyMessages);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [authUserId, isPreviewMode, messagesByChat]);

  // Periodic sweep to automatically purge expired disappearing messages
  useEffect(() => {
    if (!authUserId) return;
    const sweepExpiredMessages = () => {
      const nowMs = Date.now();
      const currentMap = messagesByChatRef.current;
      const expiredByChat: Record<string, Message[]> = {};
      let hasAnyExpired = false;

      for (const [chatId, list] of Object.entries(currentMap) as [string, Message[]][]) {
        const expired = list.filter((m) => isMessageDisappeared(m, nowMs));
        if (expired.length > 0) {
          hasAnyExpired = true;
          expiredByChat[chatId] = expired;
        }
      }

      if (!hasAnyExpired) return;

      setMessagesByChat((prev) => {
        let changed = false;
        const next: Record<string, Message[]> = { ...prev };
        for (const [chatId, expired] of Object.entries(expiredByChat)) {
          const expiredIds = new Set(expired.map((m) => m.id));
          const list = prev[chatId] || [];
          const filtered = list.filter((m) => !expiredIds.has(m.id));
          if (filtered.length !== list.length) {
            next[chatId] = filtered;
            changed = true;
          }
        }
        return changed ? next : prev;
      });

      const ownServerIds: string[] = [];
      for (const expired of Object.values(expiredByChat)) {
        for (const m of expired) {
          if (!isPreviewMode) {
            void deleteCachedMessage(authUserId, m.id);
            if (m.sender_id === authUserId && !m.media_meta?.__offlinePending) {
              ownServerIds.push(m.id);
            }
          }
        }
      }

      if (!isPreviewMode && isSupabaseConfigured && ownServerIds.length > 0) {
        void supabase.from('messages').delete().in('id', ownServerIds);
      }
    };

    sweepExpiredMessages();
    const interval = window.setInterval(sweepExpiredMessages, 30000);
    return () => window.clearInterval(interval);
  }, [authUserId, isPreviewMode]);

  // Debounced workspace snapshot cache in IndexedDB for instant offline startup
  useEffect(() => {
    if (isPreviewMode || !authUserId || !currentUser) return;
    const timer = window.setTimeout(() => {
      void saveWorkspaceSnapshot({
        userId: authUserId,
        currentUser,
        users,
        chats,
        messageRequests,
        notifications,
        sparks,
        blinks,
        follows,
        followRequests,
        blockedUsers,
        updatedAt: new Date().toISOString(),
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [
    authUserId,
    blinks,
    blockedUsers,
    chats,
    currentUser,
    followRequests,
    follows,
    isPreviewMode,
    messageRequests,
    notifications,
    sparks,
    users,
  ]);

  // Persist preview changes automatically to localStorage when in UI Preview Mode
  useEffect(() => {
    if (!isPreviewMode) return;
    try {
      const payload: StoredPreviewState = {
        users,
        chats,
        messagesByChat,
        messageRequests,
        notifications,
        sparks,
        sparkCommentsBySpark,
        blinks,
        blinkCommentsByBlink,
        follows,
        followRequests,
        blockedUsers,
      };
      localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [
    isPreviewMode,
    users,
    chats,
    messagesByChat,
    messageRequests,
    notifications,
    sparks,
    sparkCommentsBySpark,
    blinks,
    blinkCommentsByBlink,
    follows,
    followRequests,
    blockedUsers,
  ]);

  const resetPreviewData = useCallback(() => {
    if (!isPreviewMode) return;
    localStorage.removeItem(PREVIEW_STORAGE_KEY);
    setUsers(PREVIEW_USERS);
    setCurrentUser(PREVIEW_USERS[0]);
    setChats(PREVIEW_CHATS);
    setMessagesByChat(PREVIEW_MESSAGES);
    setMessageRequests(PREVIEW_REQUESTS);
    setNotifications(PREVIEW_NOTIFICATIONS);
    setSparks(PREVIEW_SPARKS);
    setSparkCommentsBySpark(PREVIEW_SPARK_COMMENTS);
    setBlinks(PREVIEW_BLINKS);
    setBlinkCommentsByBlink({});
    setFollows(PREVIEW_FOLLOWS);
    setFollowRequests([]);
    setBlockedUsers([]);
    setActiveChatId('chat_zara');
    setPreviewOnboarding(false);
  }, [isPreviewMode]);

  const setSoundEnabled = useCallback((val: boolean) => {
    setSoundEnabledState(val);
    try {
      localStorage.setItem('gupshup_sound_enabled', String(val));
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnlineNetwork(true);
    const onOffline = () => setIsOnlineNetwork(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Auto-lock Vault timer
  useEffect(() => {
    if (!vaultUnlocked || !currentUser) return;
    const mins = currentUser.vault_settings?.autoLockMinutes ?? 5;
    if (mins <= 0) return;
    const timer = window.setTimeout(() => setVaultUnlocked(false), mins * 60 * 1000);
    return () => window.clearTimeout(timer);
  }, [vaultUnlocked, currentUser]);

  const usersById = useMemo(() => {
    const map: Record<string, UserProfile> = {};
    for (const u of users) map[u.id] = u;
    return map;
  }, [users]);

  const fetchAllInitialData = useCallback(async (uid: string) => {
    if (!isSupabaseConfigured) return;
    const nowIso = new Date().toISOString();
    const [
      usersRes,
      chatsRes,
      msgReqRes,
      notifRes,
      sparksRes,
      blinksRes,
      followsRes,
      followReqRes,
      blockedRes,
    ] = await Promise.all([
      supabase.from('users').select('*').order('created_at', { ascending: false }),
      supabase
        .from('chats')
        .select('*')
        .contains('participants', [uid])
        .order('last_message_at', { ascending: false }),
      supabase
        .from('message_requests')
        .select('*')
        .or(`recipient_id.eq.${uid},sender_id.eq.${uid}`)
        .eq('status', 'pending')
        .order('created_at', { ascending: false }),
      supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', uid)
        .order('created_at', { ascending: false })
        .limit(60),
      supabase.from('sparks').select('*').order('created_at', { ascending: false }).limit(50),
      supabase
        .from('blinks')
        .select(BLINK_METADATA_COLS)
        .gt('expires_at', nowIso)
        .order('created_at', { ascending: false })
        .limit(BLINKS_PAGE_SIZE),
      supabase.from('follows').select('*'),
      supabase
        .from('follow_requests')
        .select('*')
        .or(`target_id.eq.${uid},requester_id.eq.${uid}`)
        .eq('status', 'pending'),
      supabase.from('blocked_users').select('*').or(`blocker_id.eq.${uid},blocked_id.eq.${uid}`),
    ]);

    if (usersRes.data) {
      setUsers(usersRes.data as UserProfile[]);
      const me = (usersRes.data as UserProfile[]).find((u) => u.id === uid) || null;
      if (me) setCurrentUser(me);
    }
    if (chatsRes.data) setChats(chatsRes.data as Chat[]);
    if (msgReqRes.data) setMessageRequests(msgReqRes.data as MessageRequest[]);
    if (notifRes.data) setNotifications(notifRes.data as NotificationItem[]);
    if (sparksRes.data) setSparks(sparksRes.data as SparkPost[]);
    if (blinksRes.data) {
      const sortedBlinks = ([...blinksRes.data] as BlinkStory[]).sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
      setBlinks(sortedBlinks);
      setHasMoreBlinks(blinksRes.data.length === BLINKS_PAGE_SIZE);
    }
    if (followsRes.data) setFollows(followsRes.data as FollowRelation[]);
    if (followReqRes.data) setFollowRequests(followReqRes.data as FollowRequest[]);
    if (blockedRes.data) setBlockedUsers(blockedRes.data as BlockedUser[]);
  }, []);

  const syncClerkUser = useCallback(
    async (clerkUser: {
      id: string;
      email?: string;
      fullName?: string;
      imageUrl?: string;
      username?: string;
    }) => {
      if (isPreviewMode || !isSupabaseConfigured) return;
      isSigningOutRef.current = false;
      authenticatedEmailRef.current = clerkUser.email ? clerkUser.email.trim() : null;
      setAuthUserId(clerkUser.id);
      setProfileServerSynced(false);
      setProfileSyncError(null);

      // 1. Instant WhatsApp-style hydration from local IndexedDB cache
      let hydratedFromCache = false;
      try {
        const [snapshot, cachedMsgsByChat, cachedMetaMap, outboxItems] = await Promise.all([
          loadWorkspaceSnapshot(clerkUser.id),
          getAllCachedMessagesGrouped(clerkUser.id),
          getAllChatSyncMeta(clerkUser.id),
          getOutboxMessages(clerkUser.id),
        ]);

        chatSyncMetaRef.current = cachedMetaMap;
        setPendingOutboxCount(outboxItems.length);

        // Merge any cached messages + pending offline outbox messages into state immediately
        const initialMsgMap: Record<string, Message[]> = { ...cachedMsgsByChat };
        for (const item of outboxItems) {
          const list = initialMsgMap[item.chatId] || [];
          if (!list.some((m) => m.id === item.localId)) {
            initialMsgMap[item.chatId] = [...list, item.optimisticMessage].sort(
              (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
            );
          }
        }

        if (Object.keys(initialMsgMap).length > 0) {
          for (const [cid, list] of Object.entries(initialMsgMap)) {
            prevPersistedMsgRefs.current.set(cid, list);
          }
          setMessagesByChat((prev) => ({ ...initialMsgMap, ...prev }));
          const hasMoreInit: Record<string, boolean> = {};
          for (const [cid, meta] of Object.entries(cachedMetaMap)) {
            hasMoreInit[cid] = meta.hasMoreOnServer;
          }
          setHasMoreMessagesByChat((prev) => ({ ...hasMoreInit, ...prev }));
        }

        if (snapshot?.currentUser) {
          hydratedFromCache = true;
          setCurrentUser(snapshot.currentUser);
          if (snapshot.users?.length) setUsers(snapshot.users);
          if (snapshot.chats?.length) setChats(snapshot.chats);
          if (snapshot.messageRequests) setMessageRequests(snapshot.messageRequests);
          if (snapshot.notifications) setNotifications(snapshot.notifications);
          if (snapshot.sparks) setSparks(snapshot.sparks);
          if (snapshot.blinks) setBlinks(snapshot.blinks);
          if (snapshot.follows) setFollows(snapshot.follows);
          if (snapshot.followRequests) setFollowRequests(snapshot.followRequests);
          if (snapshot.blockedUsers) setBlockedUsers(snapshot.blockedUsers);
          setLoadingProfile(false);
        } else {
          setLoadingProfile(true);
        }
      } catch {
        setLoadingProfile(true);
      }

      // If offline and already hydrated from cache, stay seamlessly in offline mode
      if (typeof navigator !== 'undefined' && !navigator.onLine && hydratedFromCache) {
        setProfileServerSynced(true);
        setLoadingProfile(false);
        return;
      }

      // 2. Background / live server sync with Supabase
      try {
        const { data: existing, error: fetchErr } = await supabase
          .from('users')
          .select('*')
          .eq('id', clerkUser.id)
          .maybeSingle();

        if (fetchErr) throw fetchErr;

        if (existing) {
          const resolvedEmail = (clerkUser.email || existing.email || '').trim();
          const nowIso = new Date().toISOString();
          const shouldBeAdmin = isOwnerAdminEmail(resolvedEmail);
          const isVisibleNow =
            typeof document === 'undefined' || document.visibilityState === 'visible';
          const updatePayload: Partial<UserProfile> = {
            is_online: isVisibleNow,
            last_seen: nowIso,
            is_admin: shouldBeAdmin,
          };
          if (resolvedEmail && resolvedEmail !== existing.email) {
            updatePayload.email = resolvedEmail;
          }
          const { data: updatedExisting } = await supabase
            .from('users')
            .update(updatePayload)
            .eq('id', clerkUser.id)
            .select()
            .single();
          setCurrentUser((updatedExisting || { ...existing, ...updatePayload }) as UserProfile);
        } else {
          const resolvedEmail = (clerkUser.email || '').trim();
          const baseHandle =
            (
              clerkUser.username ||
              resolvedEmail.split('@')[0] ||
              `user_${clerkUser.id.slice(-6)}`
            )
              .toLowerCase()
              .replace(/[^a-z0-9_]/g, '')
              .slice(0, 14) || `user_${Date.now().toString().slice(-5)}`;

          const uniqueHandle = `${baseHandle}_${clerkUser.id.slice(-5)}`.slice(0, 20);
          const newProfile: Partial<UserProfile> = {
            id: clerkUser.id,
            handle: uniqueHandle,
            display_name: clerkUser.fullName || uniqueHandle,
            email: resolvedEmail,
            avatar_url: clerkUser.imageUrl || getUserAvatarFallback(uniqueHandle),
            bio: '',
            vibe: '✨ Good Vibes',
            interests: [],
            links: [],
            badges: ['Early Adopter'],
            is_verified: false,
            is_private: false,
            is_admin: isOwnerAdminEmail(resolvedEmail),
            onboarding_completed: false,
            is_online: true,
            last_seen: new Date().toISOString(),
            vault_settings: {
              hideLockedChats: true,
              autoLockMinutes: 5,
              maskNotifications: true,
              biometricsEnabled: false,
            },
          };
          const { data: inserted, error: insertErr } = await supabase
            .from('users')
            .upsert(newProfile)
            .select()
            .single();
          if (insertErr) throw insertErr;
          if (inserted) setCurrentUser(inserted as UserProfile);
        }
        await fetchAllInitialData(clerkUser.id);
      } catch (err: any) {
        if (!hydratedFromCache) {
          setProfileSyncError(err?.message || 'Could not sync your profile with Supabase.');
        }
      } finally {
        setProfileServerSynced(true);
        setLoadingProfile(false);
      }
    },
    [fetchAllInitialData, isPreviewMode]
  );

  // Keep user's last_seen and online status accurate across tab visibility, page exit, and active sessions
  useEffect(() => {
    if (isPreviewMode || !authUserId || !isSupabaseConfigured) return;

    const pushPresenceState = (online: boolean, useKeepalive = false) => {
      if (online) {
        if (
          isSigningOutRef.current ||
          (typeof document !== 'undefined' && document.visibilityState !== 'visible') ||
          (typeof navigator !== 'undefined' && !navigator.onLine)
        ) {
          return;
        }
      }

      const nowIso = new Date().toISOString();

      if (presenceChannelRef.current) {
        try {
          if (online) {
            void presenceChannelRef.current.track({
              user_id: authUserId,
              online_at: nowIso,
            });
          } else {
            void presenceChannelRef.current.untrack();
          }
        } catch {
          // Ignore presence track/untrack errors during teardown
        }
      }

      if (!online) {
        setOnlineUserIds((prev) => {
          if (!prev.has(authUserId)) return prev;
          const next = new Set(prev);
          next.delete(authUserId);
          return next;
        });
      }

      if (!online && useKeepalive) {
        sendPresenceOfflineKeepalive(authUserId);
        return;
      }

      void supabase
        .from('users')
        .update({ is_online: online, last_seen: nowIso })
        .eq('id', authUserId)
        .then(() => {});
    };

    const handleVisibility = () => {
      const isVisible = document.visibilityState === 'visible';
      pushPresenceState(isVisible, !isVisible);
    };

    const handlePageHide = () => {
      pushPresenceState(false, true);
    };

    const handlePageShow = () => {
      if (document.visibilityState === 'visible') {
        pushPresenceState(true, false);
      }
    };

    const handleNetworkOnline = () => {
      if (document.visibilityState === 'visible') {
        pushPresenceState(true, false);
      }
    };

    const handleNetworkOffline = () => {
      pushPresenceState(false, true);
    };

    const interval = window.setInterval(() => {
      if (
        document.visibilityState === 'visible' &&
        (typeof navigator === 'undefined' || navigator.onLine) &&
        !isSigningOutRef.current
      ) {
        pushPresenceState(true, false);
      }
    }, PRESENCE_HEARTBEAT_INTERVAL_MS);

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('online', handleNetworkOnline);
    window.addEventListener('offline', handleNetworkOffline);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('online', handleNetworkOnline);
      window.removeEventListener('offline', handleNetworkOffline);
      pushPresenceState(false, true);
    };
  }, [authUserId, isPreviewMode]);

  // Periodically expire stale DB is_online flags if a peer exited without clean disconnect
  useEffect(() => {
    if (isPreviewMode || !authUserId) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const online = onlineUserIdsRef.current;
      const hasStaleCandidate = usersRef.current.some((u) => u.is_online && !online.has(u.id));
      if (hasStaleCandidate) {
        setPresenceNowMs(Date.now());
      }
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [authUserId, isPreviewMode]);

  // Supabase Realtime Subscriptions when live (micro-batched to stay smooth under heavy multi-user traffic)
  useEffect(() => {
    if (isPreviewMode || !authUserId || !isSupabaseConfigured) return;

    const pendingUserUpserts = new Map<string, UserProfile>();
    const pendingChatUpserts = new Map<string, Chat>();
    const pendingChatDeletes = new Set<string>();
    const pendingMsgInserts = new Map<string, Message>();
    const pendingMsgUpdates = new Map<string, Message>();
    const pendingMsgDeletes: Array<{ id: string; chat_id?: string }> = [];
    const pendingMsgReqEvents: Array<{ eventType: string; row: MessageRequest }> = [];
    const pendingNotifEvents: Array<{ eventType: string; row: NotificationItem }> = [];
    const pendingSparkUpserts = new Map<string, SparkPost>();
    const pendingSparkDeletes = new Set<string>();
    const pendingSparkComments: Array<{ eventType: string; comment?: SparkComment; id?: string }> = [];
    const pendingBlinkUpserts = new Map<string, BlinkStory>();
    const pendingBlinkDeletes = new Set<string>();
    const pendingBlinkComments: BlinkComment[] = [];
    const pendingFollowEvents: Array<{ eventType: string; row: Partial<FollowRelation> }> = [];
    const pendingFollowReqEvents: Array<{ eventType: string; row: FollowRequest }> = [];
    const pendingBlockEvents: Array<{ eventType: string; row: Partial<BlockedUser> }> = [];

    let dbFlushTimer: number | null = null;
    let presenceSyncTimer: number | null = null;
    let presenceSyncedOnce = false;

    const sortMessagesChrono = (list: Message[]) =>
      list.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

    const flushRealtimeDbBatch = () => {
      dbFlushTimer = null;

      if (pendingUserUpserts.size > 0) {
        const updates = new Map(pendingUserUpserts);
        pendingUserUpserts.clear();
        const meRow = updates.get(authUserId);
        if (meRow) setCurrentUser(meRow);
        setUsers((prev) => {
          const copy = [...prev];
          const indexById = new Map<string, number>();
          for (let i = 0; i < copy.length; i++) indexById.set(copy[i].id, i);
          const inserted: UserProfile[] = [];
          for (const [uid, row] of updates.entries()) {
            const idx = indexById.get(uid);
            if (idx === undefined) inserted.push(row);
            else copy[idx] = row;
          }
          return inserted.length > 0 ? [...inserted, ...copy] : copy;
        });
      }

      if (pendingChatUpserts.size > 0 || pendingChatDeletes.size > 0) {
        const upserts = new Map(pendingChatUpserts);
        const deletes = new Set(pendingChatDeletes);
        pendingChatUpserts.clear();
        pendingChatDeletes.clear();
        setChats((prev) => {
          const filtered = prev.filter((c) => !deletes.has(c.id) && !upserts.has(c.id));
          if (upserts.size === 0 && filtered.length === prev.length) return prev;
          return [...upserts.values(), ...filtered].sort(
            (a, b) =>
              new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime()
          );
        });
      }

      if (pendingMsgInserts.size > 0 || pendingMsgUpdates.size > 0 || pendingMsgDeletes.length > 0) {
        const inserts = Array.from(pendingMsgInserts.values());
        const updates = Array.from(pendingMsgUpdates.values());
        const deletes = pendingMsgDeletes.splice(0, pendingMsgDeletes.length);
        pendingMsgInserts.clear();
        pendingMsgUpdates.clear();

        let notifySample: Message | null = null;
        const nowIso = new Date().toISOString();
        const nowMs = Date.now();
        const touchedMetaChats = new Set<string>();

        for (const msg of inserts) {
          const isDeliveredNow =
            msg.is_delivered && (!msg.scheduled_for || new Date(msg.scheduled_for).getTime() <= nowMs);
          if ((isDeliveredNow || msg.sender_id === authUserId) && !isMessageDisappeared(msg, nowMs)) {
            const prevMeta = chatSyncMetaRef.current[msg.chat_id];
            chatSyncMetaRef.current[msg.chat_id] = {
              userId: authUserId,
              chatId: msg.chat_id,
              latestMessageAt:
                !prevMeta?.latestMessageAt || msg.created_at > prevMeta.latestMessageAt
                  ? msg.created_at
                  : prevMeta.latestMessageAt,
              oldestMessageAt:
                !prevMeta?.oldestMessageAt || msg.created_at < prevMeta.oldestMessageAt
                  ? msg.created_at
                  : prevMeta.oldestMessageAt,
              lastSyncedAt: nowIso,
              hasMoreOnServer: prevMeta?.hasMoreOnServer ?? true,
            };
            touchedMetaChats.add(msg.chat_id);

            const isRestrictedSender = Boolean(
              currentUserRef.current?.vault_settings?.restrictedUserIds?.includes(msg.sender_id)
            );
            if (msg.sender_id !== authUserId && isDeliveredNow && !isRestrictedSender) {
              notifySample = msg;
            }
          }
        }

        for (const msg of updates) {
          const prevMeta = chatSyncMetaRef.current[msg.chat_id];
          if (prevMeta) {
            chatSyncMetaRef.current[msg.chat_id] = { ...prevMeta, lastSyncedAt: nowIso };
            touchedMetaChats.add(msg.chat_id);
          }
        }

        for (const cid of touchedMetaChats) {
          void saveChatSyncMeta(chatSyncMetaRef.current[cid]);
        }
        for (const d of deletes) {
          void deleteCachedMessage(authUserId, d.id);
        }

        setMessagesByChat((prev) => {
          let next: Record<string, Message[]> | null = null;
          const ensureNext = () => {
            if (!next) next = { ...prev };
            return next;
          };

          for (const msg of inserts) {
            const isDeliveredNow =
              msg.is_delivered && (!msg.scheduled_for || new Date(msg.scheduled_for).getTime() <= nowMs);
            if ((!isDeliveredNow && msg.sender_id !== authUserId) || isMessageDisappeared(msg, nowMs)) {
              continue;
            }
            const curMap = next || prev;
            const existing = curMap[msg.chat_id] || [];
            if (existing.some((m) => m.id === msg.id)) continue;
            const copy = [...existing, msg];
            if (existing.length > 0 && msg.created_at < existing[existing.length - 1].created_at) {
              sortMessagesChrono(copy);
            }
            ensureNext()[msg.chat_id] = copy;
          }

          for (const msg of updates) {
            const isDeliveredNow =
              msg.is_delivered && (!msg.scheduled_for || new Date(msg.scheduled_for).getTime() <= nowMs);
            const curMap = next || prev;
            const existing = curMap[msg.chat_id] || [];
            const idx = existing.findIndex((m) => m.id === msg.id);
            if (idx === -1) {
              if (!isDeliveredNow && msg.sender_id !== authUserId) continue;
              if (msg.sender_id !== authUserId && isDeliveredNow) {
                const isRestrictedSender = Boolean(
                  currentUserRef.current?.vault_settings?.restrictedUserIds?.includes(msg.sender_id)
                );
                if (!isRestrictedSender) notifySample = msg;
              }
              const copy = [...existing, msg];
              if (existing.length > 0 && msg.created_at < existing[existing.length - 1].created_at) {
                sortMessagesChrono(copy);
              }
              ensureNext()[msg.chat_id] = copy;
            } else {
              const prevItem = existing[idx];
              const copy = [...existing];
              copy[idx] = msg;
              if (prevItem.created_at !== msg.created_at) {
                sortMessagesChrono(copy);
              }
              ensureNext()[msg.chat_id] = copy;
            }
          }

          for (const d of deletes) {
            if (!d.chat_id) continue;
            const curMap = next || prev;
            const list = curMap[d.chat_id];
            if (!list) continue;
            const filtered = list.filter((m) => m.id !== d.id);
            if (filtered.length !== list.length) {
              ensureNext()[d.chat_id] = filtered;
            }
          }

          return next || prev;
        });

        if (notifySample) {
          const sample = notifySample;
          playReceiveChime(soundEnabledRef.current);
          const vs = currentUserRef.current?.vault_settings;
          const alertsEnabled = vs?.pushEnabled !== false && (vs?.pushMessages ?? true);
          if (alertsEnabled) {
            const masked = vs?.maskNotifications ?? true;
            const sender = usersRef.current.find((u) => u.id === sample.sender_id);
            const targetChat = chatsRef.current.find((c) => c.id === sample.chat_id);
            const senderTitle = targetChat?.is_group
              ? `${sender?.display_name || 'Friend'} in ${targetChat.group_name || 'Group'}`
              : sender?.display_name || 'Tashaan';
            const bodyText =
              sample.is_view_once
                ? 'Sent a view-once photo'
                : sample.is_hidden
                ? 'Sent a spoiler message'
                : sample.text || 'Sent an attachment';

            showBrowserNotification(senderTitle, bodyText, masked);

            if (
              typeof window !== 'undefined' &&
              (sample.chat_id !== activeChatIdRef.current || activeTabRef.current !== 'chats')
            ) {
              window.dispatchEvent(
                new CustomEvent('tashaan:inapp-alert', {
                  detail: {
                    chatId: sample.chat_id,
                    title: masked ? 'Tashaan' : senderTitle,
                    body: masked ? 'New message received' : bodyText,
                    avatarUrl: masked ? '' : sender?.avatar_url || '',
                  },
                })
              );
            }
          }
        }
      }

      if (pendingMsgReqEvents.length > 0) {
        const batch = pendingMsgReqEvents.splice(0, pendingMsgReqEvents.length);
        setMessageRequests((prev) => {
          let next = prev;
          for (const { eventType, row } of batch) {
            const filtered = next.filter((r) => r.id !== row.id);
            next = eventType !== 'DELETE' && row.status === 'pending' ? [row, ...filtered] : filtered;
          }
          return next;
        });
      }

      if (pendingNotifEvents.length > 0) {
        const batch = pendingNotifEvents.splice(0, pendingNotifEvents.length);
        setNotifications((prev) => {
          let next = prev;
          for (const { eventType, row } of batch) {
            next =
              eventType === 'DELETE'
                ? next.filter((n) => n.id !== row.id)
                : [row, ...next.filter((n) => n.id !== row.id)];
          }
          return next;
        });
      }

      if (pendingSparkUpserts.size > 0 || pendingSparkDeletes.size > 0) {
        const upserts = new Map(pendingSparkUpserts);
        const deletes = new Set(pendingSparkDeletes);
        pendingSparkUpserts.clear();
        pendingSparkDeletes.clear();
        setSparks((prev) => {
          const updatedIds = new Set<string>();
          const mapped = prev
            .filter((s) => !deletes.has(s.id))
            .map((s) => {
              const u = upserts.get(s.id);
              if (u) {
                updatedIds.add(s.id);
                return u;
              }
              return s;
            });
          const inserted: SparkPost[] = [];
          for (const [sid, s] of upserts.entries()) {
            if (!updatedIds.has(sid) && !deletes.has(sid)) inserted.push(s);
          }
          return inserted.length > 0 ? [...inserted, ...mapped] : mapped;
        });
      }

      if (pendingSparkComments.length > 0) {
        const batch = pendingSparkComments.splice(0, pendingSparkComments.length);
        setSparkCommentsBySpark((prev) => {
          const next = { ...prev };
          for (const item of batch) {
            if (item.eventType === 'DELETE' && item.id) {
              for (const sid of Object.keys(next)) {
                next[sid] = next[sid].filter((x) => x.id !== item.id);
              }
            } else if (item.comment) {
              const c = item.comment;
              const list = next[c.spark_id] || [];
              next[c.spark_id] = list.some((x) => x.id === c.id)
                ? list.map((x) => (x.id === c.id ? c : x))
                : [...list, c];
            }
          }
          return next;
        });
      }

      if (pendingBlinkUpserts.size > 0 || pendingBlinkDeletes.size > 0) {
        const upserts = new Map(pendingBlinkUpserts);
        const deletes = new Set(pendingBlinkDeletes);
        pendingBlinkUpserts.clear();
        pendingBlinkDeletes.clear();
        const nowMs = Date.now();
        setBlinks((prev) => {
          const filtered = prev.filter((b) => !deletes.has(b.id) && !upserts.has(b.id));
          const validNew = Array.from(upserts.values()).filter(
            (row) => new Date(row.expires_at).getTime() > nowMs
          );
          return [...filtered, ...validNew];
        });
      }

      if (pendingBlinkComments.length > 0) {
        const batch = pendingBlinkComments.splice(0, pendingBlinkComments.length);
        setBlinkCommentsByBlink((prev) => {
          const next = { ...prev };
          for (const c of batch) {
            const list = next[c.blink_id] || [];
            if (!list.some((x) => x.id === c.id)) {
              next[c.blink_id] = [...list, c];
            }
          }
          return next;
        });
      }

      if (pendingFollowEvents.length > 0) {
        const batch = pendingFollowEvents.splice(0, pendingFollowEvents.length);
        setFollows((prev) => {
          let next = prev;
          for (const ev of batch) {
            if (ev.eventType === 'INSERT') {
              const f = ev.row as FollowRelation;
              next = [
                ...next.filter(
                  (x) =>
                    x.id !== f.id &&
                    !(x.follower_id === f.follower_id && x.following_id === f.following_id)
                ),
                f,
              ];
            } else if (ev.eventType === 'DELETE') {
              const old = ev.row;
              next = next.filter(
                (x) =>
                  x.id !== old.id &&
                  !(
                    old.follower_id &&
                    old.following_id &&
                    x.follower_id === old.follower_id &&
                    x.following_id === old.following_id
                  )
              );
            }
          }
          return next;
        });
      }

      if (pendingFollowReqEvents.length > 0) {
        const batch = pendingFollowReqEvents.splice(0, pendingFollowReqEvents.length);
        setFollowRequests((prev) => {
          let next = prev;
          for (const { eventType, row } of batch) {
            const filtered = next.filter(
              (r) =>
                r.id !== row.id &&
                !(r.requester_id === row.requester_id && r.target_id === row.target_id)
            );
            next = eventType !== 'DELETE' && row.status === 'pending' ? [row, ...filtered] : filtered;
          }
          return next;
        });
      }

      if (pendingBlockEvents.length > 0) {
        const batch = pendingBlockEvents.splice(0, pendingBlockEvents.length);
        setBlockedUsers((prev) => {
          let next = prev;
          for (const ev of batch) {
            if (ev.eventType === 'INSERT') {
              const b = ev.row as BlockedUser;
              if (!next.some((x) => x.id === b.id)) next = [...next, b];
            } else if (ev.eventType === 'DELETE') {
              next = next.filter((x) => x.id !== ev.row.id);
            }
          }
          return next;
        });
      }
    };

    const scheduleDbFlush = () => {
      if (dbFlushTimer !== null) return;
      dbFlushTimer = window.setTimeout(flushRealtimeDbBatch, 80);
    };

    const channel = supabase
      .channel('gupshup-realtime-db')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          const row = payload.new as UserProfile;
          pendingUserUpserts.set(row.id, row);
          if (row.id === authUserId) {
            // If another tab closed and flipped DB is_online to false while this tab is active, re-assert online
            const nowMs = Date.now();
            if (
              row.is_online === false &&
              typeof document !== 'undefined' &&
              document.visibilityState === 'visible' &&
              (typeof navigator === 'undefined' || navigator.onLine) &&
              !isSigningOutRef.current &&
              nowMs - lastSelfReassertRef.current > 5000
            ) {
              lastSelfReassertRef.current = nowMs;
              const nowIso = new Date().toISOString();
              void supabase
                .from('users')
                .update({ is_online: true, last_seen: nowIso })
                .eq('id', authUserId)
                .then(() => {});
            }
          }
          scheduleDbFlush();
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chats' }, (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          const chat = payload.new as Chat;
          if (!chat.participants?.includes(authUserId)) return;
          pendingChatDeletes.delete(chat.id);
          pendingChatUpserts.set(chat.id, chat);
          scheduleDbFlush();
        } else if (payload.eventType === 'DELETE') {
          const oldRow = payload.old as { id: string };
          pendingChatUpserts.delete(oldRow.id);
          pendingChatDeletes.add(oldRow.id);
          scheduleDbFlush();
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          const msg = payload.new as Message;
          pendingMsgInserts.set(msg.id, msg);
          scheduleDbFlush();
        } else if (payload.eventType === 'UPDATE') {
          const msg = payload.new as Message;
          pendingMsgUpdates.set(msg.id, msg);
          scheduleDbFlush();
        } else if (payload.eventType === 'DELETE') {
          const oldMsg = payload.old as { id: string; chat_id?: string };
          pendingMsgInserts.delete(oldMsg.id);
          pendingMsgUpdates.delete(oldMsg.id);
          pendingMsgDeletes.push(oldMsg);
          scheduleDbFlush();
        }
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'message_requests' },
        (payload) => {
          const row = (payload.new || payload.old) as MessageRequest;
          if (row.recipient_id !== authUserId && row.sender_id !== authUserId) return;
          pendingMsgReqEvents.push({ eventType: payload.eventType, row });
          scheduleDbFlush();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications' },
        (payload) => {
          const row = (payload.new || payload.old) as NotificationItem;
          if (row.recipient_id !== authUserId) return;
          pendingNotifEvents.push({ eventType: payload.eventType, row });
          scheduleDbFlush();
        }
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sparks' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldId = (payload.old as { id: string }).id;
          pendingSparkUpserts.delete(oldId);
          pendingSparkDeletes.add(oldId);
        } else {
          const row = payload.new as SparkPost;
          pendingSparkDeletes.delete(row.id);
          pendingSparkUpserts.set(row.id, row);
        }
        scheduleDbFlush();
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'spark_comments' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id: string };
            pendingSparkComments.push({ eventType: 'DELETE', id: oldRow.id });
          } else {
            pendingSparkComments.push({
              eventType: payload.eventType,
              comment: payload.new as SparkComment,
            });
          }
          scheduleDbFlush();
        }
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'blinks' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldId = (payload.old as { id: string }).id;
          pendingBlinkUpserts.delete(oldId);
          pendingBlinkDeletes.add(oldId);
        } else {
          const row = payload.new as BlinkStory;
          pendingBlinkDeletes.delete(row.id);
          pendingBlinkUpserts.set(row.id, row);
        }
        scheduleDbFlush();
      })
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'blink_comments' },
        (payload) => {
          pendingBlinkComments.push(payload.new as BlinkComment);
          scheduleDbFlush();
        }
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'follows' }, (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'DELETE') {
          pendingFollowEvents.push({
            eventType: payload.eventType,
            row: (payload.eventType === 'INSERT' ? payload.new : payload.old) as Partial<FollowRelation>,
          });
          scheduleDbFlush();
        }
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'follow_requests' },
        (payload) => {
          const row = (payload.new || payload.old) as FollowRequest;
          pendingFollowReqEvents.push({ eventType: payload.eventType, row });
          scheduleDbFlush();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'blocked_users' },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'DELETE') {
            pendingBlockEvents.push({
              eventType: payload.eventType,
              row: (payload.eventType === 'INSERT' ? payload.new : payload.old) as Partial<BlockedUser>,
            });
            scheduleDbFlush();
          }
        }
      )
      .subscribe();

    const presenceChannel = supabase.channel('gupshup-presence', {
      config: { presence: { key: authUserId } },
    });

    const applyPresenceSync = () => {
      presenceSyncTimer = null;
      const state = presenceChannel.presenceState() as Record<
        string,
        Array<{ online_at?: string }>
      >;
      const nowMs = Date.now();
      const ids = new Set<string>(Object.keys(state));

      for (const uid of ids) {
        const metas = state[uid] || [];
        let newestJoinedAt = 0;
        for (const meta of metas) {
          if (meta?.online_at) {
            const parsed = Date.parse(meta.online_at);
            if (!Number.isNaN(parsed) && parsed > newestJoinedAt) {
              newestJoinedAt = parsed;
            }
          }
        }
        presenceJoinedAtRef.current[uid] =
          newestJoinedAt || presenceJoinedAtRef.current[uid] || nowMs;
        delete presenceLeftAtRef.current[uid];
      }

      for (const prevUid of presencePrevIdsRef.current) {
        if (!ids.has(prevUid)) {
          presenceLeftAtRef.current[prevUid] = nowMs;
        }
      }

      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        !isSigningOutRef.current
      ) {
        ids.add(authUserId);
        if (!presenceJoinedAtRef.current[authUserId]) {
          presenceJoinedAtRef.current[authUserId] = nowMs;
        }
      }

      const prevIds = presencePrevIdsRef.current;
      let changed = ids.size !== prevIds.size;
      if (!changed) {
        for (const id of ids) {
          if (!prevIds.has(id)) {
            changed = true;
            break;
          }
        }
      }

      presencePrevIdsRef.current = ids;
      if (!presenceSyncedOnce) {
        presenceSyncedOnce = true;
        setPresenceSynced(true);
      }
      if (changed) {
        setOnlineUserIds(ids);
      }
    };

    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        if (!presenceSyncedOnce) {
          applyPresenceSync();
          return;
        }
        if (presenceSyncTimer !== null) return;
        presenceSyncTimer = window.setTimeout(applyPresenceSync, 250);
      })
      .on('presence', { event: 'leave' }, ({ key }) => {
        if (!key) return;
        const state = presenceChannel.presenceState();
        if (!state[key] || state[key].length === 0) {
          presenceLeftAtRef.current[key] = Date.now();
        }
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        const { chatId, userId, isTyping } = payload as {
          chatId: string;
          userId: string;
          isTyping: boolean;
        };
        if (userId === authUserId) return;
        const timerKey = `${chatId}:${userId}`;
        if (typingTimersRef.current[timerKey]) window.clearTimeout(typingTimersRef.current[timerKey]);
        setTypingByChat((prev) => {
          const current = prev[chatId] || [];
          const next = isTyping
            ? current.includes(userId)
              ? current
              : [...current, userId]
            : current.filter((id) => id !== userId);
          return { ...prev, [chatId]: next };
        });
        if (isTyping) {
          typingTimersRef.current[timerKey] = window.setTimeout(() => {
            setTypingByChat((prev) => ({
              ...prev,
              [chatId]: (prev[chatId] || []).filter((id) => id !== userId),
            }));
          }, 4000);
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          if (
            (typeof document === 'undefined' || document.visibilityState === 'visible') &&
            !isSigningOutRef.current
          ) {
            await presenceChannel.track({
              user_id: authUserId,
              online_at: new Date().toISOString(),
            });
          }
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          presenceSyncedOnce = false;
          setPresenceSynced(false);
        }
      });

    presenceChannelRef.current = presenceChannel;

    return () => {
      if (dbFlushTimer !== null) window.clearTimeout(dbFlushTimer);
      if (presenceSyncTimer !== null) window.clearTimeout(presenceSyncTimer);
      setPresenceSynced(false);
      presenceChannelRef.current = null;
      void presenceChannel.untrack();
      supabase.removeChannel(channel);
      supabase.removeChannel(presenceChannel);
    };
  }, [authUserId, isPreviewMode]);

  // Scheduled messages auto-delivery poller (works in both Preview & Live)
  useEffect(() => {
    if (!authUserId) return;
    const interval = window.setInterval(async () => {
      const nowIso = new Date().toISOString();
      if (isPreviewMode) {
        const deliveredMsgs: Message[] = [];
        setMessagesByChat((prev) => {
          const next = { ...prev };
          for (const cid of Object.keys(next)) {
            let chatChanged = false;
            const updatedList = next[cid].map((m) => {
              if (!m.is_delivered && m.scheduled_for && m.scheduled_for <= nowIso) {
                chatChanged = true;
                const delivered = { ...m, is_delivered: true, created_at: nowIso, updated_at: nowIso };
                deliveredMsgs.push(delivered);
                return delivered;
              }
              return m;
            });
            if (chatChanged) {
              next[cid] = updatedList.sort(
                (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
              );
            }
          }
          return deliveredMsgs.length > 0 ? next : prev;
        });

        if (deliveredMsgs.length > 0) {
          playSendChime(soundEnabledRef.current);
          setChats((prev) =>
            prev
              .map((c) => {
                const match = deliveredMsgs.filter((d) => d.chat_id === c.id).pop();
                if (!match) return c;
                const nextUnreads = { ...(c.unread_counts || {}) };
                for (const pid of c.participants || []) {
                  if (pid !== authUserId) nextUnreads[pid] = (nextUnreads[pid] || 0) + 1;
                }
                const streakRes = computeUpdatedChatStreak(c, match.sender_id, new Date());
                if (streakRes.didIncrement) {
                  setLastStreakCelebration({
                    chatId: c.id,
                    count: streakRes.streak.count,
                    timestamp: Date.now(),
                  });
                }
                const nextNicknames = {
                  ...(c.nicknames || {}),
                  [STREAK_NICKNAME_KEY]: JSON.stringify(streakRes.streak),
                };
                return {
                  ...c,
                  nicknames: nextNicknames,
                  last_message_text: match.text || 'Scheduled message',
                  last_message_type: match.type,
                  last_message_sender_id: match.sender_id,
                  last_message_at: nowIso,
                  unread_counts: nextUnreads,
                  deleted_by: [],
                };
              })
              .sort(
                (a, b) =>
                  new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime()
              )
          );
        }
        return;
      }

      const { data: due } = await supabase
        .from('messages')
        .select('*')
        .eq('sender_id', authUserId)
        .eq('is_delivered', false)
        .lte('scheduled_for', nowIso);

      if (due && due.length > 0) {
        for (const msg of due as Message[]) {
          const { data: updatedMsg, error: msgErr } = await supabase
            .from('messages')
            .update({ is_delivered: true, created_at: nowIso, updated_at: nowIso })
            .eq('id', msg.id)
            .select()
            .single();

          if (msgErr) continue;

          const delivered = (updatedMsg as Message) || {
            ...msg,
            is_delivered: true,
            created_at: nowIso,
            updated_at: nowIso,
          };

          setMessagesByChat((prev) => {
            const list = prev[msg.chat_id] || [];
            const exists = list.some((m) => m.id === msg.id);
            const nextList = exists
              ? list.map((m) => (m.id === msg.id ? delivered : m))
              : [...list, delivered];
            return {
              ...prev,
              [msg.chat_id]: nextList.sort(
                (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
              ),
            };
          });

          const { data: chatRow } = await supabase
            .from('chats')
            .select('*')
            .eq('id', msg.chat_id)
            .single();

          const chatObj = chatRow as Chat | null;
          const nextUnreads = { ...(chatObj?.unread_counts || {}) };
          for (const pid of chatObj?.participants || []) {
            if (pid !== authUserId) nextUnreads[pid] = (nextUnreads[pid] || 0) + 1;
          }
          const streakRes = chatObj
            ? computeUpdatedChatStreak(chatObj, msg.sender_id, new Date())
            : null;
          const nextNicknames = streakRes
            ? {
                ...(chatObj?.nicknames || {}),
                [STREAK_NICKNAME_KEY]: JSON.stringify(streakRes.streak),
              }
            : chatObj?.nicknames || {};

          if (streakRes?.didIncrement) {
            setLastStreakCelebration({
              chatId: msg.chat_id,
              count: streakRes.streak.count,
              timestamp: Date.now(),
            });
          }

          await supabase
            .from('chats')
            .update({
              nicknames: nextNicknames,
              last_message_text: msg.text || 'Scheduled message',
              last_message_type: msg.type,
              last_message_sender_id: msg.sender_id,
              last_message_at: nowIso,
              unread_counts: nextUnreads,
              deleted_by: [],
            })
            .eq('id', msg.chat_id);

          setChats((prev) =>
            prev
              .map((c) =>
                c.id === msg.chat_id
                  ? {
                      ...c,
                      nicknames: nextNicknames,
                      last_message_text: msg.text || 'Scheduled message',
                      last_message_type: msg.type,
                      last_message_sender_id: msg.sender_id,
                      last_message_at: nowIso,
                      unread_counts: nextUnreads,
                      deleted_by: [],
                    }
                  : c
              )
              .sort(
                (a, b) =>
                  new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime()
              )
          );
          playSendChime(soundEnabledRef.current);
        }
      }
    }, 2500);
    return () => window.clearInterval(interval);
  }, [authUserId, isPreviewMode]);

  const sendTyping = useCallback(
    (chatId: string, isTyping: boolean) => {
      if (isPreviewMode || !authUserId || !presenceChannelRef.current) return;
      presenceChannelRef.current.send({
        type: 'broadcast',
        event: 'typing',
        payload: { chatId, userId: authUserId, isTyping },
      });
    },
    [authUserId, isPreviewMode]
  );

  const checkUsernameAvailable = useCallback(
    async (handle: string): Promise<boolean> => {
      const clean = handle.trim().toLowerCase().replace(/^@/, '');
      if (!clean) return false;
      if (isPreviewMode) {
        return !users.some(
          (u) => u.handle.toLowerCase() === clean && u.id !== authUserId
        );
      }
      const { data } = await supabase
        .from('users')
        .select('id')
        .ilike('handle', clean)
        .neq('id', authUserId || '')
        .maybeSingle();
      return !data;
    },
    [authUserId, isPreviewMode, users]
  );

  const updateCurrentUser = useCallback(
    async (patch: Partial<UserProfile>) => {
      if (!authUserId) return;
      const {
        is_verified: _blockedVerified,
        is_admin: _blockedAdmin,
        badges: _blockedBadges,
        id: _blockedId,
        email: _blockedEmail,
        ...safePatch
      } = patch;
      if (
        containsRestrictedEmoji([
          safePatch.display_name,
          safePatch.bio,
          safePatch.vibe,
          safePatch.handle,
          safePatch.links,
          safePatch.active_note,
        ])
      ) {
        notifyRestrictedEmoji();
        throw new Error(RESTRICTED_EMOJI_ERROR);
      }
      if (isPreviewMode) {
        const updated = {
          ...(currentUser as UserProfile),
          ...safePatch,
          updated_at: new Date().toISOString(),
        };
        setCurrentUser(updated);
        setUsers((prev) => prev.map((u) => (u.id === authUserId ? updated : u)));
        return;
      }
      const { data, error } = await supabase
        .from('users')
        .update({ ...safePatch, updated_at: new Date().toISOString() })
        .eq('id', authUserId)
        .select()
        .single();
      if (error) throw error;
      if (data) {
        const updatedUser = data as UserProfile;
        setCurrentUser(updatedUser);
        setUsers((prev) => prev.map((u) => (u.id === authUserId ? updatedUser : u)));
      }
    },
    [authUserId, currentUser, isPreviewMode]
  );

  const completeOnboarding = useCallback(
    async (payload: {
      handle: string;
      display_name: string;
      avatar_url: string;
      bio: string;
      vibe: string;
      interests: string[];
      birthday?: BirthdaySettings;
    }) => {
      const { birthday, ...rest } = payload;
      const nextVaultSettings: VaultSettings | undefined = birthday
        ? {
            ...(currentUser?.vault_settings || {
              hideLockedChats: true,
              autoLockMinutes: 5,
              maskNotifications: true,
              biometricsEnabled: false,
            }),
            birthday,
          }
        : undefined;
      await updateCurrentUser({
        ...rest,
        handle: rest.handle.toLowerCase().replace(/^@/, ''),
        onboarding_completed: true,
        ...(nextVaultSettings ? { vault_settings: nextVaultSettings } : {}),
      });
      if (birthday?.date && (authUserId || currentUser?.id)) {
        markBirthdayCompletedLocally(authUserId || currentUser!.id, birthday.date);
      }
      setPreviewOnboarding(false);
    },
    [authUserId, currentUser, updateCurrentUser]
  );

  const loadChatMessages = useCallback(
    async (chatId: string, loadMore = false) => {
      if (isPreviewMode || !isSupabaseConfigured || !authUserId) return;

      // 1. Hydrate from IndexedDB cache first if not yet in memory (instant & works offline)
      let localMsgs = messagesByChatRef.current[chatId] || [];
      let meta = chatSyncMetaRef.current[chatId] || (await getChatSyncMeta(authUserId, chatId));

      if (localMsgs.length === 0) {
        const cached = await getCachedChatMessages(authUserId, chatId);
        if (cached.length > 0) {
          localMsgs = cached;
          prevPersistedMsgRefs.current.set(chatId, cached);
          setMessagesByChat((prev) => {
            const cur = prev[chatId] || [];
            if (cur.length >= cached.length) return prev;
            const deduped = Array.from(
              new Map([...cached, ...cur].map((m) => [m.id, m])).values()
            ).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
            return { ...prev, [chatId]: deduped };
          });
          if (meta) {
            chatSyncMetaRef.current[chatId] = meta;
            setHasMoreMessagesByChat((prev) => ({
              ...prev,
              [chatId]: prev[chatId] ?? meta!.hasMoreOnServer,
            }));
          }
        }
      }

      // If offline, stop here — cached history is already shown!
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return;
      }

      const serverLocalMsgs = localMsgs.filter((m) => !m.media_meta?.__offlinePending);
      const chatObj = chatsRef.current.find((c) => c.id === chatId);
      const nowIso = new Date().toISOString();

      // 2. Opening a chat (!loadMore): skip redundant queries or perform lightweight delta sync
      if (!loadMore) {
        const latestCachedAt =
          meta?.latestMessageAt ||
          (serverLocalMsgs.length > 0
            ? serverLocalMsgs[serverLocalMsgs.length - 1].created_at
            : null);

        const chatHasNewerOnServer = Boolean(
          chatObj?.last_message_at &&
            (!latestCachedAt || chatObj.last_message_at > latestCachedAt)
        );

        // Already synced in this session and Realtime keeps it live -> 0 server reads!
        if (
          syncedChatIdsRef.current.has(chatId) &&
          serverLocalMsgs.length > 0 &&
          !chatHasNewerOnServer
        ) {
          return;
        }

        // Delta sync: only fetch messages created or updated since our cached checkpoint
        if (serverLocalMsgs.length > 0 && latestCachedAt) {
          const updatedCursor = meta?.lastSyncedAt || latestCachedAt;
          const { data: deltaData, error: deltaErr } = await supabase
            .from('messages')
            .select('*')
            .eq('chat_id', chatId)
            .or(`created_at.gt.${latestCachedAt},updated_at.gt.${updatedCursor}`)
            .order('created_at', { ascending: true })
            .limit(DELTA_SYNC_LIMIT);

          if (deltaErr) return;

          const incoming = ((deltaData || []) as Message[]).filter(
            (m) => (m.is_delivered || m.sender_id === authUserId) && !isMessageDisappeared(m)
          );

          syncedChatIdsRef.current.add(chatId);

          const mergedAll = Array.from(
            new Map([...localMsgs, ...incoming].map((m) => [m.id, m])).values()
          ).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

          const serverOnly = mergedAll.filter((m) => !m.media_meta?.__offlinePending);
          const nextMeta: ChatSyncMeta = {
            userId: authUserId,
            chatId,
            latestMessageAt:
              serverOnly.length > 0
                ? serverOnly[serverOnly.length - 1].created_at
                : latestCachedAt,
            oldestMessageAt:
              serverOnly.length > 0 ? serverOnly[0].created_at : meta?.oldestMessageAt || null,
            lastSyncedAt: nowIso,
            hasMoreOnServer: meta?.hasMoreOnServer ?? serverOnly.length >= MESSAGES_PAGE_SIZE,
          };
          chatSyncMetaRef.current[chatId] = nextMeta;
          void saveChatSyncMeta(nextMeta);

          if (incoming.length > 0) {
            void putCachedMessages(authUserId, incoming);
            setMessagesByChat((prev) => {
              const cur = prev[chatId] || [];
              const deduped = Array.from(
                new Map([...cur, ...incoming].map((m) => [m.id, m])).values()
              ).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
              return { ...prev, [chatId]: deduped };
            });
          }
          setHasMoreMessagesByChat((prev) => ({
            ...prev,
            [chatId]: prev[chatId] ?? nextMeta.hasMoreOnServer,
          }));
          return;
        }
      }

      // 3. Initial fetch (uncached chat) or Load Older page (scroll up)
      let query = supabase
        .from('messages')
        .select('*')
        .eq('chat_id', chatId)
        .order('created_at', { ascending: false })
        .limit(MESSAGES_PAGE_SIZE);

      if (loadMore && serverLocalMsgs.length > 0) {
        query = query.lt('created_at', serverLocalMsgs[0].created_at);
      }

      const { data } = await query;
      if (!data) return;

      const sorted = ([...data] as Message[])
        .filter((m) => (m.is_delivered || m.sender_id === authUserId) && !isMessageDisappeared(m))
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

      const moreAvailable = data.length === MESSAGES_PAGE_SIZE;
      syncedChatIdsRef.current.add(chatId);

      setHasMoreMessagesByChat((prev) => ({
        ...prev,
        [chatId]:
          loadMore || serverLocalMsgs.length === 0
            ? moreAvailable
            : prev[chatId] ?? moreAvailable,
      }));

      if (sorted.length > 0) {
        void putCachedMessages(authUserId, sorted);
      }

      const mergedPreview = Array.from(
        new Map(
          (loadMore ? [...sorted, ...serverLocalMsgs] : [...serverLocalMsgs, ...sorted]).map(
            (m) => [m.id, m]
          )
        ).values()
      ).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

      const nextMeta: ChatSyncMeta = {
        userId: authUserId,
        chatId,
        latestMessageAt:
          mergedPreview.length > 0
            ? mergedPreview[mergedPreview.length - 1].created_at
            : meta?.latestMessageAt || null,
        oldestMessageAt:
          mergedPreview.length > 0
            ? mergedPreview[0].created_at
            : meta?.oldestMessageAt || null,
        lastSyncedAt: nowIso,
        hasMoreOnServer:
          loadMore || serverLocalMsgs.length === 0
            ? moreAvailable
            : meta?.hasMoreOnServer ?? moreAvailable,
      };
      chatSyncMetaRef.current[chatId] = nextMeta;
      void saveChatSyncMeta(nextMeta);

      setMessagesByChat((prev) => {
        const cur = prev[chatId] || [];
        const merged = loadMore ? [...sorted, ...cur] : [...cur, ...sorted];
        const deduped = Array.from(new Map(merged.map((m) => [m.id, m])).values()).sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
        return { ...prev, [chatId]: deduped };
      });
    },
    [authUserId, isPreviewMode]
  );

  const loadMoreBlinks = useCallback(async () => {
    if (isPreviewMode || !isSupabaseConfigured || loadingMoreBlinks || !hasMoreBlinks) return;
    setLoadingMoreBlinks(true);
    try {
      const nowIso = new Date().toISOString();
      const oldest = blinks.reduce<string | null>((min, b) => {
        if (!min || b.created_at < min) return b.created_at;
        return min;
      }, null);

      let query = supabase
        .from('blinks')
        .select(BLINK_METADATA_COLS)
        .gt('expires_at', nowIso)
        .order('created_at', { ascending: false })
        .limit(BLINKS_PAGE_SIZE);

      if (oldest) {
        query = query.lt('created_at', oldest);
      }

      const { data } = await query;
      if (!data) return;

      setHasMoreBlinks(data.length === BLINKS_PAGE_SIZE);
      if (data.length > 0) {
        setBlinks((prev) => {
          const map = new Map(prev.map((b) => [b.id, b]));
          for (const row of data as BlinkStory[]) {
            const existing = map.get(row.id);
            map.set(row.id, existing ? { ...row, image_url: existing.image_url ?? row.image_url } : row);
          }
          return Array.from(map.values()).sort(
            (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
          );
        });
      }
    } finally {
      setLoadingMoreBlinks(false);
    }
  }, [blinks, hasMoreBlinks, isPreviewMode, loadingMoreBlinks]);

  const loadAuthorBlinks = useCallback(
    async (authorId: string) => {
      if (isPreviewMode || !isSupabaseConfigured || !authorId) return;
      const nowIso = new Date().toISOString();
      const { data } = await supabase
        .from('blinks')
        .select('*')
        .eq('author_id', authorId)
        .gt('expires_at', nowIso)
        .order('created_at', { ascending: true });
      if (!data || data.length === 0) return;
      setBlinks((prev) => {
        const map = new Map(prev.map((b) => [b.id, b]));
        for (const row of data as BlinkStory[]) {
          map.set(row.id, row);
        }
        return Array.from(map.values()).sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
      });
    },
    [isPreviewMode]
  );

  const markChatRead = useCallback(
    async (chatId: string) => {
      if (!authUserId) return;
      const chat = chats.find((c) => c.id === chatId);
      if (!chat) return;

      if ((chat.unread_counts?.[authUserId] || 0) > 0) {
        const nextUnreads = { ...(chat.unread_counts || {}), [authUserId]: 0 };
        setChats((prev) =>
          prev.map((c) => (c.id === chatId ? { ...c, unread_counts: nextUnreads } : c))
        );
        if (!isPreviewMode) {
          await supabase.from('chats').update({ unread_counts: nextUnreads }).eq('id', chatId);
        }
      }

      const msgs = messagesByChat[chatId] || [];
      const unreadMsgs = msgs.filter(
        (m) => m.sender_id !== authUserId && (!m.is_read || !m.seen_by?.includes(authUserId))
      );
      if (unreadMsgs.length > 0) {
        const nowIso = new Date().toISOString();
        if (isPreviewMode) {
          setMessagesByChat((prev) => ({
            ...prev,
            [chatId]: (prev[chatId] || []).map((m) =>
              m.sender_id !== authUserId
                ? {
                    ...m,
                    is_read: true,
                    read_at: nowIso,
                    seen_by: Array.from(new Set([...(m.seen_by || []), authUserId])),
                  }
                : m
            ),
          }));
        } else {
          for (const m of unreadMsgs) {
            const nextSeen = Array.from(new Set([...(m.seen_by || []), authUserId]));
            await supabase
              .from('messages')
              .update({ is_read: true, read_at: nowIso, seen_by: nextSeen })
              .eq('id', m.id);
          }
        }
      }
    },
    [authUserId, chats, isPreviewMode, messagesByChat]
  );

  const openOrCreateDirectChat = useCallback(
    async (
      targetUserId: string,
      initialText?: string,
      options?: { stayOnCurrentScreen?: boolean }
    ) => {
      if (!authUserId || targetUserId === authUserId) return {};
      if (initialText && containsRestrictedEmoji(initialText)) {
        notifyRestrictedEmoji();
        return {};
      }
      const shouldNavigate = !options?.stayOnCurrentScreen;

      const existing = chatsRef.current.find(
        (c) =>
          !c.is_group &&
          c.participants.includes(authUserId) &&
          c.participants.includes(targetUserId)
      );
      if (existing) {
        if (existing.deleted_by?.includes(authUserId)) {
          const nextDel = existing.deleted_by.filter((id) => id !== authUserId);
          chatsRef.current = chatsRef.current.map((c) =>
            c.id === existing.id ? { ...c, deleted_by: nextDel } : c
          );
          setChats((prev) =>
            prev.map((c) => (c.id === existing.id ? { ...c, deleted_by: nextDel } : c))
          );
          if (!isPreviewMode) {
            await supabase.from('chats').update({ deleted_by: nextDel }).eq('id', existing.id);
          }
        }
        if (shouldNavigate) {
          setActiveChatId(existing.id);
          setActiveTab('chats');
        }
        return { chatId: existing.id };
      }

      if (isPreviewMode) {
        const nowIso = new Date().toISOString();
        const created: Chat = {
          id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          is_group: false,
          restrict_group_info: false,
          participants: [authUserId, targetUserId],
          admins: [authUserId, targetUserId],
          nicknames: {},
          theme_id: 'y-signature',
          pinned_by: [],
          locked_by: [],
          deleted_by: [],
          unread_counts: {},
          last_message_text: initialText || '',
          last_message_at: nowIso,
          created_at: nowIso,
          updated_at: nowIso,
        };
        chatsRef.current = [created, ...chatsRef.current];
        setChats((prev) => [created, ...prev]);
        if (shouldNavigate) {
          setActiveChatId(created.id);
          setActiveTab('chats');
        }
        return { chatId: created.id };
      }

      const target = usersById[targetUserId];
      const iFollowTarget = follows.some(
        (f) => f.follower_id === authUserId && f.following_id === targetUserId
      );
      const targetFollowsMe = follows.some(
        (f) => f.follower_id === targetUserId && f.following_id === authUserId
      );

      if (target?.is_private || (!iFollowTarget && !targetFollowsMe)) {
        const nowIso = new Date().toISOString();
        const { data: chatData } = await supabase
          .from('chats')
          .insert({
            is_group: false,
            participants: [authUserId, targetUserId],
            admins: [authUserId, targetUserId],
            theme_id: 'y-signature',
            last_message_text: initialText || 'Message request',
            last_message_type: 'text',
            last_message_sender_id: authUserId,
            last_message_at: nowIso,
            deleted_by: [targetUserId],
          })
          .select()
          .single();

        if (chatData) {
          const createdChat = chatData as Chat;
          chatsRef.current = [createdChat, ...chatsRef.current];
          setChats((prev) => [createdChat, ...prev]);
          await supabase.from('message_requests').upsert({
            sender_id: authUserId,
            recipient_id: targetUserId,
            chat_id: chatData.id,
            initial_message: initialText || 'Wants to send you a message',
            status: 'pending',
          });
          await supabase.from('notifications').insert({
            recipient_id: targetUserId,
            actor_id: authUserId,
            type: 'message_request',
            entity_id: chatData.id,
            message: 'sent you a message request',
          });
          triggerRemoteWebPush({
            recipientIds: [targetUserId],
            category: 'social',
            title: `${currentUserRef.current?.display_name || 'Someone'} sent a message request`,
            body: initialText || 'Tap to review in Tashaan',
            maskedTitle: 'Tashaan',
            maskedBody: 'New message request waiting',
            tab: 'chats',
            tag: `tashaan-req-${chatData.id}`,
          });
          if (shouldNavigate) {
            setActiveChatId(chatData.id);
            setActiveTab('chats');
          }
          return { chatId: chatData.id, requested: true };
        }
        return { requested: true };
      }

      const { data: created } = await supabase
        .from('chats')
        .insert({
          is_group: false,
          participants: [authUserId, targetUserId],
          admins: [authUserId, targetUserId],
          theme_id: 'y-signature',
        })
        .select()
        .single();

      if (created) {
        const createdChat = created as Chat;
        chatsRef.current = [createdChat, ...chatsRef.current];
        setChats((prev) => [createdChat, ...prev]);
        if (shouldNavigate) {
          setActiveChatId(created.id);
          setActiveTab('chats');
        }
        return { chatId: created.id };
      }
      return {};
    },
    [authUserId, chats, follows, isPreviewMode, usersById]
  );

  const createGroupChat = useCallback(
    async (payload: {
      name: string;
      description?: string;
      avatarUrl?: string;
      participantIds: string[];
      broadcastMode?: boolean;
    }) => {
      if (!authUserId) return null;
      if (containsRestrictedEmoji([payload.name, payload.description])) {
        notifyRestrictedEmoji();
        return null;
      }
      const participants = Array.from(new Set([authUserId, ...payload.participantIds]));
      const nowIso = new Date().toISOString();
      const initialNicknames: Record<string, string> = payload.broadcastMode
        ? { [BROADCAST_CHAT_KEY]: '1' }
        : {};

      if (isPreviewMode) {
        const created: Chat = {
          id: `group_${Date.now()}`,
          is_group: true,
          group_name: payload.name.trim(),
          group_description: payload.description?.trim() || '',
          group_avatar: payload.avatarUrl || '',
          restrict_group_info: Boolean(payload.broadcastMode),
          participants,
          admins: [authUserId],
          nicknames: initialNicknames,
          theme_id: 'y-signature',
          pinned_by: [],
          locked_by: [],
          deleted_by: [],
          unread_counts: {},
          last_message_text: payload.broadcastMode ? 'Broadcast channel created' : 'Group created',
          last_message_sender_id: authUserId,
          last_message_at: nowIso,
          created_at: nowIso,
          updated_at: nowIso,
        };
        setChats((prev) => [created, ...prev]);
        setActiveChatId(created.id);
        setActiveTab('chats');
        return created;
      }

      const { data, error } = await supabase
        .from('chats')
        .insert({
          is_group: true,
          group_name: payload.name.trim(),
          group_description: payload.description?.trim() || '',
          group_avatar: payload.avatarUrl || '',
          restrict_group_info: Boolean(payload.broadcastMode),
          participants,
          admins: [authUserId],
          nicknames: initialNicknames,
          theme_id: 'y-signature',
          last_message_text: payload.broadcastMode ? 'Broadcast channel created' : 'Group created',
          last_message_sender_id: authUserId,
          last_message_at: nowIso,
        })
        .select()
        .single();
      if (error || !data) return null;
      const created = data as Chat;
      setChats((prev) => [created, ...prev]);
      setActiveChatId(created.id);
      setActiveTab('chats');
      return created;
    },
    [authUserId, isPreviewMode]
  );

  const updateChatSettings = useCallback(
    async (chatId: string, patch: Partial<Chat>) => {
      if (
        containsRestrictedEmoji([patch.group_name, patch.group_description, patch.nicknames])
      ) {
        notifyRestrictedEmoji();
        return;
      }
      setChats((prev) => prev.map((c) => (c.id === chatId ? { ...c, ...patch } : c)));
      if (!isPreviewMode) {
        await supabase
          .from('chats')
          .update({ ...patch, updated_at: new Date().toISOString() })
          .eq('id', chatId);
      }
    },
    [isPreviewMode]
  );

  const togglePinChat = useCallback(
    async (chatId: string) => {
      if (!authUserId) return;
      const chat = chats.find((c) => c.id === chatId);
      if (!chat) return;
      const isPinned = chat.pinned_by?.includes(authUserId);
      const next = isPinned
        ? chat.pinned_by.filter((id) => id !== authUserId)
        : [...(chat.pinned_by || []), authUserId];
      await updateChatSettings(chatId, { pinned_by: next });
    },
    [authUserId, chats, updateChatSettings]
  );

  const toggleLockChat = useCallback(
    async (chatId: string) => {
      if (!authUserId) return;
      const chat = chats.find((c) => c.id === chatId);
      if (!chat) return;
      const isLocked = chat.locked_by?.includes(authUserId);
      const next = isLocked
        ? chat.locked_by.filter((id) => id !== authUserId)
        : [...(chat.locked_by || []), authUserId];
      await updateChatSettings(chatId, { locked_by: next });
      if (!isLocked && activeChatId === chatId) setActiveChatId(null);
    },
    [activeChatId, authUserId, chats, updateChatSettings]
  );

  const deleteChatWithUndo = useCallback(
    (chatId: string) => {
      if (!authUserId) return;
      const chat = chats.find((c) => c.id === chatId);
      if (!chat) return;

      let title = chat.group_name || 'Chat';
      if (!chat.is_group) {
        const otherId = chat.participants.find((id) => id !== authUserId) || '';
        title = usersById[otherId]?.display_name || 'Direct Chat';
      }

      if (deleteTimerRef.current) window.clearTimeout(deleteTimerRef.current);

      const nextDeleted = Array.from(new Set([...(chat.deleted_by || []), authUserId]));
      setChats((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, deleted_by: nextDeleted } : c))
      );
      if (activeChatId === chatId) setActiveChatId(null);
      setPendingDeleteChat({ chatId, title });

      deleteTimerRef.current = window.setTimeout(async () => {
        setPendingDeleteChat(null);
        if (!isPreviewMode) {
          await supabase.from('chats').update({ deleted_by: nextDeleted }).eq('id', chatId);
        }
      }, 5500);
    },
    [activeChatId, authUserId, chats, isPreviewMode, usersById]
  );

  const undoDeleteChat = useCallback(() => {
    if (!pendingDeleteChat || !authUserId) return;
    if (deleteTimerRef.current) {
      window.clearTimeout(deleteTimerRef.current);
      deleteTimerRef.current = null;
    }
    const { chatId } = pendingDeleteChat;
    setChats((prev) =>
      prev.map((c) =>
        c.id === chatId
          ? { ...c, deleted_by: (c.deleted_by || []).filter((id) => id !== authUserId) }
          : c
      )
    );
    setPendingDeleteChat(null);
  }, [authUserId, pendingDeleteChat]);

  const sendMessage = useCallback(
    async (input: SendMessageInput): Promise<Message | null> => {
      if (!authUserId) return null;
      if (
        containsRestrictedEmoji([
          input.text,
          input.hiddenEmoji,
          input.pollData,
          input.mediaMeta?.event,
          input.mediaMeta?.amaBox,
          input.mediaMeta?.birthdayWish,
          input.mediaMeta?.chatPreview,
        ])
      ) {
        notifyRestrictedEmoji();
        return null;
      }
      if (input.chatId && !recordedSessionChatsRef.current.has(`${authUserId}:${input.chatId}`)) {
        recordChatOpenEvent(input.chatId);
      }
      const chat =
        chats.find((c) => c.id === input.chatId) ||
        chatsRef.current.find((c) => c.id === input.chatId);
      const isChannelComment = Boolean(input.mediaMeta?.isChannelComment && input.replyTo?.id);
      if (chat && isChatBroadcastMode(chat)) {
        const isGroupAdmin = Boolean(chat.admins?.includes(authUserId));
        if (!isGroupAdmin && !isChannelComment) {
          return null;
        }
      }

      let finalType: MessageType = input.type || 'text';
      let finalMediaUrl = input.mediaUrl || null;
      let finalText = input.text;

      if (finalType === 'text' && !finalMediaUrl) {
        const embeddedGif = detectEmbeddedGifUrl(input.text);
        if (embeddedGif) {
          finalType = 'gif';
          finalMediaUrl = embeddedGif;
          if (input.text.trim().startsWith('http')) finalText = '';
        }
      }

      const isScheduled = Boolean(
        input.scheduledFor && new Date(input.scheduledFor).getTime() > Date.now() + 500
      );
      const nowIso = new Date().toISOString();
      const isDisappearingSystem = input.mediaMeta?.systemEvent === 'disappearing_timer';
      const disappearingSeconds = chat ? getChatDisappearingSeconds(chat) : 0;
      let finalMediaMeta: Record<string, any> | null = input.mediaMeta
        ? { ...input.mediaMeta }
        : null;
      if (
        disappearingSeconds > 0 &&
        !isDisappearingSystem &&
        !finalMediaMeta?.disappearingExpiresAt
      ) {
        const baseMs =
          isScheduled && input.scheduledFor
            ? new Date(input.scheduledFor).getTime()
            : Date.now();
        finalMediaMeta = {
          ...(finalMediaMeta || {}),
          disappearingSeconds,
          disappearingExpiresAt: new Date(baseMs + disappearingSeconds * 1000).toISOString(),
        };
      }

      const sanitizedReplyTo = input.replyTo
        ? {
            ...input.replyTo,
            text: stripRestrictedEmoji(input.replyTo.text || ''),
            senderName: stripRestrictedEmoji(input.replyTo.senderName || ''),
          }
        : null;

      let msg: Message;
      let queuedOffline = false;
      if (isPreviewMode) {
        msg = {
          id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          chat_id: input.chatId,
          sender_id: authUserId,
          text: finalText,
          type: finalType,
          media_url: finalMediaUrl,
          media_meta: finalMediaMeta,
          music_track: input.musicTrack || null,
          poll_data: input.pollData || null,
          game_data: input.gameData || null,
          reply_to_id: sanitizedReplyTo?.id || null,
          reply_to_preview: sanitizedReplyTo,
          reactions: {},
          is_hidden: Boolean(input.isHidden),
          hidden_emoji: input.hiddenEmoji || '👀',
          revealed_by: [],
          is_view_once: Boolean(input.isViewOnce),
          viewed_by: [],
          is_edited: false,
          is_deleted: false,
          is_read: false,
          seen_by: [],
          scheduled_for: input.scheduledFor || null,
          is_delivered: !isScheduled,
          created_at: nowIso,
          updated_at: nowIso,
        };
      } else {
        const insertPayload = {
          chat_id: input.chatId,
          sender_id: authUserId,
          text: finalText,
          type: finalType,
          media_url: finalMediaUrl,
          media_meta: finalMediaMeta,
          music_track: input.musicTrack || null,
          poll_data: input.pollData || null,
          game_data: input.gameData || null,
          reply_to_id: sanitizedReplyTo?.id || null,
          reply_to_preview: sanitizedReplyTo,
          is_hidden: Boolean(input.isHidden),
          hidden_emoji: input.hiddenEmoji || '👀',
          is_view_once: Boolean(input.isViewOnce),
          scheduled_for: input.scheduledFor || null,
          is_delivered: !isScheduled,
        };

        const queueForLater = async (): Promise<Message> => {
          queuedOffline = true;
          const localId = `offline_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          const optimistic: Message = {
            id: localId,
            chat_id: input.chatId,
            sender_id: authUserId,
            text: finalText,
            type: finalType,
            media_url: finalMediaUrl,
            media_meta: { ...(finalMediaMeta || {}), __offlinePending: true },
            music_track: input.musicTrack || null,
            poll_data: input.pollData || null,
            game_data: input.gameData || null,
            reply_to_id: sanitizedReplyTo?.id || null,
            reply_to_preview: sanitizedReplyTo,
            reactions: {},
            is_hidden: Boolean(input.isHidden),
            hidden_emoji: input.hiddenEmoji || '👀',
            revealed_by: [],
            is_view_once: Boolean(input.isViewOnce),
            viewed_by: [],
            is_edited: false,
            is_deleted: false,
            is_read: false,
            seen_by: [],
            scheduled_for: input.scheduledFor || null,
            is_delivered: false,
            created_at: nowIso,
            updated_at: nowIso,
          };
          const queueItem: OutboxQueueItem = {
            userId: authUserId,
            localId,
            chatId: input.chatId,
            payload: insertPayload,
            optimisticMessage: optimistic,
            createdAt: nowIso,
            attempts: 0,
          };
          await enqueueOutboxMessage(queueItem);
          setPendingOutboxCount((c) => c + 1);
          return optimistic;
        };

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          msg = await queueForLater();
        } else {
          try {
            const { data, error } = await supabase
              .from('messages')
              .insert(insertPayload)
              .select()
              .single();
            if (error || !data) {
              if (
                typeof navigator !== 'undefined' &&
                (!navigator.onLine ||
                  /fetch|network|offline/i.test(error?.message || ''))
              ) {
                msg = await queueForLater();
              } else {
                return null;
              }
            } else {
              msg = data as Message;
            }
          } catch {
            msg = await queueForLater();
          }
        }
      }

      setMessagesByChat((prev) => {
        const list = prev[input.chatId] || [];
        if (list.some((m) => m.id === msg.id)) return prev;
        return { ...prev, [input.chatId]: [...list, msg] };
      });

      if (!isPreviewMode && !queuedOffline) {
        const prevMeta = chatSyncMetaRef.current[input.chatId];
        const nextMeta: ChatSyncMeta = {
          userId: authUserId,
          chatId: input.chatId,
          latestMessageAt:
            !prevMeta?.latestMessageAt || msg.created_at > prevMeta.latestMessageAt
              ? msg.created_at
              : prevMeta.latestMessageAt,
          oldestMessageAt:
            !prevMeta?.oldestMessageAt || msg.created_at < prevMeta.oldestMessageAt
              ? msg.created_at
              : prevMeta.oldestMessageAt,
          lastSyncedAt: new Date().toISOString(),
          hasMoreOnServer: prevMeta?.hasMoreOnServer ?? true,
        };
        chatSyncMetaRef.current[input.chatId] = nextMeta;
        void saveChatSyncMeta(nextMeta);
      }

      if (!isScheduled && !isChannelComment) {
        if (!input.silent) {
          playSendChime(soundEnabled);
        }
        const previewMap: Record<MessageType, string> = {
          text: finalText,
          image: '📷 Photo',
          gif: 'GIF',
          sticker: 'Sticker',
          voice: '🎤 Voice Note',
          poll: `📊 Poll: ${input.pollData?.question || ''}`,
          doodle: '🎨 Doodle',
          music: `🎵 ${input.musicTrack?.title || 'Song'}`,
          game: '🎮 Mini-Game',
          spark_share: '✨ Shared a Spark',
          blink_share: '⚡ Shared a Blink',
          note_reply: '💬 Replied to note',
          story_reply: '⚡ Replied to Blink',
        };
        const customMentionPreview =
          typeof input.mediaMeta?.chatPreview === 'string' && input.mediaMeta.chatPreview.trim()
            ? input.mediaMeta.chatPreview.trim()
            : null;
        const lastText = input.isHidden
          ? `${input.hiddenEmoji || '👀'} Hidden message`
          : input.isViewOnce
          ? '💣 View-once media'
          : customMentionPreview || previewMap[finalType] || finalText;

        const nextUnreads = { ...(chat?.unread_counts || {}) };
        if (!isDisappearingSystem) {
          for (const pid of chat?.participants || []) {
            if (pid !== authUserId) nextUnreads[pid] = (nextUnreads[pid] || 0) + 1;
          }
        }
        const nextDeletedBy = input.preserveDeletedBy ? chat?.deleted_by || [] : [];
        const streakRes =
          chat && !isDisappearingSystem
            ? computeUpdatedChatStreak(chat, authUserId, new Date())
            : null;
        const nextNicknames = streakRes
          ? {
              ...(chat?.nicknames || {}),
              [STREAK_NICKNAME_KEY]: JSON.stringify(streakRes.streak),
            }
          : chat?.nicknames || {};

        if (streakRes?.didIncrement) {
          setLastStreakCelebration({
            chatId: input.chatId,
            count: streakRes.streak.count,
            timestamp: Date.now(),
          });
        }

        chatsRef.current = chatsRef.current
          .map((c) =>
            c.id === input.chatId
              ? {
                  ...c,
                  nicknames: nextNicknames,
                  last_message_text: lastText,
                  last_message_type: finalType,
                  last_message_sender_id: authUserId,
                  last_message_at: msg.created_at,
                  unread_counts: nextUnreads,
                  deleted_by: nextDeletedBy,
                }
              : c
          )
          .sort(
            (a, b) =>
              new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime()
          );

        setChats((prev) =>
          prev
            .map((c) =>
              c.id === input.chatId
                ? {
                    ...c,
                    nicknames: nextNicknames,
                    last_message_text: lastText,
                    last_message_type: finalType,
                    last_message_sender_id: authUserId,
                    last_message_at: msg.created_at,
                    unread_counts: nextUnreads,
                    deleted_by: nextDeletedBy,
                  }
                : c
            )
            .sort(
              (a, b) =>
                new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime()
            )
        );
        if (!isPreviewMode && !queuedOffline) {
          await supabase
            .from('chats')
            .update({
              nicknames: nextNicknames,
              last_message_text: lastText,
              last_message_type: finalType,
              last_message_sender_id: authUserId,
              last_message_at: msg.created_at,
              unread_counts: nextUnreads,
              deleted_by: nextDeletedBy,
            })
            .eq('id', input.chatId);
        }

        const recipientIds = (chat?.participants || []).filter((pid) => pid !== authUserId);
        const senderProfile = currentUserRef.current;
        const senderLabel = chat?.is_group
          ? `${senderProfile?.display_name || 'Friend'} in ${chat.group_name || 'Group'}`
          : senderProfile?.display_name || 'Tashaan';

        if (recipientIds.length > 0 && !queuedOffline && !isDisappearingSystem) {
          triggerRemoteWebPush({
            recipientIds,
            category: 'messages',
            title: senderLabel,
            body: lastText || 'Sent a message',
            maskedTitle: 'Tashaan',
            maskedBody: 'You have a new message',
            chatId: input.chatId,
            tab: 'chats',
            tag: `tashaan-chat-${input.chatId}`,
          });

          if (streakRes?.didIncrement && [3, 7, 14, 30, 50, 100].includes(streakRes.streak.count)) {
            triggerRemoteWebPush({
              recipientIds,
              category: 'gamesAndStreaks',
              title: `🔥 ${streakRes.streak.count}-Day Streak Unlocked!`,
              body: `You and ${senderProfile?.display_name || 'your friend'} hit a ${streakRes.streak.count}-day streak.`,
              maskedTitle: 'Tashaan Streak',
              maskedBody: 'You hit a daily chat streak milestone',
              chatId: input.chatId,
              tab: 'chats',
              tag: `tashaan-streak-${input.chatId}`,
            });
          }
        }

        if (streakRes?.didIncrement && senderProfile) {
          const prevRewards = createDefaultRewards(senderProfile);
          const streakReward = evaluateChatStreakRewards(prevRewards, {
            streakCount: streakRes.streak.count,
            didIncrement: true,
          });
          if (
            streakReward.summary.grantedXp > 0 ||
            streakReward.summary.shieldsEarned > 0 ||
            streakReward.summary.newlyUnlockedBadges.length > 0
          ) {
            const nextVault: VaultSettings = {
              ...(senderProfile.vault_settings || {}),
              rewards: streakReward.nextRewards,
            };
            setUsers((prev) =>
              prev.map((u) =>
                u.id === senderProfile.id ? { ...u, vault_settings: nextVault } : u
              )
            );
            if (!isPreviewMode) {
              void supabase
                .from('users')
                .update({ vault_settings: nextVault, updated_at: new Date().toISOString() })
                .eq('id', senderProfile.id);
            }
            if (
              streakReward.summary.shieldsEarned > 0 ||
              streakReward.summary.newlyUnlockedBadges.length > 0 ||
              streakReward.summary.newlyUnlockedFrames.length > 0 ||
              streakReward.summary.newlyUnlockedThemes.length > 0 ||
              (streakReward.summary.newlyUnlockedTitles?.length || 0) > 0 ||
              (streakReward.summary.newlyUnlockedAuras?.length || 0) > 0
            ) {
              setLastRewardBanner(streakReward.summary);
            }
          }
        }
      }

      return msg;
    },
    [authUserId, chats, isPreviewMode, soundEnabled]
  );

  const deliverMentionToChat = useCallback(
    async (
      targetUserId: string,
      card: Omit<MentionChatCardData, 'cardKind' | 'chatPreview'>,
      fallbackText: string
    ) => {
      if (!authUserId || !targetUserId || targetUserId === authUserId) return;
      const isBlockedPair = blockedUsers.some(
        (b) =>
          (b.blocker_id === authUserId && b.blocked_id === targetUserId) ||
          (b.blocker_id === targetUserId && b.blocked_id === authUserId)
      );
      if (isBlockedPair) return;

      const chatPreview = getMentionChatPreviewText(card.mentionSource);
      const res = await openOrCreateDirectChat(targetUserId, chatPreview, {
        stayOnCurrentScreen: true,
      });
      if (!res.chatId) return;

      await sendMessage({
        chatId: res.chatId,
        text: fallbackText || chatPreview,
        type: 'text',
        mediaMeta: {
          cardKind: 'mention',
          ...card,
          chatPreview,
        },
        silent: true,
        preserveDeletedBy: Boolean(res.requested),
      });
    },
    [authUserId, blockedUsers, openOrCreateDirectChat, sendMessage]
  );

  const editMessage = useCallback(
    async (messageId: string, chatId: string, newText: string) => {
      if (containsRestrictedEmoji(newText)) {
        notifyRestrictedEmoji();
        return;
      }
      const trimmed = newText.trim();
      if (!trimmed) return;
      setMessagesByChat((prev) => ({
        ...prev,
        [chatId]: (prev[chatId] || []).map((m) =>
          m.id === messageId ? { ...m, text: trimmed, is_edited: true } : m
        ),
      }));
      if (!isPreviewMode) {
        await supabase
          .from('messages')
          .update({ text: trimmed, is_edited: true, updated_at: new Date().toISOString() })
          .eq('id', messageId);
      }
    },
    [isPreviewMode]
  );

  const deleteMessage = useCallback(
    async (messageId: string, chatId: string) => {
      setMessagesByChat((prev) => ({
        ...prev,
        [chatId]: (prev[chatId] || []).map((m) =>
          m.id === messageId
            ? {
                ...m,
                text: 'This message was deleted',
                media_url: null,
                is_deleted: true,
                type: 'text',
              }
            : m
        ),
      }));
      if (!isPreviewMode) {
        await supabase
          .from('messages')
          .update({
            text: 'This message was deleted',
            media_url: null,
            is_deleted: true,
            type: 'text',
            updated_at: new Date().toISOString(),
          })
          .eq('id', messageId);
      }
    },
    [isPreviewMode]
  );

  const toggleReaction = useCallback(
    async (message: Message, emoji: string) => {
      if (!authUserId) return;
      if (containsRestrictedEmoji(emoji)) {
        notifyRestrictedEmoji();
        return;
      }
      const reactions = { ...(message.reactions || {}) };
      const usersForEmoji = reactions[emoji] || [];
      const has = usersForEmoji.includes(authUserId);
      const updatedUsers = has
        ? usersForEmoji.filter((id) => id !== authUserId)
        : [...usersForEmoji, authUserId];

      if (updatedUsers.length === 0) delete reactions[emoji];
      else reactions[emoji] = updatedUsers;

      setMessagesByChat((prev) => ({
        ...prev,
        [message.chat_id]: (prev[message.chat_id] || []).map((m) =>
          m.id === message.id ? { ...m, reactions } : m
        ),
      }));
      if (!isPreviewMode) {
        await supabase.from('messages').update({ reactions }).eq('id', message.id);
      }
    },
    [authUserId, isPreviewMode]
  );

  const revealHiddenMessage = useCallback(
    async (message: Message) => {
      if (!authUserId) return;
      if (message.revealed_by?.includes(authUserId)) return;
      const next = [...(message.revealed_by || []), authUserId];
      setMessagesByChat((prev) => ({
        ...prev,
        [message.chat_id]: (prev[message.chat_id] || []).map((m) =>
          m.id === message.id ? { ...m, revealed_by: next } : m
        ),
      }));
      if (!isPreviewMode) {
        await supabase.from('messages').update({ revealed_by: next }).eq('id', message.id);
      }
    },
    [authUserId, isPreviewMode]
  );

  const markViewOnceViewed = useCallback(
    async (message: Message) => {
      if (!authUserId) return;
      if (message.viewed_by?.includes(authUserId)) return;
      const next = [...(message.viewed_by || []), authUserId];
      setMessagesByChat((prev) => ({
        ...prev,
        [message.chat_id]: (prev[message.chat_id] || []).map((m) =>
          m.id === message.id ? { ...m, viewed_by: next } : m
        ),
      }));
      if (!isPreviewMode) {
        await supabase.from('messages').update({ viewed_by: next }).eq('id', message.id);
      }
    },
    [authUserId, isPreviewMode]
  );

  const votePoll = useCallback(
    async (message: Message, optionId: string) => {
      if (!authUserId || !message.poll_data) return;
      const poll = message.poll_data;
      const options = poll.options.map((opt) => {
        const voted = opt.votes.includes(authUserId);
        if (opt.id === optionId) {
          return {
            ...opt,
            votes: voted
              ? opt.votes.filter((id) => id !== authUserId)
              : [...opt.votes, authUserId],
          };
        }
        return poll.allowMultiple
          ? opt
          : { ...opt, votes: opt.votes.filter((id) => id !== authUserId) };
      });
      const updatedPoll = { ...poll, options };
      setMessagesByChat((prev) => ({
        ...prev,
        [message.chat_id]: (prev[message.chat_id] || []).map((m) =>
          m.id === message.id ? { ...m, poll_data: updatedPoll } : m
        ),
      }));
      if (!isPreviewMode) {
        await supabase.from('messages').update({ poll_data: updatedPoll }).eq('id', message.id);
      }
    },
    [authUserId, isPreviewMode]
  );

  const voteOfficialAlertPoll = useCallback(
    async (message: Message, optionIndex: number) => {
      if (!authUserId || optionIndex < 0) return;
      const targetKey = getAlertPollReactionKey(optionIndex);
      const reactions = { ...(message.reactions || {}) };
      const alreadyOnTarget = (reactions[targetKey] || []).includes(authUserId);

      for (const key of Object.keys(reactions)) {
        if (!isAlertPollReactionKey(key)) continue;
        const filtered = (reactions[key] || []).filter((id) => id !== authUserId);
        if (filtered.length === 0) delete reactions[key];
        else reactions[key] = filtered;
      }

      if (!alreadyOnTarget) {
        reactions[targetKey] = [...(reactions[targetKey] || []), authUserId];
      }

      setMessagesByChat((prev) => ({
        ...prev,
        [message.chat_id]: (prev[message.chat_id] || []).map((m) =>
          m.id === message.id ? { ...m, reactions } : m
        ),
      }));
      if (!isPreviewMode) {
        await supabase.from('messages').update({ reactions }).eq('id', message.id);
      }
    },
    [authUserId, isPreviewMode]
  );

  const respondToChatEvent = useCallback(
    async (message: Message, status: EventRsvpStatus) => {
      if (!authUserId) return;
      const existingEvent = message.media_meta?.event as ChatEventData | undefined;
      if (!existingEvent) return;
      const nextRsvps: Record<string, EventRsvpStatus> = { ...(existingEvent.rsvps || {}) };
      if (nextRsvps[authUserId] === status) {
        delete nextRsvps[authUserId];
      } else {
        nextRsvps[authUserId] = status;
      }
      const nextMeta = {
        ...(message.media_meta || {}),
        cardKind: 'event',
        event: {
          ...existingEvent,
          rsvps: nextRsvps,
        },
      };
      setMessagesByChat((prev) => ({
        ...prev,
        [message.chat_id]: (prev[message.chat_id] || []).map((m) =>
          m.id === message.id ? { ...m, media_meta: nextMeta } : m
        ),
      }));
      if (!isPreviewMode) {
        await supabase.from('messages').update({ media_meta: nextMeta }).eq('id', message.id);
      }
    },
    [authUserId, isPreviewMode]
  );

  const sendAnonymousQuestion = useCallback(
    async (targetUserId: string, questionText: string, promptText?: string): Promise<boolean> => {
      if (containsRestrictedEmoji([questionText, promptText])) {
        notifyRestrictedEmoji();
        return false;
      }
      const cleanQuestion = questionText.trim().slice(0, 180);
      if (!authUserId || !targetUserId || !cleanQuestion) return false;
      const isBlockedPair = blockedUsers.some(
        (b) =>
          (b.blocker_id === authUserId && b.blocked_id === targetUserId) ||
          (b.blocker_id === targetUserId && b.blocked_id === authUserId)
      );
      if (isBlockedPair) return false;

      const amaId = `ama_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const encoded = encodeAmaNotificationMessage({
        id: amaId,
        question: cleanQuestion,
        prompt: (promptText || DEFAULT_AMA_PROMPT).trim().slice(0, 90),
        answered: false,
      });

      if (isPreviewMode) {
        if (targetUserId === authUserId) {
          const item: NotificationItem = {
            id: `notif_${amaId}`,
            recipient_id: targetUserId,
            actor_id: targetUserId,
            type: 'blink_mention',
            entity_id: AMA_NOTIFICATION_ENTITY_ID,
            message: encoded,
            is_read: false,
            created_at: new Date().toISOString(),
          };
          setNotifications((prev) => [item, ...prev]);
        }
        return true;
      }

      // Note: actor_id uses targetUserId (a valid user FK) so the true sender ID is NEVER written
      const { error } = await supabase.from('notifications').insert({
        recipient_id: targetUserId,
        actor_id: targetUserId,
        type: 'blink_mention',
        entity_id: AMA_NOTIFICATION_ENTITY_ID,
        message: encoded,
      });
      if (!error) {
        triggerRemoteWebPush({
          recipientIds: [targetUserId],
          category: 'social',
          title: 'New Anonymous AMA Question ❓',
          body: cleanQuestion,
          maskedTitle: 'Tashaan AMA',
          maskedBody: 'Someone asked you an anonymous question',
          tab: 'profile',
          tag: `tashaan-ama-${targetUserId}`,
        });
      }
      if (!error) {
        triggerRemoteWebPush({
          recipientIds: [targetUserId],
          category: 'social',
          title: 'New Anonymous AMA Question ❓',
          body: cleanQuestion,
          maskedTitle: 'Tashaan AMA',
          maskedBody: 'Someone asked you an anonymous question',
          tab: 'profile',
          tag: `tashaan-ama-${targetUserId}`,
        });
      }
      return !error;
    },
    [authUserId, blockedUsers, isPreviewMode]
  );

  const markAmaQuestionAnswered = useCallback(
    async (notificationId: string, blinkId?: string) => {
      if (!authUserId || !notificationId) return;
      let updatedMessage: string | null = null;
      setNotifications((prev) =>
        prev.map((n) => {
          if (n.id !== notificationId) return n;
          const parsed = parseAmaNotification(n);
          if (!parsed) return n;
          updatedMessage = encodeAmaNotificationMessage({
            id: parsed.id,
            question: parsed.question,
            prompt: parsed.prompt,
            answered: true,
            answeredBlinkId: blinkId || parsed.answeredBlinkId,
          });
          return { ...n, message: updatedMessage, is_read: true };
        })
      );

      if (!isPreviewMode && updatedMessage) {
        await supabase
          .from('notifications')
          .update({ message: updatedMessage, is_read: true })
          .eq('id', notificationId)
          .eq('recipient_id', authUserId);
      }
    },
    [authUserId, isPreviewMode]
  );

  const deleteAmaQuestion = useCallback(
    async (notificationId: string) => {
      if (!authUserId || !notificationId) return;
      setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
      if (!isPreviewMode) {
        await supabase
          .from('notifications')
          .delete()
          .eq('id', notificationId)
          .eq('recipient_id', authUserId);
      }
    },
    [authUserId, isPreviewMode]
  );

  const submitChatAmaQuestion = useCallback(
    async (message: Message, questionText: string): Promise<boolean> => {
      if (containsRestrictedEmoji(questionText)) {
        notifyRestrictedEmoji();
        return false;
      }
      const clean = questionText.trim().slice(0, 180);
      if (!authUserId || !clean) return false;
      const box = parseChatAmaBox(message.media_meta);
      if (!box) return false;

      // Zero sender ID stored in chat AMA questions to guarantee anonymity
      const newQ = {
        id: `cama_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text: clean,
        createdAt: new Date().toISOString(),
      };
      const nextBox = {
        ...box,
        questions: [newQ, ...box.questions].slice(0, 40),
      };
      const nextMeta = {
        ...(message.media_meta || {}),
        cardKind: 'ama_box',
        amaBox: nextBox,
      };

      setMessagesByChat((prev) => ({
        ...prev,
        [message.chat_id]: (prev[message.chat_id] || []).map((m) =>
          m.id === message.id ? { ...m, media_meta: nextMeta } : m
        ),
      }));

      if (!isPreviewMode) {
        const { error } = await supabase
          .from('messages')
          .update({ media_meta: nextMeta })
          .eq('id', message.id);
        return !error;
      }
      return true;
    },
    [authUserId, isPreviewMode]
  );

  const markChatAmaQuestionAnswered = useCallback(
    async (message: Message, questionId: string, blinkId?: string) => {
      if (!authUserId || !questionId) return;
      const box = parseChatAmaBox(message.media_meta);
      if (!box) return;
      const nextBox = {
        ...box,
        questions: box.questions.map((q) =>
          q.id === questionId ? { ...q, answeredBlinkId: blinkId || q.answeredBlinkId || 'answered' } : q
        ),
      };
      const nextMeta = {
        ...(message.media_meta || {}),
        cardKind: 'ama_box',
        amaBox: nextBox,
      };
      setMessagesByChat((prev) => ({
        ...prev,
        [message.chat_id]: (prev[message.chat_id] || []).map((m) =>
          m.id === message.id ? { ...m, media_meta: nextMeta } : m
        ),
      }));
      if (!isPreviewMode) {
        await supabase.from('messages').update({ media_meta: nextMeta }).eq('id', message.id);
      }
    },
    [authUserId, isPreviewMode]
  );

  const updateGameMove = useCallback(
    async (message: Message, nextGameData: GameData) => {
      setMessagesByChat((prev) => ({
        ...prev,
        [message.chat_id]: (prev[message.chat_id] || []).map((m) =>
          m.id === message.id ? { ...m, game_data: nextGameData } : m
        ),
      }));
      if (!isPreviewMode) {
        await supabase.from('messages').update({ game_data: nextGameData }).eq('id', message.id);
      }

      if (!nextGameData.vsBot && authUserId) {
        const otherHumanIds = nextGameData.players.filter(
          (pid) => pid !== authUserId && pid !== BOT_PLAYER_ID
        );
        if (otherHumanIds.length > 0) {
          const actorName = currentUserRef.current?.display_name || 'Your friend';
          const gameMeta = GAME_CATALOG.find((g) => g.id === nextGameData.gameType);
          const gameTitle = gameMeta?.shortTitle || nextGameData.gameType.toUpperCase();
          if (nextGameData.status === 'finished') {
            triggerRemoteWebPush({
              recipientIds: otherHumanIds,
              category: 'gamesAndStreaks',
              title: `${gameTitle} Match Finished`,
              body: nextGameData.lastMoveSummary || `${actorName} finished the match — tap to see rewards`,
              maskedTitle: 'Tashaan Game Lounge',
              maskedBody: 'Your Lounge match just finished',
              chatId: message.chat_id,
              tab: 'chats',
              tag: `tashaan-game-${message.id}`,
            });
          } else if (nextGameData.turnUserId !== message.game_data?.turnUserId) {
            triggerRemoteWebPush({
              recipientIds: [nextGameData.turnUserId].filter((id) => otherHumanIds.includes(id)),
              category: 'gamesAndStreaks',
              title: `Your turn in ${gameTitle}`,
              body: nextGameData.lastMoveSummary || `${actorName} made a move`,
              maskedTitle: 'Tashaan Game Lounge',
              maskedBody: 'It is your turn in a chat game',
              chatId: message.chat_id,
              tab: 'chats',
              tag: `tashaan-game-${message.id}`,
            });
          }
        }
      }
    },
    [authUserId, isPreviewMode]
  );

  const startInChatGame = useCallback(
    async (
      chatId: string,
      gameType: GameType,
      options?: { variant?: GameVariant; vsBot?: boolean; botDifficulty?: 'casual' | 'pro' }
    ) => {
      if (!authUserId) return;
      const chat = chats.find((c) => c.id === chatId);
      const vsBot = Boolean(options?.vsBot);
      const otherPlayer = vsBot
        ? BOT_PLAYER_ID
        : chat?.participants.find((id) => id !== authUserId) || authUserId;

      const gameData = createInitialGameData({
        gameType,
        p1: authUserId,
        p2: otherPlayer,
        variant: options?.variant,
        vsBot,
        botDifficulty: options?.botDifficulty || 'pro',
      });
      const meta = GAME_CATALOG.find((g) => g.id === gameType);

      await sendMessage({
        chatId,
        text: `Started ${meta?.shortTitle || gameType.toUpperCase()}${vsBot ? ' (vs Bot)' : ''}`,
        type: 'game',
        gameData,
      });
    },
    [authUserId, chats, sendMessage]
  );

  const forwardMessage = useCallback(
    async (message: Message, targetChatIds: string[]) => {
      const cleanedMeta = message.media_meta
        ? Object.fromEntries(
            Object.entries(message.media_meta).filter(([key]) => key !== 'isChannelComment')
          )
        : null;
      for (const cid of targetChatIds) {
        await sendMessage({
          chatId: cid,
          text: message.text,
          type: message.type === 'game' || message.type === 'poll' ? 'text' : message.type,
          mediaUrl: message.media_url,
          mediaMeta: cleanedMeta,
          musicTrack: message.music_track,
        });
      }
    },
    [sendMessage]
  );

  const respondMessageRequest = useCallback(
    async (req: MessageRequest, action: 'accepted' | 'declined' | 'block') => {
      if (!authUserId) return;
      if (isPreviewMode) {
        if (action === 'block') {
          setBlockedUsers((prev) => [
            ...prev,
            {
              id: `blk_${Date.now()}`,
              blocker_id: authUserId,
              blocked_id: req.sender_id,
              created_at: new Date().toISOString(),
            },
          ]);
        } else if (action === 'accepted') {
          const res = await openOrCreateDirectChat(req.sender_id, req.initial_message);
          if (res.chatId) {
            setMessagesByChat((prev) => ({
              ...prev,
              [res.chatId!]: [
                ...(prev[res.chatId!] || []),
                {
                  id: `msg_req_${Date.now()}`,
                  chat_id: res.chatId!,
                  sender_id: req.sender_id,
                  text: req.initial_message,
                  type: 'text',
                  reactions: {},
                  is_hidden: false,
                  revealed_by: [],
                  is_view_once: false,
                  viewed_by: [],
                  is_edited: false,
                  is_deleted: false,
                  is_read: true,
                  seen_by: [authUserId],
                  is_delivered: true,
                  created_at: req.created_at,
                  updated_at: req.created_at,
                },
              ],
            }));
          }
        }
        setMessageRequests((prev) => prev.filter((r) => r.id !== req.id));
        return;
      }

      if (action === 'block') {
        await supabase.from('blocked_users').upsert({
          blocker_id: authUserId,
          blocked_id: req.sender_id,
        });
        await supabase.from('message_requests').update({ status: 'declined' }).eq('id', req.id);
      } else {
        await supabase.from('message_requests').update({ status: action }).eq('id', req.id);
        if (action === 'accepted' && req.chat_id) {
          const chat = chats.find((c) => c.id === req.chat_id);
          await supabase
            .from('chats')
            .update({
              deleted_by: (chat?.deleted_by || []).filter((id) => id !== authUserId),
            })
            .eq('id', req.chat_id);
          setActiveChatId(req.chat_id);
        }
      }
      setMessageRequests((prev) => prev.filter((r) => r.id !== req.id));
    },
    [authUserId, chats, isPreviewMode, openOrCreateDirectChat]
  );

  const followUser = useCallback(
    async (targetUserId: string) => {
      if (!authUserId || targetUserId === authUserId) return;
      const target = usersById[targetUserId];
      if (isPreviewMode) {
        if (target?.is_private) {
          setFollowRequests((prev) => [
            ...prev.filter((r) => !(r.requester_id === authUserId && r.target_id === targetUserId)),
            {
              id: `fr_${Date.now()}`,
              requester_id: authUserId,
              target_id: targetUserId,
              status: 'pending',
              created_at: new Date().toISOString(),
            },
          ]);
        } else {
          setFollows((prev) => [
            ...prev.filter((f) => !(f.follower_id === authUserId && f.following_id === targetUserId)),
            {
              id: `fl_${Date.now()}`,
              follower_id: authUserId,
              following_id: targetUserId,
              created_at: new Date().toISOString(),
            },
          ]);
        }
        return;
      }

      if (target?.is_private) {
        const optReqId = `fr_opt_${authUserId}_${targetUserId}`;
        setFollowRequests((prev) => [
          ...prev.filter((r) => !(r.requester_id === authUserId && r.target_id === targetUserId)),
          {
            id: optReqId,
            requester_id: authUserId,
            target_id: targetUserId,
            status: 'pending',
            created_at: new Date().toISOString(),
          },
        ]);
        const { error } = await supabase.from('follow_requests').upsert({
          requester_id: authUserId,
          target_id: targetUserId,
          status: 'pending',
        });
        if (error) {
          setFollowRequests((prev) => prev.filter((r) => r.id !== optReqId));
          return;
        }
        await supabase.from('notifications').insert({
          recipient_id: targetUserId,
          actor_id: authUserId,
          type: 'follow_request',
          message: 'requested to follow you',
        });
        triggerRemoteWebPush({
          recipientIds: [targetUserId],
          category: 'social',
          title: 'New Follow Request',
          body: `${currentUserRef.current?.display_name || 'Someone'} requested to follow you`,
          maskedTitle: 'Tashaan',
          maskedBody: 'You have a new follow request',
          tab: 'profile',
          tag: `tashaan-follow-req-${authUserId}`,
        });
      } else {
        const optFollowId = `fl_opt_${authUserId}_${targetUserId}`;
        setFollows((prev) => [
          ...prev.filter((f) => !(f.follower_id === authUserId && f.following_id === targetUserId)),
          {
            id: optFollowId,
            follower_id: authUserId,
            following_id: targetUserId,
            created_at: new Date().toISOString(),
          },
        ]);
        const { error } = await supabase.from('follows').upsert({
          follower_id: authUserId,
          following_id: targetUserId,
        });
        if (error) {
          setFollows((prev) => prev.filter((f) => f.id !== optFollowId));
          return;
        }
        await supabase.from('notifications').insert({
          recipient_id: targetUserId,
          actor_id: authUserId,
          type: 'follow',
          message: 'started following you',
        });
        triggerRemoteWebPush({
          recipientIds: [targetUserId],
          category: 'social',
          title: 'New Follower ✨',
          body: `${currentUserRef.current?.display_name || 'Someone'} started following you`,
          maskedTitle: 'Tashaan',
          maskedBody: 'You have a new follower',
          tab: 'profile',
          tag: `tashaan-follow-${authUserId}`,
        });
      }
    },
    [authUserId, isPreviewMode, usersById]
  );

  const unfollowUser = useCallback(
    async (targetUserId: string) => {
      if (!authUserId) return;
      setFollows((prev) =>
        prev.filter((f) => !(f.follower_id === authUserId && f.following_id === targetUserId))
      );
      setFollowRequests((prev) =>
        prev.filter((r) => !(r.requester_id === authUserId && r.target_id === targetUserId))
      );
      if (isPreviewMode) return;
      await supabase
        .from('follows')
        .delete()
        .eq('follower_id', authUserId)
        .eq('following_id', targetUserId);
      await supabase
        .from('follow_requests')
        .delete()
        .eq('requester_id', authUserId)
        .eq('target_id', targetUserId);
    },
    [authUserId, isPreviewMode]
  );

  const removeFollower = useCallback(
    async (followerUserId: string) => {
      if (!authUserId || !followerUserId || followerUserId === authUserId) return;
      setFollows((prev) =>
        prev.filter((f) => !(f.follower_id === followerUserId && f.following_id === authUserId))
      );
      setFollowRequests((prev) =>
        prev.filter((r) => !(r.requester_id === followerUserId && r.target_id === authUserId))
      );
      if (isPreviewMode) return;
      await supabase
        .from('follows')
        .delete()
        .eq('follower_id', followerUserId)
        .eq('following_id', authUserId);
      await supabase
        .from('follow_requests')
        .delete()
        .eq('requester_id', followerUserId)
        .eq('target_id', authUserId);
    },
    [authUserId, isPreviewMode]
  );

  const respondFollowRequest = useCallback(
    async (req: FollowRequest, action: 'accepted' | 'declined') => {
      if (!authUserId) return;
      if (isPreviewMode) {
        if (action === 'accepted') {
          setFollows((prev) => [
            ...prev.filter(
              (f) => !(f.follower_id === req.requester_id && f.following_id === authUserId)
            ),
            {
              id: `fl_${Date.now()}`,
              follower_id: req.requester_id,
              following_id: authUserId,
              created_at: new Date().toISOString(),
            },
          ]);
        }
        setFollowRequests((prev) => prev.filter((r) => r.id !== req.id));
        return;
      }
      await supabase.from('follow_requests').update({ status: action }).eq('id', req.id);
      if (action === 'accepted') {
        setFollows((prev) => [
          ...prev.filter(
            (f) => !(f.follower_id === req.requester_id && f.following_id === authUserId)
          ),
          {
            id: `fl_opt_${req.requester_id}_${authUserId}`,
            follower_id: req.requester_id,
            following_id: authUserId,
            created_at: new Date().toISOString(),
          },
        ]);
        const { error } = await supabase.from('follows').upsert({
          follower_id: req.requester_id,
          following_id: authUserId,
        });
        if (error) {
          setFollows((prev) =>
            prev.filter((f) => f.id !== `fl_opt_${req.requester_id}_${authUserId}`)
          );
          return;
        }
        await supabase.from('notifications').insert({
          recipient_id: req.requester_id,
          actor_id: authUserId,
          type: 'follow_accepted',
          message: 'accepted your follow request',
        });
      }
      setFollowRequests((prev) => prev.filter((r) => r.id !== req.id));
    },
    [authUserId, isPreviewMode]
  );

  const toggleBlockUser = useCallback(
    async (targetUserId: string) => {
      if (!authUserId) return;
      const existing = blockedUsers.find(
        (b) => b.blocker_id === authUserId && b.blocked_id === targetUserId
      );
      if (isPreviewMode) {
        if (existing) {
          setBlockedUsers((prev) => prev.filter((b) => b.id !== existing.id));
        } else {
          setBlockedUsers((prev) => [
            ...prev,
            {
              id: `blk_${Date.now()}`,
              blocker_id: authUserId,
              blocked_id: targetUserId,
              created_at: new Date().toISOString(),
            },
          ]);
          await unfollowUser(targetUserId);
          await removeFollower(targetUserId);
        }
        return;
      }
      if (existing) {
        await supabase.from('blocked_users').delete().eq('id', existing.id);
      } else {
        await supabase.from('blocked_users').upsert({
          blocker_id: authUserId,
          blocked_id: targetUserId,
        });
        await unfollowUser(targetUserId);
        await removeFollower(targetUserId);
      }
    },
    [authUserId, blockedUsers, isPreviewMode, removeFollower, unfollowUser]
  );

  const createSpark = useCallback(
    async (payload: {
      imageUrl: string;
      caption: string;
      location?: string;
      musicTrack?: MusicTrack | null;
    }) => {
      if (!authUserId) return null;
      const preParsedSpark = parseSparkContent(payload.imageUrl);
      const sparkPayloadRestricted =
        preParsedSpark.kind === 'repost'
          ? containsRestrictedEmoji([payload.caption, payload.location, preParsedSpark.quoteText])
          : containsRestrictedEmoji([payload.caption, payload.location, payload.imageUrl]);
      if (sparkPayloadRestricted) {
        notifyRestrictedEmoji();
        return null;
      }
      let finalImageUrl = payload.imageUrl;
      const initialCollab = getSparkCollab({ image_url: finalImageUrl });
      const collabIsBlocked =
        initialCollab &&
        (initialCollab.userId === authUserId ||
          blockedUsers.some(
            (b) =>
              (b.blocker_id === authUserId && b.blocked_id === initialCollab.userId) ||
              (b.blocker_id === initialCollab.userId && b.blocked_id === authUserId)
          ));
      const validCollab = collabIsBlocked ? null : initialCollab;
      if (initialCollab && !validCollab) {
        finalImageUrl = updateSparkCollabInImageUrl(finalImageUrl, null);
      }

      let spark: SparkPost;
      if (isPreviewMode) {
        spark = {
          id: `spark_${Date.now()}`,
          author_id: authUserId,
          image_url: finalImageUrl,
          caption: payload.caption.trim(),
          location: payload.location?.trim() || '',
          music_track: payload.musicTrack || null,
          likes: [],
          comments_count: 0,
          created_at: new Date().toISOString(),
        };
        setSparks((prev) => [spark, ...prev]);
      } else {
        const { data } = await supabase
          .from('sparks')
          .insert({
            author_id: authUserId,
            image_url: finalImageUrl,
            caption: payload.caption.trim(),
            location: payload.location?.trim() || '',
            music_track: payload.musicTrack || null,
          })
          .select()
          .single();
        if (!data) return null;
        spark = data as SparkPost;
        setSparks((prev) => [spark, ...prev.filter((s) => s.id !== spark.id)]);
        if (validCollab && validCollab.userId !== authUserId) {
          await supabase.from('notifications').insert({
            recipient_id: validCollab.userId,
            actor_id: authUserId,
            type: 'spark_comment',
            entity_id: spark.id,
            message: 'invited you to co-author a Spark',
          });
        }
      }

      const parsedSpark = parseSparkContent(spark.image_url);
      const sparkThumbUrl =
        parsedSpark.kind === 'photo'
          ? parsedSpark.imageUrl
          : parsedSpark.kind === 'carousel'
          ? parsedSpark.slides[0]?.imageUrl || null
          : parsedSpark.kind === 'thread'
          ? parsedSpark.items.find((i) => i.imageUrl)?.imageUrl || null
          : null;
      const mentionSourceText =
        parsedSpark.kind === 'text'
          ? `${parsedSpark.text} ${spark.caption}`
          : parsedSpark.kind === 'poll'
          ? `${parsedSpark.poll.question} ${spark.caption}`
          : parsedSpark.kind === 'thread'
          ? `${parsedSpark.items.map((i) => i.text).join(' ')} ${spark.caption}`
          : parsedSpark.kind === 'repost'
          ? `${parsedSpark.quoteText} ${spark.caption}`
          : spark.caption;
      const cleanQuote = (spark.caption.trim() || mentionSourceText.trim()).slice(0, 180);
      const mentioned = resolveMentionedUsers(mentionSourceText, users, authUserId);
      const notifiedInCreate = new Set<string>();
      if (validCollab && validCollab.userId !== authUserId) {
        notifiedInCreate.add(validCollab.userId);
      }
      for (const target of mentioned) {
        if (notifiedInCreate.has(target.id)) continue;
        notifiedInCreate.add(target.id);
        if (!isPreviewMode) {
          await supabase.from('notifications').insert({
            recipient_id: target.id,
            actor_id: authUserId,
            type: 'spark_comment',
            entity_id: spark.id,
            message: 'mentioned you in a Spark',
          });
        }
        await deliverMentionToChat(
          target.id,
          {
            mentionSource: 'spark',
            sourceId: spark.id,
            authorId: authUserId,
            quote: cleanQuote,
            previewImageUrl: sparkThumbUrl,
          },
          cleanQuote || 'Mentioned you in a Spark'
        );
      }
      const photoTags = getSparkPhotoTags(spark);
      for (const tag of photoTags) {
        if (tag.userId === authUserId || notifiedInCreate.has(tag.userId)) continue;
        const isTagBlocked = blockedUsers.some(
          (b) =>
            (b.blocker_id === authUserId && b.blocked_id === tag.userId) ||
            (b.blocker_id === tag.userId && b.blocked_id === authUserId)
        );
        if (isTagBlocked) continue;
        notifiedInCreate.add(tag.userId);
        if (!isPreviewMode) {
          await supabase.from('notifications').insert({
            recipient_id: tag.userId,
            actor_id: authUserId,
            type: 'spark_comment',
            entity_id: spark.id,
            message: 'tagged you in a Spark photo',
          });
        }
        await deliverMentionToChat(
          tag.userId,
          {
            mentionSource: 'photo_tag',
            sourceId: spark.id,
            authorId: authUserId,
            quote: cleanQuote,
            previewImageUrl: sparkThumbUrl,
          },
          cleanQuote || 'Tagged you in a Spark photo'
        );
      }
      return spark;
    },
    [authUserId, blockedUsers, deliverMentionToChat, isPreviewMode, users]
  );

  const updateSparkControls = useCallback(
    async (
      spark: SparkPost,
      patch: { hideLikes?: boolean; commentPolicy?: SparkCommentPolicy; audience?: SparkAudience }
    ) => {
      if (!authUserId || !isSparkAuthorOrCollab(spark, authUserId)) return;
      const nextImageUrl = updateSparkControlsInImageUrl(spark.image_url, patch);
      setSparks((prev) =>
        prev.map((s) => (s.id === spark.id ? { ...s, image_url: nextImageUrl } : s))
      );
      if (!isPreviewMode) {
        await supabase.from('sparks').update({ image_url: nextImageUrl }).eq('id', spark.id);
      }
    },
    [authUserId, isPreviewMode]
  );

  const deleteSpark = useCallback(
    async (sparkId: string) => {
      if (!authUserId || !sparkId) return;
      const target = sparks.find((s) => s.id === sparkId);
      if (target && target.author_id !== authUserId) return;

      setSparks((prev) => prev.filter((s) => s.id !== sparkId));
      setSparkCommentsBySpark((prev) => {
        if (!prev[sparkId]) return prev;
        const copy = { ...prev };
        delete copy[sparkId];
        return copy;
      });

      if (currentUser) {
        const vs = currentUser.vault_settings || {};
        const nextPinned = (vs.pinnedSparkIds || []).filter((id) => id !== sparkId);
        const nextArchived = (vs.archivedSparkIds || []).filter((id) => id !== sparkId);
        const nextSaved = (vs.savedSparkIds || []).filter((id) => id !== sparkId);
        const nextCollections = (vs.savedCollections || []).map((c) => ({
          ...c,
          sparkIds: c.sparkIds.filter((id) => id !== sparkId),
        }));
        await updateCurrentUser({
          vault_settings: {
            ...vs,
            pinnedSparkIds: nextPinned,
            archivedSparkIds: nextArchived,
            savedSparkIds: nextSaved,
            savedCollections: nextCollections,
          },
        });
      }

      if (!isPreviewMode) {
        await supabase.from('spark_comments').delete().eq('spark_id', sparkId);
        await supabase.from('sparks').delete().eq('id', sparkId).eq('author_id', authUserId);
      }
    },
    [authUserId, currentUser, isPreviewMode, sparks, updateCurrentUser]
  );

  const respondSparkCollab = useCallback(
    async (spark: SparkPost, action: 'accepted' | 'declined') => {
      if (!authUserId) return;
      const collab = getSparkCollab(spark);
      if (!collab || collab.userId !== authUserId) return;
      const nextCollab = action === 'accepted' ? { ...collab, status: 'accepted' as const } : null;
      const nextImageUrl = updateSparkCollabInImageUrl(spark.image_url, nextCollab);

      setSparks((prev) =>
        prev.map((s) => (s.id === spark.id ? { ...s, image_url: nextImageUrl } : s))
      );

      if (!isPreviewMode) {
        await supabase.from('sparks').update({ image_url: nextImageUrl }).eq('id', spark.id);
        if (action === 'accepted' && spark.author_id !== authUserId) {
          await supabase.from('notifications').insert({
            recipient_id: spark.author_id,
            actor_id: authUserId,
            type: 'spark_comment',
            entity_id: spark.id,
            message: 'accepted your Co-Author invite',
          });
        }
      }
    },
    [authUserId, isPreviewMode]
  );

  const repostSpark = useCallback(
    async (originalSpark: SparkPost, quoteText = '') => {
      if (!authUserId) return null;
      if (containsRestrictedEmoji(quoteText)) {
        notifyRestrictedEmoji();
        return null;
      }
      const parsed = parseSparkContent(originalSpark.image_url);
      const baseAuthor = usersById[originalSpark.author_id];
      const snapshot =
        parsed.kind === 'repost' && !parsed.quoteText
          ? parsed.repost
          : {
              originalSparkId: originalSpark.id,
              originalAuthorId: originalSpark.author_id,
              originalAuthorHandle: baseAuthor?.handle || 'user',
              originalAuthorName: baseAuthor?.display_name || 'Tashaan User',
              originalAuthorAvatar: baseAuthor?.avatar_url || '',
              originalCreatedAt: originalSpark.created_at,
              originalImageUrl: originalSpark.image_url,
              originalCaption: originalSpark.caption || '',
            };

      const encoded = encodeSparkRepostPayload({
        quoteText: quoteText.trim(),
        repost: snapshot,
      });

      const created = await createSpark({
        imageUrl: encoded,
        caption: '',
        location: '',
        musicTrack: null,
      });

      if (created && !isPreviewMode && snapshot.originalAuthorId && snapshot.originalAuthorId !== authUserId) {
        await supabase.from('notifications').insert({
          recipient_id: snapshot.originalAuthorId,
          actor_id: authUserId,
          type: 'spark_comment',
          entity_id: created.id,
          message: quoteText.trim()
            ? `quoted your Spark: "${quoteText.trim().slice(0, 36)}"`
            : 'reposted your Spark',
        });
      }
      return created;
    },
    [authUserId, createSpark, isPreviewMode, usersById]
  );

  const toggleSparkLike = useCallback(
    async (spark: SparkPost) => {
      if (!authUserId) return;
      const liked = spark.likes.includes(authUserId);
      const nextLikes = liked
        ? spark.likes.filter((id) => id !== authUserId)
        : [...spark.likes, authUserId];

      setSparks((prev) =>
        prev.map((s) => (s.id === spark.id ? { ...s, likes: nextLikes } : s))
      );
      if (!isPreviewMode) {
        await supabase.from('sparks').update({ likes: nextLikes }).eq('id', spark.id);
        if (!liked) {
          if (spark.author_id !== authUserId) {
            await supabase.from('notifications').insert({
              recipient_id: spark.author_id,
              actor_id: authUserId,
              type: 'spark_like',
              entity_id: spark.id,
              message: 'liked your Spark',
            });
          }
          const collab = getSparkCollab(spark);
          if (
            collab &&
            collab.status === 'accepted' &&
            collab.userId !== authUserId &&
            collab.userId !== spark.author_id
          ) {
            await supabase.from('notifications').insert({
              recipient_id: collab.userId,
              actor_id: authUserId,
              type: 'spark_like',
              entity_id: spark.id,
              message: 'liked your Co-Authored Spark',
            });
          }
        }
      }
    },
    [authUserId, isPreviewMode]
  );

  const voteSparkPoll = useCallback(
    async (spark: SparkPost, optionId: string) => {
      if (!authUserId) return;
      const parsed = parseSparkContent(spark.image_url);
      if (parsed.kind !== 'poll') return;

      const updatedPoll = toggleSparkPollVote(parsed.poll, optionId, authUserId);
      const nextImageUrl = encodeSparkPollPayload({
        poll: updatedPoll,
        themeId: parsed.themeId,
        collab: parsed.collab || null,
        hideLikes: parsed.hideLikes,
        commentPolicy: parsed.commentPolicy,
        audience: parsed.audience,
      });

      setSparks((prev) =>
        prev.map((s) => (s.id === spark.id ? { ...s, image_url: nextImageUrl } : s))
      );

      if (!isPreviewMode) {
        await supabase
          .from('sparks')
          .update({ image_url: nextImageUrl })
          .eq('id', spark.id);
      }
    },
    [authUserId, isPreviewMode]
  );

  const loadSparkComments = useCallback(
    async (sparkId: string) => {
      if (isPreviewMode || !isSupabaseConfigured) return;
      const { data } = await supabase
        .from('spark_comments')
        .select('*')
        .eq('spark_id', sparkId)
        .order('created_at', { ascending: true });
      if (data) {
        setSparkCommentsBySpark((prev) => ({ ...prev, [sparkId]: data as SparkComment[] }));
      }
    },
    [isPreviewMode]
  );

  const addSparkComment = useCallback(
    async (
      sparkId: string,
      text: string,
      parentId?: string | null,
      whisper = false,
      gifUrl?: string | null
    ) => {
      const cleanGif =
        typeof gifUrl === 'string' && /^https?:\/\//i.test(gifUrl.trim()) ? gifUrl.trim() : null;
      if (!authUserId || (!text.trim() && !cleanGif)) return;
      if (containsRestrictedEmoji(text)) {
        notifyRestrictedEmoji();
        return;
      }
      const spark = sparks.find((s) => s.id === sparkId);
      if (
        spark &&
        blockedUsers.some(
          (b) =>
            (b.blocker_id === authUserId && b.blocked_id === spark.author_id) ||
            (b.blocker_id === spark.author_id && b.blocked_id === authUserId)
        )
      ) {
        return;
      }

      if (spark) {
        const policy = getSparkCommentPolicy(spark);
        const canBypass = isSparkAuthorOrCollab(spark, authUserId);
        if (!canBypass) {
          if (policy === 'off') return;
          if (policy === 'followers') {
            const isFollower = follows.some(
              (f) => f.follower_id === authUserId && f.following_id === spark.author_id
            );
            if (!isFollower) return;
          }
        }
      }

      const sparkAuthor = spark ? usersById[spark.author_id] : null;
      const isRestrictedAuthor = Boolean(
        sparkAuthor?.vault_settings?.restrictedUserIds?.includes(authUserId)
      );

      const cleanText = text.trim().slice(0, 600);
      const isWhisper = Boolean(whisper);
      const storedText = encodeSparkCommentBody({
        text: cleanText,
        parentId: parentId || null,
        likes: [],
        whisper: isWhisper,
        restricted: isRestrictedAuthor,
        gifUrl: cleanGif,
      });

      if (isPreviewMode) {
        const comment: SparkComment = {
          id: `sc_${Date.now()}`,
          spark_id: sparkId,
          author_id: authUserId,
          text: storedText,
          created_at: new Date().toISOString(),
        };
        setSparkCommentsBySpark((prev) => ({
          ...prev,
          [sparkId]: [...(prev[sparkId] || []), comment],
        }));
        if (!isWhisper && !isRestrictedAuthor) {
          setSparks((prev) =>
            prev.map((s) =>
              s.id === sparkId ? { ...s, comments_count: (s.comments_count || 0) + 1 } : s
            )
          );
          const mentioned = resolveMentionedUsers(cleanText, users, authUserId);
          const parsedCommentSpark = spark ? parseSparkContent(spark.image_url) : null;
          const commentThumbUrl =
            parsedCommentSpark?.kind === 'photo'
              ? parsedCommentSpark.imageUrl
              : parsedCommentSpark?.kind === 'carousel'
              ? parsedCommentSpark.slides[0]?.imageUrl || null
              : null;
          for (const target of mentioned) {
            await deliverMentionToChat(
              target.id,
              {
                mentionSource: 'comment',
                sourceId: sparkId,
                authorId: authUserId,
                quote: cleanText.slice(0, 180),
                sparkCaption: (spark?.caption || '').slice(0, 90),
                previewImageUrl: commentThumbUrl,
              },
              cleanText.slice(0, 180)
            );
          }
        }
        return;
      }

      const { data } = await supabase
        .from('spark_comments')
        .insert({ spark_id: sparkId, author_id: authUserId, text: storedText })
        .select()
        .single();
      if (data) {
        const createdComment = data as SparkComment;
        setSparkCommentsBySpark((prev) => {
          const list = prev[sparkId] || [];
          if (list.some((x) => x.id === createdComment.id)) return prev;
          return { ...prev, [sparkId]: [...list, createdComment] };
        });
        if (!isWhisper && !isRestrictedAuthor) {
          const nextCount = (spark?.comments_count || 0) + 1;
          setSparks((prev) =>
            prev.map((s) => (s.id === sparkId ? { ...s, comments_count: nextCount } : s))
          );
          await supabase.from('sparks').update({ comments_count: nextCount }).eq('id', sparkId);
        }

        if (!isRestrictedAuthor) {
          const notifiedIds = new Set<string>();
          const collab = spark ? getSparkCollab(spark) : null;
          const recipientTargets = [
            spark?.author_id,
            collab?.status === 'accepted' ? collab.userId : null,
          ].filter((id): id is string => Boolean(id && id !== authUserId));
          const previewSnippet = cleanText
            ? `"${cleanText.slice(0, 38)}"`
            : cleanGif
            ? 'a GIF'
            : 'your Spark';

          for (const recId of recipientTargets) {
            if (notifiedIds.has(recId)) continue;
            notifiedIds.add(recId);
            await supabase.from('notifications').insert({
              recipient_id: recId,
              actor_id: authUserId,
              type: 'spark_comment',
              entity_id: sparkId,
              message: isWhisper
                ? `whispered privately on your Spark: ${previewSnippet}`
                : `${parentId ? 'replied' : 'commented'}: ${previewSnippet}`,
            });
          }

          if (!isWhisper) {
            const mentioned = resolveMentionedUsers(cleanText, users, authUserId);
            const parsedCommentSpark = spark ? parseSparkContent(spark.image_url) : null;
            const commentThumbUrl =
              parsedCommentSpark?.kind === 'photo'
                ? parsedCommentSpark.imageUrl
                : parsedCommentSpark?.kind === 'carousel'
                ? parsedCommentSpark.slides[0]?.imageUrl || null
                : null;
            for (const target of mentioned) {
              if (!notifiedIds.has(target.id)) {
                notifiedIds.add(target.id);
                await supabase.from('notifications').insert({
                  recipient_id: target.id,
                  actor_id: authUserId,
                  type: 'spark_comment',
                  entity_id: sparkId,
                  message: `mentioned you in a comment: "${cleanText.slice(0, 36)}"`,
                });
              }
              await deliverMentionToChat(
                target.id,
                {
                  mentionSource: 'comment',
                  sourceId: sparkId,
                  authorId: authUserId,
                  quote: cleanText.slice(0, 180),
                  sparkCaption: (spark?.caption || '').slice(0, 90),
                  previewImageUrl: commentThumbUrl,
                },
                cleanText.slice(0, 180)
              );
            }
          }
        }
      }
    },
    [authUserId, blockedUsers, deliverMentionToChat, follows, isPreviewMode, sparks, users, usersById]
  );

  const approveRestrictedComment = useCallback(
    async (sparkId: string, comment: SparkComment) => {
      if (!authUserId) return;
      const spark = sparks.find((s) => s.id === sparkId);
      if (!spark || !isSparkAuthorOrCollab(spark, authUserId)) return;
      const parsed = parseSparkCommentBody(comment.text);
      const nextStoredText = encodeSparkCommentBody({
        text: parsed.text,
        parentId: parsed.parentId,
        likes: parsed.likes,
        whisper: parsed.whisper,
        restricted: false,
        pinned: parsed.pinned,
        gifUrl: parsed.gifUrl,
      });

      setSparkCommentsBySpark((prev) => ({
        ...prev,
        [sparkId]: (prev[sparkId] || []).map((c) =>
          c.id === comment.id ? { ...c, text: nextStoredText } : c
        ),
      }));

      if (!parsed.whisper && parsed.restricted) {
        const nextCount = (spark.comments_count || 0) + 1;
        setSparks((prev) =>
          prev.map((s) => (s.id === sparkId ? { ...s, comments_count: nextCount } : s))
        );
        if (!isPreviewMode) {
          await supabase.from('sparks').update({ comments_count: nextCount }).eq('id', sparkId);
        }
      }

      if (!isPreviewMode) {
        await supabase
          .from('spark_comments')
          .update({ text: nextStoredText })
          .eq('id', comment.id);
      }
    },
    [authUserId, isPreviewMode, sparks]
  );

  const deleteSparkComment = useCallback(
    async (sparkId: string, comment: SparkComment) => {
      if (!authUserId) return;
      const spark = sparks.find((s) => s.id === sparkId);
      const canDelete =
        comment.author_id === authUserId || (spark && isSparkAuthorOrCollab(spark, authUserId));
      if (!canDelete) return;

      const parsed = parseSparkCommentBody(comment.text);
      setSparkCommentsBySpark((prev) => ({
        ...prev,
        [sparkId]: (prev[sparkId] || []).filter((c) => c.id !== comment.id),
      }));

      if (spark && !parsed.whisper && !parsed.restricted) {
        const nextCount = Math.max(0, (spark.comments_count || 0) - 1);
        setSparks((prev) =>
          prev.map((s) => (s.id === sparkId ? { ...s, comments_count: nextCount } : s))
        );
        if (!isPreviewMode) {
          await supabase.from('sparks').update({ comments_count: nextCount }).eq('id', sparkId);
        }
      }

      if (!isPreviewMode) {
        await supabase.from('spark_comments').delete().eq('id', comment.id);
      }
    },
    [authUserId, isPreviewMode, sparks]
  );

  const toggleSparkCommentLike = useCallback(
    async (sparkId: string, comment: SparkComment) => {
      if (!authUserId) return;
      const parsed = parseSparkCommentBody(comment.text);
      const alreadyLiked = parsed.likes.includes(authUserId);
      const nextLikes = alreadyLiked
        ? parsed.likes.filter((id) => id !== authUserId)
        : [...parsed.likes, authUserId];
      const nextStoredText = encodeSparkCommentBody({
        text: parsed.text,
        parentId: parsed.parentId,
        likes: nextLikes,
        whisper: parsed.whisper,
        restricted: parsed.restricted,
        pinned: parsed.pinned,
        gifUrl: parsed.gifUrl,
      });

      setSparkCommentsBySpark((prev) => ({
        ...prev,
        [sparkId]: (prev[sparkId] || []).map((c) =>
          c.id === comment.id ? { ...c, text: nextStoredText } : c
        ),
      }));

      if (!isPreviewMode) {
        await supabase
          .from('spark_comments')
          .update({ text: nextStoredText })
          .eq('id', comment.id);
        if (!alreadyLiked && comment.author_id !== authUserId) {
          await supabase.from('notifications').insert({
            recipient_id: comment.author_id,
            actor_id: authUserId,
            type: 'spark_like',
            entity_id: sparkId,
            message: parsed.text
              ? `liked your comment: "${parsed.text.slice(0, 32)}"`
              : 'liked your GIF comment',
          });
        }
      }
    },
    [authUserId, isPreviewMode]
  );

  const togglePinSparkComment = useCallback(
    async (
      sparkId: string,
      comment: SparkComment
    ): Promise<'pinned' | 'unpinned' | 'limit'> => {
      if (!authUserId) return 'unpinned';
      const spark = sparks.find((s) => s.id === sparkId);
      if (!spark || !isSparkAuthorOrCollab(spark, authUserId)) return 'unpinned';

      const parsed = parseSparkCommentBody(comment.text);
      if (parsed.parentId || parsed.whisper || parsed.restricted) return 'unpinned';

      const existingComments = sparkCommentsBySpark[sparkId] || [];
      const currentPinnedCount = existingComments.filter(
        (c) => c.id !== comment.id && parseSparkCommentBody(c.text).pinned
      ).length;

      if (!parsed.pinned && currentPinnedCount >= 3) {
        return 'limit';
      }

      const nextPinned = !parsed.pinned;
      const nextStoredText = encodeSparkCommentBody({
        text: parsed.text,
        parentId: parsed.parentId,
        likes: parsed.likes,
        whisper: parsed.whisper,
        restricted: parsed.restricted,
        pinned: nextPinned,
        gifUrl: parsed.gifUrl,
      });

      setSparkCommentsBySpark((prev) => ({
        ...prev,
        [sparkId]: (prev[sparkId] || []).map((c) =>
          c.id === comment.id ? { ...c, text: nextStoredText } : c
        ),
      }));

      if (!isPreviewMode) {
        await supabase
          .from('spark_comments')
          .update({ text: nextStoredText })
          .eq('id', comment.id);
      }
      return nextPinned ? 'pinned' : 'unpinned';
    },
    [authUserId, isPreviewMode, sparkCommentsBySpark, sparks]
  );

  const createBlink = useCallback(
    async (payload: {
      mediaType: 'image' | 'text';
      imageUrl?: string;
      textContent?: string;
      gradientStyle?: string;
      fontStyle?: 'sans' | 'serif' | 'mono' | 'bold';
      moodTag?: string;
      closeFriendsOnly?: boolean;
      mentions?: BlinkStory['mentions'];
      musicTrack?: MusicTrack | null;
      youtubeClip?: Omit<BlinkYouTubeClip, 'userId' | 'blinkId'> | null;
      reshareNotify?: { recipientId: string; message: string } | null;
    }) => {
      if (!authUserId) return null;
      if (
        containsRestrictedEmoji([payload.textContent, payload.moodTag, payload.mentions]) ||
        (typeof payload.imageUrl === 'string' &&
          !payload.imageUrl.includes('"kind":"blink_repost"') &&
          !payload.imageUrl.includes('"kind":"spark_share"') &&
          containsRestrictedEmoji(payload.imageUrl))
      ) {
        notifyRestrictedEmoji();
        return null;
      }
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const encodedMood = encodeBlinkMoodTag(payload.moodTag, Boolean(payload.closeFriendsOnly));
      const baseMentions = Array.isArray(payload.mentions) ? payload.mentions : [];

      let blink: BlinkStory;
      if (isPreviewMode) {
        const previewBlinkId = `blink_${Date.now()}`;
        const normalizedClip = payload.youtubeClip
          ? normalizeBlinkYouTubeClip(payload.youtubeClip, authUserId, previewBlinkId)
          : null;
        const nextMentions = normalizedClip
          ? [...baseMentions, buildBlinkYouTubeClipEntry(normalizedClip) as any]
          : baseMentions;
        blink = {
          id: previewBlinkId,
          author_id: authUserId,
          media_type: payload.mediaType,
          image_url: payload.imageUrl || null,
          text_content: payload.textContent || '',
          gradient_style: payload.gradientStyle || 'from-violet-600 via-fuchsia-600 to-pink-500',
          font_style: payload.fontStyle || 'sans',
          mood_tag: encodedMood,
          mentions: nextMentions,
          music_track: payload.musicTrack || null,
          youtube_clip: normalizedClip,
          likes: [],
          viewers_data: [],
          expires_at: expiresAt,
          created_at: new Date().toISOString(),
        };
        setBlinks((prev) => [...prev, blink]);
      } else {
        const pendingClip = payload.youtubeClip
          ? normalizeBlinkYouTubeClip(payload.youtubeClip, authUserId, '')
          : null;
        const initialMentions = pendingClip
          ? [...baseMentions, buildBlinkYouTubeClipEntry(pendingClip) as any]
          : baseMentions;

        const { data } = await supabase
          .from('blinks')
          .insert({
            author_id: authUserId,
            media_type: payload.mediaType,
            image_url: payload.imageUrl || null,
            text_content: payload.textContent || '',
            gradient_style: payload.gradientStyle || 'from-violet-600 via-fuchsia-600 to-pink-500',
            font_style: payload.fontStyle || 'sans',
            mood_tag: encodedMood,
            mentions: initialMentions,
            music_track: payload.musicTrack || null,
            expires_at: expiresAt,
          })
          .select()
          .single();

        if (!data) return null;
        blink = data as BlinkStory;
        if (pendingClip) {
          const finalizedClip = normalizeBlinkYouTubeClip(pendingClip, authUserId, blink.id);
          const finalizedMentions = [
            ...baseMentions,
            buildBlinkYouTubeClipEntry(finalizedClip) as any,
          ];
          blink = {
            ...blink,
            mentions: finalizedMentions,
            youtube_clip: finalizedClip,
          };
          void supabase
            .from('blinks')
            .update({ mentions: finalizedMentions })
            .eq('id', blink.id);
        }
        setBlinks((prev) => [...prev, blink]);
      }

      const notifiedBlinkIds = new Set<string>();
      for (const m of getBlinkMentionChips(payload.mentions)) {
        if (m.userId && m.userId !== authUserId) {
          notifiedBlinkIds.add(m.userId);
        }
      }
      for (const u of resolveMentionedUsers(payload.textContent, users, authUserId)) {
        notifiedBlinkIds.add(u.id);
      }
      if (
        !isPreviewMode &&
        payload.reshareNotify?.recipientId &&
        payload.reshareNotify.recipientId !== authUserId
      ) {
        await supabase.from('notifications').insert({
          recipient_id: payload.reshareNotify.recipientId,
          actor_id: authUserId,
          type: 'blink_mention',
          entity_id: blink.id,
          message: payload.reshareNotify.message,
        });
        notifiedBlinkIds.delete(payload.reshareNotify.recipientId);
      }
      const blinkQuote = (payload.textContent || '').trim().slice(0, 180);
      for (const recipientId of notifiedBlinkIds) {
        if (!isPreviewMode) {
          await supabase.from('notifications').insert({
            recipient_id: recipientId,
            actor_id: authUserId,
            type: 'blink_mention',
            entity_id: blink.id,
            message: payload.closeFriendsOnly
              ? 'mentioned you in a Close Friends Blink'
              : 'mentioned you in a Blink',
          });
        }
        await deliverMentionToChat(
          recipientId,
          {
            mentionSource: 'blink',
            sourceId: blink.id,
            authorId: authUserId,
            quote: blinkQuote,
            previewImageUrl: payload.imageUrl || null,
            gradientStyle: payload.gradientStyle || 'from-violet-600 via-fuchsia-600 to-pink-500',
            closeFriendsOnly: Boolean(payload.closeFriendsOnly),
            musicTitle: payload.musicTrack?.title || null,
            musicArtist: payload.musicTrack?.artist || null,
          },
          blinkQuote || 'Mentioned you in a Blink'
        );
      }
      return blink;
    },
    [authUserId, deliverMentionToChat, isPreviewMode, users]
  );

  const deleteBlink = useCallback(
    async (blinkId: string) => {
      if (!authUserId || !blinkId) return;
      const target = blinks.find((b) => b.id === blinkId);
      if (target && target.author_id !== authUserId) return;

      setBlinks((prev) => prev.filter((b) => b.id !== blinkId));
      setBlinkCommentsByBlink((prev) => {
        if (!prev[blinkId]) return prev;
        const copy = { ...prev };
        delete copy[blinkId];
        return copy;
      });

      if (!isPreviewMode) {
        await supabase.from('blink_comments').delete().eq('blink_id', blinkId);
        await supabase.from('blinks').delete().eq('id', blinkId).eq('author_id', authUserId);
      }
    },
    [authUserId, blinks, isPreviewMode]
  );

  const markBlinkViewed = useCallback(
    async (blink: BlinkStory) => {
      if (!authUserId || blink.author_id === authUserId) return;
      if (blink.viewers_data?.some((v) => v.userId === authUserId)) return;
      const next = [
        ...(blink.viewers_data || []),
        { userId: authUserId, viewedAt: new Date().toISOString() },
      ];
      setBlinks((prev) =>
        prev.map((b) => (b.id === blink.id ? { ...b, viewers_data: next } : b))
      );
      if (!isPreviewMode) {
        await supabase.from('blinks').update({ viewers_data: next }).eq('id', blink.id);
      }
    },
    [authUserId, isPreviewMode]
  );

  const toggleBlinkLike = useCallback(
    async (blink: BlinkStory) => {
      if (!authUserId) return;
      const liked = blink.likes?.includes(authUserId);
      const next = liked
        ? blink.likes.filter((id) => id !== authUserId)
        : [...(blink.likes || []), authUserId];
      setBlinks((prev) => prev.map((b) => (b.id === blink.id ? { ...b, likes: next } : b)));
      if (!isPreviewMode) {
        await supabase.from('blinks').update({ likes: next }).eq('id', blink.id);
        if (!liked && blink.author_id !== authUserId) {
          await supabase.from('notifications').insert({
            recipient_id: blink.author_id,
            actor_id: authUserId,
            type: 'blink_like',
            entity_id: blink.id,
            message: 'liked your Blink',
          });
        }
      }
    },
    [authUserId, isPreviewMode]
  );

  const interactWithBlinkSticker = useCallback(
    async (
      blink: BlinkStory,
      stickerId: string,
      action:
        | { type: 'poll_vote'; optionId: string }
        | { type: 'slider_score'; value: number }
        | { type: 'question_reply'; text: string; anonymous?: boolean }
        | { type: 'countdown_toggle' }
        | { type: 'quiz_answer'; optionId: string }
        | { type: 'link_click' }
    ) => {
      if (!authUserId || !currentUser) return;
      const existingEntries = (blink.mentions || []) as any[];
      let changed = false;

      const nextEntries = existingEntries.map((entry) => {
        if (!isBlinkStickerEntry(entry) || entry.stickerId !== stickerId) return entry;

        if (action.type === 'poll_vote' && entry.stickerType === 'poll') {
          changed = true;
          const nextOptions = entry.options.map((opt) => {
            const withoutMe = (opt.votes || []).filter((id) => id !== authUserId);
            if (opt.id === action.optionId) {
              return { ...opt, votes: [...withoutMe, authUserId] };
            }
            return { ...opt, votes: withoutMe };
          });
          return { ...entry, options: nextOptions } as BlinkSticker;
        }

        if (action.type === 'quiz_answer' && entry.stickerType === 'quiz') {
          const alreadyAnswered = entry.options.some((opt) =>
            (opt.votes || []).includes(authUserId)
          );
          if (alreadyAnswered) return entry;
          changed = true;
          const nextOptions = entry.options.map((opt) =>
            opt.id === action.optionId
              ? { ...opt, votes: [...(opt.votes || []), authUserId] }
              : opt
          );
          return { ...entry, options: nextOptions } as BlinkSticker;
        }

        if (action.type === 'link_click' && entry.stickerType === 'link') {
          changed = true;
          return {
            ...entry,
            clicks: (entry.clicks || 0) + 1,
          } as BlinkSticker;
        }

        if (action.type === 'slider_score' && entry.stickerType === 'slider') {
          changed = true;
          const clamped = Math.max(0, Math.min(100, Math.round(action.value)));
          return {
            ...entry,
            scores: { ...(entry.scores || {}), [authUserId]: clamped },
          } as BlinkSticker;
        }

        if (action.type === 'question_reply' && entry.stickerType === 'question') {
          if (containsRestrictedEmoji(action.text)) {
            notifyRestrictedEmoji();
            return entry;
          }
          const clean = action.text.trim().slice(0, 180);
          if (!clean) return entry;
          changed = true;
          const response = {
            id: `bq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            userId: authUserId,
            handle: currentUser.handle,
            displayName: currentUser.display_name,
            avatarUrl: currentUser.avatar_url || '',
            text: clean,
            anonymous: Boolean(action.anonymous),
            createdAt: new Date().toISOString(),
          };
          return {
            ...entry,
            responses: [response, ...(entry.responses || [])].slice(0, 80),
          } as BlinkSticker;
        }

        if (action.type === 'countdown_toggle' && entry.stickerType === 'countdown') {
          changed = true;
          const existingSubs = entry.subscribers || [];
          const hasMe = existingSubs.includes(authUserId);
          return {
            ...entry,
            subscribers: hasMe
              ? existingSubs.filter((id) => id !== authUserId)
              : [...existingSubs, authUserId],
          } as BlinkSticker;
        }

        return entry;
      });

      if (!changed) return;

      setBlinks((prev) =>
        prev.map((b) => (b.id === blink.id ? { ...b, mentions: nextEntries } : b))
      );

      if (!isPreviewMode) {
        await supabase.from('blinks').update({ mentions: nextEntries }).eq('id', blink.id);
      }
    },
    [authUserId, currentUser, isPreviewMode]
  );

  const loadBlinkComments = useCallback(
    async (blinkId: string) => {
      if (isPreviewMode || !isSupabaseConfigured) return;
      const { data } = await supabase
        .from('blink_comments')
        .select('*')
        .eq('blink_id', blinkId)
        .order('created_at', { ascending: true });
      if (data) {
        setBlinkCommentsByBlink((prev) => ({ ...prev, [blinkId]: data as BlinkComment[] }));
      }
    },
    [isPreviewMode]
  );

  const addBlinkComment = useCallback(
    async (blinkId: string, text: string) => {
      if (!authUserId || !text.trim()) return;
      if (containsRestrictedEmoji(text)) {
        notifyRestrictedEmoji();
        return;
      }
      if (isPreviewMode) {
        const c: BlinkComment = {
          id: `bc_${Date.now()}`,
          blink_id: blinkId,
          author_id: authUserId,
          text: text.trim(),
          created_at: new Date().toISOString(),
        };
        setBlinkCommentsByBlink((prev) => ({
          ...prev,
          [blinkId]: [...(prev[blinkId] || []), c],
        }));
        return;
      }
      await supabase.from('blink_comments').insert({
        blink_id: blinkId,
        author_id: authUserId,
        text: text.trim(),
      });
    },
    [authUserId, isPreviewMode]
  );

  const publishNote = useCallback(
    async (payload: { text: string; themeId: string; musicTrack?: MusicTrack | null }) => {
      if (!authUserId) return;
      if (containsRestrictedEmoji(payload.text)) {
        notifyRestrictedEmoji();
        throw new Error(RESTRICTED_EMOJI_ERROR);
      }
      const cleanText = payload.text.trim().slice(0, 100);
      if (!cleanText && !payload.musicTrack) return;

      const now = new Date();
      const noteId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      const note: UserNote = {
        id: noteId,
        text: cleanText,
        themeId: payload.themeId,
        musicTrack: payload.musicTrack || null,
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
      };
      await updateCurrentUser({ active_note: note });
      if (cleanText) {
        const mentioned = resolveMentionedUsers(note.text, users, authUserId);
        if (mentioned.length > 0) {
          for (const target of mentioned) {
            if (!isPreviewMode) {
              await supabase.from('notifications').insert({
                recipient_id: target.id,
                actor_id: authUserId,
                type: 'blink_mention',
                entity_id: note.id,
                message: 'mentioned you in a 24h Note',
              });
            }
            await deliverMentionToChat(
              target.id,
              {
                mentionSource: 'note',
                sourceId: note.id,
                authorId: authUserId,
                quote: cleanText,
                noteThemeId: note.themeId,
                musicTitle: note.musicTrack?.title || null,
                musicArtist: note.musicTrack?.artist || null,
              },
              cleanText
            );
          }
          if (!isPreviewMode) {
            triggerRemoteWebPush({
              recipientIds: mentioned.map((m) => m.id),
              category: 'social',
              title: `${currentUserRef.current?.display_name || 'Someone'} mentioned you in a Note`,
              body: cleanText,
              tab: 'explore',
              tag: `note-mention-${note.id}`,
            });
          }
        }
      }
    },
    [authUserId, deliverMentionToChat, isPreviewMode, updateCurrentUser, users]
  );

  const clearNote = useCallback(async () => {
    await updateCurrentUser({ active_note: null });
  }, [updateCurrentUser]);

  const toggleNoteLike = useCallback(
    async (targetUserId: string): Promise<boolean> => {
      if (!authUserId) return false;
      const target =
        targetUserId === authUserId ? currentUserRef.current : usersById[targetUserId];
      const note = target?.active_note;
      if (!target || !note) return false;

      const existingLikes = Array.isArray(note.likes) ? note.likes : [];
      const alreadyLiked = existingLikes.includes(authUserId);
      const nextLiked = !alreadyLiked;
      const nextLikes = nextLiked
        ? [...existingLikes, authUserId]
        : existingLikes.filter((id) => id !== authUserId);
      const nextNote: UserNote = { ...note, likes: nextLikes };

      setLocallyLikedNoteId(authUserId, note.id, nextLiked);
      setUsers((prev) =>
        prev.map((u) => (u.id === targetUserId ? { ...u, active_note: nextNote } : u))
      );
      if (targetUserId === authUserId) {
        setCurrentUser((prev) => (prev ? { ...prev, active_note: nextNote } : prev));
      }

      if (!isPreviewMode) {
        try {
          await supabase
            .from('users')
            .update({ active_note: nextNote, updated_at: new Date().toISOString() })
            .eq('id', targetUserId);
        } catch {
          // Fallback to notification + local state if cross-user profile update is restricted
        }

        if (nextLiked && targetUserId !== authUserId) {
          await supabase.from('notifications').insert({
            recipient_id: targetUserId,
            actor_id: authUserId,
            type: 'blink_like',
            entity_id: note.id,
            message: 'liked your 24h Note',
          });
        }
      }
      return nextLiked;
    },
    [authUserId, isPreviewMode, usersById]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!authUserId) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    if (!isPreviewMode) {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('recipient_id', authUserId)
        .eq('is_read', false);
    }
  }, [authUserId, isPreviewMode]);

  const pushLocalNotification = useCallback((item: NotificationItem) => {
    setNotifications((prev) => {
      if (prev.some((n) => n.id === item.id || (n.entity_id === item.entity_id && n.message === item.message))) {
        return prev;
      }
      return [item, ...prev];
    });
  }, []);

  const setVaultPin = useCallback(
    async (pin: string) => {
      const hashed = await hashPin(pin);
      await updateCurrentUser({ vault_pin_hash: hashed });
    },
    [updateCurrentUser]
  );

  const updateVaultSettings = useCallback(
    async (patch: Partial<VaultSettings>) => {
      if (!currentUser) return;
      let baseVault: VaultSettings = (currentUser.vault_settings || {}) as VaultSettings;
      if (!isPreviewMode && isSupabaseConfigured && authUserId) {
        try {
          const { data: freshRow } = await supabase
            .from('users')
            .select('vault_settings')
            .eq('id', authUserId)
            .maybeSingle();
          const freshVault = (freshRow as { vault_settings?: VaultSettings } | null)?.vault_settings;
          if (freshVault && typeof freshVault === 'object') {
            baseVault = {
              ...baseVault,
              ...(freshVault.birthday?.date && patch.birthday === undefined
                ? { birthday: freshVault.birthday }
                : {}),
              ...(!baseVault.rewards && freshVault.rewards && patch.rewards === undefined
                ? { rewards: freshVault.rewards }
                : {}),
              ...(Array.isArray(freshVault.pushSubscriptions) &&
              patch.pushSubscriptions === undefined
                ? { pushSubscriptions: freshVault.pushSubscriptions }
                : {}),
              ...(freshVault.hostedWatchParty !== undefined &&
              patch.hostedWatchParty === undefined
                ? { hostedWatchParty: freshVault.hostedWatchParty }
                : {}),
              ...(freshVault.chatOpenStats &&
              patch.chatOpenStats === undefined
                ? { chatOpenStats: freshVault.chatOpenStats }
                : {}),
              ...(freshVault.candleEmojiRestricted !== undefined
                ? { candleEmojiRestricted: freshVault.candleEmojiRestricted }
                : {}),
              ...(Array.isArray(freshVault.restrictedEmojis)
                ? { restrictedEmojis: freshVault.restrictedEmojis }
                : {}),
            };
          }
        } catch {
          // Proceed with local vault settings if fresh fetch fails
        }
      }
      const {
        candleEmojiRestricted: _blockedCandleFlag,
        restrictedEmojis: _blockedRestrictedList,
        ...safePatch
      } = patch;
      const merged: VaultSettings = {
        ...baseVault,
        ...safePatch,
      } as VaultSettings;
      await updateCurrentUser({
        vault_settings: merged,
      });
      if (
        patch.maskNotifications !== undefined ||
        patch.pushEnabled !== undefined ||
        patch.pushMessages !== undefined ||
        patch.pushCalls !== undefined ||
        patch.pushGamesAndStreaks !== undefined ||
        patch.pushSocial !== undefined
      ) {
        void syncPushPrefsToServer(currentUser.id, {
          maskNotifications: Boolean(merged.maskNotifications),
          messages: merged.pushMessages ?? true,
          calls: merged.pushCalls ?? true,
          gamesAndStreaks: merged.pushGamesAndStreaks ?? true,
          social: merged.pushSocial ?? true,
        });
      }
    },
    [authUserId, currentUser, isPreviewMode, updateCurrentUser]
  );

  const maxChatStreak = useMemo(() => {
    let best = 0;
    for (const c of chats) {
      const s = readChatStreak(c);
      if (s.bestCount > best) best = s.bestCount;
      if (s.count > best) best = s.count;
    }
    return best;
  }, [chats]);

  const rewardActivityStats = useMemo(() => {
    if (!currentUser) return { sparksCount: 0, friendsCount: 0 };
    const sparksCount = sparks.filter((s) => s.author_id === currentUser.id).length;
    const friendsCount = follows.filter((f) => f.follower_id === currentUser.id).length;
    return { sparksCount, friendsCount };
  }, [currentUser, follows, sparks]);

  const userRewards = useMemo(() => {
    const base = createDefaultRewards(currentUser);
    return reconcileRewardsUnlocks(base, maxChatStreak, rewardActivityStats).rewards;
  }, [currentUser, maxChatStreak, rewardActivityStats]);

  const recordGameMatchOutcome = useCallback(
    async (params: {
      matchKey: string;
      gameType: GameType;
      outcome: 'win' | 'loss' | 'draw';
      vsBot?: boolean;
    }): Promise<RewardGrantSummary> => {
      if (!currentUser) {
        return {
          matchKey: params.matchKey,
          grantedXp: 0,
          shieldsEarned: 0,
          leveledUpTo: null,
          newlyUnlockedBadges: [],
          newlyUnlockedFrames: [],
          newlyUnlockedThemes: [],
          newlyUnlockedTitles: [],
          newlyUnlockedAuras: [],
        };
      }
      const prev = reconcileRewardsUnlocks(
        createDefaultRewards(currentUser),
        maxChatStreak,
        rewardActivityStats
      ).rewards;
      const { nextRewards, summary } = evaluateMatchRewards(prev, {
        ...params,
        maxChatStreak,
        activity: rewardActivityStats,
      });
      if (summary.grantedXp > 0 || summary.shieldsEarned > 0) {
        await updateVaultSettings({ rewards: nextRewards });
        setLastRewardBanner(summary);
      }
      return summary;
    },
    [currentUser, maxChatStreak, rewardActivityStats, updateVaultSettings]
  );

  const equipAvatarFrame = useCallback(
    async (frameId: AvatarFrameId) => {
      if (!currentUser) return;
      if (!userRewards.unlockedFrames.includes(frameId) && frameId !== 'none') return;
      await updateVaultSettings({
        rewards: {
          ...userRewards,
          equippedFrame: frameId,
          lastUpdatedAt: new Date().toISOString(),
        },
      });
    },
    [currentUser, updateVaultSettings, userRewards]
  );

  const equipRewardBadge = useCallback(
    async (badgeId: RewardBadgeId | null) => {
      if (!currentUser) return;
      if (badgeId && !userRewards.unlockedBadges.includes(badgeId)) return;
      await updateVaultSettings({
        rewards: {
          ...userRewards,
          equippedBadge: badgeId,
          lastUpdatedAt: new Date().toISOString(),
        },
      });
    },
    [currentUser, updateVaultSettings, userRewards]
  );

  const equipProfileTitle = useCallback(
    async (titleId: ProfileTitleId) => {
      if (!currentUser) return;
      const unlockedTitles = userRewards.unlockedTitles || ['none'];
      if (!unlockedTitles.includes(titleId) && titleId !== 'none') return;
      await updateVaultSettings({
        rewards: {
          ...userRewards,
          equippedTitle: titleId,
          lastUpdatedAt: new Date().toISOString(),
        },
      });
    },
    [currentUser, updateVaultSettings, userRewards]
  );

  const equipProfileAura = useCallback(
    async (auraId: ProfileAuraId) => {
      if (!currentUser) return;
      const unlockedAuras = userRewards.unlockedAuras || ['none'];
      if (!unlockedAuras.includes(auraId) && auraId !== 'none') return;
      await updateVaultSettings({
        rewards: {
          ...userRewards,
          equippedAura: auraId,
          lastUpdatedAt: new Date().toISOString(),
        },
      });
    },
    [currentUser, updateVaultSettings, userRewards]
  );

  const claimDailyReward = useCallback(async () => {
    if (!currentUser) return { ok: false };
    const result = claimDailyCheckInReward(userRewards, rewardActivityStats);
    if (result.alreadyClaimedToday) {
      return {
        ok: true,
        alreadyClaimedToday: true,
        dayNumber: result.dayNumber,
        summary: result.summary,
      };
    }
    await updateVaultSettings({ rewards: result.nextRewards });
    setLastRewardBanner(result.summary);
    if (soundEnabled) {
      playReceiveChime();
    }
    return {
      ok: true,
      alreadyClaimedToday: false,
      dayNumber: result.dayNumber,
      summary: result.summary,
    };
  }, [currentUser, rewardActivityStats, soundEnabled, updateVaultSettings, userRewards]);

  const useStreakShield = useCallback(
    async (
      chatId: string
    ): Promise<{ ok: boolean; mode?: 'rescue_missed' | 'protect_today'; error?: string }> => {
      if (!currentUser) return { ok: false, error: 'Sign in required.' };
      if ((userRewards.streakShields || 0) <= 0) {
        return {
          ok: false,
          error: 'No Streak Shields available. Win Game Lounge matches or hit streak milestones to earn one!',
        };
      }
      const chat = chats.find((c) => c.id === chatId);
      if (!chat) return { ok: false, error: 'Chat not found.' };

      const applied = applyStreakShieldToChat(chat, new Date());
      if (!applied) {
        return {
          ok: false,
          error: 'This streak does not need a shield right now.',
        };
      }

      const nextNicknames = {
        ...(chat.nicknames || {}),
        [STREAK_NICKNAME_KEY]: JSON.stringify(applied.streak),
      };

      setChats((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, nicknames: nextNicknames } : c))
      );

      if (!isPreviewMode) {
        await supabase.from('chats').update({ nicknames: nextNicknames }).eq('id', chatId);
      }

      await updateVaultSettings({
        rewards: {
          ...userRewards,
          streakShields: Math.max(0, (userRewards.streakShields || 0) - 1),
          lastUpdatedAt: new Date().toISOString(),
        },
      });

      return { ok: true, mode: applied.mode };
    },
    [chats, currentUser, isPreviewMode, updateVaultSettings, userRewards]
  );

  const claimedRefAttemptedRef = useRef<string | null>(null);
  const trackedInviterRefState = useRef<{
    userId: string;
    rewardedIds: Set<string>;
  } | null>(null);

  // Surface a celebratory toast when the inviter receives a live referral reward while online
  useEffect(() => {
    if (!currentUser) {
      trackedInviterRefState.current = null;
      return;
    }
    const rewards = currentUser.vault_settings?.rewards;
    const ids = rewards?.rewardedReferralUserIds || [];
    const prev = trackedInviterRefState.current;
    if (!prev || prev.userId !== currentUser.id) {
      trackedInviterRefState.current = {
        userId: currentUser.id,
        rewardedIds: new Set(ids),
      };
      return;
    }

    const newlyAdded = ids.filter((id) => !prev.rewardedIds.has(id));
    if (newlyAdded.length > 0) {
      for (const id of newlyAdded) prev.rewardedIds.add(id);
      const totalRefs = Math.max(ids.length, rewards?.referralCount || 0);
      const newlyUnlockedFrames: AvatarFrameId[] = [];
      if (totalRefs === 1) newlyUnlockedFrames.push('frame-starlight-invite');
      if (totalRefs === 3) newlyUnlockedFrames.push('frame-ambassador-halo');
      setLastRewardBanner({
        matchKey: `referral_inviter_${newlyAdded[0]}`,
        grantedXp: REFERRAL_REWARD_XP * newlyAdded.length,
        shieldsEarned: REFERRAL_REWARD_SHIELDS * newlyAdded.length,
        leveledUpTo: null,
        newlyUnlockedBadges:
          totalRefs === 1 ? ['invite_pioneer'] : totalRefs === 3 ? ['squad_captain'] : [],
        newlyUnlockedFrames,
        newlyUnlockedThemes: totalRefs === 3 ? ['reward-midnight-velvet'] : [],
        newlyUnlockedTitles: totalRefs === 3 ? ['title-grandmaster'] : [],
        newlyUnlockedAuras: totalRefs === 3 ? ['aura-cyber-mint'] : [],
      });
      if (soundEnabled) playReceiveChime();
    }
  }, [currentUser, soundEnabled]);

  const claimReferralInvite = useCallback(
    async (
      refCode: string
    ): Promise<{
      ok: boolean;
      alreadyClaimed?: boolean;
      inviter?: { id: string; handle: string; display_name: string; avatar_url?: string };
      summary?: RewardGrantSummary;
      error?: string;
    }> => {
      if (!currentUser) return { ok: false, error: 'Sign in required to claim invite.' };
      const cleanRef = normalizePublicHandle(refCode);
      if (!cleanRef) {
        clearPendingReferralRef();
        return { ok: false, error: 'Invalid invite code.' };
      }

      if (cleanRef === currentUser.handle.toLowerCase()) {
        clearPendingReferralRef();
        return { ok: false, error: 'You cannot claim your own invite link.' };
      }

      const existingRewards = createDefaultRewards(currentUser);
      if (existingRewards.referredByUserId) {
        clearPendingReferralRef();
        return { ok: true, alreadyClaimed: true };
      }

      const applyLocalPreviewClaim = () => {
        const inviter = usersRef.current.find(
          (u) => u.id !== currentUser.id && u.handle.toLowerCase() === cleanRef
        );
        if (!inviter) {
          clearPendingReferralRef();
          return { ok: false, error: `Could not find @${cleanRef} on Tashaan.` };
        }

        const inviteeRes = applyInviteeReferralReward(
          createDefaultRewards(currentUser),
          inviter.id,
          inviter.handle
        );
        const inviterRes = applyInviterReferralReward(
          createDefaultRewards(inviter),
          currentUser.id
        );

        const nextMeVault: VaultSettings = {
          ...(currentUser.vault_settings || {
            hideLockedChats: true,
            autoLockMinutes: 5,
            maskNotifications: true,
            biometricsEnabled: false,
          }),
          rewards: inviteeRes.nextRewards,
        };
        const updatedMe: UserProfile = {
          ...currentUser,
          vault_settings: nextMeVault,
          updated_at: new Date().toISOString(),
        };

        const nextInviterVault: VaultSettings = {
          ...(inviter.vault_settings || {
            hideLockedChats: true,
            autoLockMinutes: 5,
            maskNotifications: true,
            biometricsEnabled: false,
          }),
          rewards: inviterRes.nextRewards,
        };
        const updatedInviter: UserProfile = {
          ...inviter,
          vault_settings: nextInviterVault,
          updated_at: new Date().toISOString(),
        };

        setCurrentUser(updatedMe);
        setUsers((prev) =>
          prev.map((u) =>
            u.id === updatedMe.id
              ? updatedMe
              : u.id === updatedInviter.id
              ? updatedInviter
              : u
          )
        );
        setNotifications((prev) => [
          {
            id: `notif_ref_${Date.now()}`,
            recipient_id: inviter.id,
            actor_id: currentUser.id,
            type: 'follow',
            entity_id: currentUser.id,
            message: `joined Tashaan using your invite link! Both of you unlocked the Starlight Invite Ring & +${REFERRAL_REWARD_XP} XP.`,
            is_read: false,
            created_at: new Date().toISOString(),
          },
          ...prev,
        ]);
        setLastRewardBanner(inviteeRes.summary);
        if (soundEnabled) playReceiveChime();
        clearPendingReferralRef();
        return {
          ok: true,
          inviter: {
            id: inviter.id,
            handle: inviter.handle,
            display_name: inviter.display_name,
            avatar_url: inviter.avatar_url,
          },
          summary: inviteeRes.summary,
        };
      };

      if (isPreviewMode || !isSupabaseConfigured) {
        return applyLocalPreviewClaim();
      }

      try {
        const res = await fetch('/api/referrals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            inviterRef: cleanRef,
            inviteeUserId: currentUser.id,
            inviteeHandle: currentUser.handle,
            inviteeName: currentUser.display_name,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          mode?: string;
          alreadyClaimed?: boolean;
          inviter?: { id: string; handle: string; display_name: string; avatar_url?: string };
          inviteeRewards?: UserRewardsData;
          inviterRewards?: UserRewardsData;
          summary?: RewardGrantSummary;
          error?: string;
        };

        if (!res.ok) {
          if (res.status === 400 || res.status === 404) {
            clearPendingReferralRef();
          }
          return { ok: false, error: data.error || 'Could not claim referral reward.' };
        }

        if (data.mode === 'preview') {
          return applyLocalPreviewClaim();
        }

        if (data.alreadyClaimed) {
          clearPendingReferralRef();
          return { ok: true, alreadyClaimed: true };
        }

        if (data.inviteeRewards) {
          const updatedMe: UserProfile = {
            ...currentUser,
            vault_settings: {
              ...(currentUser.vault_settings || {
                hideLockedChats: true,
                autoLockMinutes: 5,
                maskNotifications: true,
                biometricsEnabled: false,
              }),
              rewards: data.inviteeRewards,
            },
            updated_at: new Date().toISOString(),
          };
          setCurrentUser(updatedMe);
          setUsers((prev) =>
            prev.map((u) => {
              if (u.id === updatedMe.id) return updatedMe;
              if (data.inviter?.id && u.id === data.inviter.id && data.inviterRewards) {
                return {
                  ...u,
                  vault_settings: {
                    ...(u.vault_settings || {
                      hideLockedChats: true,
                      autoLockMinutes: 5,
                      maskNotifications: true,
                      biometricsEnabled: false,
                    }),
                    rewards: data.inviterRewards,
                  },
                };
              }
              return u;
            })
          );
        }

        if (data.summary) {
          setLastRewardBanner(data.summary);
          if (soundEnabled) playReceiveChime();
        }
        clearPendingReferralRef();
        return {
          ok: true,
          inviter: data.inviter,
          summary: data.summary,
        };
      } catch {
        return { ok: false, error: 'Network error claiming referral reward.' };
      }
    },
    [currentUser, isPreviewMode, soundEnabled]
  );

  // Automatically claim a pending referral invite once the user is signed in & onboarded
  useEffect(() => {
    if (!currentUser || !currentUser.onboarding_completed) return;
    if (currentUser.vault_settings?.rewards?.referredByUserId) {
      clearPendingReferralRef();
      return;
    }
    const pendingRef = getPendingReferralRef();
    if (!pendingRef) return;
    if (pendingRef === currentUser.handle.toLowerCase()) {
      clearPendingReferralRef();
      return;
    }
    const attemptKey = `${currentUser.id}:${pendingRef}`;
    if (claimedRefAttemptedRef.current === attemptKey) return;
    claimedRefAttemptedRef.current = attemptKey;
    void claimReferralInvite(pendingRef);
  }, [claimReferralInvite, currentUser]);

  const updatePushPreferences = useCallback(
    async (
      patch: Partial<{
        pushEnabled: boolean;
        pushMessages: boolean;
        pushCalls: boolean;
        pushGamesAndStreaks: boolean;
        pushSocial: boolean;
        maskNotifications: boolean;
        pushSubscriptions: unknown[];
      }>
    ) => {
      await updateVaultSettings(patch);
    },
    [updateVaultSettings]
  );

  const toggleCloseFriend = useCallback(
    async (userId: string) => {
      if (!currentUser || !userId || userId === currentUser.id) return;
      const existing = currentUser.vault_settings?.closeFriendsIds || [];
      const next = existing.includes(userId)
        ? existing.filter((id) => id !== userId)
        : [...existing, userId];
      await updateVaultSettings({ closeFriendsIds: next });
    },
    [currentUser, updateVaultSettings]
  );

  const toggleMuteUser = useCallback(
    async (targetUserId: string): Promise<boolean> => {
      if (!currentUser || !targetUserId || targetUserId === currentUser.id) return false;
      const existing = currentUser.vault_settings?.mutedUserIds || [];
      const isMuted = existing.includes(targetUserId);
      const next = isMuted
        ? existing.filter((id) => id !== targetUserId)
        : [...existing, targetUserId];
      await updateVaultSettings({ mutedUserIds: next });
      return !isMuted;
    },
    [currentUser, updateVaultSettings]
  );

  const toggleRestrictUser = useCallback(
    async (targetUserId: string): Promise<boolean> => {
      if (!currentUser || !targetUserId || targetUserId === currentUser.id) return false;
      const existing = currentUser.vault_settings?.restrictedUserIds || [];
      const isRestricted = existing.includes(targetUserId);
      const next = isRestricted
        ? existing.filter((id) => id !== targetUserId)
        : [...existing, targetUserId];
      await updateVaultSettings({ restrictedUserIds: next });
      return !isRestricted;
    },
    [currentUser, updateVaultSettings]
  );

  const toggleFavoriteUser = useCallback(
    async (targetUserId: string): Promise<boolean> => {
      if (!currentUser || !targetUserId || targetUserId === currentUser.id) return false;
      const existing = currentUser.vault_settings?.favoriteUserIds || [];
      const isFav = existing.includes(targetUserId);
      const next = isFav
        ? existing.filter((id) => id !== targetUserId)
        : [...existing, targetUserId];
      await updateVaultSettings({ favoriteUserIds: next });
      return !isFav;
    },
    [currentUser, updateVaultSettings]
  );

  const updateHiddenWords = useCallback(
    async (words: string[]) => {
      if (!currentUser) return;
      await updateVaultSettings({ hiddenWords: normalizeHiddenWordList(words) });
    },
    [currentUser, updateVaultSettings]
  );

  const setBreakReminderMinutes = useCallback(
    async (minutes: 0 | 10 | 20 | 30 | 60) => {
      if (!currentUser) return;
      await updateVaultSettings({ breakReminderMinutes: minutes });
    },
    [currentUser, updateVaultSettings]
  );

  const togglePinSpark = useCallback(
    async (sparkId: string): Promise<'pinned' | 'unpinned' | 'limit'> => {
      if (!currentUser || !sparkId) return 'unpinned';
      const existing = currentUser.vault_settings?.pinnedSparkIds || [];
      if (existing.includes(sparkId)) {
        await updateVaultSettings({
          pinnedSparkIds: existing.filter((id) => id !== sparkId),
        });
        return 'unpinned';
      }
      if (existing.length >= 3) {
        return 'limit';
      }
      await updateVaultSettings({
        pinnedSparkIds: [sparkId, ...existing],
      });
      return 'pinned';
    },
    [currentUser, updateVaultSettings]
  );

  const toggleArchiveSpark = useCallback(
    async (sparkId: string): Promise<boolean> => {
      if (!currentUser || !sparkId) return false;
      const vs = currentUser.vault_settings || {};
      const existing = vs.archivedSparkIds || [];
      const isArchived = existing.includes(sparkId);
      const nextArchived = isArchived
        ? existing.filter((id) => id !== sparkId)
        : [sparkId, ...existing];
      const nextPinned = isArchived
        ? vs.pinnedSparkIds || []
        : (vs.pinnedSparkIds || []).filter((id) => id !== sparkId);
      await updateVaultSettings({
        archivedSparkIds: nextArchived,
        pinnedSparkIds: nextPinned,
      });
      return !isArchived;
    },
    [currentUser, updateVaultSettings]
  );

  const toggleHideFeedLikeCounts = useCallback(async () => {
    if (!currentUser) return;
    await updateVaultSettings({
      hideFeedLikeCounts: !currentUser.vault_settings?.hideFeedLikeCounts,
    });
  }, [currentUser, updateVaultSettings]);

  const saveSparkDraft = useCallback(
    async (
      draft: Omit<SparkDraft, 'id' | 'updatedAt'> & { id?: string }
    ): Promise<SparkDraft | null> => {
      if (!currentUser) return null;
      const existing = currentUser.vault_settings?.sparkDrafts || [];
      const entry: SparkDraft = {
        ...draft,
        id: draft.id || `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        updatedAt: new Date().toISOString(),
      };
      const next = [entry, ...existing.filter((d) => d.id !== entry.id)].slice(0, 15);
      await updateVaultSettings({ sparkDrafts: next });
      return entry;
    },
    [currentUser, updateVaultSettings]
  );

  const deleteSparkDraft = useCallback(
    async (draftId: string) => {
      if (!currentUser) return;
      const existing = currentUser.vault_settings?.sparkDrafts || [];
      await updateVaultSettings({
        sparkDrafts: existing.filter((d) => d.id !== draftId),
      });
    },
    [currentUser, updateVaultSettings]
  );

  const scheduleSpark = useCallback(
    async (
      item: Omit<ScheduledSpark, 'id' | 'createdAt'>
    ): Promise<ScheduledSpark | null> => {
      if (!currentUser) return null;
      if (
        containsRestrictedEmoji([item.caption, item.location, item.previewTitle, item.imageUrl])
      ) {
        notifyRestrictedEmoji();
        return null;
      }
      const existing = currentUser.vault_settings?.scheduledSparks || [];
      const entry: ScheduledSpark = {
        ...item,
        id: `sched_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      const next = [...existing, entry]
        .sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime())
        .slice(0, 15);
      await updateVaultSettings({ scheduledSparks: next });
      return entry;
    },
    [currentUser, updateVaultSettings]
  );

  const cancelScheduledSpark = useCallback(
    async (id: string) => {
      if (!currentUser) return;
      const existing = currentUser.vault_settings?.scheduledSparks || [];
      await updateVaultSettings({
        scheduledSparks: existing.filter((s) => s.id !== id),
      });
    },
    [currentUser, updateVaultSettings]
  );

  const publishScheduledSparkNow = useCallback(
    async (id: string): Promise<SparkPost | null> => {
      if (!currentUser) return null;
      const existing = currentUser.vault_settings?.scheduledSparks || [];
      const target = existing.find((s) => s.id === id);
      if (!target) return null;
      await updateVaultSettings({
        scheduledSparks: existing.filter((s) => s.id !== id),
      });
      return createSpark({
        imageUrl: target.imageUrl,
        caption: target.caption,
        location: target.location,
        musicTrack: target.musicTrack || null,
      });
    },
    [createSpark, currentUser, updateVaultSettings]
  );

  const loadArchivedBlinks = useCallback(async (): Promise<BlinkStory[]> => {
    if (!authUserId) return [];
    const nowIso = new Date().toISOString();
    if (isPreviewMode || !isSupabaseConfigured) {
      return blinks
        .filter((b) => b.author_id === authUserId && new Date(b.expires_at) <= new Date())
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    const { data } = await supabase
      .from('blinks')
      .select(BLINK_METADATA_COLS)
      .eq('author_id', authUserId)
      .lte('expires_at', nowIso)
      .order('created_at', { ascending: false })
      .limit(30);
    return (data || []) as BlinkStory[];
  }, [authUserId, blinks, isPreviewMode]);

  const saveBlinkToHighlight = useCallback(
    async (
      item: BlinkHighlightItem,
      target: { highlightId?: string; newTitle?: string }
    ) => {
      if (!currentUser) return;
      const existing = currentUser.vault_settings?.blinkHighlights || [];
      let next: BlinkHighlight[];
      const safeCoverUrl = getBlinkCoverImageUrl(item);
      if (target.highlightId) {
        next = existing.map((h) => {
          if (h.id !== target.highlightId) return h;
          const alreadyHas = h.items.some((i) => i.id === item.id);
          const nextItems = alreadyHas ? h.items : [...h.items, item];
          return {
            ...h,
            coverUrl: h.coverUrl || safeCoverUrl,
            coverGradient: h.coverGradient || item.gradient_style,
            items: nextItems,
          };
        });
      } else {
        const title = (target.newTitle || 'Highlight').trim().slice(0, 24) || 'Highlight';
        const created: BlinkHighlight = {
          id: `hl_${Date.now()}`,
          title,
          coverUrl: safeCoverUrl,
          coverGradient: item.gradient_style || 'from-violet-600 via-fuchsia-600 to-pink-500',
          items: [item],
          createdAt: new Date().toISOString(),
        };
        next = [created, ...existing];
      }
      await updateVaultSettings({ blinkHighlights: next });
    },
    [currentUser, updateVaultSettings]
  );

  const removeHighlightItem = useCallback(
    async (highlightId: string, itemId: string) => {
      if (!currentUser) return;
      const existing = currentUser.vault_settings?.blinkHighlights || [];
      const next = existing
        .map((h) => {
          if (h.id !== highlightId) return h;
          const remaining = h.items.filter((i) => i.id !== itemId);
          return {
            ...h,
            coverUrl: remaining.find((i) => i.image_url)?.image_url || null,
            items: remaining,
          };
        })
        .filter((h) => h.items.length > 0);
      await updateVaultSettings({ blinkHighlights: next });
    },
    [currentUser, updateVaultSettings]
  );

  const deleteHighlight = useCallback(
    async (highlightId: string) => {
      if (!currentUser) return;
      const existing = currentUser.vault_settings?.blinkHighlights || [];
      await updateVaultSettings({
        blinkHighlights: existing.filter((h) => h.id !== highlightId),
      });
    },
    [currentUser, updateVaultSettings]
  );

  const [pendingJumpMessage, setPendingJumpMessage] = useState<{
    chatId: string;
    messageId: string;
  } | null>(null);

  const jumpToChatMessage = useCallback((chatId: string, messageId: string) => {
    setActiveTab('chats');
    setActiveChatId(chatId);
    setPendingJumpMessage({ chatId, messageId });
  }, []);

  const clearPendingJumpMessage = useCallback(() => {
    setPendingJumpMessage(null);
  }, []);

  const starredMessages = useMemo(
    () => currentUser?.vault_settings?.starredMessages || [],
    [currentUser?.vault_settings?.starredMessages]
  );

  const isMessageStarred = useCallback(
    (messageId: string) => starredMessages.some((m) => m.messageId === messageId),
    [starredMessages]
  );

  const toggleStarMessage = useCallback(
    async (message: Message) => {
      if (!currentUser || message.is_deleted) return;
      const existing = currentUser.vault_settings?.starredMessages || [];
      const already = existing.some((m) => m.messageId === message.id);
      const next: StarredMessageEntry[] = already
        ? existing.filter((m) => m.messageId !== message.id)
        : [
            {
              messageId: message.id,
              chatId: message.chat_id,
              senderId: message.sender_id,
              text:
                message.text ||
                (message.music_track
                  ? `${message.music_track.title} — ${message.music_track.artist}`
                  : message.poll_data?.question || `[${message.type}]`),
              type: message.type,
              mediaUrl: message.media_url || null,
              musicTitle: message.music_track?.title || null,
              createdAt: message.created_at,
              starredAt: new Date().toISOString(),
            },
            ...existing,
          ].slice(0, 200);
      await updateVaultSettings({ starredMessages: next });
    },
    [currentUser, updateVaultSettings]
  );

  // Saved Sparks & Private Collections (auto-migrates legacy localStorage saved IDs)
  const legacySavedIds = useMemo<string[]>(() => {
    try {
      const raw = localStorage.getItem('gupshup_saved_sparks_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  }, [currentUser?.id]);

  const savedSparkIds = useMemo<string[]>(() => {
    const fromVault = currentUser?.vault_settings?.savedSparkIds;
    if (Array.isArray(fromVault)) return fromVault;
    return legacySavedIds;
  }, [currentUser?.vault_settings?.savedSparkIds, legacySavedIds]);

  const savedCollections = useMemo<SparkCollection[]>(
    () => currentUser?.vault_settings?.savedCollections || [],
    [currentUser?.vault_settings?.savedCollections]
  );

  const persistSavedSparks = useCallback(
    async (nextIds: string[], nextCollections?: SparkCollection[]) => {
      try {
        localStorage.setItem('gupshup_saved_sparks_v1', JSON.stringify(nextIds));
      } catch {
        // Ignore storage error
      }
      await updateVaultSettings({
        savedSparkIds: nextIds,
        ...(nextCollections !== undefined ? { savedCollections: nextCollections } : {}),
      });
    },
    [updateVaultSettings]
  );

  const toggleSaveSpark = useCallback(
    async (sparkId: string): Promise<boolean> => {
      if (!currentUser) return false;
      const already = savedSparkIds.includes(sparkId);
      if (already) {
        const nextIds = savedSparkIds.filter((id) => id !== sparkId);
        const nextCollections = savedCollections.map((c) => ({
          ...c,
          sparkIds: c.sparkIds.filter((id) => id !== sparkId),
        }));
        await persistSavedSparks(nextIds, nextCollections);
        return false;
      }
      const nextIds = [sparkId, ...savedSparkIds];
      await persistSavedSparks(nextIds);
      return true;
    },
    [currentUser, persistSavedSparks, savedCollections, savedSparkIds]
  );

  const createSparkCollection = useCallback(
    async (name: string, initialSparkId?: string): Promise<SparkCollection | null> => {
      if (!currentUser) return null;
      if (containsRestrictedEmoji(name)) {
        notifyRestrictedEmoji();
        return null;
      }
      const cleanName = name.trim().slice(0, 32);
      if (!cleanName) return null;
      const created: SparkCollection = {
        id: `col_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        sparkIds: initialSparkId ? [initialSparkId] : [],
        createdAt: new Date().toISOString(),
      };
      const nextIds =
        initialSparkId && !savedSparkIds.includes(initialSparkId)
          ? [initialSparkId, ...savedSparkIds]
          : savedSparkIds;
      const nextCollections = [created, ...savedCollections];
      await persistSavedSparks(nextIds, nextCollections);
      return created;
    },
    [currentUser, persistSavedSparks, savedCollections, savedSparkIds]
  );

  const deleteSparkCollection = useCallback(
    async (collectionId: string) => {
      if (!currentUser) return;
      const nextCollections = savedCollections.filter((c) => c.id !== collectionId);
      await persistSavedSparks(savedSparkIds, nextCollections);
    },
    [currentUser, persistSavedSparks, savedCollections, savedSparkIds]
  );

  const toggleSparkInCollection = useCallback(
    async (collectionId: string, sparkId: string) => {
      if (!currentUser) return;
      let addedToCollection = false;
      const nextCollections = savedCollections.map((c) => {
        if (c.id !== collectionId) return c;
        const has = c.sparkIds.includes(sparkId);
        if (!has) addedToCollection = true;
        return {
          ...c,
          sparkIds: has ? c.sparkIds.filter((id) => id !== sparkId) : [sparkId, ...c.sparkIds],
        };
      });
      const nextIds =
        addedToCollection && !savedSparkIds.includes(sparkId)
          ? [sparkId, ...savedSparkIds]
          : savedSparkIds;
      await persistSavedSparks(nextIds, nextCollections);
    },
    [currentUser, persistSavedSparks, savedCollections, savedSparkIds]
  );

  // Jam Playlists (synced via vault_settings with localStorage fallback)
  const jamPlaylistStorageKey = currentUser?.id
    ? `gupshup_jam_playlists_v1:${currentUser.id}`
    : 'gupshup_jam_playlists_v1';

  const legacyJamPlaylists = useMemo<JamPlaylist[]>(() => {
    try {
      const raw = localStorage.getItem(jamPlaylistStorageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [jamPlaylistStorageKey]);

  const jamPlaylists = useMemo<JamPlaylist[]>(() => {
    const fromVault = currentUser?.vault_settings?.jamPlaylists;
    if (Array.isArray(fromVault)) return fromVault;
    return legacyJamPlaylists;
  }, [currentUser?.vault_settings?.jamPlaylists, legacyJamPlaylists]);

  const persistJamPlaylists = useCallback(
    async (nextPlaylists: JamPlaylist[]) => {
      try {
        localStorage.setItem(jamPlaylistStorageKey, JSON.stringify(nextPlaylists));
      } catch {
        // Ignore storage error
      }
      await updateVaultSettings({ jamPlaylists: nextPlaylists });
    },
    [jamPlaylistStorageKey, updateVaultSettings]
  );

  const createJamPlaylist = useCallback(
    async (
      name: string,
      initialTracks?: Omit<JamPlaylistTrack, 'addedAt'>[],
      options?: { description?: string; themeId?: JamPlaylistThemeId }
    ): Promise<JamPlaylist | null> => {
      if (!currentUser) return null;
      if (containsRestrictedEmoji([name, options?.description])) {
        notifyRestrictedEmoji();
        return null;
      }
      const cleanName = name.trim().slice(0, 40);
      if (!cleanName) return null;
      const now = new Date().toISOString();
      const seen = new Set<string>();
      const tracks: JamPlaylistTrack[] = [];
      for (const t of initialTracks || []) {
        if (!t?.videoId || seen.has(t.videoId)) continue;
        seen.add(t.videoId);
        tracks.push({
          videoId: t.videoId,
          title: t.title.trim() || `YouTube Track (${t.videoId})`,
          channel: t.channel.trim() || 'YouTube',
          thumbnail: t.thumbnail || `https://i.ytimg.com/vi/${t.videoId}/hqdefault.jpg`,
          durationSec: t.durationSec,
          addedAt: now,
        });
        if (tracks.length >= 100) break;
      }
      const created: JamPlaylist = {
        id: `jpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        description: options?.description?.trim().slice(0, 120) || '',
        themeId: options?.themeId || 'violet',
        pinned: false,
        playCount: 0,
        tracks,
        createdAt: now,
        updatedAt: now,
      };
      const next = [created, ...jamPlaylists].slice(0, 40);
      await persistJamPlaylists(next);
      return created;
    },
    [currentUser, jamPlaylists, persistJamPlaylists]
  );

  const renameJamPlaylist = useCallback(
    async (playlistId: string, name: string) => {
      if (!currentUser) return;
      if (containsRestrictedEmoji(name)) {
        notifyRestrictedEmoji();
        return;
      }
      const cleanName = name.trim().slice(0, 40);
      if (!cleanName) return;
      const now = new Date().toISOString();
      const next = jamPlaylists.map((pl) =>
        pl.id === playlistId ? { ...pl, name: cleanName, updatedAt: now } : pl
      );
      await persistJamPlaylists(next);
    },
    [currentUser, jamPlaylists, persistJamPlaylists]
  );

  const updateJamPlaylistMeta = useCallback(
    async (
      playlistId: string,
      patch: {
        name?: string;
        description?: string;
        themeId?: JamPlaylistThemeId;
        pinned?: boolean;
      }
    ) => {
      if (!currentUser) return;
      if (containsRestrictedEmoji([patch.name, patch.description])) {
        notifyRestrictedEmoji();
        return;
      }
      const now = new Date().toISOString();
      const next = jamPlaylists.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const nextName =
          typeof patch.name === 'string' && patch.name.trim()
            ? patch.name.trim().slice(0, 40)
            : pl.name;
        return {
          ...pl,
          name: nextName,
          description:
            typeof patch.description === 'string'
              ? patch.description.trim().slice(0, 120)
              : pl.description,
          themeId: patch.themeId ?? pl.themeId,
          pinned: patch.pinned !== undefined ? patch.pinned : pl.pinned,
          updatedAt: now,
        };
      });
      await persistJamPlaylists(next);
    },
    [currentUser, jamPlaylists, persistJamPlaylists]
  );

  const deleteJamPlaylist = useCallback(
    async (playlistId: string) => {
      if (!currentUser) return;
      const next = jamPlaylists.filter((pl) => pl.id !== playlistId);
      await persistJamPlaylists(next);
    },
    [currentUser, jamPlaylists, persistJamPlaylists]
  );

  const duplicateJamPlaylist = useCallback(
    async (playlistId: string): Promise<JamPlaylist | null> => {
      if (!currentUser) return null;
      const source = jamPlaylists.find((pl) => pl.id === playlistId);
      if (!source) return null;
      const copyName = `${source.name.slice(0, 32)} (Copy)`;
      return createJamPlaylist(copyName, source.tracks, {
        description: source.description,
        themeId: source.themeId,
      });
    },
    [createJamPlaylist, currentUser, jamPlaylists]
  );

  const addTrackToJamPlaylist = useCallback(
    async (
      playlistId: string,
      track: Omit<JamPlaylistTrack, 'addedAt'>
    ): Promise<boolean> => {
      if (!currentUser || !track?.videoId) return false;
      let added = false;
      const now = new Date().toISOString();
      const next = jamPlaylists.map((pl) => {
        if (pl.id !== playlistId) return pl;
        if (pl.tracks.some((t) => t.videoId === track.videoId)) return pl;
        if (pl.tracks.length >= 100) return pl;
        added = true;
        const entry: JamPlaylistTrack = {
          videoId: track.videoId,
          title: track.title.trim() || `YouTube Track (${track.videoId})`,
          channel: track.channel.trim() || 'YouTube',
          thumbnail: track.thumbnail || `https://i.ytimg.com/vi/${track.videoId}/hqdefault.jpg`,
          durationSec: track.durationSec,
          addedAt: now,
        };
        return {
          ...pl,
          tracks: [...pl.tracks, entry],
          updatedAt: now,
        };
      });
      if (added) {
        await persistJamPlaylists(next);
      }
      return added;
    },
    [currentUser, jamPlaylists, persistJamPlaylists]
  );

  const removeTrackFromJamPlaylist = useCallback(
    async (playlistId: string, videoId: string) => {
      if (!currentUser) return;
      const now = new Date().toISOString();
      const next = jamPlaylists.map((pl) => {
        if (pl.id !== playlistId) return pl;
        return {
          ...pl,
          tracks: pl.tracks.filter((t) => t.videoId !== videoId),
          updatedAt: now,
        };
      });
      await persistJamPlaylists(next);
    },
    [currentUser, jamPlaylists, persistJamPlaylists]
  );

  const reorderTrackInJamPlaylist = useCallback(
    async (playlistId: string, videoId: string, direction: 'up' | 'down') => {
      if (!currentUser) return;
      const now = new Date().toISOString();
      const next = jamPlaylists.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const idx = pl.tracks.findIndex((t) => t.videoId === videoId);
        if (idx === -1) return pl;
        const swapWith = direction === 'up' ? idx - 1 : idx + 1;
        if (swapWith < 0 || swapWith >= pl.tracks.length) return pl;
        const updatedTracks = [...pl.tracks];
        const [moved] = updatedTracks.splice(idx, 1);
        updatedTracks.splice(swapWith, 0, moved);
        return {
          ...pl,
          tracks: updatedTracks,
          updatedAt: now,
        };
      });
      await persistJamPlaylists(next);
    },
    [currentUser, jamPlaylists, persistJamPlaylists]
  );

  const toggleTrackInJamPlaylist = useCallback(
    async (
      playlistId: string,
      track: Omit<JamPlaylistTrack, 'addedAt'>
    ): Promise<boolean> => {
      if (!currentUser || !track?.videoId) return false;
      const target = jamPlaylists.find((pl) => pl.id === playlistId);
      if (!target) return false;
      if (target.tracks.some((t) => t.videoId === track.videoId)) {
        await removeTrackFromJamPlaylist(playlistId, track.videoId);
        return false;
      }
      return addTrackToJamPlaylist(playlistId, track);
    },
    [addTrackToJamPlaylist, currentUser, jamPlaylists, removeTrackFromJamPlaylist]
  );

  const markJamPlaylistPlayed = useCallback(
    async (playlistId: string) => {
      if (!currentUser) return;
      const now = new Date().toISOString();
      const next = jamPlaylists.map((pl) =>
        pl.id === playlistId
          ? {
              ...pl,
              playCount: (pl.playCount || 0) + 1,
              lastPlayedAt: now,
            }
          : pl
      );
      await persistJamPlaylists(next);
    },
    [currentUser, jamPlaylists, persistJamPlaylists]
  );

  const saveExternalJamPlaylist = useCallback(
    async (payload: {
      name: string;
      description?: string;
      themeId?: JamPlaylistThemeId;
      tracks: Omit<JamPlaylistTrack, 'addedAt'>[];
    }): Promise<JamPlaylist | null> => {
      return createJamPlaylist(payload.name, payload.tracks, {
        description: payload.description,
        themeId: payload.themeId,
      });
    },
    [createJamPlaylist]
  );

  const unlockAllChats = useCallback(async () => {
    if (!authUserId) return;
    const locked = chats.filter((c) => c.locked_by?.includes(authUserId));
    for (const c of locked) {
      await updateChatSettings(c.id, {
        locked_by: c.locked_by.filter((id) => id !== authUserId),
      });
    }
    setVaultUnlocked(false);
  }, [authUserId, chats, updateChatSettings]);

  const setUserVerificationTier = useCallback(
    async (targetUserId: string, tier: VerificationTier) => {
      if (isPreviewMode || !isOwnerAdminEmail(authenticatedEmailRef.current)) {
        return;
      }
      const nextVerified = tier === 'verified' || tier === 'official' || tier === 'gupshup';
      const target =
        users.find((u) => u.id === targetUserId) ||
        (currentUser?.id === targetUserId ? currentUser : null);
      const baseBadges = Array.isArray(target?.badges) ? target.badges : [];
      const stripped = baseBadges.filter(
        (b) =>
          b !== OFFICIAL_BADGE_MARKER &&
          b !== GUPSHUP_BADGE_MARKER &&
          b !== 'Tashan Official' &&
          b !== LEGACY_GUPSHUP_BADGE_MARKER
      );
      const nextBadges =
        tier === 'gupshup'
          ? [...stripped, GUPSHUP_BADGE_MARKER]
          : tier === 'official'
          ? [...stripped, OFFICIAL_BADGE_MARKER]
          : stripped;

      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetUserId ? { ...u, is_verified: nextVerified, badges: nextBadges } : u
        )
      );
      if (targetUserId === authUserId && currentUser) {
        setCurrentUser({ ...currentUser, is_verified: nextVerified, badges: nextBadges });
      }
      await supabase
        .from('users')
        .update({ is_verified: nextVerified, badges: nextBadges })
        .eq('id', targetUserId);
    },
    [authUserId, currentUser, isPreviewMode, users]
  );

  const toggleUserVerified = useCallback(
    async (targetUserId: string, verified: boolean) => {
      await setUserVerificationTier(targetUserId, verified ? 'verified' : 'none');
    },
    [setUserVerificationTier]
  );

  const setUserRestrictedEmojis = useCallback(
    async (targetUserId: string, emojis: string[]) => {
      if (!isPreviewMode && !isOwnerAdminEmail(authenticatedEmailRef.current)) {
        return;
      }
      const target =
        users.find((u) => u.id === targetUserId) ||
        (currentUser?.id === targetUserId ? currentUser : null);
      if (!target) return;

      const normalized = normalizeRestrictedEmojiList(emojis);
      const candleKey = normalizeEmojiKey(CANDLE_EMOJI);
      const includesCandle = normalized.some((em) => normalizeEmojiKey(em) === candleKey);

      const buildNextVault = (base?: Partial<VaultSettings> | null): VaultSettings => ({
        hideLockedChats: true,
        autoLockMinutes: 5,
        maskNotifications: true,
        biometricsEnabled: false,
        ...(base || {}),
        restrictedEmojis: normalized,
        candleEmojiRestricted: includesCandle,
      });

      const optimisticVault = buildNextVault(target.vault_settings);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetUserId ? { ...u, vault_settings: optimisticVault } : u
        )
      );
      if (targetUserId === authUserId && currentUser) {
        setCurrentUser({ ...currentUser, vault_settings: optimisticVault });
        setActiveUserRestrictedEmojis(normalized);
      }

      if (isPreviewMode || !isSupabaseConfigured) return;

      let latestVault: VaultSettings | null = target.vault_settings || null;
      try {
        const { data: freshRow } = await supabase
          .from('users')
          .select('vault_settings')
          .eq('id', targetUserId)
          .maybeSingle();
        const freshVault = (freshRow as { vault_settings?: VaultSettings } | null)?.vault_settings;
        if (freshVault && typeof freshVault === 'object') {
          latestVault = freshVault;
        }
      } catch {
        // Fall back to cached target vault_settings
      }

      const nextVault = buildNextVault(latestVault);
      const { data: updatedRow } = await supabase
        .from('users')
        .update({ vault_settings: nextVault, updated_at: new Date().toISOString() })
        .eq('id', targetUserId)
        .select()
        .maybeSingle();

      if (updatedRow) {
        const hydrated = updatedRow as UserProfile;
        setUsers((prev) => prev.map((u) => (u.id === targetUserId ? hydrated : u)));
        if (targetUserId === authUserId) {
          setCurrentUser(hydrated);
        }
      }
    },
    [authUserId, currentUser, isPreviewMode, users]
  );

  const setUserCandleEmojiRestricted = useCallback(
    async (targetUserId: string, restricted: boolean) => {
      const target =
        users.find((u) => u.id === targetUserId) ||
        (currentUser?.id === targetUserId ? currentUser : null);
      if (!target) return;
      const existing = getEffectiveRestrictedEmojis(target.vault_settings);
      const candleKey = normalizeEmojiKey(CANDLE_EMOJI);
      const withoutCandle = existing.filter((em) => normalizeEmojiKey(em) !== candleKey);
      const next = restricted ? [CANDLE_EMOJI, ...withoutCandle] : withoutCandle;
      await setUserRestrictedEmojis(targetUserId, next);
    },
    [currentUser, setUserRestrictedEmojis, users]
  );

  const toggleChatOfficialChannel = useCallback(
    async (
      chatId: string,
      official: boolean | 'none' | 'official' | 'gupshup',
      currentNicknames?: Record<string, string>
    ) => {
      if (isPreviewMode || !isOwnerAdminEmail(authenticatedEmailRef.current)) {
        return;
      }
      const existingChat = chats.find((c) => c.id === chatId);
      const baseNicknames = {
        ...(currentNicknames || existingChat?.nicknames || {}),
      };
      const nextMode =
        typeof official === 'boolean' ? (official ? 'official' : 'none') : official;
      if (nextMode === 'gupshup') {
        baseNicknames[OFFICIAL_CHAT_KEY] = GUPSHUP_CHAT_VALUE;
      } else if (nextMode === 'official') {
        baseNicknames[OFFICIAL_CHAT_KEY] = '1';
      } else {
        delete baseNicknames[OFFICIAL_CHAT_KEY];
      }

      setChats((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, nicknames: baseNicknames } : c))
      );
      await supabase
        .from('chats')
        .update({ nicknames: baseNicknames })
        .eq('id', chatId);
    },
    [chats, isPreviewMode]
  );

  const toggleChatBroadcastMode = useCallback(
    async (
      chatId: string,
      broadcast: boolean,
      currentNicknames?: Record<string, string>
    ) => {
      if (!authUserId) return;
      const existingChat = chats.find((c) => c.id === chatId);
      const isGroupAdmin = Boolean(existingChat?.admins?.includes(authUserId));
      const isPlatformOwner = isOwnerAdminEmail(authenticatedEmailRef.current);
      if (!isGroupAdmin && !isPlatformOwner) return;

      const baseNicknames = {
        ...(currentNicknames || existingChat?.nicknames || {}),
      };
      if (broadcast) {
        baseNicknames[BROADCAST_CHAT_KEY] = '1';
      } else {
        delete baseNicknames[BROADCAST_CHAT_KEY];
      }

      setChats((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, nicknames: baseNicknames } : c))
      );
      if (!isPreviewMode && isSupabaseConfigured) {
        await supabase
          .from('chats')
          .update({ nicknames: baseNicknames, updated_at: new Date().toISOString() })
          .eq('id', chatId);
      }
    },
    [authUserId, chats, isPreviewMode]
  );

  const setChatDisappearingTimer = useCallback(
    async (chatId: string, seconds: number) => {
      if (!authUserId) return;
      const existingChat =
        chats.find((c) => c.id === chatId) ||
        chatsRef.current.find((c) => c.id === chatId);
      if (!existingChat || !existingChat.participants?.includes(authUserId)) return;
      if (
        existingChat.is_group &&
        (existingChat.restrict_group_info || isChatBroadcastMode(existingChat)) &&
        !existingChat.admins?.includes(authUserId)
      ) {
        return;
      }

      const normalizedSec = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
      const prevSec = getChatDisappearingSeconds(existingChat);
      if (prevSec === normalizedSec) return;

      const nextNicknames: Record<string, string> = { ...(existingChat.nicknames || {}) };
      if (normalizedSec > 0) {
        nextNicknames[DISAPPEARING_TIMER_KEY] = String(normalizedSec);
        nextNicknames[DISAPPEARING_SET_BY_KEY] = authUserId;
        nextNicknames[DISAPPEARING_SET_AT_KEY] = new Date().toISOString();
      } else {
        delete nextNicknames[DISAPPEARING_TIMER_KEY];
        delete nextNicknames[DISAPPEARING_SET_BY_KEY];
        delete nextNicknames[DISAPPEARING_SET_AT_KEY];
      }

      chatsRef.current = chatsRef.current.map((c) =>
        c.id === chatId ? { ...c, nicknames: nextNicknames } : c
      );
      setChats((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, nicknames: nextNicknames } : c))
      );

      if (!isPreviewMode && isSupabaseConfigured) {
        await supabase
          .from('chats')
          .update({ nicknames: nextNicknames, updated_at: new Date().toISOString() })
          .eq('id', chatId);
      }

      const durationLabel = formatDisappearingDuration(normalizedSec);
      const noticeText =
        normalizedSec > 0
          ? `Turned on disappearing messages (${durationLabel})`
          : 'Turned off disappearing messages';

      await sendMessage({
        chatId,
        type: 'text',
        text: noticeText,
        silent: true,
        preserveDeletedBy: true,
        mediaMeta: {
          systemEvent: 'disappearing_timer',
          disappearingSeconds: normalizedSec,
          actorId: authUserId,
          chatPreview:
            normalizedSec > 0
              ? `⏳ Disappearing messages: ${durationLabel}`
              : '⏳ Disappearing messages turned off',
        },
      });
    },
    [authUserId, chats, isPreviewMode, sendMessage]
  );

  const syncInviteConfigToServer = useCallback(
    async (chat: Chat, config: GroupInviteConfig, pendingRequests: GroupJoinRequest[]) => {
      if (!authUserId) return;
      try {
        await fetch('/api/invites', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            actorUserId: authUserId,
            chatId: chat.id,
            code: config.code,
            enabled: config.enabled,
            requireApproval: config.requireApproval,
            groupName: chat.group_name || 'Group Chat',
            groupDescription: chat.group_description || '',
            groupAvatar: chat.group_avatar || '',
            memberCount: chat.participants.length,
            verifiedTier: getChatVerificationTier(chat, usersById),
            isBroadcast: isChatBroadcastMode(chat),
            adminIds: chat.admins || [authUserId],
            participantIds: chat.participants || [authUserId],
            pendingRequests,
          }),
        });
      } catch {
        // Keep local & Supabase state intact if offline
      }
    },
    [authUserId, usersById]
  );

  const generateOrUpdateGroupInvite = useCallback(
    async (
      chatId: string,
      options?: { resetCode?: boolean; enabled?: boolean; requireApproval?: boolean }
    ): Promise<GroupInviteConfig | null> => {
      if (!authUserId) return null;
      const existingChat = chatsRef.current.find((c) => c.id === chatId);
      if (!existingChat || !existingChat.is_group) return null;
      const isGroupAdmin = Boolean(existingChat.admins?.includes(authUserId));
      const isPlatformOwner = isOwnerAdminEmail(authenticatedEmailRef.current);
      if (!isGroupAdmin && !isPlatformOwner) return null;

      const currentConfig = readGroupInviteConfig(existingChat);
      const nextCode =
        !currentConfig || options?.resetCode ? generateInviteCode(10) : currentConfig.code;
      const nextConfig: GroupInviteConfig = {
        code: nextCode,
        enabled:
          options?.enabled !== undefined
            ? options.enabled
            : currentConfig?.enabled ?? true,
        requireApproval:
          options?.requireApproval !== undefined
            ? options.requireApproval
            : currentConfig?.requireApproval ?? false,
        createdBy: currentConfig?.createdBy || authUserId,
        updatedAt: new Date().toISOString(),
      };

      const nextNicknames = {
        ...(existingChat.nicknames || {}),
        [INVITE_CONFIG_KEY]: JSON.stringify(nextConfig),
      };
      const pendingRequests = readGroupJoinRequests(existingChat);

      setChats((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, nicknames: nextNicknames } : c))
      );

      if (!isPreviewMode && isSupabaseConfigured) {
        await supabase
          .from('chats')
          .update({ nicknames: nextNicknames, updated_at: new Date().toISOString() })
          .eq('id', chatId);
      }

      await syncInviteConfigToServer(existingChat, nextConfig, pendingRequests);
      return nextConfig;
    },
    [authUserId, isPreviewMode, syncInviteConfigToServer]
  );

  const lookupGroupInvite = useCallback(
    async (
      codeOrUrl: string
    ): Promise<{ invite: PublicGroupInvitePreview | null; error?: string }> => {
      const code = extractInviteCodeFromInput(codeOrUrl);
      if (!code) {
        return { invite: null, error: 'Please enter a valid group invite link or code.' };
      }

      try {
        const res = await fetch(
          `/api/invites/${encodeURIComponent(code)}${
            authUserId ? `?userId=${encodeURIComponent(authUserId)}` : ''
          }`
        );
        if (res.ok) {
          const data = (await res.json()) as { invite?: PublicGroupInvitePreview };
          if (data.invite) {
            return { invite: data.invite };
          }
        }
      } catch {
        // Fallback to local chats scan below
      }

      const localMatch = chatsRef.current.find((c) => {
        const cfg = readGroupInviteConfig(c);
        return cfg && cfg.code === code && cfg.enabled;
      });
      if (localMatch) {
        const cfg = readGroupInviteConfig(localMatch)!;
        return { invite: buildInvitePreviewFromChat(localMatch, cfg, authUserId || undefined) };
      }

      return { invite: null, error: 'This group invite link is invalid or has been disabled.' };
    },
    [authUserId]
  );

  const requestOrJoinGroupByInvite = useCallback(
    async (
      codeOrUrl: string,
      note?: string
    ): Promise<{
      status: 'joined' | 'pending' | 'already_member' | 'error';
      chatId?: string;
      invite?: PublicGroupInvitePreview;
      error?: string;
    }> => {
      if (!authUserId || !currentUserRef.current) {
        return { status: 'error', error: 'Sign in required to join this group.' };
      }
      const code = extractInviteCodeFromInput(codeOrUrl);
      if (!code) {
        return { status: 'error', error: 'Invalid group invite link or code.' };
      }

      const me = currentUserRef.current;

      // Check local chats first (e.g. if user already a member or preview mode)
      const localChat = chatsRef.current.find((c) => {
        const cfg = readGroupInviteConfig(c);
        return cfg && cfg.code === code;
      });
      if (localChat && localChat.participants.includes(authUserId)) {
        const cfg = readGroupInviteConfig(localChat)!;
        setActiveTab('chats');
        setActiveChatId(localChat.id);
        return {
          status: 'already_member',
          chatId: localChat.id,
          invite: buildInvitePreviewFromChat(localChat, cfg, authUserId),
        };
      }

      try {
        const res = await fetch(`/api/invites/${encodeURIComponent(code)}/request`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: me.id,
            displayName: me.display_name,
            handle: me.handle,
            avatarUrl: me.avatar_url || '',
            note: note?.trim().slice(0, 180) || '',
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          status?: 'joined' | 'pending' | 'already_member';
          invite?: PublicGroupInvitePreview;
          supabaseSynced?: boolean;
          error?: string;
        };

        if (res.ok && payload.invite) {
          const chatId = payload.invite.chatId;
          if (payload.status === 'joined' || payload.status === 'already_member') {
            if (localChat) {
              const nextParticipants = Array.from(
                new Set([...localChat.participants, authUserId])
              );
              const nextDeletedBy = (localChat.deleted_by || []).filter((id) => id !== authUserId);
              setChats((prev) =>
                prev.map((c) =>
                  c.id === chatId
                    ? { ...c, participants: nextParticipants, deleted_by: nextDeletedBy }
                    : c
                )
              );
            } else if (!isPreviewMode && isSupabaseConfigured) {
              if (!payload.supabaseSynced) {
                const { data: chatRow } = await supabase
                  .from('chats')
                  .select('*')
                  .eq('id', chatId)
                  .single();
                if (chatRow) {
                  const row = chatRow as Chat;
                  const nextParticipants = Array.from(
                    new Set([...(row.participants || []), authUserId])
                  );
                  const nextDeletedBy = (row.deleted_by || []).filter((id) => id !== authUserId);
                  await supabase
                    .from('chats')
                    .update({
                      participants: nextParticipants,
                      deleted_by: nextDeletedBy,
                      updated_at: new Date().toISOString(),
                    })
                    .eq('id', chatId);
                }
              }
              await fetchAllInitialData(authUserId);
            }
            setActiveTab('chats');
            setActiveChatId(chatId);
          } else if (payload.status === 'pending' && localChat) {
            const existingReqs = readGroupJoinRequests(localChat);
            const nextReq: GroupJoinRequest = {
              userId: me.id,
              displayName: me.display_name,
              handle: me.handle,
              avatarUrl: me.avatar_url || '',
              requestedAt: new Date().toISOString(),
              note: note?.trim().slice(0, 180) || undefined,
            };
            const merged = [nextReq, ...existingReqs.filter((r) => r.userId !== me.id)];
            const nextNicknames = {
              ...(localChat.nicknames || {}),
              [INVITE_REQUESTS_KEY]: JSON.stringify(merged),
            };
            setChats((prev) =>
              prev.map((c) => (c.id === chatId ? { ...c, nicknames: nextNicknames } : c))
            );
          }

          return {
            status: payload.status || 'joined',
            chatId,
            invite: payload.invite,
          };
        }

        if (res.status !== 404) {
          return { status: 'error', error: payload.error || 'Could not process invite.' };
        }
      } catch {
        // Offline / preview fallback below
      }

      if (localChat) {
        const cfg = readGroupInviteConfig(localChat);
        if (!cfg || !cfg.enabled) {
          return { status: 'error', error: 'This invite link is disabled or expired.' };
        }
        if (!cfg.requireApproval) {
          const nextParticipants = Array.from(new Set([...localChat.participants, authUserId]));
          setChats((prev) =>
            prev.map((c) =>
              c.id === localChat.id ? { ...c, participants: nextParticipants } : c
            )
          );
          if (!isPreviewMode && isSupabaseConfigured) {
            await supabase
              .from('chats')
              .update({ participants: nextParticipants, updated_at: new Date().toISOString() })
              .eq('id', localChat.id);
          }
          setActiveTab('chats');
          setActiveChatId(localChat.id);
          return {
            status: 'joined',
            chatId: localChat.id,
            invite: buildInvitePreviewFromChat(localChat, cfg, authUserId),
          };
        }
        const existingReqs = readGroupJoinRequests(localChat);
        const nextReq: GroupJoinRequest = {
          userId: me.id,
          displayName: me.display_name,
          handle: me.handle,
          avatarUrl: me.avatar_url || '',
          requestedAt: new Date().toISOString(),
          note: note?.trim().slice(0, 180) || undefined,
        };
        const merged = [nextReq, ...existingReqs.filter((r) => r.userId !== me.id)];
        const nextNicknames = {
          ...(localChat.nicknames || {}),
          [INVITE_REQUESTS_KEY]: JSON.stringify(merged),
        };
        setChats((prev) =>
          prev.map((c) => (c.id === localChat.id ? { ...c, nicknames: nextNicknames } : c))
        );
        return {
          status: 'pending',
          chatId: localChat.id,
          invite: buildInvitePreviewFromChat(localChat, cfg, authUserId),
        };
      }

      return { status: 'error', error: 'This invite link is expired or invalid.' };
    },
    [authUserId, fetchAllInitialData, isPreviewMode]
  );

  const fetchGroupJoinRequests = useCallback(
    async (chatId: string): Promise<GroupJoinRequest[]> => {
      if (!authUserId) return [];
      const chat = chatsRef.current.find((c) => c.id === chatId);
      const localRequests = readGroupJoinRequests(chat);
      const reqMap = new Map<string, GroupJoinRequest>();
      for (const req of localRequests) {
        if (!chat?.participants.includes(req.userId)) {
          reqMap.set(req.userId, req);
        }
      }

      try {
        const res = await fetch(
          `/api/invites/chat/${encodeURIComponent(chatId)}/status?userId=${encodeURIComponent(
            authUserId
          )}`
        );
        if (res.ok) {
          const data = (await res.json()) as { pendingRequests?: GroupJoinRequest[] };
          for (const req of data.pendingRequests || []) {
            if (!chat?.participants.includes(req.userId)) {
              reqMap.set(req.userId, req);
            }
          }
        }
      } catch {
        // Keep local requests when offline
      }

      return Array.from(reqMap.values()).sort(
        (a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime()
      );
    },
    [authUserId]
  );

  const resolveGroupJoinRequest = useCallback(
    async (
      chatId: string,
      requesterId: string,
      action: 'approve' | 'decline'
    ): Promise<boolean> => {
      if (!authUserId) return false;
      const existingChat = chatsRef.current.find((c) => c.id === chatId);
      if (!existingChat || !existingChat.is_group) return false;
      const isGroupAdmin = Boolean(existingChat.admins?.includes(authUserId));
      const isPlatformOwner = isOwnerAdminEmail(authenticatedEmailRef.current);
      if (!isGroupAdmin && !isPlatformOwner) return false;

      const config = readGroupInviteConfig(existingChat);
      const existingRequests = readGroupJoinRequests(existingChat);
      const remainingRequests = existingRequests.filter((r) => r.userId !== requesterId);
      const nextParticipants =
        action === 'approve'
          ? Array.from(new Set([...existingChat.participants, requesterId]))
          : existingChat.participants;
      const nextDeletedBy =
        action === 'approve'
          ? (existingChat.deleted_by || []).filter((id) => id !== requesterId)
          : existingChat.deleted_by;

      const nextNicknames = {
        ...(existingChat.nicknames || {}),
        [INVITE_REQUESTS_KEY]: JSON.stringify(remainingRequests),
      };

      setChats((prev) =>
        prev.map((c) =>
          c.id === chatId
            ? {
                ...c,
                participants: nextParticipants,
                deleted_by: nextDeletedBy,
                nicknames: nextNicknames,
              }
            : c
        )
      );

      if (!isPreviewMode && isSupabaseConfigured) {
        await supabase
          .from('chats')
          .update({
            participants: nextParticipants,
            deleted_by: nextDeletedBy,
            nicknames: nextNicknames,
            updated_at: new Date().toISOString(),
          })
          .eq('id', chatId);
      }

      if (config?.code) {
        try {
          await fetch(`/api/invites/${encodeURIComponent(config.code)}/resolve`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              actorUserId: authUserId,
              targetUserId: requesterId,
              action,
            }),
          });
        } catch {
          // Best-effort server sync
        }
      } else if (action === 'approve') {
        triggerRemoteWebPush({
          recipientIds: [requesterId],
          category: 'social',
          title: `Approved for ${existingChat.group_name || 'Group Chat'}`,
          body: 'An admin approved your request to join.',
          chatId,
          tab: 'chats',
          tag: `invite-approved-${chatId}`,
        });
      }

      return true;
    },
    [authUserId, isPreviewMode]
  );

  const flushOfflineOutbox = useCallback(async () => {
    if (
      isPreviewMode ||
      !authUserId ||
      !isSupabaseConfigured ||
      flushingOutboxRef.current ||
      (typeof navigator !== 'undefined' && !navigator.onLine)
    ) {
      return;
    }

    const pending = await getOutboxMessages(authUserId);
    setPendingOutboxCount(pending.length);
    if (pending.length === 0) return;

    flushingOutboxRef.current = true;
    setIsSyncingOutbox(true);
    try {
      let remaining = pending.length;
      for (const item of pending) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) break;
        const { data, error } = await supabase
          .from('messages')
          .insert(item.payload)
          .select()
          .single();

        if (error || !data) {
          // Stop flushing if network dropped mid-sync
          if (
            typeof navigator !== 'undefined' &&
            (!navigator.onLine || /fetch|network|offline/i.test(error?.message || ''))
          ) {
            break;
          }
          continue;
        }

        const realMsg = data as Message;
        await removeOutboxMessage(authUserId, item.localId);
        await deleteCachedMessage(authUserId, item.localId);
        await putCachedMessages(authUserId, [realMsg]);
        remaining = Math.max(0, remaining - 1);
        setPendingOutboxCount(remaining);

        setMessagesByChat((prev) => {
          const list = prev[item.chatId] || [];
          const withoutLocal = list.filter((m) => m.id !== item.localId && m.id !== realMsg.id);
          return {
            ...prev,
            [item.chatId]: [...withoutLocal, realMsg].sort(
              (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
            ),
          };
        });

        const chatObj = chatsRef.current.find((c) => c.id === item.chatId);
        const isChannelComment = Boolean(
          item.payload?.media_meta?.isChannelComment && item.payload?.reply_to_id
        );
        const isScheduled = Boolean(
          item.payload?.scheduled_for &&
            new Date(item.payload.scheduled_for).getTime() > Date.now() + 500
        );
        if (!isScheduled && !isChannelComment) {
          const nextUnreads = { ...(chatObj?.unread_counts || {}) };
          for (const pid of chatObj?.participants || []) {
            if (pid !== authUserId) nextUnreads[pid] = (nextUnreads[pid] || 0) + 1;
          }
          await supabase
            .from('chats')
            .update({
              last_message_text: realMsg.text || 'Attachment',
              last_message_type: realMsg.type,
              last_message_sender_id: authUserId,
              last_message_at: realMsg.created_at,
              unread_counts: nextUnreads,
              deleted_by: [],
            })
            .eq('id', item.chatId);
        }

        const prevMeta = chatSyncMetaRef.current[item.chatId];
        const nextMeta: ChatSyncMeta = {
          userId: authUserId,
          chatId: item.chatId,
          latestMessageAt:
            !prevMeta?.latestMessageAt || realMsg.created_at > prevMeta.latestMessageAt
              ? realMsg.created_at
              : prevMeta.latestMessageAt,
          oldestMessageAt:
            !prevMeta?.oldestMessageAt || realMsg.created_at < prevMeta.oldestMessageAt
              ? realMsg.created_at
              : prevMeta.oldestMessageAt,
          lastSyncedAt: new Date().toISOString(),
          hasMoreOnServer: prevMeta?.hasMoreOnServer ?? true,
        };
        chatSyncMetaRef.current[item.chatId] = nextMeta;
        void saveChatSyncMeta(nextMeta);
      }
    } finally {
      flushingOutboxRef.current = false;
      setIsSyncingOutbox(false);
    }
  }, [authUserId, isPreviewMode]);

  // Auto-flush offline outbox & delta-sync when reconnecting to the network
  useEffect(() => {
    const wasOffline = !prevOnlineRef.current;
    prevOnlineRef.current = isOnlineNetwork;
    if (!isOnlineNetwork || isPreviewMode || !authUserId || !isSupabaseConfigured) return;

    if (wasOffline) {
      syncedChatIdsRef.current.clear();
      void (async () => {
        await flushOfflineOutbox();
        await fetchAllInitialData(authUserId);
        if (activeChatIdRef.current) {
          await loadChatMessages(activeChatIdRef.current, false);
        }
      })();
    } else {
      void flushOfflineOutbox();
    }
  }, [
    authUserId,
    fetchAllInitialData,
    flushOfflineOutbox,
    isOnlineNetwork,
    isPreviewMode,
    loadChatMessages,
  ]);

  const getOfflineCacheStats = useCallback(async (): Promise<OfflineCacheStats> => {
    if (!authUserId) {
      return {
        cachedMessagesCount: 0,
        cachedChatsCount: 0,
        pendingOutboxCount: 0,
        estimatedSizeBytes: 0,
        lastSyncedAt: null,
      };
    }
    if (isPreviewMode) {
      const msgCount = Object.values(messagesByChatRef.current).reduce(
        (sum, list) => sum + list.length,
        0
      );
      let bytes = 0;
      try {
        bytes = new Blob([localStorage.getItem(PREVIEW_STORAGE_KEY) || '']).size;
      } catch {
        bytes = msgCount * 500;
      }
      return {
        cachedMessagesCount: msgCount,
        cachedChatsCount: chatsRef.current.length,
        pendingOutboxCount: 0,
        estimatedSizeBytes: bytes,
        lastSyncedAt: new Date().toISOString(),
      };
    }
    return readOfflineCacheStats(authUserId);
  }, [authUserId, isPreviewMode]);

  // Auto-publish any scheduled Sparks whose scheduledFor timestamp has passed
  const publishingScheduledRef = useRef(false);
  useEffect(() => {
    if (!currentUser) return;
    const checkDueSparks = async () => {
      if (publishingScheduledRef.current) return;
      const list = currentUserRef.current?.vault_settings?.scheduledSparks || [];
      if (list.length === 0) return;
      const nowMs = Date.now();
      const due = list.filter((item) => new Date(item.scheduledFor).getTime() <= nowMs);
      if (due.length === 0) return;

      publishingScheduledRef.current = true;
      try {
        const remaining = list.filter((item) => new Date(item.scheduledFor).getTime() > nowMs);
        await updateVaultSettings({ scheduledSparks: remaining });
        for (const item of due) {
          await createSpark({
            imageUrl: item.imageUrl,
            caption: item.caption,
            location: item.location,
            musicTrack: item.musicTrack || null,
          });
        }
      } finally {
        publishingScheduledRef.current = false;
      }
    };

    void checkDueSparks();
    const timer = window.setInterval(() => {
      void checkDueSparks();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [createSpark, currentUser, updateVaultSettings]);

  const markCurrentUserOffline = useCallback(async () => {
    if (isPreviewMode || !authUserId || !isSupabaseConfigured) return;
    isSigningOutRef.current = true;
    const nowIso = new Date().toISOString();
    setOnlineUserIds((prev) => {
      if (!prev.has(authUserId)) return prev;
      const next = new Set(prev);
      next.delete(authUserId);
      return next;
    });
    setUsers((prev) =>
      prev.map((u) => (u.id === authUserId ? { ...u, is_online: false, last_seen: nowIso } : u))
    );
    setCurrentUser((prev) =>
      prev && prev.id === authUserId ? { ...prev, is_online: false, last_seen: nowIso } : prev
    );
    if (presenceChannelRef.current) {
      try {
        void presenceChannelRef.current.untrack();
      } catch {
        // Ignore untrack error
      }
    }
    sendPresenceOfflineKeepalive(authUserId);
    try {
      await Promise.race([
        supabase
          .from('users')
          .update({ is_online: false, last_seen: nowIso })
          .eq('id', authUserId),
        new Promise((resolve) => window.setTimeout(resolve, 750)),
      ]);
    } catch {
      // Ignore sign-out offline update failures
    }
  }, [authUserId, isPreviewMode]);

  const isUserOnline = useCallback(
    (userOrId?: UserProfile | string | null): boolean => {
      if (!userOrId) return false;
      const userObj = typeof userOrId === 'string' ? usersById[userOrId] || null : userOrId;
      const userId = typeof userOrId === 'string' ? userOrId : userOrId.id;
      return isUserActuallyOnline({
        user: userObj,
        userId,
        onlineUserIds,
        presenceJoinedAtMs: presenceJoinedAtRef.current,
        presenceLeftAtMs: presenceLeftAtRef.current,
        presenceSynced,
        isPreviewMode,
        nowMs: presenceNowMs,
      });
    },
    [isPreviewMode, onlineUserIds, presenceNowMs, presenceSynced, usersById]
  );

  const clearOfflineCache = useCallback(async () => {
    if (!authUserId) return;
    if (isPreviewMode) return;
    await clearUserOfflineCache(authUserId);
    chatSyncMetaRef.current = {};
    syncedChatIdsRef.current.clear();
    prevPersistedMsgRefs.current.clear();
    setPendingOutboxCount(0);
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      if (activeChatIdRef.current) {
        await loadChatMessages(activeChatIdRef.current, false);
      }
    }
  }, [authUserId, isPreviewMode, loadChatMessages]);

  const refreshWorkspaceData = useCallback(async () => {
    if (isPreviewMode || !authUserId || !isSupabaseConfigured) return;
    syncedChatIdsRef.current.clear();
    await flushOfflineOutbox();
    await fetchAllInitialData(authUserId);
    if (activeChatIdRef.current) {
      await loadChatMessages(activeChatIdRef.current, false);
    }
  }, [authUserId, fetchAllInitialData, flushOfflineOutbox, isPreviewMode, loadChatMessages]);

  // Real-time Socket.IO official alert delivery listener (jittered lightweight sync to avoid thundering herd)
  useEffect(() => {
    if (!authUserId) return;
    let alertSyncTimer: number | null = null;

    const onOfficialAlert = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          alert?: OfficialAlertRecord;
          senderId?: string;
          previewText?: string;
        }>
      ).detail;
      if (!detail || !detail.alert) return;

      if (!isPreviewMode && isSupabaseConfigured && alertSyncTimer === null) {
        const jitterMs = 350 + Math.floor(Math.random() * 2400);
        alertSyncTimer = window.setTimeout(() => {
          alertSyncTimer = null;
          void (async () => {
            const [chatsRes, notifRes] = await Promise.all([
              supabase
                .from('chats')
                .select('*')
                .contains('participants', [authUserId])
                .order('last_message_at', { ascending: false }),
              supabase
                .from('notifications')
                .select('*')
                .eq('recipient_id', authUserId)
                .order('created_at', { ascending: false })
                .limit(30),
            ]);
            if (chatsRes.data) setChats(chatsRes.data as Chat[]);
            if (notifRes.data) setNotifications(notifRes.data as NotificationItem[]);
            if (activeChatIdRef.current) {
              await loadChatMessages(activeChatIdRef.current, false);
            }
          })();
        }, jitterMs);
      }

      if (detail.senderId !== authUserId && detail.alert.actorUserId !== authUserId) {
        playReceiveChime(soundEnabledRef.current);
        const masked = currentUserRef.current?.vault_settings?.maskNotifications ?? true;
        showBrowserNotification(
          `${detail.alert.senderName || 'Tashaan'} · Official`,
          detail.previewText || detail.alert.title,
          masked
        );
      }
    };

    window.addEventListener('gupshup:official-alert', onOfficialAlert);
    return () => {
      if (alertSyncTimer !== null) window.clearTimeout(alertSyncTimer);
      window.removeEventListener('gupshup:official-alert', onOfficialAlert);
    };
  }, [authUserId, isPreviewMode, loadChatMessages]);

  const sendOfficialAlertBroadcast = useCallback(
    async (payload: {
      senderUserId?: string;
      category: OfficialAlertCategory;
      title: string;
      message: string;
      bannerUrl?: string;
      highlights?: OfficialAlertHighlight[];
      pollQuestion?: string;
      pollOptions?: string[];
      actionTab?: OfficialAlertActionTab;
      ctaLabel?: string;
      sendPush?: boolean;
    }): Promise<{
      ok: boolean;
      recipientCount?: number;
      pushSentCount?: number;
      alert?: OfficialAlertRecord;
      error?: string;
    }> => {
      const actor = currentUserRef.current;
      if (!actor) {
        return { ok: false, error: 'You must be signed in to send an official alert.' };
      }
      const cleanTitle = payload.title.trim().slice(0, 100);
      const cleanMessage = payload.message.trim().slice(0, 1000);
      const cleanCta = payload.ctaLabel?.trim().slice(0, 36) || undefined;
      const cleanBanner =
        typeof payload.bannerUrl === 'string' && /^https?:\/\//i.test(payload.bannerUrl.trim())
          ? payload.bannerUrl.trim().slice(0, 500)
          : undefined;
      const cleanHighlights = normalizeOfficialHighlights(payload.highlights);
      const cleanPollOptions = normalizeOfficialPollOptions(payload.pollOptions);
      const cleanPollQuestion =
        cleanPollOptions.length >= 2 && payload.pollQuestion?.trim()
          ? payload.pollQuestion.trim().slice(0, 120)
          : undefined;
      if (!cleanTitle || !cleanMessage) {
        return { ok: false, error: 'Headline and message are required.' };
      }
      if (
        containsRestrictedEmoji([
          cleanTitle,
          cleanMessage,
          cleanPollQuestion,
          cleanPollOptions,
          cleanHighlights,
          cleanCta,
        ])
      ) {
        notifyRestrictedEmoji();
        return { ok: false, error: RESTRICTED_EMOJI_ERROR };
      }

      const senderUser =
        (payload.senderUserId && users.find((u) => u.id === payload.senderUserId)) || actor;
      const senderHasOfficialBadge = isOfficialAlertSenderEligible(senderUser);

      if (!senderHasOfficialBadge) {
        return {
          ok: false,
          error:
            'Official alerts can only be sent from an account with our special Tashaan Official badge (regular blue-tick verified IDs cannot send official alerts).',
        };
      }

      try {
        const previewRecipients = isPreviewMode
          ? users.filter((u) => u.id !== senderUser.id).map((u) => u.id)
          : undefined;

        const res = await fetch('/api/official-alerts/broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            actorUserId: actor.id,
            actorEmail: authenticatedEmailRef.current || actor.email || undefined,
            senderUserId: senderUser.id,
            senderHandle: senderUser.handle,
            senderName: senderUser.display_name,
            senderAvatar:
              senderUser.avatar_url && !senderUser.avatar_url.startsWith('data:')
                ? senderUser.avatar_url.slice(0, 400)
                : '',
            category: payload.category,
            title: cleanTitle,
            message: cleanMessage,
            ...(cleanBanner ? { bannerUrl: cleanBanner } : {}),
            ...(cleanHighlights.length > 0 ? { highlights: cleanHighlights } : {}),
            ...(cleanPollQuestion && cleanPollOptions.length >= 2
              ? { pollQuestion: cleanPollQuestion, pollOptions: cleanPollOptions }
              : {}),
            actionTab: payload.actionTab,
            ctaLabel: cleanCta,
            sendPush: payload.sendPush !== false,
            senderHasOfficialBadge,
            ...(previewRecipients ? { previewRecipientIds: previewRecipients } : {}),
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          alert?: OfficialAlertRecord;
          recipientCount?: number;
          pushSentCount?: number;
          error?: string;
        };

        if (!res.ok || !data.ok) {
          return {
            ok: false,
            error: data.error || `Failed to send official alert (${res.status}).`,
          };
        }

        if (isPreviewMode) {
          const nowIso = data.alert?.createdAt || new Date().toISOString();
          const alertId = data.alert?.id || `alert_${Date.now()}`;
          const previewText = `${cleanTitle}: ${cleanMessage}`.slice(0, 140);
          const fullText = `${cleanTitle}\n\n${cleanMessage}`;
          const officialAlertMeta = {
            alertId,
            category: payload.category,
            title: cleanTitle,
            ...(cleanBanner ? { bannerUrl: cleanBanner } : {}),
            ...(cleanHighlights.length > 0 ? { highlights: cleanHighlights } : {}),
            ...(cleanPollQuestion && cleanPollOptions.length >= 2
              ? { pollQuestion: cleanPollQuestion, pollOptions: cleanPollOptions }
              : {}),
            ...(payload.actionTab ? { actionTab: payload.actionTab } : {}),
            ...(cleanCta ? { ctaLabel: cleanCta } : {}),
            sentAt: nowIso,
          };

          const targetIds = users.filter((u) => u.id !== senderUser.id).map((u) => u.id);
          const nextChatMap = new Map<string, Chat>();
          const newMsgByChat: Record<string, Message> = {};
          const newNotifs: NotificationItem[] = [];

          for (const recipientId of targetIds) {
            const existing = chatsRef.current.find(
              (c) =>
                !c.is_group &&
                c.participants.length === 2 &&
                c.participants.includes(senderUser.id) &&
                c.participants.includes(recipientId) &&
                c.nicknames?.[OFFICIAL_UPDATES_THREAD_KEY] === '1'
            );
            const chatId =
              existing?.id || `chat_official_${senderUser.id}_${recipientId}`;
            const updatedChat: Chat = existing
              ? {
                  ...existing,
                  admins: Array.from(new Set([...(existing.admins || []), senderUser.id])),
                  nicknames: {
                    ...(existing.nicknames || {}),
                    [OFFICIAL_CHAT_KEY]: GUPSHUP_CHAT_VALUE,
                    [BROADCAST_CHAT_KEY]: '1',
                    [OFFICIAL_UPDATES_THREAD_KEY]: '1',
                  },
                  deleted_by: (existing.deleted_by || []).filter((id) => id !== recipientId),
                  unread_counts: {
                    ...(existing.unread_counts || {}),
                    [recipientId]: (existing.unread_counts?.[recipientId] || 0) + 1,
                  },
                  last_message_text: previewText,
                  last_message_type: 'text',
                  last_message_sender_id: senderUser.id,
                  last_message_at: nowIso,
                  updated_at: nowIso,
                }
              : {
                  id: chatId,
                  is_group: false,
                  restrict_group_info: false,
                  participants: [senderUser.id, recipientId],
                  admins: [senderUser.id],
                  nicknames: {
                    [OFFICIAL_CHAT_KEY]: GUPSHUP_CHAT_VALUE,
                    [BROADCAST_CHAT_KEY]: '1',
                    [OFFICIAL_UPDATES_THREAD_KEY]: '1',
                  },
                  theme_id: 'live-nebula',
                  pinned_by: [],
                  locked_by: [],
                  deleted_by: [],
                  unread_counts: { [recipientId]: 1 },
                  last_message_text: previewText,
                  last_message_type: 'text',
                  last_message_sender_id: senderUser.id,
                  last_message_at: nowIso,
                  created_at: nowIso,
                  updated_at: nowIso,
                };
            nextChatMap.set(chatId, updatedChat);

            newMsgByChat[chatId] = {
              id: `msg_official_${alertId}_${recipientId}`,
              chat_id: chatId,
              sender_id: senderUser.id,
              text: fullText,
              type: 'text',
              media_meta: { officialAlert: officialAlertMeta },
              reactions: {},
              is_hidden: false,
              revealed_by: [],
              is_view_once: false,
              viewed_by: [],
              is_edited: false,
              is_deleted: false,
              is_read: false,
              seen_by: [],
              is_delivered: true,
              created_at: nowIso,
              updated_at: nowIso,
            };

            if (recipientId === actor.id) {
              newNotifs.push({
                id: `notif_official_${alertId}_${recipientId}`,
                recipient_id: recipientId,
                actor_id: senderUser.id,
                type: 'official_alert',
                entity_id: chatId,
                message: encodeOfficialAlertNotification({
                  alertId,
                  category: payload.category,
                  title: cleanTitle,
                  body: cleanMessage.slice(0, 260),
                  chatId,
                  actionTab: payload.actionTab,
                  ctaLabel: cleanCta,
                }),
                is_read: false,
                created_at: nowIso,
              });
            }
          }

          setChats((prev) => {
            const untouched = prev.filter((c) => !nextChatMap.has(c.id));
            return [...Array.from(nextChatMap.values()), ...untouched].sort(
              (a, b) =>
                new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime()
            );
          });
          setMessagesByChat((prev) => {
            const copy = { ...prev };
            for (const [cid, msg] of Object.entries(newMsgByChat)) {
              copy[cid] = [...(copy[cid] || []), msg];
            }
            return copy;
          });
          if (newNotifs.length > 0) {
            setNotifications((prev) => [...newNotifs, ...prev]);
          }
        } else {
          try {
            await refreshWorkspaceData();
          } catch (refreshErr) {
            console.warn('Official alert delivered, workspace refresh failed:', refreshErr);
          }
        }

        return {
          ok: true,
          recipientCount: data.recipientCount ?? 0,
          pushSentCount: data.pushSentCount ?? 0,
          alert: data.alert,
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to send official alert.',
        };
      }
    },
    [isPreviewMode, refreshWorkspaceData, users]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      isPreviewMode,
      previewOnboarding,
      setPreviewOnboarding,
      resetPreviewData,
      currentUser,
      authUserId,
      loadingProfile,
      profileServerSynced,
      profileSyncError,
      users,
      usersById,
      chats,
      activeChatId,
      setActiveChatId,
      activeTab,
      setActiveTab,
      chatFilter,
      setChatFilter,
      messagesByChat,
      hasMoreMessagesByChat,
      loadChatMessages,
      messageRequests,
      notifications,
      sparks,
      sparkCommentsBySpark,
      blinks,
      hasMoreBlinks,
      loadingMoreBlinks,
      loadMoreBlinks,
      loadAuthorBlinks,
      blinkCommentsByBlink,
      follows,
      followRequests,
      blockedUsers,
      onlineUserIds,
      isUserOnline,
      markCurrentUserOffline,
      typingByChat,
      sendTyping,
      soundEnabled,
      setSoundEnabled,
      sidebarCollapsed,
      setSidebarCollapsed,
      showChatDetails,
      setShowChatDetails,
      isOnlineNetwork,
      pendingOutboxCount,
      isSyncingOutbox,
      getOfflineCacheStats,
      clearOfflineCache,
      vaultUnlocked,
      setVaultUnlocked,
      pendingDeleteChat,
      undoDeleteChat,
      lastStreakCelebration,
      clearStreakCelebration,
      syncClerkUser,
      completeOnboarding,
      updateCurrentUser,
      checkUsernameAvailable,
      openOrCreateDirectChat,
      createGroupChat,
      updateChatSettings,
      togglePinChat,
      toggleLockChat,
      deleteChatWithUndo,
      markChatRead,
      sendMessage,
      editMessage,
      deleteMessage,
      toggleReaction,
      revealHiddenMessage,
      markViewOnceViewed,
      votePoll,
      voteOfficialAlertPoll,
      respondToChatEvent,
      updateGameMove,
      startInChatGame,
      forwardMessage,
      respondMessageRequest,
      followUser,
      unfollowUser,
      removeFollower,
      respondFollowRequest,
      toggleBlockUser,
      toggleMuteUser,
      toggleRestrictUser,
      toggleFavoriteUser,
      updateHiddenWords,
      setBreakReminderMinutes,
      createSpark,
      updateSparkControls,
      deleteSpark,
      togglePinSpark,
      toggleArchiveSpark,
      toggleHideFeedLikeCounts,
      saveSparkDraft,
      deleteSparkDraft,
      scheduleSpark,
      cancelScheduledSpark,
      publishScheduledSparkNow,
      loadArchivedBlinks,
      respondSparkCollab,
      repostSpark,
      toggleSparkLike,
      voteSparkPoll,
      loadSparkComments,
      addSparkComment,
      approveRestrictedComment,
      deleteSparkComment,
      toggleSparkCommentLike,
      togglePinSparkComment,
      createBlink,
      deleteBlink,
      markBlinkViewed,
      toggleBlinkLike,
      interactWithBlinkSticker,
      loadBlinkComments,
      addBlinkComment,
      toggleCloseFriend,
      saveBlinkToHighlight,
      removeHighlightItem,
      deleteHighlight,
      starredMessages,
      isMessageStarred,
      toggleStarMessage,
      pendingJumpMessage,
      jumpToChatMessage,
      clearPendingJumpMessage,
      savedSparkIds,
      savedCollections,
      toggleSaveSpark,
      createSparkCollection,
      deleteSparkCollection,
      toggleSparkInCollection,
      jamPlaylists,
      createJamPlaylist,
      renameJamPlaylist,
      updateJamPlaylistMeta,
      deleteJamPlaylist,
      duplicateJamPlaylist,
      addTrackToJamPlaylist,
      removeTrackFromJamPlaylist,
      reorderTrackInJamPlaylist,
      toggleTrackInJamPlaylist,
      markJamPlaylistPlayed,
      saveExternalJamPlaylist,
      publishNote,
      clearNote,
      toggleNoteLike,
      markAllNotificationsRead,
      setVaultPin,
      updateVaultSettings,
      unlockAllChats,
      toggleUserVerified,
      setUserVerificationTier,
      setUserRestrictedEmojis,
      setUserCandleEmojiRestricted,
      toggleChatOfficialChannel,
      toggleChatBroadcastMode,
      setChatDisappearingTimer,
      sendAnonymousQuestion,
      markAmaQuestionAnswered,
      deleteAmaQuestion,
      submitChatAmaQuestion,
      markChatAmaQuestionAnswered,
      userRewards,
      lastRewardBanner,
      clearLastRewardBanner,
      recordGameMatchOutcome,
      equipAvatarFrame,
      equipRewardBadge,
      equipProfileTitle,
      equipProfileAura,
      claimDailyReward,
      useStreakShield,
      claimReferralInvite,
      updatePushPreferences,
      generateOrUpdateGroupInvite,
      lookupGroupInvite,
      requestOrJoinGroupByInvite,
      fetchGroupJoinRequests,
      resolveGroupJoinRequest,
      sendOfficialAlertBroadcast,
      pushLocalNotification,
      refreshWorkspaceData,
    }),
    [
      isPreviewMode,
      previewOnboarding,
      setPreviewOnboarding,
      resetPreviewData,
      currentUser,
      authUserId,
      loadingProfile,
      profileServerSynced,
      profileSyncError,
      users,
      usersById,
      chats,
      activeChatId,
      setActiveChatId,
      activeTab,
      setActiveTab,
      chatFilter,
      setChatFilter,
      messagesByChat,
      hasMoreMessagesByChat,
      loadChatMessages,
      messageRequests,
      notifications,
      sparks,
      sparkCommentsBySpark,
      blinks,
      hasMoreBlinks,
      loadingMoreBlinks,
      loadMoreBlinks,
      loadAuthorBlinks,
      blinkCommentsByBlink,
      follows,
      followRequests,
      blockedUsers,
      onlineUserIds,
      isUserOnline,
      markCurrentUserOffline,
      typingByChat,
      sendTyping,
      soundEnabled,
      setSoundEnabled,
      sidebarCollapsed,
      setSidebarCollapsed,
      showChatDetails,
      setShowChatDetails,
      isOnlineNetwork,
      pendingOutboxCount,
      isSyncingOutbox,
      getOfflineCacheStats,
      clearOfflineCache,
      vaultUnlocked,
      setVaultUnlocked,
      pendingDeleteChat,
      undoDeleteChat,
      lastStreakCelebration,
      clearStreakCelebration,
      syncClerkUser,
      completeOnboarding,
      updateCurrentUser,
      checkUsernameAvailable,
      openOrCreateDirectChat,
      createGroupChat,
      updateChatSettings,
      togglePinChat,
      toggleLockChat,
      deleteChatWithUndo,
      markChatRead,
      sendMessage,
      editMessage,
      deleteMessage,
      toggleReaction,
      revealHiddenMessage,
      markViewOnceViewed,
      votePoll,
      voteOfficialAlertPoll,
      respondToChatEvent,
      updateGameMove,
      startInChatGame,
      forwardMessage,
      respondMessageRequest,
      followUser,
      unfollowUser,
      removeFollower,
      respondFollowRequest,
      toggleBlockUser,
      toggleMuteUser,
      toggleRestrictUser,
      toggleFavoriteUser,
      updateHiddenWords,
      setBreakReminderMinutes,
      createSpark,
      updateSparkControls,
      deleteSpark,
      togglePinSpark,
      toggleArchiveSpark,
      toggleHideFeedLikeCounts,
      saveSparkDraft,
      deleteSparkDraft,
      scheduleSpark,
      cancelScheduledSpark,
      publishScheduledSparkNow,
      loadArchivedBlinks,
      respondSparkCollab,
      repostSpark,
      toggleSparkLike,
      voteSparkPoll,
      loadSparkComments,
      addSparkComment,
      approveRestrictedComment,
      deleteSparkComment,
      toggleSparkCommentLike,
      togglePinSparkComment,
      createBlink,
      deleteBlink,
      markBlinkViewed,
      toggleBlinkLike,
      interactWithBlinkSticker,
      loadBlinkComments,
      addBlinkComment,
      toggleCloseFriend,
      saveBlinkToHighlight,
      removeHighlightItem,
      deleteHighlight,
      starredMessages,
      isMessageStarred,
      toggleStarMessage,
      pendingJumpMessage,
      jumpToChatMessage,
      clearPendingJumpMessage,
      savedSparkIds,
      savedCollections,
      toggleSaveSpark,
      createSparkCollection,
      deleteSparkCollection,
      toggleSparkInCollection,
      jamPlaylists,
      createJamPlaylist,
      renameJamPlaylist,
      updateJamPlaylistMeta,
      deleteJamPlaylist,
      duplicateJamPlaylist,
      addTrackToJamPlaylist,
      removeTrackFromJamPlaylist,
      reorderTrackInJamPlaylist,
      toggleTrackInJamPlaylist,
      markJamPlaylistPlayed,
      saveExternalJamPlaylist,
      publishNote,
      clearNote,
      toggleNoteLike,
      markAllNotificationsRead,
      setVaultPin,
      updateVaultSettings,
      unlockAllChats,
      toggleUserVerified,
      setUserVerificationTier,
      setUserRestrictedEmojis,
      setUserCandleEmojiRestricted,
      toggleChatOfficialChannel,
      toggleChatBroadcastMode,
      setChatDisappearingTimer,
      sendAnonymousQuestion,
      markAmaQuestionAnswered,
      deleteAmaQuestion,
      submitChatAmaQuestion,
      markChatAmaQuestionAnswered,
      userRewards,
      lastRewardBanner,
      clearLastRewardBanner,
      recordGameMatchOutcome,
      equipAvatarFrame,
      equipRewardBadge,
      equipProfileTitle,
      equipProfileAura,
      claimDailyReward,
      useStreakShield,
      claimReferralInvite,
      updatePushPreferences,
      generateOrUpdateGroupInvite,
      lookupGroupInvite,
      requestOrJoinGroupByInvite,
      fetchGroupJoinRequests,
      resolveGroupJoinRequest,
      sendOfficialAlertBroadcast,
      pushLocalNotification,
      refreshWorkspaceData,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
