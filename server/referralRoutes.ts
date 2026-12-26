import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import {
  applyInviteeReferralReward,
  applyInviterReferralReward,
  createDefaultRewards,
} from '../src/lib/rewards.ts';
import type { UserProfile, VaultSettings } from '../src/types/index.ts';
import { lookupPublicProfileByHandle, normalizeHandleParam } from './publicShareRoutes.ts';
import { sendPushToUsers } from './pushRoutes.ts';

interface LocalReferralClaim {
  inviteeUserId: string;
  inviterUserId: string;
  inviterHandle: string;
  claimedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'referrals.json');
let writeQueue: Promise<void> = Promise.resolve();
let memoryClaims: Map<string, LocalReferralClaim> | null = null;

function cleanEnvValue(raw: string | undefined): string {
  return (raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim();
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

function loadClaimsSync(): Map<string, LocalReferralClaim> {
  if (memoryClaims) return memoryClaims;
  const map = new Map<string, LocalReferralClaim>();
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (
            item &&
            typeof item.inviteeUserId === 'string' &&
            typeof item.inviterUserId === 'string'
          ) {
            map.set(item.inviteeUserId, item as LocalReferralClaim);
          }
        }
      }
    }
  } catch {
    // ignore
  }
  memoryClaims = map;
  return memoryClaims;
}

function persistClaims(map: Map<string, LocalReferralClaim>): Promise<void> {
  memoryClaims = map;
  const snapshot = JSON.stringify(Array.from(map.values()).slice(-2000));
  writeQueue = writeQueue
    .then(async () => {
      await fsp.mkdir(DATA_DIR, { recursive: true });
      await fsp.writeFile(DATA_FILE, snapshot, 'utf8');
    })
    .catch(() => {
      // ignore fs errors
    });
  return writeQueue;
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

export function attachReferralRoutes(app: Express, io?: SocketIOServer): void {
  const handleLookup = async (req: Request, res: Response) => {
    const rawRef = typeof req.query.ref === 'string' ? req.query.ref : '';
    const handle = normalizeHandleParam(rawRef);
    if (!handle) {
      res.status(400).json({ error: 'Valid referral code is required.' });
      return;
    }

    const profile = await lookupPublicProfileByHandle(handle);
    if (!profile) {
      res.status(404).json({ error: 'Invite link owner not found on Tashaan.' });
      return;
    }

    res.json({ inviter: profile });
  };

  const handleClaim = async (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const inviterRef = normalizeHandleParam(body.inviterRef);
    const inviteeUserId =
      typeof body.inviteeUserId === 'string' ? body.inviteeUserId.trim().slice(0, 140) : '';
    const inviteeHandle =
      typeof body.inviteeHandle === 'string'
        ? body.inviteeHandle.trim().replace(/^@+/, '').toLowerCase().slice(0, 40)
        : '';
    const inviteeName =
      typeof body.inviteeName === 'string' ? body.inviteeName.trim().slice(0, 80) : '';

    if (!inviterRef || !inviteeUserId) {
      res.status(400).json({ error: 'inviterRef and inviteeUserId are required.' });
      return;
    }

    if (inviteeHandle && inviteeHandle === inviterRef) {
      res.status(400).json({ error: 'You cannot claim your own invite link.' });
      return;
    }

    const cfg = getSupabaseConfig();
    if (!cfg) {
      // Preview / offline server mode: handled client-side in AppContext
      res.json({ ok: true, mode: 'preview' });
      return;
    }

    const claims = loadClaimsSync();
    if (claims.has(inviteeUserId)) {
      res.json({ ok: true, alreadyClaimed: true });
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
      claims.set(invitee.id, {
        inviteeUserId: invitee.id,
        inviterUserId: inviteePrevRewards.referredByUserId,
        inviterHandle: inviteePrevRewards.referredByHandle || inviter.handle,
        claimedAt: inviteePrevRewards.referralJoinedAt || new Date().toISOString(),
      });
      await persistClaims(claims);
      res.json({ ok: true, alreadyClaimed: true });
      return;
    }

    const inviteeResult = applyInviteeReferralReward(
      inviteePrevRewards,
      inviter.id,
      inviter.handle
    );

    const inviterPrevRewards = createDefaultRewards(inviter);
    const inviterResult = applyInviterReferralReward(inviterPrevRewards, invitee.id);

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

    claims.set(invitee.id, {
      inviteeUserId: invitee.id,
      inviterUserId: inviter.id,
      inviterHandle: inviter.handle,
      claimedAt: new Date().toISOString(),
    });
    await persistClaims(claims);

    // Send a real notification + optional auto-follow connection so friends see each other immediately
    try {
      const notifMsg = `joined Tashaan using your invite link! Both of you unlocked the Starlight Invite Ring & +${inviterResult.summary.grantedXp || 150} XP.`;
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
          message: notifMsg,
        }),
        signal: AbortSignal.timeout(3500),
      });
    } catch {
      // optional notification
    }

    void sendPushToUsers([inviter.id], {
      category: 'gamesAndStreaks',
      title: `${inviteeName || `@${invitee.handle}`} joined via your invite!`,
      body: 'You both unlocked the Starlight Invite Profile Ring & +150 XP.',
      url: '/',
      tag: `referral-${invitee.id}`,
    });

    io?.emit('referrals:claimed', {
      inviterUserId: inviter.id,
      inviteeUserId: invitee.id,
      inviteeHandle: invitee.handle,
      inviterSummary: inviterResult.summary,
    });

    res.json({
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
  };

  app.get('/api/referrals', handleLookup);
  app.get('/api/referrals/lookup', handleLookup);
  app.post('/api/referrals', handleClaim);
  app.post('/api/referrals/claim', handleClaim);
}
