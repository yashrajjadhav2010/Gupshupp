import process from 'node:process';

interface ServerlessReq {
  method?: string;
  body?: unknown;
}

interface ServerlessRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => ServerlessRes;
  json: (body: unknown) => void;
  end: (body?: string) => void;
}

interface AutofillInput {
  authorName?: string;
  vibes?: string[];
  selectedWins?: string[];
  selectedSkills?: string[];
  selectedAdventures?: string[];
  selectedCreative?: string[];
  selectedGoals2027?: string[];
  freeNotes?: string;
  appStats?: Record<string, unknown>;
}

interface AutofillOutput {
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

function cleanArray(val: unknown, max = 6): string[] | undefined {
  if (!Array.isArray(val)) return undefined;
  const items = val
    .map((x) => (typeof x === 'string' ? x.trim() : ''))
    .filter(Boolean)
    .slice(0, max);
  return items.length > 0 ? items : undefined;
}

function cleanString(val: unknown, maxLen = 140): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed || undefined;
}

function buildFallbackOutput(input: AutofillInput): AutofillOutput {
  const firstName = (input.authorName || 'My').trim().split(/\s+/)[0] || 'My';
  const vibes = Array.isArray(input.vibes) ? input.vibes : [];
  const wins = Array.isArray(input.selectedWins) ? input.selectedWins : [];
  const skills = Array.isArray(input.selectedSkills) ? input.selectedSkills : [];
  const adv = Array.isArray(input.selectedAdventures) ? input.selectedAdventures : [];
  const creative = Array.isArray(input.selectedCreative) ? input.selectedCreative : [];
  const goals = Array.isArray(input.selectedGoals2027) ? input.selectedGoals2027 : [];
  const note = (input.freeNotes || '').trim();

  let wordOfYear = 'Momentum';
  if (vibes.includes('Travel & Adventures')) wordOfYear = 'Horizon';
  else if (vibes.includes('Creative Era')) wordOfYear = 'Craft';
  else if (vibes.includes('Quiet Growth & Discipline')) wordOfYear = 'Clarity';
  else if (vibes.includes('Career & Study Wins')) wordOfYear = 'Breakthrough';
  else if (vibes.includes('Friends & Celebrations')) wordOfYear = 'Connection';

  return {
    headline: vibes.length > 0 ? `${firstName}’s 2026: ${wordOfYear}` : `${firstName}’s 2026`,
    wordOfYear,
    eraTagline:
      vibes.length > 0
        ? `Shaped by ${vibes.slice(0, 2).join(' & ').toLowerCase()}`
        : '365 days. Countless moments. One story worth remembering.',
    frameHighlights: [...wins.slice(0, 2), ...adv.slice(0, 1), ...skills.slice(0, 1)].slice(0, 4),
    biggestWin: wins[0] || (note ? note.split(/[.!?\n]/)[0]?.trim().slice(0, 120) : undefined),
    projectsBuilt: creative.length > 0 ? creative.slice(0, 4) : undefined,
    skillsDeveloped: skills.length > 0 ? skills.slice(0, 6) : undefined,
    trips: adv.length > 0 ? adv.slice(0, 4) : undefined,
    codingProjects: creative.length > 0 ? creative.join(' · ') : undefined,
    favoriteDay: note && note.length <= 120 ? note : undefined,
    nextYearGoal: goals[0] || undefined,
    goals2027: goals.length > 0 ? goals.slice(0, 5) : undefined,
    closingMessage: goals[0]
      ? `Entering 2027 focused on ${goals[0].toLowerCase()}.`
      : undefined,
  };
}

export default async function handler(req: ServerlessReq, res: ServerlessRes) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  let input: AutofillInput = {};
  if (typeof req.body === 'string') {
    try {
      input = JSON.parse(req.body) as AutofillInput;
    } catch {
      res.status(400).json({ ok: false, error: 'Invalid JSON body' });
      return;
    }
  } else if (req.body && typeof req.body === 'object') {
    input = req.body as AutofillInput;
  }

  const groqApiKey = (process.env.GROQ_API_KEY || '').trim().replace(/^["']+|["']+$/g, '');
  if (!groqApiKey) {
    res.status(200).json({
      ok: true,
      source: 'smart_composer',
      groqConfigured: false,
      fields: buildFallbackOutput(input),
    });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);

  try {
    const systemPrompt =
      'You are an editorial writer for Tashaan 2026 Recap. Given ONLY the user selections and optional casual notes below, return a strict JSON object filling recap fields cleanly and concisely. NEVER invent places, exams, projects, relationships, dates, emotions, or events that the user did not provide. Leave any unmentioned fields null or omit them. JSON keys allowed: headline (max 45 chars), wordOfYear (1 word), eraTagline (max 85 chars), frameHighlights (string[], max 4), biggestWin (max 130 chars), projectsBuilt (string[]), skillsDeveloped (string[]), places (string[]), trips (string[]), firstTimes (string[]), codingProjects (string), favoriteDay (max 110 chars), smallAchievements (string[]), lessonLearned (max 130 chars), nextYearGoal (max 130 chars), goals2027 (string[]), thingsToLearn2027 (string[]), closingMessage (max 140 chars).';

    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqApiKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.35,
        max_tokens: 700,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: JSON.stringify(input) },
        ],
      }),
    });

    if (!groqRes.ok) {
      res.status(200).json({
        ok: true,
        source: 'smart_composer',
        groqConfigured: true,
        fields: buildFallbackOutput(input),
      });
      return;
    }

    const data = (await groqRes.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawJson = data.choices?.[0]?.message?.content;
    if (!rawJson) {
      res.status(200).json({
        ok: true,
        source: 'smart_composer',
        groqConfigured: true,
        fields: buildFallbackOutput(input),
      });
      return;
    }

    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    const sanitized: AutofillOutput = {
      headline: cleanString(parsed.headline, 48),
      wordOfYear: cleanString(parsed.wordOfYear, 24),
      eraTagline: cleanString(parsed.eraTagline, 92),
      frameHighlights: cleanArray(parsed.frameHighlights, 4),
      biggestWin: cleanString(parsed.biggestWin, 140),
      projectsBuilt: cleanArray(parsed.projectsBuilt, 6),
      skillsDeveloped: cleanArray(parsed.skillsDeveloped, 6),
      places: cleanArray(parsed.places, 8),
      trips: cleanArray(parsed.trips, 6),
      firstTimes: cleanArray(parsed.firstTimes, 6),
      codingProjects: cleanString(parsed.codingProjects, 90),
      favoriteDay: cleanString(parsed.favoriteDay, 120),
      smallAchievements: cleanArray(parsed.smallAchievements, 6),
      lessonLearned: cleanString(parsed.lessonLearned, 150),
      nextYearGoal: cleanString(parsed.nextYearGoal, 140),
      goals2027: cleanArray(parsed.goals2027, 6),
      thingsToLearn2027: cleanArray(parsed.thingsToLearn2027, 6),
      closingMessage: cleanString(parsed.closingMessage, 160),
    };

    res.status(200).json({
      ok: true,
      source: 'groq',
      groqConfigured: true,
      fields: sanitized,
    });
  } catch {
    res.status(200).json({
      ok: true,
      source: 'smart_composer',
      groqConfigured: true,
      fields: buildFallbackOutput(input),
    });
  } finally {
    clearTimeout(timeout);
  }
}
