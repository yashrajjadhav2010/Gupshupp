import {
  BlinkStory,
  Chat,
  FollowRelation,
  Message,
  Recap2026AppStatsSnapshot,
  Recap2026ChapterId,
  Recap2026GroupCardMeta,
  Recap2026MomentCategory,
  Recap2026Payload,
  Recap2026PersonalityId,
  Recap2026ThemeId,
  SparkPost,
  UserProfile,
  UserRewardsData,
} from '../types';
import { isAvatarReactionKey, isTagReactionKey } from '../services/avatarStickerService';
import { getChatStreakStatus } from '../services/streakService';

export interface Recap2026ThemeConfig {
  id: Recap2026ThemeId;
  name: string;
  subtitle: string;
  stageBgClass: string;
  cardClass: string;
  borderClass: string;
  accentTextClass: string;
  buttonClass: string;
  swatchClass: string;
  isLight?: boolean;
  canvasStops: [string, string, string];
  accentHex: string;
  secondaryHex: string;
  textHex: string;
  mutedHex: string;
}

export const RECAP_2026_THEMES: Record<Recap2026ThemeId, Recap2026ThemeConfig> = {
  violet_prism: {
    id: 'violet_prism',
    name: 'Midnight Violet',
    subtitle: 'Signature Tashaan deep obsidian, electric violet & lavender',
    stageBgClass: 'from-[#06040C] via-[#170A2E] to-[#080512]',
    cardClass: 'bg-gradient-to-br from-[#120824] via-[#0B0616] to-[#1A0D33]',
    borderClass: 'border-violet-400/30',
    accentTextClass: 'text-violet-300',
    buttonClass: 'bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-500 text-white',
    swatchClass: 'from-violet-600 via-purple-500 to-fuchsia-400',
    canvasStops: ['#06040C', '#1D0C3B', '#080512'],
    accentHex: '#D8B4FE',
    secondaryHex: '#7C3AED',
    textHex: '#FFFFFF',
    mutedHex: 'rgba(237, 233, 254, 0.72)',
  },
  midnight_gold: {
    id: 'midnight_gold',
    name: 'Noir & Gold',
    subtitle: 'Champagne warmth on deep obsidian',
    stageBgClass: 'from-[#08070B] via-[#1A130E] to-[#070609]',
    cardClass: 'bg-gradient-to-br from-[#15110A] via-[#0E0C12] to-[#18111E]',
    borderClass: 'border-amber-400/30',
    accentTextClass: 'text-amber-300',
    buttonClass: 'bg-gradient-to-r from-amber-400 to-amber-300 text-zinc-950',
    swatchClass: 'from-amber-400 to-yellow-600',
    canvasStops: ['#08070B', '#1C150E', '#070609'],
    accentHex: '#FCD34D',
    secondaryHex: '#D97706',
    textHex: '#FFFFFF',
    mutedHex: 'rgba(255, 255, 255, 0.72)',
  },
  crimson_velvet: {
    id: 'crimson_velvet',
    name: 'Crimson Velvet',
    subtitle: 'Editorial cinema red & rose ember',
    stageBgClass: 'from-[#14050A] via-[#340C1C] to-[#0B060B]',
    cardClass: 'bg-gradient-to-br from-[#240813] via-[#140810] to-[#190B15]',
    borderClass: 'border-rose-400/30',
    accentTextClass: 'text-rose-300',
    buttonClass: 'bg-gradient-to-r from-rose-500 to-fuchsia-500 text-white',
    swatchClass: 'from-rose-500 to-red-700',
    canvasStops: ['#14050A', '#3D0F22', '#0B060B'],
    accentHex: '#FDA4AF',
    secondaryHex: '#E11D48',
    textHex: '#FFFFFF',
    mutedHex: 'rgba(255, 255, 255, 0.74)',
  },
  aurora_mint: {
    id: 'aurora_mint',
    name: 'Aurora Jade',
    subtitle: 'Crisp emerald light on deep fjord teal',
    stageBgClass: 'from-[#041214] via-[#0A272B] to-[#050B12]',
    cardClass: 'bg-gradient-to-br from-[#061D20] via-[#0A151D] to-[#07131A]',
    borderClass: 'border-emerald-400/30',
    accentTextClass: 'text-emerald-300',
    buttonClass: 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-zinc-950',
    swatchClass: 'from-emerald-400 to-teal-600',
    canvasStops: ['#041214', '#0D3336', '#050B12'],
    accentHex: '#6EE7B7',
    secondaryHex: '#06B6D4',
    textHex: '#FFFFFF',
    mutedHex: 'rgba(255, 255, 255, 0.74)',
  },
  editorial_ink: {
    id: 'editorial_ink',
    name: 'Editorial Print',
    subtitle: 'Warm archival paper & crisp ink',
    stageBgClass: 'from-[#F5F0E7] via-[#ECE4D5] to-[#E5DBC8]',
    cardClass: 'bg-gradient-to-br from-[#F7F2E9] via-[#EFE7D8] to-[#E8DEC9]',
    borderClass: 'border-stone-900/20',
    accentTextClass: 'text-purple-900',
    buttonClass: 'bg-stone-900 text-stone-50',
    swatchClass: 'from-stone-200 to-stone-400',
    isLight: true,
    canvasStops: ['#F5F0E7', '#EBE2D1', '#E2D7C2'],
    accentHex: '#6D28D9',
    secondaryHex: '#1C1917',
    textHex: '#1C1917',
    mutedHex: 'rgba(28, 25, 23, 0.72)',
  },
};

export interface Recap2026ChapterMeta {
  id: Recap2026ChapterId;
  number: string;
  kicker: string;
  title: string;
  shortLabel: string;
  accentHex: string;
  optional?: boolean;
}

export const RECAP_2026_CHAPTERS: Recap2026ChapterMeta[] = [
  {
    id: 'frame',
    number: '01',
    kicker: 'CHAPTER 01',
    title: 'Your Year in One Frame',
    shortLabel: 'Frame',
    accentHex: '#D8B4FE',
  },
  {
    id: 'wins',
    number: '02',
    kicker: 'CHAPTER 02',
    title: 'Your Biggest Wins',
    shortLabel: 'Wins',
    accentHex: '#C084FC',
  },
  {
    id: 'growth',
    number: '03',
    kicker: 'CHAPTER 03',
    title: 'Your Growth Era',
    shortLabel: 'Growth',
    accentHex: '#A78BFA',
  },
  {
    id: 'people',
    number: '04',
    kicker: 'CHAPTER 04',
    title: 'Your People',
    shortLabel: 'People',
    accentHex: '#F0ABFC',
  },
  {
    id: 'adventures',
    number: '05',
    kicker: 'CHAPTER 05',
    title: 'Your Adventures',
    shortLabel: 'Adventures',
    accentHex: '#E879F9',
  },
  {
    id: 'creative',
    number: '06',
    kicker: 'CHAPTER 06',
    title: 'Your Creative Universe',
    shortLabel: 'Creative',
    accentHex: '#C4B5FD',
  },
  {
    id: 'moments',
    number: '07',
    kicker: 'CHAPTER 07',
    title: 'Your Unforgettable Moments',
    shortLabel: 'Moments',
    accentHex: '#F5D0FE',
  },
  {
    id: 'hidden_wins',
    number: '08',
    kicker: 'CHAPTER 08',
    title: 'Your Hidden Wins',
    shortLabel: 'Hidden',
    accentHex: '#DDD6FE',
    optional: true,
  },
  {
    id: 'digital',
    number: '09',
    kicker: 'CHAPTER 09',
    title: 'Your Digital Universe',
    shortLabel: 'Tashaan',
    accentHex: '#A855F7',
  },
  {
    id: 'next_chapter',
    number: '10',
    kicker: 'CHAPTER 10',
    title: 'Your Next Chapter',
    shortLabel: '2027',
    accentHex: '#E9D5FF',
  },
];

export interface Recap2026PersonalityMeta {
  id: Recap2026PersonalityId;
  title: string;
  tagline: string;
  badgeWord: string;
}

export const RECAP_2026_PERSONALITIES: Record<Recap2026PersonalityId, Recap2026PersonalityMeta> = {
  creator: {
    id: 'creator',
    title: 'The Creator',
    tagline: 'You spent 2026 turning ideas into real work people could see and feel.',
    badgeWord: 'MAKER',
  },
  explorer: {
    id: 'explorer',
    title: 'The Explorer',
    tagline: 'You chased new places, fresh experiences, and stories off the beaten path.',
    badgeWord: 'VOYAGER',
  },
  connector: {
    id: 'connector',
    title: 'The Connector',
    tagline: 'Your year orbited around genuine friendships, conversations, and shared moments.',
    badgeWord: 'HEARTBEAT',
  },
  dream_builder: {
    id: 'dream_builder',
    title: 'The Dream Builder',
    tagline: 'Steady craft, intentional growth, and clear vision shaped your 2026.',
    badgeWord: 'ARCHITECT',
  },
  achiever: {
    id: 'achiever',
    title: 'The Achiever',
    tagline: 'You set ambitious bars and turned discipline into tangible milestones.',
    badgeWord: 'PACESETTER',
  },
  curious_mind: {
    id: 'curious_mind',
    title: 'The Curious Mind',
    tagline: 'Books, skills, and late-night experiments kept your world expanding.',
    badgeWord: 'SEEKER',
  },
  story_collector: {
    id: 'story_collector',
    title: 'The Story Collector',
    tagline: 'You noticed the small details and saved moments worth replaying.',
    badgeWord: 'ARCHIVIST',
  },
};

export const RECAP_2026_MOMENT_CATEGORIES: Recap2026MomentCategory[] = [
  'Milestone',
  'Travel',
  'Friendship',
  'Achievement',
  'Memory',
  'Lesson',
];

export const RECAP_2026_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const RECAP_2026_GUIDED_PROMPTS: {
  id: string;
  question: string;
  placeholder: string;
  chapterHint: string;
}[] = [
  {
    id: 'proudest',
    question: 'What are you most proud of this year?',
    placeholder: 'e.g., Cleared my finals, shipped my first app, or stayed consistent...',
    chapterHint: 'Adds to Chapter 02 · Biggest Wins',
  },
  {
    id: 'favoriteDay',
    question: 'What was your favourite day?',
    placeholder: 'e.g., July 18 road trip or celebrating with everyone after results...',
    chapterHint: 'Adds to Chapter 07 · Unforgettable Moments',
  },
  {
    id: 'newSkill',
    question: 'What new skill did you learn?',
    placeholder: 'e.g., UI motion design, React, guitar chords, or public speaking...',
    chapterHint: 'Adds to Chapter 03 · Growth Era',
  },
  {
    id: 'meaningfulProject',
    question: 'Which project means the most to you?',
    placeholder: 'e.g., My portfolio site, photography series, or Tashaan community...',
    chapterHint: 'Adds to Chapter 06 · Creative Universe',
  },
  {
    id: 'biggestAdventure',
    question: 'What was your biggest adventure?',
    placeholder: 'e.g., Solo train trip to Himachal or my first live concert...',
    chapterHint: 'Adds to Chapter 05 · Adventures',
  },
  {
    id: 'rememberForever',
    question: 'What is one thing you want to remember forever?',
    placeholder: 'e.g., Late-night terrace laughs before everyone moved cities...',
    chapterHint: 'Adds to Chapter 07 · Unforgettable Moments',
  },
];

export const RECAP_2026_OPTION_PRESETS = {
  wordsOfYear: [
    'Momentum',
    'Clarity',
    'Breakthrough',
    'Craft',
    'Fearless',
    'Growth',
    'Gratitude',
    'Peace',
  ],
  eraTaglines: [
    '365 days. Countless moments. One story worth remembering.',
    'Built quietly, showed up daily, and made real memories.',
    'New places, new skills, and the people who stayed real.',
    'Turned big ambitions into everyday habits.',
  ],
  frameHighlights: [
    'Graduated / Passed Exams',
    'New Job or Internship',
    'Shipped a Side Project',
    'Travelled Somewhere New',
    'Consistent Fitness',
    'Made Lifelong Memories',
    'Learned a New Skill',
    'Launched Creative Work',
  ],
  biggestWins: [
    'Cleared my major exams & stayed on track',
    'Landed a great job or internship',
    'Built & shipped a real project from scratch',
    'Earned a tough certification',
    'Stayed consistent with health & fitness',
    'Overcame a major personal challenge',
  ],
  projectsBuilt: [
    'Web App',
    'Mobile App',
    'AI Tool',
    'Portfolio Site',
    'Design System',
    'College Capstone',
    'Content Series',
    'Open Source',
  ],
  certifications: [
    'University Degree',
    'Tech / Cloud Cert',
    'Semester Honors',
    'Design / UX Cert',
    'Online Specialization',
    'Competitive Exam',
  ],
  skillsDeveloped: [
    'Full-Stack Dev',
    'UI/UX Design',
    'Video Editing',
    'Public Speaking',
    'Photography',
    'Writing & Storytelling',
    'Fitness & Nutrition',
    'Time Management',
  ],
  thingsLearned: [
    'New Tech Stack',
    'Personal Finance',
    'Cooking',
    'Driving',
    'Music / Instrument',
    'Calm Under Pressure',
  ],
  booksAndHobbies: [
    'Reading & Self-Growth',
    'Gym & Running',
    'Photography',
    'Music & Playlists',
    'Gaming with Friends',
    'Cooking & Cafés',
  ],
  places: [
    'Goa',
    'Manali',
    'Mumbai',
    'Bengaluru',
    'Delhi NCR',
    'Jaipur',
    'Rishikesh',
    'Home City Spots',
  ],
  eventsAttended: [
    'Live Concert',
    'Hackathon',
    'College Fest',
    'Wedding Celebration',
    'Road Trip',
    'Sports Match',
  ],
  firstTimes: [
    'Solo Trip',
    'First Live Concert',
    'Shipped First App',
    'First Internship',
    'Stage Talk',
    'Cooked a Full Meal',
  ],
  creativeOutputs: [
    'Built web or mobile apps',
    'Shot photography & short reels',
    'Designed UI / brand art',
    'Wrote stories, code, or lyrics',
    'Curated playlists & videos',
  ],
  hiddenWins: [
    'Showed up on hard days',
    'Improved sleep & daily routine',
    'Cut out distractions',
    'Protected my peace',
    'Started even when nervous',
    'Kept promises to myself',
  ],
  lessonsLearned: [
    'Consistency beats bursts of motivation every time.',
    'The right circle makes hard chapters feel lighter.',
    'Start before you feel ready — clarity comes from building.',
    'Protect your energy and celebrate small steps.',
  ],
  goals2027: [
    'Ship bigger creative projects',
    'Travel to 3 new places',
    'Level up career & skills',
    'Stay consistent with fitness',
    'Read 12 books',
    'Make more offline memories with friends',
  ],
  learn2027: [
    'AI & System Design',
    'Filmmaking & Motion',
    'New Language',
    'Finance & Investing',
    'Guitar / Music',
    '3D & Interactive Web',
  ],
  quickVibes: [
    'Building & Shipping',
    'Career & Study Wins',
    'Travel & Adventures',
    'Friends & Celebrations',
    'Creative Era',
    'Quiet Growth & Discipline',
  ],
};

export function toggleStringInList(list: string[] | undefined, value: string, max = 10): string[] {
  const cur = list || [];
  const exists = cur.some((x) => x.toLowerCase() === value.toLowerCase());
  if (exists) {
    return cur.filter((x) => x.toLowerCase() !== value.toLowerCase());
  }
  if (cur.length >= max) return cur;
  return [...cur, value];
}

export interface Recap2026AutofillRequest {
  authorName: string;
  vibes: string[];
  selectedWins: string[];
  selectedSkills: string[];
  selectedAdventures: string[];
  selectedCreative: string[];
  selectedGoals2027: string[];
  freeNotes: string;
  appStats?: Recap2026AppStatsSnapshot;
}

export interface Recap2026AutofillPatch {
  headline?: string;
  wordOfYear?: string;
  eraTagline?: string;
  frameHighlights?: string[];
  biggestWin?: string;
  projectsBuilt?: string[];
  skillsDeveloped?: string[];
  places?: string[];
  trips?: string[];
  firstTimes?: string[];
  codingProjects?: string;
  favoriteDay?: string;
  smallAchievements?: string[];
  lessonLearned?: string;
  nextYearGoal?: string;
  goals2027?: string[];
  thingsToLearn2027?: string[];
  closingMessage?: string;
}

export function buildSmartLocalAutofillPatch(
  input: Recap2026AutofillRequest
): Recap2026AutofillPatch {
  const firstName = (input.authorName || 'My').trim().split(/\s+/)[0] || 'My';
  const vibes = input.vibes;
  const note = input.freeNotes.trim();

  let wordOfYear = 'Momentum';
  if (vibes.includes('Travel & Adventures')) wordOfYear = 'Horizon';
  else if (vibes.includes('Creative Era')) wordOfYear = 'Craft';
  else if (vibes.includes('Quiet Growth & Discipline')) wordOfYear = 'Clarity';
  else if (vibes.includes('Career & Study Wins')) wordOfYear = 'Breakthrough';
  else if (vibes.includes('Friends & Celebrations')) wordOfYear = 'Connection';

  const headline =
    vibes.length > 0
      ? `${firstName}’s 2026: ${wordOfYear}`
      : `${firstName}’s 2026`;

  const vibeSummary =
    vibes.length > 0
      ? `Shaped by ${vibes.slice(0, 2).join(' & ').toLowerCase()}`
      : '365 days. Countless moments. One story worth remembering.';

  const frameHighlights = [
    ...input.selectedWins.slice(0, 2),
    ...input.selectedAdventures.slice(0, 1),
    ...input.selectedSkills.slice(0, 1),
  ].slice(0, 4);

  const biggestWin =
    input.selectedWins[0] ||
    (note ? note.split(/[.!?\n]/)[0]?.trim().slice(0, 120) : '') ||
    '';

  return {
    headline,
    wordOfYear,
    eraTagline: vibeSummary,
    frameHighlights,
    biggestWin,
    projectsBuilt: input.selectedCreative.length > 0 ? input.selectedCreative.slice(0, 4) : undefined,
    skillsDeveloped: input.selectedSkills.length > 0 ? input.selectedSkills.slice(0, 6) : undefined,
    trips: input.selectedAdventures.length > 0 ? input.selectedAdventures.slice(0, 4) : undefined,
    codingProjects:
      input.selectedCreative.length > 0 ? input.selectedCreative.join(' · ') : undefined,
    favoriteDay: note && note.length <= 120 ? note : undefined,
    nextYearGoal: input.selectedGoals2027[0] || undefined,
    goals2027: input.selectedGoals2027.length > 0 ? input.selectedGoals2027.slice(0, 5) : undefined,
    closingMessage:
      input.selectedGoals2027.length > 0
        ? `Ready to carry 2026's lessons into ${input.selectedGoals2027[0].toLowerCase()}.`
        : undefined,
  };
}

export const RECAP_2026_PROMPT_TEMPLATES: {
  label: string;
  category: Recap2026MomentCategory;
  title: string;
  hint: string;
}[] = [
  {
    label: 'Big Breakthrough',
    category: 'Milestone',
    title: 'The moment everything clicked',
    hint: 'A career jump, graduation, move, or personal turning point...',
  },
  {
    label: 'Best Trip',
    category: 'Travel',
    title: 'Unforgettable escape',
    hint: 'Where you went, who you were with, and what made it feel timeless...',
  },
  {
    label: 'Core Memory',
    category: 'Memory',
    title: 'A night I never want to forget',
    hint: 'The laughter, music, dinner, or late-night drive that defined your year...',
  },
  {
    label: 'Proud Win',
    category: 'Achievement',
    title: 'Something I worked hard for',
    hint: 'A habit built, exam cleared, project shipped, or fear faced...',
  },
];

export function sanitizeExternalUrl(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function isIn2026(iso?: string | null): boolean {
  if (!iso) return false;
  const t = new Date(iso);
  return !Number.isNaN(t.getTime()) && t.getFullYear() === 2026;
}

export function compute2026AppStats(params: {
  currentUser: UserProfile;
  usersById: Record<string, UserProfile>;
  chats: Chat[];
  messagesByChat: Record<string, Message[]>;
  sparks: SparkPost[];
  blinks: BlinkStory[];
  follows: FollowRelation[];
  userRewards: UserRewardsData;
}): Recap2026AppStatsSnapshot {
  const {
    currentUser,
    usersById,
    chats,
    messagesByChat,
    sparks,
    blinks,
    follows,
    userRewards,
  } = params;

  const mySparks2026 = sparks.filter(
    (s) => s.author_id === currentUser.id && isIn2026(s.created_at)
  );
  const myBlinks2026 = blinks.filter(
    (b) => b.author_id === currentUser.id && isIn2026(b.created_at)
  );
  const sparkLikes = mySparks2026.reduce((sum, s) => sum + (s.likes?.length || 0), 0);

  const followersCount = follows.filter((f) => f.following_id === currentUser.id).length;
  const followingIds = new Set(
    follows.filter((f) => f.follower_id === currentUser.id).map((f) => f.following_id)
  );
  const mutualFriendsCount = follows.filter(
    (f) => f.following_id === currentUser.id && followingIds.has(f.follower_id)
  ).length;

  let bestStreak = userRewards.bestChatStreak || 0;
  let messagesCount = 0;
  let activeChatsCount = 0;
  let groupsCount = 0;
  let dmPeersCount = 0;
  let gamesPlayed = userRewards.gamesPlayed || 0;
  let gamesWon = userRewards.wins || 0;
  let topBuddyId: string | null = null;
  let topBuddyScore = -1;
  const reactionCounts: Record<string, number> = {};

  for (const chat of chats) {
    if (chat.deleted_by?.includes(currentUser.id)) continue;
    const msgs = messagesByChat[chat.id] || [];
    const msgs2026 = msgs.filter((m) => !m.is_deleted && isIn2026(m.created_at));
    if (msgs2026.length > 0 || isIn2026(chat.last_message_at)) {
      activeChatsCount += 1;
      if (chat.is_group) {
        groupsCount += 1;
      } else {
        dmPeersCount += 1;
      }
    }

    const streak = getChatStreakStatus(chat, currentUser.id);
    const peak = Math.max(streak.count, streak.bestCount);
    if (peak > bestStreak) bestStreak = peak;

    for (const m of msgs2026) {
      if (m.sender_id === currentUser.id) {
        messagesCount += 1;
      }
      if (m.reactions) {
        for (const [emojiKey, userIds] of Object.entries(m.reactions)) {
          if (isAvatarReactionKey(emojiKey) || isTagReactionKey(emojiKey)) continue;
          if (Array.isArray(userIds) && userIds.includes(currentUser.id)) {
            reactionCounts[emojiKey] = (reactionCounts[emojiKey] || 0) + 1;
          }
        }
      }
      if (m.type === 'game' && m.game_data && gamesPlayed === 0) {
        if (m.game_data.players.includes(currentUser.id)) {
          gamesPlayed += 1;
          if (m.game_data.winnerId === currentUser.id) gamesWon += 1;
        }
      }
    }

    if (!chat.is_group) {
      const peerId = chat.participants.find((id) => id !== currentUser.id);
      if (peerId && usersById[peerId]) {
        const score = peak * 100 + msgs2026.length + (isIn2026(chat.last_message_at) ? 10 : 0);
        if (score > topBuddyScore) {
          topBuddyScore = score;
          topBuddyId = peerId;
        }
      }
    }
  }

  const topBuddy = topBuddyId ? usersById[topBuddyId] : undefined;
  const topReaction = Object.entries(reactionCounts).sort((a, b) => b[1] - a[1])[0]?.[0];

  const jamPlaylistsCount = currentUser.vault_settings?.jamPlaylists?.length || 0;
  const badgesUnlockedCount =
    (userRewards.unlockedBadges?.length || 0) + (currentUser.badges?.length || 0);
  const savedMemoriesCount =
    (currentUser.vault_settings?.savedSparkIds?.length || 0) +
    (currentUser.vault_settings?.blinkHighlights?.length || 0);

  return {
    sparksCount: mySparks2026.length,
    sparkLikes,
    blinksCount: myBlinks2026.length,
    messagesCount,
    activeChatsCount,
    groupsCount,
    friendsCount: Math.max(mutualFriendsCount, dmPeersCount),
    jamPlaylistsCount,
    badgesUnlockedCount,
    savedMemoriesCount,
    bestStreak,
    gamesPlayed,
    gamesWon,
    xp: userRewards.xp || 0,
    followersCount,
    topBuddyName: topBuddy?.display_name,
    topBuddyHandle: topBuddy?.handle,
    topBuddyAvatar: topBuddy?.avatar_url,
    topReaction,
    historicalNote: 'Verified from synced 2026 activity on this account.',
  };
}

export function normalizeRecap2026Payload(raw: Recap2026Payload): Recap2026Payload {
  return {
    ...raw,
    themeId: raw.themeId || 'violet_prism',
    wordOfYear: raw.wordOfYear || 'Momentum',
    frameHighlights: raw.frameHighlights || [],
    moments: Array.isArray(raw.moments) ? raw.moments : [],
    places: Array.isArray(raw.places) ? raw.places : [],
    favorites: raw.favorites || {},
    biggestWin: raw.biggestWin || '',
    lessonLearned: raw.lessonLearned || '',
    nextYearGoal: raw.nextYearGoal || '',
    shoutouts: Array.isArray(raw.shoutouts) ? raw.shoutouts : [],
    wins: {
      certifications: raw.wins?.certifications || [],
      projectsBuilt: raw.wins?.projectsBuilt || [],
      competitionsWon: raw.wins?.competitionsWon || [],
      milestones: raw.wins?.milestones || [],
      skillsAcquired: raw.wins?.skillsAcquired || [],
      projectLink: raw.wins?.projectLink || '',
    },
    growth: {
      thingsLearned: raw.growth?.thingsLearned || [],
      skillsDeveloped: raw.growth?.skillsDeveloped || [],
      booksCompleted: raw.growth?.booksCompleted || [],
      creativeAbilities: raw.growth?.creativeAbilities || [],
      experimentsCompleted: raw.growth?.experimentsCompleted || [],
    },
    peopleMeta: {
      sharedMemories: raw.peopleMeta?.sharedMemories || '',
      celebrations: raw.peopleMeta?.celebrations || '',
    },
    adventures: {
      eventsAttended: raw.adventures?.eventsAttended || [],
      trips: raw.adventures?.trips || [],
      firstTimes: raw.adventures?.firstTimes || [],
    },
    creative: {
      photography: raw.creative?.photography || '',
      art: raw.creative?.art || '',
      contentCreation: raw.creative?.contentCreation || '',
      codingProjects: raw.creative?.codingProjects || '',
      websitesBuilt: raw.creative?.websitesBuilt || '',
      musicAndWriting: raw.creative?.musicAndWriting || '',
      projectUrl: raw.creative?.projectUrl || '',
    },
    unforgettable: {
      favoriteDay: raw.unforgettable?.favoriteDay || '',
      proudestMoment: raw.unforgettable?.proudestMoment || '',
      funniestMemory: raw.unforgettable?.funniestMemory || '',
      favoritePhotoUrl: raw.unforgettable?.favoritePhotoUrl || '',
      favoritePhotoCaption: raw.unforgettable?.favoritePhotoCaption || '',
      mostMemorableExperience: raw.unforgettable?.mostMemorableExperience || '',
    },
    includeHiddenWins: raw.includeHiddenWins ?? false,
    hiddenWins: {
      smallAchievements: raw.hiddenWins?.smallAchievements || [],
      difficultGoalsCompleted: raw.hiddenWins?.difficultGoalsCompleted || [],
      challengesOvercome: raw.hiddenWins?.challengesOvercome || [],
    },
    nextChapter: {
      goals2027: raw.nextChapter?.goals2027 || [],
      dreamsAndAmbitions: raw.nextChapter?.dreamsAndAmbitions || '',
      thingsToLearn: raw.nextChapter?.thingsToLearn || [],
      experiencesToExplore: raw.nextChapter?.experiencesToExplore || [],
      closingMessage: raw.nextChapter?.closingMessage || '',
    },
    soundMood: raw.soundMood || 'midnight_violet',
    hiddenChapterIds: Array.isArray(raw.hiddenChapterIds) ? raw.hiddenChapterIds : [],
    allowStatComparison: raw.allowStatComparison ?? false,
    includeBranding: raw.includeBranding ?? true,
  };
}

export function createInitialRecap2026(
  user: UserProfile,
  appStats?: Recap2026AppStatsSnapshot
): Recap2026Payload {
  const existing = user.vault_settings?.recap2026;
  if (existing && existing.year === 2026) {
    return normalizeRecap2026Payload({
      ...existing,
      authorId: user.id,
      authorName: user.display_name,
      authorHandle: user.handle,
      authorAvatar: user.avatar_url,
      appStats: appStats ?? existing.appStats,
    });
  }

  return normalizeRecap2026Payload({
    id: `recap2026_${user.id}`,
    year: 2026,
    authorId: user.id,
    authorName: user.display_name,
    authorHandle: user.handle,
    authorAvatar: user.avatar_url,
    themeId: 'violet_prism',
    headline: `${user.display_name.split(' ')[0]}’s 2026`,
    eraTagline: '365 days. Countless moments. One story worth remembering.',
    wordOfYear: 'Momentum',
    moodEmoji: '✨',
    frameHighlights: [],
    moments: [],
    places: [],
    favorites: {
      song: user.profile_song
        ? `${user.profile_song.title} — ${user.profile_song.artist}`
        : '',
      movieOrShow: '',
      bookOrHobby: '',
      foodOrSpot: '',
    },
    biggestWin: '',
    lessonLearned: '',
    nextYearGoal: '',
    shoutouts: [],
    includeHiddenWins: false,
    includeAppStats: true,
    allowStatComparison: false,
    includeBranding: true,
    soundMood: 'midnight_violet',
    appStats,
    updatedAt: new Date().toISOString(),
  });
}

export function hasChapterContent(
  recap: Recap2026Payload,
  chapterId: Recap2026ChapterId
): boolean {
  if (recap.hiddenChapterIds?.includes(chapterId)) return false;

  switch (chapterId) {
    case 'frame':
      return true;
    case 'wins': {
      const w = recap.wins;
      return Boolean(
        recap.biggestWin.trim() ||
          w?.certifications?.length ||
          w?.projectsBuilt?.length ||
          w?.competitionsWon?.length ||
          w?.milestones?.length ||
          w?.skillsAcquired?.length
      );
    }
    case 'growth': {
      const g = recap.growth;
      return Boolean(
        g?.thingsLearned?.length ||
          g?.skillsDeveloped?.length ||
          g?.booksCompleted?.length ||
          g?.creativeAbilities?.length ||
          g?.experimentsCompleted?.length ||
          recap.favorites.bookOrHobby?.trim()
      );
    }
    case 'people':
      return Boolean(
        recap.shoutouts.length > 0 ||
          recap.peopleMeta?.sharedMemories?.trim() ||
          recap.peopleMeta?.celebrations?.trim()
      );
    case 'adventures': {
      const a = recap.adventures;
      return Boolean(
        recap.places.length > 0 ||
          a?.eventsAttended?.length ||
          a?.trips?.length ||
          a?.firstTimes?.length
      );
    }
    case 'creative': {
      const c = recap.creative;
      const fav = recap.favorites;
      return Boolean(
        c?.photography?.trim() ||
          c?.art?.trim() ||
          c?.contentCreation?.trim() ||
          c?.codingProjects?.trim() ||
          c?.websitesBuilt?.trim() ||
          c?.musicAndWriting?.trim() ||
          fav.song?.trim() ||
          fav.movieOrShow?.trim() ||
          fav.foodOrSpot?.trim()
      );
    }
    case 'moments': {
      const u = recap.unforgettable;
      return Boolean(
        recap.moments.length > 0 ||
          u?.favoriteDay?.trim() ||
          u?.proudestMoment?.trim() ||
          u?.funniestMemory?.trim() ||
          u?.favoritePhotoUrl?.trim() ||
          u?.mostMemorableExperience?.trim()
      );
    }
    case 'hidden_wins': {
      if (!recap.includeHiddenWins) return false;
      const h = recap.hiddenWins;
      return Boolean(
        recap.lessonLearned.trim() ||
          h?.smallAchievements?.length ||
          h?.difficultGoalsCompleted?.length ||
          h?.challengesOvercome?.length
      );
    }
    case 'digital':
      return Boolean(recap.includeAppStats && recap.appStats);
    case 'next_chapter': {
      const n = recap.nextChapter;
      return Boolean(
        recap.nextYearGoal.trim() ||
          n?.goals2027?.length ||
          n?.dreamsAndAmbitions?.trim() ||
          n?.thingsToLearn?.length ||
          n?.experiencesToExplore?.length ||
          n?.closingMessage?.trim()
      );
    }
  }
}

export function getActiveRecapChapters(recap: Recap2026Payload): Recap2026ChapterMeta[] {
  return RECAP_2026_CHAPTERS.filter((ch) => hasChapterContent(recap, ch.id));
}

export interface ComputedPersonalityResult {
  id: Recap2026PersonalityId;
  meta: Recap2026PersonalityMeta;
  isOverride: boolean;
  reasons: string[];
}

export function resolveRecap2026Personality(
  recap: Recap2026Payload
): ComputedPersonalityResult {
  const creativeSignals = [
    recap.creative?.photography,
    recap.creative?.art,
    recap.creative?.contentCreation,
    recap.creative?.codingProjects,
    recap.creative?.websitesBuilt,
    recap.creative?.musicAndWriting,
    ...(recap.wins?.projectsBuilt || []),
  ].filter((x) => Boolean(x && x.trim())).length;

  const explorerSignals =
    recap.places.length +
    (recap.adventures?.trips?.length || 0) +
    (recap.adventures?.eventsAttended?.length || 0) +
    (recap.adventures?.firstTimes?.length || 0);

  const connectorSignals =
    recap.shoutouts.length * 2 +
    (recap.appStats ? Math.min(6, Math.floor((recap.appStats.activeChatsCount + (recap.appStats.groupsCount || 0)) / 1)) : 0);

  const achieverSignals =
    (recap.biggestWin.trim() ? 2 : 0) +
    (recap.wins?.certifications?.length || 0) * 2 +
    (recap.wins?.competitionsWon?.length || 0) * 2 +
    (recap.wins?.milestones?.length || 0) +
    (recap.appStats && recap.appStats.gamesWon > 0 ? 1 : 0);

  const curiousSignals =
    (recap.growth?.thingsLearned?.length || 0) +
    (recap.growth?.booksCompleted?.length || 0) * 2 +
    (recap.growth?.skillsDeveloped?.length || 0) +
    (recap.growth?.experimentsCompleted?.length || 0) +
    (recap.favorites.bookOrHobby?.trim() ? 1 : 0);

  const collectorSignals =
    recap.moments.length * 2 +
    (recap.unforgettable?.favoriteDay?.trim() ? 1 : 0) +
    (recap.unforgettable?.favoritePhotoUrl ? 2 : 0) +
    (recap.appStats ? Math.min(4, Math.floor(((recap.appStats.savedMemoriesCount || 0) + recap.appStats.sparksCount) / 2)) : 0);

  const dreamBuilderSignals =
    (recap.nextYearGoal.trim() ? 2 : 0) +
    (recap.nextChapter?.goals2027?.length || 0) +
    (recap.nextChapter?.dreamsAndAmbitions?.trim() ? 2 : 0) +
    (recap.creative?.codingProjects?.trim() ? 1 : 0);

  const scores: { id: Recap2026PersonalityId; score: number }[] = [
    { id: 'creator', score: creativeSignals * 2 },
    { id: 'explorer', score: explorerSignals * 2 },
    { id: 'connector', score: connectorSignals },
    { id: 'achiever', score: achieverSignals * 2 },
    { id: 'curious_mind', score: curiousSignals * 2 },
    { id: 'story_collector', score: collectorSignals },
    { id: 'dream_builder', score: dreamBuilderSignals * 2 },
  ];

  scores.sort((a, b) => b.score - a.score);
  const autoId: Recap2026PersonalityId = scores[0].score > 0 ? scores[0].id : 'story_collector';
  const activeId = recap.personalityOverrideId || autoId;
  const isOverride = Boolean(recap.personalityOverrideId && recap.personalityOverrideId !== autoId);

  const reasons: string[] = [];
  if (creativeSignals > 0) {
    reasons.push(`Documented ${creativeSignals} creative project${creativeSignals === 1 ? '' : 's'} & works`);
  }
  if (explorerSignals > 0) {
    reasons.push(`Captured ${explorerSignals} place${explorerSignals === 1 ? '' : 's'} & new 2026 experiences`);
  }
  if (achieverSignals > 0) {
    const certCount = recap.wins?.certifications?.length || 0;
    const winLine = certCount > 0
      ? `Recorded ${certCount} certification${certCount === 1 ? '' : 's'} & major milestones`
      : 'Highlighted tangible milestones & goals completed in 2026';
    reasons.push(winLine);
  }
  if (curiousSignals > 0) {
    reasons.push('Tracked active learning, skills, or reading throughout the year');
  }
  if (recap.shoutouts.length > 0) {
    reasons.push(`Gave shoutouts to ${recap.shoutouts.length} key people in your 2026 circle`);
  }
  if (recap.moments.length > 0) {
    reasons.push(`Preserved ${recap.moments.length} unforgettable real-world memor${recap.moments.length === 1 ? 'y' : 'ies'}`);
  }
  if (recap.appStats && (recap.appStats.sparksCount > 0 || recap.appStats.messagesCount > 0 || recap.appStats.bestStreak > 0)) {
    const parts: string[] = [];
    if (recap.appStats.sparksCount > 0) parts.push(`${recap.appStats.sparksCount} Sparks`);
    if (recap.appStats.bestStreak > 0) parts.push(`${recap.appStats.bestStreak}d top streak`);
    if (recap.appStats.activeChatsCount > 0) parts.push(`${recap.appStats.activeChatsCount} active chats`);
    if (parts.length > 0) {
      reasons.push(`Verified Tashaan pulse: ${parts.join(' · ')}`);
    }
  }
  if (reasons.length === 0) {
    reasons.push('Crafted your 2026 frame around intentional memories worth keeping');
  }

  return {
    id: activeId,
    meta: RECAP_2026_PERSONALITIES[activeId],
    isOverride,
    reasons: reasons.slice(0, 4),
  };
}

export function scrubRecapForSharing(
  recap: Recap2026Payload,
  options?: { sharedChapterId?: Recap2026ChapterId }
): Recap2026Payload {
  const hidden = new Set(recap.hiddenChapterIds || []);
  const scrubbed: Recap2026Payload = {
    ...recap,
    sharedChapterId: options?.sharedChapterId,
  };

  if (hidden.has('wins')) {
    scrubbed.biggestWin = '';
    scrubbed.wins = undefined;
  }
  if (hidden.has('growth')) {
    scrubbed.growth = undefined;
  }
  if (hidden.has('people')) {
    scrubbed.shoutouts = [];
    scrubbed.peopleMeta = undefined;
  }
  if (hidden.has('adventures')) {
    scrubbed.places = [];
    scrubbed.adventures = undefined;
  }
  if (hidden.has('creative')) {
    scrubbed.creative = undefined;
  }
  if (hidden.has('moments')) {
    scrubbed.moments = [];
    scrubbed.unforgettable = undefined;
  }
  if (hidden.has('hidden_wins') || !recap.includeHiddenWins) {
    scrubbed.includeHiddenWins = false;
    scrubbed.hiddenWins = undefined;
    scrubbed.lessonLearned = '';
  }
  if (hidden.has('digital') || !recap.includeAppStats) {
    scrubbed.includeAppStats = false;
    scrubbed.appStats = undefined;
  }
  if (hidden.has('next_chapter')) {
    scrubbed.nextYearGoal = '';
    scrubbed.nextChapter = undefined;
  }

  return scrubbed;
}

export function openRecap2026Studio(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('tashaan:open-recap-2026'));
}

export function openRecap2026Viewer(
  recap: Recap2026Payload,
  options?: { initialChapterId?: Recap2026ChapterId; sourceChatId?: string }
): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{
      recap: Recap2026Payload;
      initialChapterId?: Recap2026ChapterId;
      sourceChatId?: string;
    }>('tashaan:view-recap-2026', {
      detail: {
        recap: normalizeRecap2026Payload(recap),
        initialChapterId: options?.initialChapterId || recap.sharedChapterId,
        sourceChatId: options?.sourceChatId,
      },
    })
  );
}

export function openGroupRecap2026Viewer(groupRecap: Recap2026GroupCardMeta): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{ groupRecap: Recap2026GroupCardMeta }>('tashaan:view-group-recap-2026', {
      detail: { groupRecap },
    })
  );
}
