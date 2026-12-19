export function getUserAvatarFallback(handle: string): string {
  const safe = encodeURIComponent((handle || 'tashaan').replace(/^@/, ''));
  return `https://api.dicebear.com/7.x/identicon/svg?seed=${safe}`;
}

export function getGroupAvatarFallback(groupName: string): string {
  const safe = encodeURIComponent(groupName || 'Group');
  return `https://api.dicebear.com/7.x/initials/svg?seed=${safe}`;
}

export function getTrackAvatarFallback(title: string): string {
  const safe = encodeURIComponent(title || 'Track');
  return `https://api.dicebear.com/7.x/shapes/svg?seed=${safe}`;
}
