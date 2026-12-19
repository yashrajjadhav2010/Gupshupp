import React, { useEffect, useState } from 'react';
import { FileText, Scale, ShieldCheck, Users, X } from 'lucide-react';

export type LegalTab = 'privacy' | 'terms' | 'guidelines';

interface LegalPoliciesModalProps {
  isOpen: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
}

const EFFECTIVE_DATE = 'December 15, 2026';

export function LegalPoliciesModal({
  isOpen,
  initialTab = 'privacy',
  onClose,
}: LegalPoliciesModalProps) {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tashaan Legal and Community Policies"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl flex flex-col max-h-[90dvh] shadow-2xl overflow-hidden"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 shrink-0" />

        {/* Header */}
        <header className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600/30 to-fuchsia-600/30 border border-fuchsia-400/30 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4.5 h-4.5 text-fuchsia-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-white truncate">
                Tashaan Policies &amp; Safety
              </h2>
              <p className="text-[11px] text-zinc-400 truncate">
                Effective {EFFECTIVE_DATE} · Launch Edition
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal policies"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-white/[0.05] hover:bg-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Segmented Tab Switcher */}
        <div className="px-5 pt-3 pb-2 border-b border-white/[0.07] bg-[#0b0d14] shrink-0">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#151721] border border-white/10">
            <button
              type="button"
              onClick={() => setActiveTab('privacy')}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                activeTab === 'privacy'
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Privacy Policy</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('terms')}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                activeTab === 'terms'
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Scale className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Terms of Service</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('guidelines')}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                activeTab === 'guidelines'
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Guidelines</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 text-xs sm:text-[13px] leading-relaxed text-zinc-300 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {activeTab === 'privacy' && (
            <>
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white">1. Information We Collect</h3>
                <p>
                  When you join <strong className="text-white">Tashaan</strong>, we collect only the details needed to run your social account and real-time messaging experience:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-zinc-300">
                  <li>
                    <strong className="text-zinc-100">Account &amp; Profile Details:</strong> Name, username handle, email address (via Clerk authentication), avatar photo, bio, vibe status, and privacy preferences.
                  </li>
                  <li>
                    <strong className="text-zinc-100">Messages, Sparks, Blinks &amp; Notes:</strong> Chats, group conversations, polls, photo carousels, 24-hour Blinks/Notes, comments, and reactions you choose to send or publish.
                  </li>
                  <li>
                    <strong className="text-zinc-100">Media &amp; Music Metadata:</strong> Photos and voice notes uploaded to Cloudinary, plus YouTube video IDs and timestamps selected for Blinks or Music Jams (played via YouTube&apos;s official embedded player—we never download or rehost YouTube audio/video).
                  </li>
                  <li>
                    <strong className="text-zinc-100">Safety &amp; Moderation Signals:</strong> Block, mute, restrict, hidden-word filters, and user/content reports submitted through Tashaan.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white">2. How We Use &amp; Protect Your Data</h3>
                <p>
                  Your data powers real-time messaging, voice calls, feed delivery, offline message caching, and abuse prevention. Secret Vault PINs are hashed before storage so your locked chats stay private on your account.
                </p>
                <p>
                  We <strong className="text-white">never sell your personal data</strong> to third-party ad brokers. Service providers we rely on (Clerk for authentication, Supabase for database/realtime, Cloudinary for media delivery, and YouTube embedded APIs for music playback) process data strictly to deliver app functionality.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white">3. Your Privacy Controls</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Switch between <strong className="text-zinc-100">Public</strong> and <strong className="text-zinc-100">Private</strong> account modes anytime in Settings.</li>
                  <li>Share Blinks or Sparks exclusively with your <strong className="text-zinc-100">Close Friends</strong> list.</li>
                  <li>Clear locally cached offline messages from Settings or sign out to purge local session storage.</li>
                  <li>Block, mute, restrict, or report accounts and content directly from profiles, Sparks, Blinks, or chat messages.</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">4. Contact &amp; Data Requests</h3>
                <p>
                  For account deletion, data inquiries, or privacy questions, contact the Tashaan team at{' '}
                  <span className="text-fuchsia-300 font-semibold">yashrajart1999@gmail.com</span>.
                </p>
              </section>
            </>
          )}

          {activeTab === 'terms' && (
            <>
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white">1. Using Tashaan</h3>
                <p>
                  By creating an account or using <strong className="text-white">Tashaan</strong>, you agree to these Terms of Service and our Community Guidelines. You must be at least <strong className="text-zinc-100">13 years old</strong> (or the minimum digital consent age in your region) to use the platform.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white">2. Your Content &amp; License</h3>
                <p>
                  You retain ownership of all original photos, text, voice notes, doodles, and Sparks you post on Tashaan. You grant Tashaan a limited, non-exclusive license to host, display, and deliver that content to the audiences you choose (public, followers, close friends, or private chat participants).
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white">3. Third-Party Media &amp; YouTube Playback</h3>
                <p>
                  Music Jams and Blink YouTube Video Songs use YouTube&apos;s authorized embedded player and Data API. By using music features inside Tashaan, you also agree to comply with YouTube&apos;s Terms of Service. Users may not bypass player restrictions or redistribute third-party copyrighted media.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white">4. Ephemeral Features &amp; Moderation</h3>
                <p>
                  24-hour Blinks, 24-hour Notes, and View-Once messages are designed to expire automatically after their timer or view window, though recipients could still capture screenshots externally—only share sensitive moments with people you trust.
                </p>
                <p>
                  We reserve the right to remove content or suspend accounts that violate our Community Guidelines, attempt unauthorized access, or disrupt platform stability.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">5. Service Availability</h3>
                <p>
                  Tashaan is provided &ldquo;as is&rdquo; while we continuously ship new features and improvements. Questions regarding these Terms can be sent to{' '}
                  <span className="text-fuchsia-300 font-semibold">yashrajart1999@gmail.com</span>.
                </p>
              </section>
            </>
          )}

          {activeTab === 'guidelines' && (
            <>
              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white">Keep Tashaan Expressive &amp; Safe</h3>
                <p>
                  Tashaan is built for real friends, creative moments, and lively circles. Help keep the community welcoming by following these core rules across chats, Sparks, Blinks, Notes, and voice calls:
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white">What Is Never Allowed</h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong className="text-zinc-100">Harassment, Bullying &amp; Threats:</strong> Targeted abuse, dogpiling, doxxing private info, or threatening behavior in DMs, groups, or comments.
                  </li>
                  <li>
                    <strong className="text-zinc-100">Hate Speech &amp; Discrimination:</strong> Attacks or dehumanizing content targeting race, religion, gender, sexual orientation, disability, or nationality.
                  </li>
                  <li>
                    <strong className="text-zinc-100">Non-Consensual or Explicit Content:</strong> Sharing intimate media without consent, sexually explicit imagery, or graphic violence.
                  </li>
                  <li>
                    <strong className="text-zinc-100">Scams, Spam &amp; Impersonation:</strong> Phishing links, automated spam floods, fake giveaways, or pretending to be another person or official brand.
                  </li>
                  <li>
                    <strong className="text-zinc-100">Illegal or Harmful Acts:</strong> Content promoting self-harm, illegal goods, or dangerous challenges.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white">Safety Tools Available to You</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong className="text-zinc-100">Report:</strong> Flag any profile, Spark, Blink, or chat message for moderation review.</li>
                  <li><strong className="text-zinc-100">Restrict &amp; Mute:</strong> Quiet unwanted notifications or hold restricted comments privately.</li>
                  <li><strong className="text-zinc-100">Hidden Words:</strong> Automatically filter out unwanted keywords or phrases from your comments.</li>
                  <li><strong className="text-zinc-100">Block:</strong> Immediately prevent someone from viewing your profile, Blinks, Sparks, or messaging you.</li>
                </ul>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
