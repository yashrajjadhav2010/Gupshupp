import type { CustomAvatarConfig } from './avatar';
export type { CustomAvatarConfig } from './avatar';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string;
  previewUrl: string;
  durationMs: number;
  genre: string;
  externalUrl: string;
}

export interface MusicJamTrack {
  id: string;
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  addedById: string;
  addedAt: string;
}

export type JamLoopMode = 'off' | 'queue' | 'track';

export type JamPlaylistThemeId =
  | 'violet'
  | 'sunset'
  | 'emerald'
  | 'ocean'
  | 'gold'
  | 'midnight';

export interface MusicJamSession {
  active: boolean;
  hostId: string;
  currentTrack: MusicJamTrack | null;
  queue: MusicJamTrack[];
  isPlaying: boolean;
  positionSec: number;
  updatedAt: string;
  listeners: string[];
  loopMode?: JamLoopMode;
  rev?: number;
  lastActionBy?: string;
  lastActionText?: string;
}

export interface JamPlaylistTrack {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  durationSec?: number;
  addedAt: string;
}

export interface JamPlaylist {
  id: string;
  name: string;
  description?: string;
  themeId?: JamPlaylistThemeId;
  pinned?: boolean;
  playCount?: number;
  lastPlayedAt?: string;
  tracks: JamPlaylistTrack[];
  createdAt: string;
  updatedAt: string;
}

export interface JamPlaylistShareMeta {
  id: string;
  name: string;
  description?: string;
  themeId?: JamPlaylistThemeId;
  hostId: string;
  hostName: string;
  tracks: JamPlaylistTrack[];
}

export interface UserNote {
  id: string;
  text: string;
  themeId: string;
  musicTrack?: MusicTrack | null;
  likes?: string[];
  createdAt: string;
  expiresAt: string;
}

export interface BlinkHighlightItem {
  id: string;
  media_type: 'image' | 'text';
  image_url?: string | null;
  text_content?: string | null;
  gradient_style?: string;
  font_style?: 'sans' | 'serif' | 'mono' | 'bold';
  mood_tag?: string;
  music_track?: MusicTrack | null;
  youtube_clip?: BlinkYouTubeClip | null;
  created_at: string;
}

export interface BlinkHighlight {
  id: string;
  title: string;
  coverUrl?: string | null;
  coverGradient?: string;
  items: BlinkHighlightItem[];
  createdAt: string;
}

export interface StarredMessageEntry {
  messageId: string;
  chatId: string;
  senderId: string;
  text: string;
  type: MessageType;
  mediaUrl?: string | null;
  musicTitle?: string | null;
  createdAt: string;
  starredAt: string;
}

export interface SparkCollection {
  id: string;
  name: string;
  sparkIds: string[];
  createdAt: string;
}

export type SparkCommentPolicy = 'everyone' | 'followers' | 'off';
export type SparkAudience = 'everyone' | 'close_friends';

export interface SparkPhotoTag {
  userId: string;
  handle: string;
  displayName: string;
  x: number;
  y: number;
}

export interface SparkCarouselSlide {
  imageUrl: string;
  tags?: SparkPhotoTag[];
  alt?: string;
}

export interface SparkDraft {
  id: string;
  postKind: 'photo' | 'text' | 'poll' | 'thread';
  slides?: SparkCarouselSlide[];
  textContent?: string;
  threadItems?: { id: string; text: string; imageUrl?: string | null }[];
  pollQuestion?: string;
  pollOptions?: string[];
  allowMultiple?: boolean;
  themeId?: string;
  caption?: string;
  location?: string;
  musicTrack?: MusicTrack | null;
  collabUserId?: string | null;
  commentPolicy?: SparkCommentPolicy;
  hideLikeCount?: boolean;
  audience?: SparkAudience;
  updatedAt: string;
}

export interface ScheduledSpark {
  id: string;
  imageUrl: string;
  caption: string;
  location?: string;
  musicTrack?: MusicTrack | null;
  scheduledFor: string;
  previewKind: 'photo' | 'carousel' | 'text' | 'poll' | 'thread';
  previewTitle: string;
  createdAt: string;
}

export interface VaultSettings {
  hideLockedChats: boolean;
  autoLockMinutes: 0 | 1 | 5 | 15 | -1; // -1 = never
  maskNotifications: boolean;
  biometricsEnabled: boolean;
  biometricCredentialId?: string;
  closeFriendsIds?: string[];
  favoriteUserIds?: string[];
  hiddenWords?: string[];
  breakReminderMinutes?: 0 | 10 | 20 | 30 | 60;
  blinkHighlights?: BlinkHighlight[];
  starredMessages?: StarredMessageEntry[];
  savedSparkIds?: string[];
  savedCollections?: SparkCollection[];
  jamPlaylists?: JamPlaylist[];
  amaEnabled?: boolean;
  amaPrompt?: string;
  mutedUserIds?: string[];
  restrictedUserIds?: string[];
  pinnedSparkIds?: string[];
  archivedSparkIds?: string[];
  hideFeedLikeCounts?: boolean;
  sparkDrafts?: SparkDraft[];
  scheduledSparks?: ScheduledSpark[];
  pushEnabled?: boolean;
  pushMessages?: boolean;
  pushCalls?: boolean;
  pushGamesAndStreaks?: boolean;
  pushSocial?: boolean;
  pushSubscriptions?: unknown[];
  watchPartyAlerts?: boolean;
  hostedWatchParty?: HostedWatchPartyRecord | null;
  rewards?: UserRewardsData;
  customAvatar?: CustomAvatarConfig;
  birthday?: BirthdaySettings;
  recap2026?: Recap2026Payload;
}

export type Recap2026ThemeId =
  | 'midnight_gold'
  | 'crimson_velvet'
  | 'aurora_mint'
  | 'editorial_ink'
  | 'violet_prism';

export type Recap2026ChapterId =
  | 'frame'
  | 'wins'
  | 'growth'
  | 'people'
  | 'adventures'
  | 'creative'
  | 'moments'
  | 'hidden_wins'
  | 'digital'
  | 'next_chapter';

export type Recap2026PersonalityId =
  | 'creator'
  | 'explorer'
  | 'connector'
  | 'dream_builder'
  | 'achiever'
  | 'curious_mind'
  | 'story_collector';

export type Recap2026SoundMood = 'midnight_violet' | 'aurora_chime' | 'silent';

export type Recap2026MomentCategory =
  | 'Milestone'
  | 'Travel'
  | 'Friendship'
  | 'Achievement'
  | 'Memory'
  | 'Lesson';

export interface Recap2026Moment {
  id: string;
  title: string;
  month?: string;
  category: Recap2026MomentCategory;
  story: string;
  photoUrl?: string;
}

export interface Recap2026Shoutout {
  id: string;
  userId?: string;
  name: string;
  handle?: string;
  avatarUrl?: string;
  note: string;
}

export interface Recap2026Favorites {
  song?: string;
  movieOrShow?: string;
  bookOrHobby?: string;
  foodOrSpot?: string;
}

export interface Recap2026WinsData {
  certifications?: string[];
  projectsBuilt?: string[];
  competitionsWon?: string[];
  milestones?: string[];
  skillsAcquired?: string[];
  projectLink?: string;
}

export interface Recap2026GrowthData {
  thingsLearned?: string[];
  skillsDeveloped?: string[];
  booksCompleted?: string[];
  creativeAbilities?: string[];
  experimentsCompleted?: string[];
}

export interface Recap2026PeopleMeta {
  sharedMemories?: string;
  celebrations?: string;
}

export interface Recap2026AdventuresData {
  eventsAttended?: string[];
  trips?: string[];
  firstTimes?: string[];
}

export interface Recap2026CreativeData {
  photography?: string;
  art?: string;
  contentCreation?: string;
  codingProjects?: string;
  websitesBuilt?: string;
  musicAndWriting?: string;
  projectUrl?: string;
}

export interface Recap2026UnforgettableData {
  favoriteDay?: string;
  proudestMoment?: string;
  funniestMemory?: string;
  favoritePhotoUrl?: string;
  favoritePhotoCaption?: string;
  mostMemorableExperience?: string;
}

export interface Recap2026HiddenWinsData {
  smallAchievements?: string[];
  difficultGoalsCompleted?: string[];
  challengesOvercome?: string[];
}

export interface Recap2026NextChapterData {
  goals2027?: string[];
  dreamsAndAmbitions?: string;
  thingsToLearn?: string[];
  experiencesToExplore?: string[];
  closingMessage?: string;
}

export interface Recap2026AppStatsSnapshot {
  sparksCount: number;
  sparkLikes: number;
  blinksCount: number;
  messagesCount: number;
  activeChatsCount: number;
  groupsCount?: number;
  friendsCount?: number;
  jamPlaylistsCount?: number;
  badgesUnlockedCount?: number;
  savedMemoriesCount?: number;
  bestStreak: number;
  gamesPlayed: number;
  gamesWon: number;
  xp: number;
  followersCount: number;
  topBuddyName?: string;
  topBuddyHandle?: string;
  topBuddyAvatar?: string;
  topReaction?: string;
  historicalNote?: string;
}

export interface Recap2026Payload {
  id: string;
  year: 2026;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  themeId: Recap2026ThemeId;
  headline: string;
  eraTagline: string;
  wordOfYear: string;
  moodEmoji?: string;
  frameHighlights?: string[];
  moments: Recap2026Moment[];
  places: string[];
  favorites: Recap2026Favorites;
  biggestWin: string;
  lessonLearned: string;
  nextYearGoal: string;
  shoutouts: Recap2026Shoutout[];
  wins?: Recap2026WinsData;
  growth?: Recap2026GrowthData;
  peopleMeta?: Recap2026PeopleMeta;
  adventures?: Recap2026AdventuresData;
  creative?: Recap2026CreativeData;
  unforgettable?: Recap2026UnforgettableData;
  includeHiddenWins?: boolean;
  hiddenWins?: Recap2026HiddenWinsData;
  nextChapter?: Recap2026NextChapterData;
  personalityOverrideId?: Recap2026PersonalityId;
  soundMood?: Recap2026SoundMood;
  includeAppStats: boolean;
  appStats?: Recap2026AppStatsSnapshot;
  hiddenChapterIds?: Recap2026ChapterId[];
  allowStatComparison?: boolean;
  includeBranding?: boolean;
  sharedChapterId?: Recap2026ChapterId;
  updatedAt: string;
}

export interface Recap2026GroupCardMeta {
  id: string;
  year: 2026;
  chatId: string;
  groupName: string;
  memberCount: number;
  creatorId: string;
  creatorName: string;
  themeId: Recap2026ThemeId;
  title: string;
  summaryLine: string;
  highlights: string[];
  sharedMemories: string;
  includeStreak?: boolean;
  groupStreakCount?: number;
  includeMemberCount?: boolean;
  createdAt: string;
}

export type BirthdayVisibility = 'friends' | 'close_friends' | 'private';

export interface BirthdaySettings {
  date: string; // YYYY-MM-DD
  visibility: BirthdayVisibility;
  showYear?: boolean;
  updatedAt?: string;
}

export interface BirthdayWishCardMeta {
  recipientId: string;
  recipientName: string;
  senderId: string;
  senderName: string;
  wishText: string;
  zodiacEmoji?: string;
  zodiacName?: string;
  turningAge?: number | null;
  themeAccent?: 'gold' | 'violet' | 'rose';
}

export type AvatarFrameId =
  | 'none'
  | 'frame-emerald-spark'
  | 'frame-arcade-prism'
  | 'frame-inferno-flame'
  | 'frame-diamond-crown';

export type RewardBadgeId =
  | 'first_win'
  | 'hot_streak_3'
  | 'arcade_regular'
  | 'all_rounder'
  | 'trivia_ace'
  | 'ludo_dasher'
  | 'flame_keeper_7'
  | 'century_flame_30';

export interface UserRewardsData {
  xp: number;
  wins: number;
  losses: number;
  draws: number;
  gamesPlayed: number;
  currentWinStreak: number;
  bestWinStreak: number;
  streakShields: number;
  bestChatStreak: number;
  gamesPlayedByType: Partial<Record<GameType, number>>;
  gameWinsByType: Partial<Record<GameType, number>>;
  unlockedBadges: RewardBadgeId[];
  unlockedFrames: AvatarFrameId[];
  unlockedThemes: string[];
  equippedFrame: AvatarFrameId;
  equippedBadge?: RewardBadgeId | null;
  rewardedMatchKeys?: string[];
  rewardedStreakMilestones?: string[];
  lastUpdatedAt?: string;
}

export interface UserProfile {
  id: string;
  handle: string;
  display_name: string;
  email?: string;
  avatar_url: string;
  bio: string;
  vibe: string;
  interests: string[];
  links: string[];
  badges: string[];
  is_verified: boolean;
  is_private: boolean;
  is_admin: boolean;
  onboarding_completed: boolean;
  is_online: boolean;
  last_seen: string;
  profile_song?: MusicTrack | null;
  active_note?: UserNote | null;
  vault_pin_hash?: string | null;
  vault_settings: VaultSettings;
  created_at: string;
  updated_at: string;
}

export interface ChatStreakData {
  count: number;
  bestCount: number;
  lastCompletedDate: string | null;
  dailySenders: Record<string, string>;
  startedAt?: string | null;
  shieldedDays?: string[];
  shieldsUsed?: number;
}

export interface Chat {
  id: string;
  is_group: boolean;
  group_name?: string | null;
  group_description?: string | null;
  group_avatar?: string | null;
  restrict_group_info: boolean;
  participants: string[];
  admins: string[];
  nicknames: Record<string, string>;
  streak?: ChatStreakData;
  theme_id: string;
  pinned_by: string[];
  locked_by: string[];
  deleted_by: string[];
  unread_counts: Record<string, number>;
  pinned_message_id?: string | null;
  last_message_text?: string | null;
  last_message_type?: string | null;
  last_message_sender_id?: string | null;
  last_message_at: string;
  created_at: string;
  updated_at: string;
}

export type MessageType =
  | 'text'
  | 'image'
  | 'gif'
  | 'sticker'
  | 'voice'
  | 'poll'
  | 'doodle'
  | 'music'
  | 'game'
  | 'spark_share'
  | 'blink_share'
  | 'note_reply'
  | 'story_reply';

export interface PollOption {
  id: string;
  text: string;
  votes: string[];
}

export interface PollData {
  question: string;
  options: PollOption[];
  allowMultiple: boolean;
}

export type EventRsvpStatus = 'going' | 'maybe' | 'declined';

export type EventAccentId = 'violet' | 'sunset' | 'emerald' | 'sky';

export interface ChatEventData {
  id: string;
  title: string;
  startsAt: string;
  location?: string;
  description?: string;
  emoji?: string;
  accentId?: EventAccentId;
  rsvps: Record<string, EventRsvpStatus>;
}

export interface MusicJamInviteMeta {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  hostId?: string;
  hostName?: string;
}

export interface WatchPartyInviteMeta {
  code: string;
  roomName: string;
  visibility: WatchPartyVisibility;
  hasPassword?: boolean;
  hostId: string;
  hostName: string;
  videoId?: string;
  videoTitle?: string;
  videoThumbnail?: string;
}

export interface ChatAmaQuestion {
  id: string;
  text: string;
  createdAt: string;
  answeredBlinkId?: string;
}

export interface ChatAmaBoxData {
  id: string;
  prompt: string;
  hostId: string;
  hostName: string;
  questions: ChatAmaQuestion[];
  createdAt: string;
}

export type GameType =
  | 'xo'
  | 'connect4'
  | 'ludo'
  | 'rps'
  | 'memory'
  | 'dots'
  | 'trivia';

export type GameVariant = 'classic' | 'infinite' | 'bo3' | 'bo5';

export interface GameData {
  gameType: GameType;
  status: 'waiting' | 'active' | 'finished';
  players: string[];
  turnUserId: string;
  winnerId?: string | 'draw' | null;
  board: any;
  rpsChoices?: Record<string, 'rock' | 'paper' | 'scissors' | null>;
  scores?: Record<string, number>;
  seriesWins?: Record<string, number>;
  matchNumber?: number;
  variant?: GameVariant;
  vsBot?: boolean;
  botDifficulty?: 'casual' | 'pro';
  winningCells?: string[];
  moveCount?: number;
  lastMoveSummary?: string;
}

export interface ReplyPreview {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  type: MessageType;
}

export interface Message {
  id: string;
  chat_id: string;
  sender_id: string;
  text: string;
  type: MessageType;
  media_url?: string | null;
  media_meta?: Record<string, any> | null;
  music_track?: MusicTrack | null;
  poll_data?: PollData | null;
  game_data?: GameData | null;
  reply_to_id?: string | null;
  reply_to_preview?: ReplyPreview | null;
  reactions: Record<string, string[]>;
  is_hidden: boolean;
  hidden_emoji?: string;
  revealed_by: string[];
  is_view_once: boolean;
  viewed_by: string[];
  is_edited: boolean;
  is_deleted: boolean;
  is_read: boolean;
  read_at?: string | null;
  seen_by: string[];
  scheduled_for?: string | null;
  is_delivered: boolean;
  created_at: string;
  updated_at: string;
}

export interface MessageRequest {
  id: string;
  sender_id: string;
  recipient_id: string;
  chat_id?: string | null;
  initial_message: string;
  status: 'pending' | 'accepted' | 'declined';
  created_at: string;
}

export interface NotificationItem {
  id: string;
  recipient_id: string;
  actor_id: string;
  type:
    | 'follow'
    | 'follow_request'
    | 'follow_accepted'
    | 'spark_like'
    | 'spark_comment'
    | 'blink_like'
    | 'blink_mention'
    | 'message_request'
    | 'official_alert';
  entity_id?: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface SparkPost {
  id: string;
  author_id: string;
  image_url: string;
  caption: string;
  location?: string | null;
  music_track?: MusicTrack | null;
  likes: string[];
  comments_count: number;
  created_at: string;
}

export interface SparkComment {
  id: string;
  spark_id: string;
  author_id: string;
  text: string;
  created_at: string;
}

export interface BlinkMention {
  userId: string;
  handle: string;
  x: number;
  y: number;
  style: 'rainbow' | 'frosted' | 'minimal' | 'solid';
}

export interface BlinkViewer {
  userId: string;
  viewedAt: string;
}

export interface BlinkYouTubeClip {
  videoId: string;
  title: string;
  thumbnailUrl: string;
  channelName: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  userId: string;
  blinkId: string;
  x?: number;
  y?: number;
  widthPct?: number;
}

export interface BlinkStory {
  id: string;
  author_id: string;
  media_type: 'image' | 'text';
  image_url?: string | null;
  text_content?: string | null;
  gradient_style?: string;
  font_style?: 'sans' | 'serif' | 'mono' | 'bold';
  mood_tag?: string;
  mentions: BlinkMention[];
  music_track?: MusicTrack | null;
  youtube_clip?: BlinkYouTubeClip | null;
  likes: string[];
  viewers_data: BlinkViewer[];
  expires_at: string;
  created_at: string;
}

export interface BlinkComment {
  id: string;
  blink_id: string;
  author_id: string;
  text: string;
  created_at: string;
}

export interface FollowRelation {
  id: string;
  follower_id: string;
  following_id: string;
  created_at: string;
}

export interface FollowRequest {
  id: string;
  requester_id: string;
  target_id: string;
  status: 'pending' | 'accepted' | 'declined';
  created_at: string;
}

export interface BlockedUser {
  id: string;
  blocker_id: string;
  blocked_id: string;
  created_at: string;
}

export type ChatThemeCategory = 'All' | 'Punch Board' | 'Live' | 'Classic';

export interface ChatTheme {
  id: string;
  name: string;
  category: Exclude<ChatThemeCategory, 'All'>;
  liveType?:
    | 'aurora'
    | 'nebula'
    | 'matrix'
    | 'sakura'
    | 'synthwave'
    | 'fireflies'
    | 'rain'
    | 'abyss'
    | 'magma'
    | 'chroma'
    | 'constellation'
    | 'snowfall'
    | 'ocean_waves'
    | 'prism_silk'
    | 'meteor_shower'
    | 'lofi_ember'
    | 'holo_circuit'
    | 'autumn_drift';
  bgClass: string;
  accentGradient: string;
  sentBubbleClass: string;
  receivedBubbleClass: string;
  previewSwatch: string;
  unlockRequirementLabel?: string;
}

export interface NoteTheme {
  id: string;
  name: string;
  cardClass: string;
  textClass: string;
  accentClass: string;
}

export type AppTab = 'chats' | 'sparks' | 'watch' | 'explore' | 'profile';
export type ChatFilterTab = 'All' | 'Unread' | 'Streaks' | 'Groups' | 'Pinned';

export type WatchPartyVisibility = 'public' | 'private';
export type WatchPartyRoomStatus = 'active' | 'closed';

export interface WatchPartyParticipant {
  id: string;
  handle: string;
  display_name: string;
  avatar_url: string;
  is_verified?: boolean;
  isHost: boolean;
  online: boolean;
  joinedAt?: string;
  lastSeenAt?: string;
}

export interface WatchPartyVideo {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  setById: string;
  setByName: string;
  setAt: string;
}

export interface WatchPartyPlaybackState {
  isPlaying: boolean;
  positionSec: number;
  updatedAt: string;
  updatedAtMs: number;
  updatedById: string;
  rev: number;
}

export interface WatchPartyChatReplyPreview {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
}

export interface WatchPartyChatMessage {
  id: string;
  senderId: string;
  senderHandle: string;
  senderName: string;
  senderAvatar: string;
  senderVerified?: boolean;
  text: string;
  mentions: string[];
  replyTo?: WatchPartyChatReplyPreview | null;
  reactions: Record<string, string[]>;
  isSystem?: boolean;
  createdAt: string;
}

export interface WatchPartyRoom {
  code: string;
  name: string;
  visibility: WatchPartyVisibility;
  hasPassword: boolean;
  allowParticipantControl: boolean;
  maxParticipants: number;
  hostId: string;
  status: WatchPartyRoomStatus;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  closedAt: string | null;
  currentVideo: WatchPartyVideo | null;
  playback: WatchPartyPlaybackState;
  participants: WatchPartyParticipant[];
  messages: WatchPartyChatMessage[];
}

export interface WatchPartySummary {
  code: string;
  name: string;
  visibility: WatchPartyVisibility;
  hasPassword: boolean;
  allowParticipantControl: boolean;
  maxParticipants: number;
  status: WatchPartyRoomStatus;
  host: {
    id: string;
    handle: string;
    display_name: string;
    avatar_url: string;
    is_verified?: boolean;
  };
  participantCount: number;
  onlineCount: number;
  participants: WatchPartyParticipant[];
  currentVideo: WatchPartyVideo | null;
  isPlaying: boolean;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  canRejoin?: boolean;
}

export interface WatchPartyLookupPreview extends WatchPartySummary {
  alreadyJoined: boolean;
  isFull: boolean;
  isInvited: boolean;
}

export interface WatchPartyLobbyResponse {
  publicRooms: WatchPartySummary[];
  friendsWatching: WatchPartySummary[];
  recentRooms: WatchPartySummary[];
  serverNowMs: number;
}

export interface HostedWatchPartyRecord {
  room: WatchPartyRoom;
  passwordHash: string | null;
  invitedUserIds: string[];
  kickedUserIds: string[];
}

export type CallStatus =
  | 'ringing'
  | 'active'
  | 'ended'
  | 'missed'
  | 'declined'
  | 'cancelled'
  | 'failed';

export type CallDirection = 'incoming' | 'outgoing';

export type CallUiStage =
  | 'idle'
  | 'requesting_mic'
  | 'outgoing_ringing'
  | 'incoming_ringing'
  | 'connecting'
  | 'active'
  | 'reconnecting'
  | 'ended';

export interface CallParticipantInfo {
  id: string;
  handle: string;
  display_name: string;
  avatar_url: string;
  is_verified?: boolean;
  badges?: string[];
}

export interface CallLog {
  id: string;
  caller_id: string;
  callee_id: string;
  chat_id?: string | null;
  status: CallStatus;
  ended_reason?: string | null;
  started_at: string;
  answered_at?: string | null;
  ended_at?: string | null;
  duration_sec: number;
  created_at: string;
}

export interface ActiveCallSession {
  callId: string;
  callerId: string;
  calleeId: string;
  chatId?: string | null;
  direction: CallDirection;
  peer: CallParticipantInfo;
  status: CallStatus;
  stage: CallUiStage;
  connectionMode?: 'p2p' | 'relay';
  startedAt: string;
  answeredAt?: string | null;
  endedReason?: string | null;
}

