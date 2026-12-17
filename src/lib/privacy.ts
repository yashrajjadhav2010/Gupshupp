import { FollowRelation, UserProfile } from '../types';

export type FollowingLookup =
  | ReadonlySet<string>
  | readonly string[]
  | readonly FollowRelation[]
  | null
  | undefined;

export function getFollowingIdSet(
  follows: readonly FollowRelation[] | null | undefined,
  viewerId: string | null | undefined
): Set<string> {
  const set = new Set<string>();
  if (!viewerId || !Array.isArray(follows)) return set;
  for (const f of follows) {
    if (f.follower_id === viewerId) {
      set.add(f.following_id);
    }
  }
  return set;
}

export function isFollowingAuthor(
  followingLookup: FollowingLookup,
  viewerId: string | null | undefined,
  authorId: string | null | undefined
): boolean {
  if (!viewerId || !authorId) return false;
  if (viewerId === authorId) return true;
  if (!followingLookup) return false;
  if (followingLookup instanceof Set) {
    return followingLookup.has(authorId);
  }
  if (Array.isArray(followingLookup)) {
    if (followingLookup.length === 0) return false;
    const first = followingLookup[0];
    if (typeof first === 'string') {
      return (followingLookup as readonly string[]).includes(authorId);
    }
    return (followingLookup as readonly FollowRelation[]).some(
      (f) => f.follower_id === viewerId && f.following_id === authorId
    );
  }
  return false;
}

export function canViewerSeePrivateAccount(
  author: Pick<UserProfile, 'id' | 'is_private'> | null | undefined,
  viewerId: string | null | undefined,
  followingLookup?: FollowingLookup
): boolean {
  if (!author) return true;
  if (!author.is_private) return true;
  if (!viewerId) return false;
  if (author.id === viewerId) return true;
  return isFollowingAuthor(followingLookup, viewerId, author.id);
}
