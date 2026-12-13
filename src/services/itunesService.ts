import { MusicTrack } from '../types';
import { getTrackAvatarFallback } from './avatarService';

export const MUSIC_GENRE_CHIPS = [
  { label: 'For You', query: 'top hits 2025' },
  { label: '🔥 Trending', query: 'viral billboard hits' },
  { label: '☕ Chill & Lo-Fi', query: 'lofi chill beats' },
  { label: '✨ Pop', query: 'pop hits' },
  { label: '🎧 Hip-Hop & Rap', query: 'hip hop rap' },
  { label: '💜 R&B & Soul', query: 'rnb soul' },
  { label: '🎸 Indie / Rock', query: 'indie alternative' },
  { label: '⚡ Electronic', query: 'electronic synthwave' },
] as const;

export const CURATED_TRACKS: MusicTrack[] = [
  {
    id: 'curated_1',
    title: 'Midnight City',
    artist: 'M83',
    album: "Hurry Up, We're Dreaming",
    artworkUrl: getTrackAvatarFallback('Midnight City'),
    previewUrl: '',
    durationMs: 243000,
    genre: 'Electronic',
    externalUrl: 'https://music.apple.com',
  },
  {
    id: 'curated_2',
    title: 'After Hours',
    artist: 'The Weeknd',
    album: 'After Hours',
    artworkUrl: getTrackAvatarFallback('After Hours'),
    previewUrl: '',
    durationMs: 361000,
    genre: 'R&B/Soul',
    externalUrl: 'https://music.apple.com',
  },
  {
    id: 'curated_3',
    title: 'Pink + White',
    artist: 'Frank Ocean',
    album: 'Blonde',
    artworkUrl: getTrackAvatarFallback('Pink White'),
    previewUrl: '',
    durationMs: 184000,
    genre: 'R&B/Soul',
    externalUrl: 'https://music.apple.com',
  },
  {
    id: 'curated_4',
    title: 'Levitating',
    artist: 'Dua Lipa',
    album: 'Future Nostalgia',
    artworkUrl: getTrackAvatarFallback('Levitating'),
    previewUrl: '',
    durationMs: 203000,
    genre: 'Pop',
    externalUrl: 'https://music.apple.com',
  },
  {
    id: 'curated_5',
    title: 'Sunflower',
    artist: 'Post Malone & Swae Lee',
    album: 'Into the Spider-Verse',
    artworkUrl: getTrackAvatarFallback('Sunflower'),
    previewUrl: '',
    durationMs: 158000,
    genre: 'Hip-Hop/Rap',
    externalUrl: 'https://music.apple.com',
  },
  {
    id: 'curated_6',
    title: 'The Less I Know The Better',
    artist: 'Tame Impala',
    album: 'Currents',
    artworkUrl: getTrackAvatarFallback('Currents'),
    previewUrl: '',
    durationMs: 216000,
    genre: 'Indie',
    externalUrl: 'https://music.apple.com',
  },
];

const searchCache = new Map<string, MusicTrack[]>();

export async function searchItunesTracks(query: string): Promise<MusicTrack[]> {
  const normalized = query.trim().toLowerCase() || 'top hits 2025';
  const cached = searchCache.get(normalized);
  if (cached) return cached;

  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(normalized)}&entity=song&limit=40`
    );
    if (!res.ok) throw new Error('iTunes search failed');
    const json = await res.json();
    const rawResults = Array.isArray(json?.results) ? json.results : [];

    const mapped: MusicTrack[] = rawResults
      .filter((item: any) => Boolean(item.trackName && item.previewUrl))
      .map((item: any) => ({
        id: `itunes_${item.trackId}`,
        title: String(item.trackName),
        artist: String(item.artistName || 'Unknown Artist'),
        album: String(item.collectionName || 'Single'),
        artworkUrl: item.artworkUrl100
          ? String(item.artworkUrl100).replace('100x100bb', '600x600bb')
          : getTrackAvatarFallback(item.trackName),
        previewUrl: String(item.previewUrl),
        durationMs: Number(item.trackTimeMillis || 30000),
        genre: String(item.primaryGenreName || 'Music'),
        externalUrl: String(item.trackViewUrl || 'https://music.apple.com'),
      }));

    if (mapped.length > 0) {
      searchCache.set(normalized, mapped);
      return mapped;
    }
    return CURATED_TRACKS;
  } catch {
    return CURATED_TRACKS;
  }
}
