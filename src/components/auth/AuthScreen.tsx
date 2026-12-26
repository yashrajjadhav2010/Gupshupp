import React, { useState } from 'react';
import { SignIn } from '@clerk/react';
import { Check, Copy, Database, KeyRound, ShieldCheck, Sparkles } from 'lucide-react';
import { isClerkConfigured, isSupabaseConfigured } from '../../lib/supabase';
import { parsePublicShareRoute, savePendingReferralRef } from '../../lib/publicLinks';
import { isCloudinaryConfigured } from '../../services/cloudinaryService';
import { PublicShareLanding } from '../common/PublicShareLanding';
import { LegalPoliciesModal, LegalTab } from '../modals/LegalPoliciesModal';

const SQL_MIGRATION_SNIPPET = `-- Run supabase/migrations/001_gupshup_schema.sql in your Supabase SQL Editor
-- Includes tables: users, chats, messages, message_requests, notifications,
-- sparks, spark_comments, blinks, blink_comments, follows, follow_requests, blocked_users
-- + RLS policies + Realtime publication enabled for all 12 tables.`;

interface AuthScreenProps {
  onClose?: () => void;
}

export function AuthScreen({ onClose }: AuthScreenProps = {}) {
  const [showSchemaHint, setShowSchemaHint] = useState(false);
  const [copied, setCopied] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const [publicRoute] = useState(() => {
    if (typeof window === 'undefined') return null;
    const parsed = parsePublicShareRoute(window.location.pathname, window.location.search);
    if (parsed?.kind === 'referral') {
      savePendingReferralRef(parsed.refCode);
    }
    return parsed;
  });
  const [proceedFromLanding, setProceedFromLanding] = useState(false);

  const missingClerk = !isClerkConfigured;
  const missingSupabase = !isSupabaseConfigured;
  const hasConfigGap = missingClerk || missingSupabase;

  if (publicRoute && !proceedFromLanding) {
    return (
      <PublicShareLanding
        route={publicRoute}
        primaryActionLabel={
          publicRoute.kind === 'referral'
            ? 'Sign in & Unlock Starlight Ring'
            : publicRoute.kind === 'invite'
            ? 'Sign in to Join Group'
            : publicRoute.kind === 'watch'
            ? 'Sign in to Join Watch Party'
            : `Sign in to Message @${publicRoute.handle}`
        }
        onPrimaryAction={() => {
          if (publicRoute.kind === 'referral') {
            savePendingReferralRef(publicRoute.refCode);
          }
          setProceedFromLanding(true);
        }}
        onSecondaryAction={() => {
          if (publicRoute.kind === 'referral') {
            savePendingReferralRef(publicRoute.refCode);
          }
          window.history.replaceState({}, '', '/');
          setProceedFromLanding(true);
        }}
        secondaryActionLabel="Continue to Tashaan Sign In"
      />
    );
  }

  const handleCopySqlPath = () => {
    navigator.clipboard.writeText(SQL_MIGRATION_SNIPPET).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative min-h-[100dvh] w-full bg-[#05030A] text-zinc-100 flex items-center justify-center px-3 sm:px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] overflow-y-auto">
      {/* Atmospheric blurred violet / fuchsia / pink glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full bg-violet-600/25 blur-[130px]" />
        <div className="absolute top-1/3 -right-24 w-[380px] h-[380px] rounded-full bg-fuchsia-600/20 blur-[130px]" />
        <div className="absolute -bottom-32 left-1/3 w-[360px] h-[360px] rounded-full bg-pink-600/15 blur-[130px]" />
      </div>

      <div className="relative z-10 w-full max-w-[460px] bg-[#11121A]/90 backdrop-blur-2xl border border-white/10 rounded-3xl sm:rounded-[2.5rem] p-4 sm:p-8 shadow-2xl shadow-violet-950/30 overflow-hidden">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="mb-3 ml-auto min-h-[38px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 text-xs font-semibold text-zinc-300 transition-all"
          >
            <span>Back to Preview</span>
          </button>
        )}
        {/* Centered Tashaan emblem */}
        <div className="flex flex-col items-center text-center mb-5 sm:mb-7">
          <img
            src="/assets/aistudio/tashan_icon_transparent_47183a69.png"
            alt="Tashaan"
            className="w-16 h-16 sm:w-[74px] sm:h-[74px] object-contain drop-shadow-[0_6px_18px_rgba(217,70,239,0.3)] mb-3.5 sm:mb-4"
          />
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Tashaan<span className="text-fuchsia-400">.</span>
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1.5 max-w-xs">
            Real-time social messenger, 24h Blinks, Sparks, and expressive chat rooms.
          </p>
        </div>

        {!hasConfigGap ? (
          <div className="flex flex-col items-center gap-3 w-full overflow-hidden">
            <SignIn
              routing="hash"
              oauthFlow="popup"
              withSignUp
              appearance={{
                variables: {
                  colorPrimary: '#9333ea',
                  colorBackground: '#151721',
                  colorForeground: '#f4f4f5',
                  colorMutedForeground: '#a1a1aa',
                  colorInput: '#0c0e14',
                  colorInputForeground: '#ffffff',
                  colorNeutral: '#ffffff',
                  borderRadius: '1rem',
                },
                elements: {
                  rootBox: 'w-full max-w-full',
                  cardBox: 'w-full max-w-full shadow-none',
                  card: 'bg-[#151721]/90 border border-white/10 shadow-none rounded-2xl w-full max-w-full',
                  alert: 'w-full break-words',
                  alertText: 'break-words whitespace-normal text-left',
                  headerTitle: 'text-white font-bold',
                  headerSubtitle: 'text-zinc-400',
                  socialButtonsBlockButton:
                    'bg-[#0c0e14] border border-white/10 text-white hover:bg-white/5',
                  formButtonPrimary:
                    'bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-95 text-white font-semibold',
                  footerActionLink: 'text-fuchsia-400 hover:text-fuchsia-300',
                },
              }}
            />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#0c0e14]/90 border border-white/10 p-4 space-y-3">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
                <KeyRound className="w-4 h-4 text-fuchsia-400 shrink-0" />
                <span>Connect Your Project Keys</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Add your Clerk, Supabase, and Cloudinary environment variables in{' '}
                <code className="text-fuchsia-300 bg-white/5 px-1.5 py-0.5 rounded">.env</code> to
                enable live Google OAuth sign-in and Supabase Realtime sync.
              </p>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.03] border border-white/5">
                  <span className="text-zinc-300 font-mono">VITE_CLERK_PUBLISHABLE_KEY</span>
                  <span className={missingClerk ? 'text-amber-400' : 'text-emerald-400'}>
                    {missingClerk ? 'Missing' : 'Ready'}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.03] border border-white/5">
                  <span className="text-zinc-300 font-mono">VITE_SUPABASE_URL & ANON_KEY</span>
                  <span className={missingSupabase ? 'text-amber-400' : 'text-emerald-400'}>
                    {missingSupabase ? 'Missing' : 'Ready'}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.03] border border-white/5">
                  <span className="text-zinc-300 font-mono">VITE_CLOUDINARY_*</span>
                  <span className={isCloudinaryConfigured ? 'text-emerald-400' : 'text-zinc-400'}>
                    {isCloudinaryConfigured ? 'Ready' : 'Optional'}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowSchemaHint((s) => !s)}
              className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 transition-opacity"
            >
              <Database className="w-4 h-4" />
              <span>{showSchemaHint ? 'Hide Supabase Setup Guide' : 'View Supabase SQL Setup'}</span>
            </button>

            {showSchemaHint && (
              <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-4 space-y-2.5 text-xs text-zinc-300">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">12-Table Migration Ready</span>
                  <button
                    type="button"
                    onClick={handleCopySqlPath}
                    className="inline-flex items-center gap-1.5 text-fuchsia-400 hover:text-fuchsia-300"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy Note'}</span>
                  </button>
                </div>
                <p className="text-zinc-400 leading-relaxed">
                  Execute <code className="text-violet-300">supabase/migrations/001_gupshup_schema.sql</code>{' '}
                  in your Supabase SQL Editor to provision all tables, RLS policies, and Realtime.
                </p>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 pt-5 border-t border-white/10 space-y-3">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-violet-400" />
              Clerk + Supabase Realtime
            </span>
            <span className="inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
              Tashaan Web
            </span>
          </div>
          <div className="flex items-center justify-center gap-3 text-[11px] text-zinc-400">
            <button
              type="button"
              onClick={() => setLegalTab('privacy')}
              className="hover:text-fuchsia-300 underline-offset-4 hover:underline transition-colors"
            >
              Privacy Policy
            </button>
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <button
              type="button"
              onClick={() => setLegalTab('terms')}
              className="hover:text-fuchsia-300 underline-offset-4 hover:underline transition-colors"
            >
              Terms of Service
            </button>
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <button
              type="button"
              onClick={() => setLegalTab('guidelines')}
              className="hover:text-fuchsia-300 underline-offset-4 hover:underline transition-colors"
            >
              Guidelines
            </button>
          </div>
          <p className="text-center text-[11px] text-zinc-500 tracking-wide">
            Crafted with <span aria-hidden="true">💙</span> by{' '}
            <span className="font-semibold text-zinc-300">YASHRAJ JADHAV</span>
          </p>
        </div>
      </div>

      <LegalPoliciesModal
        isOpen={Boolean(legalTab)}
        initialTab={legalTab || 'privacy'}
        onClose={() => setLegalTab(null)}
      />
    </div>
  );
}
