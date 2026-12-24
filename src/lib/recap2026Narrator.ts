import { Recap2026ChapterId, Recap2026Payload } from '../types';
import { resolveRecap2026Personality } from './recap2026';

export interface ChapterNarrative {
  eyebrow: string;
  headline: string;
  prose: string;
}

function firstName(fullName: string): string {
  const clean = (fullName || 'You').trim();
  return clean.split(/\s+/)[0] || clean;
}

function joinListConcise(items: string[], max = 2): string {
  const clean = items.map((s) => s.trim()).filter(Boolean).slice(0, max);
  if (clean.length === 0) return '';
  if (clean.length === 1) return clean[0];
  return `${clean[0]} and ${clean[1]}`;
}

export function generateChapterNarrative(
  chapterId: Recap2026ChapterId,
  recap: Recap2026Payload
): ChapterNarrative {
  const name = firstName(recap.authorName);

  switch (chapterId) {
    case 'frame': {
      const highlightPieces: string[] = [];
      if (recap.wordOfYear?.trim()) {
        highlightPieces.push(`defined by "${recap.wordOfYear.trim()}"`);
      }
      if (recap.moments.length > 0) {
        highlightPieces.push(`${recap.moments.length} saved milestone${recap.moments.length === 1 ? '' : 's'}`);
      }
      if (recap.places.length > 0) {
        highlightPieces.push(`${recap.places.length} destination${recap.places.length === 1 ? '' : 's'}`);
      }
      if (recap.wins?.projectsBuilt?.length) {
        highlightPieces.push(`${recap.wins.projectsBuilt.length} project${recap.wins.projectsBuilt.length === 1 ? '' : 's'} shipped`);
      }
      const prose =
        highlightPieces.length > 0
          ? `${name}'s 2026 was ${highlightPieces.join(', ')}. Every chapter ahead is drawn strictly from real moments captured this year.`
          : `365 days. Countless moments. ${name}'s 2026 edition starts right here.`;

      return {
        eyebrow: 'YOUR YEAR. YOUR PEOPLE. YOUR STORY.',
        headline: recap.headline || `${name}’s 2026`,
        prose,
      };
    }

    case 'wins': {
      const certs = recap.wins?.certifications || [];
      const projects = recap.wins?.projectsBuilt || [];
      const comps = recap.wins?.competitionsWon || [];
      const milestones = recap.wins?.milestones || [];
      const totalItems =
        certs.length + projects.length + comps.length + milestones.length + (recap.biggestWin.trim() ? 1 : 0);

      let prose = '';
      if (recap.biggestWin.trim() && projects.length > 0) {
        prose = `Anchored by "${recap.biggestWin.trim()}", ${name} also shipped ${joinListConcise(projects)}.`;
      } else if (certs.length > 0 && comps.length > 0) {
        prose = `Earned ${joinListConcise(certs, 1)} and stood out in ${joinListConcise(comps, 1)}.`;
      } else if (projects.length > 0) {
        prose = `Built and shipped ${joinListConcise(projects)} — turning steady effort into tangible outcomes.`;
      } else if (recap.biggestWin.trim()) {
        prose = `${name}'s standout milestone of 2026: ${recap.biggestWin.trim()}.`;
      } else {
        prose = `Documented ${totalItems} real milestone${totalItems === 1 ? '' : 's'} achieved in 2026.`;
      }

      return {
        eyebrow: 'MILESTONES & ACCOMPLISHMENTS',
        headline: 'The Wins That Defined 2026',
        prose,
      };
    }

    case 'growth': {
      const skills = [
        ...(recap.growth?.skillsDeveloped || []),
        ...(recap.growth?.thingsLearned || []),
        ...(recap.wins?.skillsAcquired || []),
      ].filter(Boolean);
      const books = recap.growth?.booksCompleted || [];
      const experiments = recap.growth?.experimentsCompleted || [];

      let prose = '';
      if (skills.length > 0 && books.length > 0) {
        prose = `${name} leveled up in ${joinListConcise(skills)} while finishing ${joinListConcise(books, 1)}.`;
      } else if (skills.length > 0) {
        prose = `Expanded the toolkit this year through ${joinListConcise(skills, 3)}.`;
      } else if (books.length > 0) {
        prose = `Turned pages through ${joinListConcise(books)} across 2026.`;
      } else if (experiments.length > 0) {
        prose = `Explored new territory with ${joinListConcise(experiments)}.`;
      } else if (recap.favorites.bookOrHobby?.trim()) {
        prose = `Spent curious hours immersed in ${recap.favorites.bookOrHobby.trim()}.`;
      }

      return {
        eyebrow: 'LEARNING & CRAFT',
        headline: 'How 2026 Expanded Your Range',
        prose,
      };
    }

    case 'people': {
      const names = recap.shoutouts.map((s) => s.name.trim()).filter(Boolean);
      let prose = '';
      if (names.length > 0 && recap.peopleMeta?.celebrations?.trim()) {
        prose = `Shared 2026 alongside ${joinListConcise(names, 3)}, highlighted by ${recap.peopleMeta.celebrations.trim()}.`;
      } else if (names.length > 0) {
        prose = `A year made richer by ${joinListConcise(names, 3)}${names.length > 3 ? ` and ${names.length - 3} more` : ''}.`;
      } else if (recap.peopleMeta?.sharedMemories?.trim()) {
        prose = recap.peopleMeta.sharedMemories.trim();
      }

      return {
        eyebrow: 'CIRCLE & SHOUTOUTS',
        headline: 'The People Who Made the Year',
        prose,
      };
    }

    case 'adventures': {
      const places = recap.places;
      const trips = recap.adventures?.trips || [];
      const firsts = recap.adventures?.firstTimes || [];
      const events = recap.adventures?.eventsAttended || [];

      let prose = '';
      if (places.length > 0 && firsts.length > 0) {
        prose = `Stepped into ${joinListConcise(places, 2)} and checked off a first-time experience: ${firsts[0]}.`;
      } else if (places.length > 0) {
        prose = `Stamped 2026 across ${places.length} destination${places.length === 1 ? '' : 's'}: ${joinListConcise(places, 3)}.`;
      } else if (trips.length > 0 || events.length > 0) {
        prose = `Collected memories from ${joinListConcise([...trips, ...events], 2)}.`;
      } else if (firsts.length > 0) {
        prose = `2026 firsts included ${joinListConcise(firsts, 2)}.`;
      }

      return {
        eyebrow: 'ATLAS & FIRST TIMES',
        headline: 'Where 2026 Took You',
        prose,
      };
    }

    case 'creative': {
      const items = [
        recap.creative?.codingProjects,
        recap.creative?.websitesBuilt,
        recap.creative?.photography,
        recap.creative?.art,
        recap.creative?.contentCreation,
        recap.creative?.musicAndWriting,
      ]
        .map((x) => x?.trim())
        .filter(Boolean) as string[];

      let prose = '';
      if (items.length > 0 && recap.favorites.song?.trim()) {
        prose = `Created across ${joinListConcise(items, 2)} with ${recap.favorites.song.trim()} playing on repeat.`;
      } else if (items.length > 0) {
        prose = `${name} brought ideas to life through ${joinListConcise(items, 2)}.`;
      } else if (recap.favorites.song?.trim() || recap.favorites.movieOrShow?.trim()) {
        prose = `Soundtrack & culture staples in 2026 included ${joinListConcise(
          [recap.favorites.song || '', recap.favorites.movieOrShow || ''],
          2
        )}.`;
      }

      return {
        eyebrow: 'OUTPUT & TASTE',
        headline: 'Your Creative Universe',
        prose,
      };
    }

    case 'moments': {
      const u = recap.unforgettable;
      let prose = '';
      if (u?.favoriteDay?.trim()) {
        prose = `One day stood above the rest: ${u.favoriteDay.trim()}.`;
      } else if (recap.moments.length > 0) {
        prose = `${recap.moments.length} handpicked real-world scene${recap.moments.length === 1 ? '' : 's'} preserved from across the twelve months.`;
      } else if (u?.mostMemorableExperience?.trim()) {
        prose = u.mostMemorableExperience.trim();
      }

      return {
        eyebrow: 'THE MEMORY VAULT',
        headline: 'Scenes Worth Replaying',
        prose,
      };
    }

    case 'hidden_wins': {
      const h = recap.hiddenWins;
      const count =
        (h?.smallAchievements?.length || 0) +
        (h?.difficultGoalsCompleted?.length || 0) +
        (h?.challengesOvercome?.length || 0);
      let prose = '';
      if (recap.lessonLearned.trim()) {
        prose = `Carried forward a quiet truth: "${recap.lessonLearned.trim()}"`;
      } else if (count > 0) {
        prose = `Honoring ${count} quiet breakthrough${count === 1 ? '' : 's'} that didn't need a spotlight to matter.`;
      }

      return {
        eyebrow: 'QUIET VICTORIES',
        headline: 'The Wins Only You Know About',
        prose,
      };
    }

    case 'digital': {
      const s = recap.appStats;
      if (!s) {
        return {
          eyebrow: 'VERIFIED IN-APP RECORD',
          headline: 'Your Digital Universe',
          prose: 'Synced Tashaan 2026 activity.',
        };
      }
      const pieces: string[] = [];
      if (s.messagesCount > 0) pieces.push(`${s.messagesCount.toLocaleString()} messages sent`);
      if (s.sparksCount > 0) pieces.push(`${s.sparksCount} Sparks shared`);
      if (s.bestStreak > 0) pieces.push(`a ${s.bestStreak}-day streak peak`);
      if (s.gamesWon > 0) pieces.push(`${s.gamesWon} Game Lounge win${s.gamesWon === 1 ? '' : 's'}`);
      const prose =
        pieces.length > 0
          ? `On Tashaan in 2026: ${pieces.join(', ')}.`
          : `Connected with ${s.friendsCount ?? s.followersCount} people across ${s.activeChatsCount} active chat${s.activeChatsCount === 1 ? '' : 's'}.`;

      return {
        eyebrow: 'VERIFIED TASHAAN 2026 ACTIVITY',
        headline: 'Your Digital Universe',
        prose,
      };
    }

    case 'next_chapter': {
      const n = recap.nextChapter;
      let prose = '';
      if (n?.closingMessage?.trim()) {
        prose = n.closingMessage.trim();
      } else if (recap.nextYearGoal.trim()) {
        prose = `Entering 2027 focused on one clear direction: ${recap.nextYearGoal.trim()}.`;
      } else if (n?.goals2027?.length) {
        prose = `Next up for 2027: ${joinListConcise(n.goals2027, 2)}.`;
      } else {
        prose = '2026 set the stage. 2027 is ready when you are.';
      }

      return {
        eyebrow: 'HORIZON 2027',
        headline: 'Your Next Chapter',
        prose,
      };
    }
  }
}

export function generateFullYearSynopsis(recap: Recap2026Payload): string {
  const personality = resolveRecap2026Personality(recap);
  const name = firstName(recap.authorName);
  const fragments: string[] = [];

  if (recap.biggestWin.trim()) {
    fragments.push(`anchored by "${recap.biggestWin.trim()}"`);
  }
  if (recap.moments.length > 0) {
    fragments.push(`${recap.moments.length} saved memory chapter${recap.moments.length === 1 ? '' : 's'}`);
  }
  if (recap.places.length > 0) {
    fragments.push(`${recap.places.length} place${recap.places.length === 1 ? '' : 's'} explored`);
  }
  if (recap.wins?.projectsBuilt?.length) {
    fragments.push(`${recap.wins.projectsBuilt.length} project${recap.wins.projectsBuilt.length === 1 ? '' : 's'} built`);
  }

  if (fragments.length === 0) {
    return `${name} stepped into 2026 as ${personality.meta.title} — ${recap.wordOfYear || 'intentional'} from day one.`;
  }

  return `2026 cast ${name} as ${personality.meta.title} — ${fragments.join(', ')}.`;
}
