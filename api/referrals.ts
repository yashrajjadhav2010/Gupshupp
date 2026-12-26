import process from 'node:process';
import {
  applyInviteeReferralReward,
  applyInviterReferralReward,
  createDefaultRewards,
} from '../src/lib/rewards';
import type { UserProfile, VaultSettings } from '../src/types';

interface ServerlessReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ServerlessRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => ServerlessRes;
  json: (body: unknown) => void;
  end: (body?: string) => void;
}

const VALID_HANDLE_RE = /^[a-z0-9_.-]{2,40}$/i;

function cleanEnvValue(raw: string | undefined): string {
  return (raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim();
}

function normalizeHandle(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/^@+/, '').toLowerCase();
  return VALID_HANDLE_RE.test(cleaned) ? cleaned : '';
}

function getSupabaseConfig(): { url: string; apiKey: string; authBearer: string } | null {
  const url = cleanEnvValue(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL).replace(
    /\/$/,
    ''
  );
  const anonKey = cleanEnvValue(
    process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
  );
  const serviceKey = cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!url || (!anonKey && !serviceKey)) return null;
  return {
    url,
    apiKey: serviceKey || anonKey,
    authBearer: serviceKey || anonKey,
  };
}

async function fetchSupabaseUser(
  cfg: { url: string; apiKey: string; authBearer: string },
  query: string
): Promise<UserProfile | null> {
  try {
    const res = await fetch(`${cfg.url}/rest/v1/users?${query}&select=*&limit=1`, {
      headers: {
        apikey: cfg.apiKey,
        Authorization: `Bearer ${cfg.authBearer}`,
      },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as UserProfile[];
    return rows?.[0] || null;
  } catch {
    return null;
  }
}

async function patchSupabaseUserVault(
  cfg: { url: string; apiKey: string; authBearer: string },
  userId: string,
  nextVault: VaultSettings
): Promise<boolean> {
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/users?id=eq.${encodeURIComponent(userId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          apikey: cfg.apiKey,
          Authorization: `Bearer ${cfg.authBearer}`,
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          vault_settings: nextVault,
          updated_at: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(4500),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  const cfg = getSupabaseConfig();

  if (req.method === 'GET') {
    const rawRef = Array.isArray(req.query?.ref) ? req.query?.ref[0] : req.query?.ref;
    const handle = normalizeHandle(rawRef);
    if (!handle) {
      res.status(400).json({ error: 'Valid referral code is required.' });
      return;
    }
    if (!cfg) {
      res.status(404).json({ error: 'Invite owner not found.' });
      return;
    }
    const inviter = await fetchSupabaseUser(cfg, `handle=ilike.${encodeURIComponent(handle)}`);
    if (!inviter) {
      res.status(404).json({ error: 'Invite owner not found on Tashaan.' });
      return;
    }
    res.status(200).json({
      inviter: {
        id: inviter.id,
        handle: inviter.handle,
        display_name: inviter.display_name,
        avatar_url: inviter.avatar_url,
        bio: inviter.bio,
        vibe: inviter.vibe,
        interests: inviter.interests,
        links: inviter.links,
        badges: inviter.badges,
        is_verified: inviter.is_verified,
        is_private: inviter.is_private,
        followersCount: 0,
        sparksCount: 0,
        equippedFrame: inviter.vault_settings?.rewards?.equippedFrame || 'none',
      },
    });
    return;
  }

  if (req.method === 'POST') {
    const body = (req.body || {}) as Record<string, unknown>;
    const inviterRef = normalizeHandle(body.inviterRef);
    const inviteeUserId =
      typeof body.inviteeUserId === 'string' ? body.inviteeUserId.trim().slice(0, 140) : '';
    const inviteeHandle =
      typeof body.inviteeHandle === 'string'
        ? body.inviteeHandle.trim().replace(/^@+/, '').toLowerCase().slice(0, 40)
        : '';

    if (!inviterRef || !inviteeUserId) {
      res.status(400).json({ error: 'inviterRef and inviteeUserId are required.' });
      return;
    }
    if (inviteeHandle && inviteeHandle === inviterRef) {
      res.status(400).json({ error: 'You cannot claim your own invite link.' });
      return;
    }
    if (!cfg) {
      res.status(200).json({ ok: true, mode: 'preview' });
      return;
    }

    const [inviter, invitee] = await Promise.all([
      fetchSupabaseUser(cfg, `handle=ilike.${encodeURIComponent(inviterRef)}`),
      fetchSupabaseUser(cfg, `id=eq.${encodeURIComponent(inviteeUserId)}`),
    ]);

    if (!inviter || !invitee) {
      res.status(404).json({ error: 'Could not locate both accounts for referral reward.' });
      return;
    }
    if (inviter.id === invitee.id) {
      res.status(400).json({ error: 'You cannot claim your own invite link.' });
      return;
    }

    const inviteePrevRewards = createDefaultRewards(invitee);
    if (inviteePrevRewards.referredByUserId) {
      res.status(200).json({ ok: true, alreadyClaimed: true });
      return;
    }

    const inviteeResult = applyInviteeReferralReward(
      inviteePrevRewards,
      inviter.id,
      inviter.handle
    );
    const inviterResult = applyInviterReferralReward(
      createDefaultRewards(inviter),
      invitee.id
    );

    const inviteeVault: VaultSettings = {
      ...(invitee.vault_settings || {
        hideLockedChats: true,
        autoLockMinutes: 5,
        maskNotifications: true,
        biometricsEnabled: false,
      }),
      rewards: inviteeResult.nextRewards,
    };

    const inviterVault: VaultSettings = {
      ...(inviter.vault_settings || {
        hideLockedChats: true,
        autoLockMinutes: 5,
        maskNotifications: true,
        biometricsEnabled: false,
      }),
      rewards: inviterResult.nextRewards,
    };

    const [inviteePatched, inviterPatched] = await Promise.all([
      patchSupabaseUserVault(cfg, invitee.id, inviteeVault),
      inviterResult.alreadyRewarded
        ? Promise.resolve(true)
        : patchSupabaseUserVault(cfg, inviter.id, inviterVault),
    ]);

    if (!inviteePatched || !inviterPatched) {
      res.status(502).json({ error: 'Failed to persist referral rewards.' });
      return;
    }

    try {
      await fetch(`${cfg.url}/rest/v1/notifications`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: cfg.apiKey,
          Authorization: `Bearer ${cfg.authBearer}`,
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          recipient_id: inviter.id,
          actor_id: invitee.id,
          type: 'follow',
          entity_id: invitee.id,
          message: `joined Tashaan using your invite link! Both of you unlocked the Starlight Invite Ring & +${inviterResult.summary.grantedXp || 150} XP.`,
        }),
        signal: AbortSignal.timeout(3500),
      });
    } catch {
      // optional
    }

    res.status(200).json({
      ok: true,
      alreadyClaimed: false,
      inviter: {
        id: inviter.id,
        handle: inviter.handle,
        display_name: inviter.display_name,
        avatar_url: inviter.avatar_url,
      },
      inviteeRewards: inviteeResult.nextRewards,
      inviterRewards: inviterResult.nextRewards,
      summary: inviteeResult.summary,
    });
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
