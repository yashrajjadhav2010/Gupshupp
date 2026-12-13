const GIPHY_API_KEY =
  (import.meta.env.VITE_GIPHY_API_KEY as string | undefined)?.trim() ||
  'I4gX9Qq4G3vHawpTggw9vmIFhaU71kFZ';

export interface GiphyItem {
  id: string;
  title: string;
  previewUrl: string;
  gifUrl: string;
  width: number;
  height: number;
}

function mapGiphyResults(json: any): GiphyItem[] {
  const list = Array.isArray(json?.data) ? json.data : [];
  return list
    .map((item: any) => {
      const fixed = item?.images?.fixed_width || item?.images?.original;
      const preview = item?.images?.fixed_width_small || fixed;
      if (!fixed?.url) return null;
      return {
        id: String(item.id),
        title: String(item.title || 'GIF'),
        previewUrl: String(preview?.url || fixed.url),
        gifUrl: String(fixed.url),
        width: Number(fixed.width || 200),
        height: Number(fixed.height || 200),
      };
    })
    .filter(Boolean) as GiphyItem[];
}

export async function fetchGifs(query = ''): Promise<GiphyItem[]> {
  const trimmed = query.trim();
  const endpoint = trimmed
    ? `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(trimmed)}&limit=20`
    : `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_API_KEY}&limit=20`;

  const res = await fetch(endpoint);
  if (!res.ok) throw new Error('Failed to fetch GIFs');
  const json = await res.json();
  return mapGiphyResults(json);
}

export async function fetchStickers(query = ''): Promise<GiphyItem[]> {
  const trimmed = query.trim();
  const endpoint = trimmed
    ? `https://api.giphy.com/v1/stickers/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(trimmed)}&limit=20`
    : `https://api.giphy.com/v1/stickers/trending?api_key=${GIPHY_API_KEY}&limit=20`;

  const res = await fetch(endpoint);
  if (!res.ok) throw new Error('Failed to fetch stickers');
  const json = await res.json();
  return mapGiphyResults(json);
}

/**
 * Detects pasted GIPHY / Tenor links in text messages and converts them
 * to direct animated GIF URLs when applicable.
 */
export function detectEmbeddedGifUrl(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  // Direct .gif URL
  const directGifMatch = trimmed.match(/https?:\/\/[^\s]+\.gif(\?[^\s]*)?/i);
  if (directGifMatch) {
    return directGifMatch[0];
  }

  // GIPHY page link e.g. https://giphy.com/gifs/some-title-abc123XYZ or https://gph.is/...
  const giphyPageMatch = trimmed.match(/https?:\/\/(?:www\.)?giphy\.com\/gifs\/(?:[^/\s]+-)?([a-zA-Z0-9]+)/i);
  if (giphyPageMatch?.[1]) {
    const id = giphyPageMatch[1];
    return `https://media.giphy.com/media/${id}/giphy.gif`;
  }

  // media.giphy.com/media/{id}/giphy.gif
  const giphyMediaMatch = trimmed.match(/https?:\/\/media\d*\.giphy\.com\/media\/([a-zA-Z0-9]+)/i);
  if (giphyMediaMatch?.[1]) {
    return `https://media.giphy.com/media/${giphyMediaMatch[1]}/giphy.gif`;
  }

  // Tenor direct media link
  const tenorMediaMatch = trimmed.match(/https?:\/\/media\.tenor\.com\/[^\s]+/i);
  if (tenorMediaMatch) {
    return tenorMediaMatch[0];
  }

  // Tenor page URL
  const tenorPageMatch = trimmed.match(/https?:\/\/(?:www\.)?tenor\.com\/view\/[^\s]+-(\d+)/i);
  if (tenorPageMatch?.[0]) {
    return `${tenorPageMatch[0]}.gif`;
  }

  return null;
}
