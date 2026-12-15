const SCREEN_TIME_PREFIX = 'gupshup_screen_time_v1_';

export interface ScreenTimeDay {
  dateKey: string; // YYYY-MM-DD
  label: string; // Mon, Tue...
  seconds: number;
  isToday: boolean;
}

export function normalizeHiddenWordList(words: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const w of words) {
    const clean = w.trim().toLowerCase().slice(0, 40);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
  }
  return result.slice(0, 60);
}

export function parseHiddenWordInput(raw: string): string[] {
  return normalizeHiddenWordList(
    raw
      .split(/[,\n]+/)
      .map((item) => item.trim())
      .filter(Boolean)
  );
}

export function containsHiddenWord(
  text?: string | null,
  hiddenWords?: string[] | null
): boolean {
  if (!text || !hiddenWords || hiddenWords.length === 0) return false;
  const normalizedText = text.toLowerCase();
  return hiddenWords.some((rawWord) => {
    const w = rawWord.trim().toLowerCase();
    if (!w) return false;
    return normalizedText.includes(w);
  });
}

function getLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readUsageMap(userId: string): Record<string, number> {
  try {
    const raw = localStorage.getItem(`${SCREEN_TIME_PREFIX}${userId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function writeUsageMap(userId: string, map: Record<string, number>): void {
  try {
    // Keep only last 30 days to avoid unbounded storage
    const entries = Object.entries(map)
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 30);
    localStorage.setItem(`${SCREEN_TIME_PREFIX}${userId}`, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore storage quota errors
  }
}

export function ensureSeedScreenTimeForPreview(userId: string): void {
  if (!userId) return;
  const existing = readUsageMap(userId);
  if (Object.keys(existing).length > 0) return;
  const sampleMins = [28, 42, 19, 55, 36, 48, 12];
  const map: Record<string, number> = {};
  const today = new Date();
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const key = getLocalDateKey(d);
    const idx = 6 - offset;
    map[key] = sampleMins[idx] * 60;
  }
  writeUsageMap(userId, map);
}

export function recordActiveSeconds(userId: string, deltaSeconds: number): number {
  if (!userId || deltaSeconds <= 0) return 0;
  const map = readUsageMap(userId);
  const todayKey = getLocalDateKey(new Date());
  const nextVal = (map[todayKey] || 0) + deltaSeconds;
  map[todayKey] = nextVal;
  writeUsageMap(userId, map);
  return nextVal;
}

export function getWeeklyScreenTime(userId: string): {
  days: ScreenTimeDay[];
  todaySeconds: number;
  dailyAverageSeconds: number;
  totalWeekSeconds: number;
} {
  const map = readUsageMap(userId);
  const today = new Date();
  const todayKey = getLocalDateKey(today);
  const days: ScreenTimeDay[] = [];

  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const key = getLocalDateKey(d);
    const label = d.toLocaleDateString([], { weekday: 'short' }).slice(0, 3);
    days.push({
      dateKey: key,
      label,
      seconds: map[key] || 0,
      isToday: key === todayKey,
    });
  }

  const todaySeconds = map[todayKey] || 0;
  const totalWeekSeconds = days.reduce((sum, day) => sum + day.seconds, 0);
  const dailyAverageSeconds = Math.round(totalWeekSeconds / 7);

  return {
    days,
    todaySeconds,
    dailyAverageSeconds,
    totalWeekSeconds,
  };
}

export function formatDurationSeconds(totalSeconds: number): string {
  const mins = Math.max(0, Math.round(totalSeconds / 60));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}
