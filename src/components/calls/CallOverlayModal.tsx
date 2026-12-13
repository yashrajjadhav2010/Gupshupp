import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Maximize2,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Radio,
  ShieldCheck,
  Speaker,
  Volume2,
  X,
} from 'lucide-react';
import { useCall } from '../../contexts/CallContext';
import {
  getUserVerificationTier,
  isElevatedVerificationTier,
  VerificationBadge,
} from '../common/VerificationBadge';

function formatCallDuration(totalSec: number): string {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CallOverlayModal() {
  const {
    activeCall,
    callError,
    clearCallError,
    isMuted,
    peerMuted,
    isMinimized,
    setIsMinimized,
    durationSec,
    localAudioLevel,
    remoteAudioLevel,
    speakerSupported,
    audioOutputs,
    selectedAudioOutputId,
    setAudioOutputDevice,
    acceptCall,
    declineCall,
    cancelCall,
    endCall,
    toggleMute,
    switchToFirewallRelay,
    audioPlaybackBlocked,
    resumeRemoteAudio,
  } = useCall();

  const [showOutputMenu, setShowOutputMenu] = useState(false);

  const stageLabel = (() => {
    if (!activeCall) return '';
    switch (activeCall.stage) {
      case 'requesting_mic':
        return 'Accessing microphone...';
      case 'outgoing_ringing':
        return 'Ringing...';
      case 'incoming_ringing':
        return 'Incoming voice call';
      case 'connecting':
        return 'Connecting peer-to-peer audio...';
      case 'reconnecting':
        return 'Reconnecting audio...';
      case 'active':
        return formatCallDuration(durationSec);
      case 'ended':
        return activeCall.endedReason || 'Call ended';
      default:
        return '';
    }
  })();

  const isRingingStage =
    activeCall?.stage === 'outgoing_ringing' || activeCall?.stage === 'incoming_ringing';
  const isLiveAudio =
    activeCall?.stage === 'active' ||
    activeCall?.stage === 'connecting' ||
    activeCall?.stage === 'reconnecting';

  const waveBars = [0.45, 0.85, 1.0, 0.72, 0.92, 0.58, 0.8];

  return (
    <>
      {/* Non-blocking Call Error Banner */}
      <AnimatePresence>
        {callError && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-1.5rem)] max-w-md rounded-2xl bg-[#14151f]/95 backdrop-blur-xl border border-rose-500/35 px-4 py-3 shadow-2xl flex items-start gap-3"
          >
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-white">Voice Call Notice</div>
              <p className="text-xs text-zinc-300 leading-relaxed mt-0.5">{callError}</p>
            </div>
            <button
              type="button"
              onClick={clearCallError}
              aria-label="Dismiss call notice"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimized Floating Pill (allows browsing chats during live call) */}
      <AnimatePresence>
        {activeCall && isMinimized && activeCall.stage !== 'incoming_ringing' && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[105] w-[calc(100%-1.5rem)] max-w-sm rounded-full bg-[#11121A]/95 backdrop-blur-2xl border border-fuchsia-500/35 px-3 py-2 shadow-2xl flex items-center justify-between gap-2.5"
          >
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
            >
              <div className="relative shrink-0">
                <img
                  src={activeCall.peer.avatar_url}
                  alt={activeCall.peer.display_name}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-white/15"
                />
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-[#11121A]" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                  <span className="truncate">{activeCall.peer.display_name}</span>
                  <VerificationBadge
                    tier={getUserVerificationTier(activeCall.peer)}
                    size="xs"
                  />
                </div>
                <div className="text-[11px] text-emerald-400 font-mono-num truncate">
                  {stageLabel}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  isMuted
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-white/10 text-white hover:bg-white/15'
                }`}
              >
                {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsMinimized(false)}
                aria-label="Expand call"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/15 text-zinc-200 flex items-center justify-center transition-colors"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={endCall}
                aria-label="End call"
                className="w-9 h-9 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center transition-colors"
              >
                <PhoneOff className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Incoming / Outgoing / Active Call Screen */}
      <AnimatePresence>
        {activeCall && (!isMinimized || activeCall.stage === 'incoming_ringing') && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-2xl flex items-center justify-center p-0 sm:p-6"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="relative w-full h-full sm:h-auto sm:max-w-md sm:min-h-[580px] bg-gradient-to-b from-[#141024] via-[#0c0d16] to-[#08090f] sm:rounded-[34px] border-0 sm:border sm:border-white/15 shadow-2xl overflow-hidden flex flex-col justify-between px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]"
            >
              {/* Soft Ambient Gradient Glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-gradient-to-br from-violet-600/25 via-fuchsia-500/20 to-cyan-500/10 blur-3xl"
              />

              {/* Top Bar */}
              <div className="relative z-10 flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-semibold text-zinc-300">
                  <Radio
                    className={`w-3.5 h-3.5 ${
                      activeCall.stage === 'active'
                        ? 'text-emerald-400 animate-pulse'
                        : 'text-fuchsia-400'
                    }`}
                  />
                  <span>
                    GupShup Voice
                    {activeCall.stage === 'active'
                      ? activeCall.connectionMode === 'relay'
                        ? ' · HTTPS Relay'
                        : ' · HD P2P'
                      : ''}
                  </span>
                </div>

                {activeCall.stage !== 'incoming_ringing' && activeCall.stage !== 'ended' && (
                  <button
                    type="button"
                    onClick={() => setIsMinimized(true)}
                    aria-label="Minimize call screen"
                    className="w-10 h-10 rounded-full bg-white/[0.07] hover:bg-white/15 text-zinc-200 flex items-center justify-center transition-colors"
                  >
                    <ChevronDown className="w-5 h-5" />
                  </button>
                )}
              </div>

              {/* Center Profile & Reactive Ring */}
              <div className="relative z-10 flex flex-col items-center text-center my-auto py-8">
                <div className="relative flex items-center justify-center mb-6">
                  {/* Animated Ripples while ringing */}
                  {isRingingStage && (
                    <>
                      <motion.span
                        animate={{ scale: [1, 1.55], opacity: [0.55, 0] }}
                        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
                        className="absolute w-32 h-32 rounded-full border border-fuchsia-400/50"
                      />
                      <motion.span
                        animate={{ scale: [1, 1.85], opacity: [0.35, 0] }}
                        transition={{
                          duration: 1.8,
                          repeat: Infinity,
                          delay: 0.5,
                          ease: 'easeOut',
                        }}
                        className="absolute w-32 h-32 rounded-full border border-violet-400/40"
                      />
                    </>
                  )}

                  {/* Reactive voice speaking halo */}
                  {isLiveAudio && (
                    <div
                      className="absolute w-36 h-36 rounded-full bg-gradient-to-tr from-violet-500/35 to-fuchsia-500/35 blur-md transition-transform duration-100"
                      style={{
                        transform: `scale(${1 + Math.min(0.32, remoteAudioLevel / 260)})`,
                        opacity: remoteAudioLevel > 5 ? 0.85 : 0.25,
                      }}
                    />
                  )}

                  <div className="relative w-32 h-32 rounded-full p-1 bg-gradient-to-tr from-violet-500 via-fuchsia-500 to-cyan-400 shadow-xl shadow-fuchsia-900/30">
                    <img
                      src={activeCall.peer.avatar_url}
                      alt={activeCall.peer.display_name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-full object-cover bg-[#11121A]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-center gap-1.5">
                  <h2 className="text-2xl font-extrabold text-white tracking-tight">
                    {activeCall.peer.display_name}
                  </h2>
                  <VerificationBadge
                    tier={getUserVerificationTier(activeCall.peer)}
                    size="md"
                    showLabel={isElevatedVerificationTier(getUserVerificationTier(activeCall.peer))}
                  />
                </div>
                <p className="text-xs text-zinc-400 mt-1">@{activeCall.peer.handle}</p>

                <div
                  className={`mt-3 text-sm font-semibold ${
                    activeCall.stage === 'active'
                      ? 'text-emerald-400 font-mono-num text-base'
                      : activeCall.stage === 'ended'
                      ? 'text-zinc-400'
                      : activeCall.stage === 'reconnecting'
                      ? 'text-amber-300'
                      : 'text-fuchsia-300'
                  }`}
                >
                  {stageLabel}
                </div>

                {/* Live Audio Equalizer / Peer Mute State */}
                {isLiveAudio && (
                  <div className="mt-4 flex flex-col items-center gap-2">
                    <div className="flex items-center justify-center gap-1 h-7">
                      {waveBars.map((mult, idx) => {
                        const energy = Math.max(remoteAudioLevel, localAudioLevel * 0.65);
                        const h = Math.max(5, Math.round(5 + (energy / 100) * 20 * mult));
                        return (
                          <span
                            key={idx}
                            className="w-1 rounded-full bg-gradient-to-t from-violet-500 to-fuchsia-400 transition-all duration-100"
                            style={{ height: `${h}px` }}
                          />
                        );
                      })}
                    </div>

                    {peerMuted && (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-[11px] font-semibold text-amber-300">
                        <MicOff className="w-3.5 h-3.5" />
                        <span>{activeCall.peer.display_name} muted their mic</span>
                      </div>
                    )}

                    {(activeCall.stage === 'connecting' || activeCall.stage === 'reconnecting') && (
                      <button
                        type="button"
                        onClick={switchToFirewallRelay}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 text-xs font-semibold text-violet-200 active:scale-95 transition-all"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-fuchsia-300" />
                        <span>Behind a firewall? Switch to HTTPS Relay</span>
                      </button>
                    )}

                    {audioPlaybackBlocked && (
                      <button
                        type="button"
                        onClick={resumeRemoteAudio}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-bold text-emerald-300 active:scale-95 transition-all"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Tap to enable call audio</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Audio Output Picker Popover (when supported) */}
              {showOutputMenu && (
                <div className="relative z-20 mb-4 rounded-2xl bg-[#161826]/95 border border-white/15 p-3 shadow-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Speaker className="w-3.5 h-3.5 text-fuchsia-400" />
                      <span>Audio Output</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowOutputMenu(false)}
                      className="text-zinc-400 hover:text-white p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {speakerSupported && audioOutputs.length > 0 ? (
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {audioOutputs.map((dev) => {
                        const selected = selectedAudioOutputId === dev.deviceId;
                        return (
                          <button
                            key={dev.deviceId}
                            type="button"
                            onClick={() => {
                              void setAudioOutputDevice(dev.deviceId);
                              setShowOutputMenu(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs transition-colors ${
                              selected
                                ? 'bg-violet-600/25 text-white border border-violet-500/40'
                                : 'bg-white/[0.04] text-zinc-300 hover:bg-white/10'
                            }`}
                          >
                            <span className="truncate">{dev.label}</span>
                            {selected && <Check className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      Audio output routing is managed by your device&apos;s system controls on this
                      browser (e.g., iOS Control Center or Bluetooth settings).
                    </p>
                  )}
                </div>
              )}

              {/* Bottom Action Controls */}
              <div className="relative z-10">
                {activeCall.stage === 'incoming_ringing' ? (
                  <div className="flex items-center justify-center gap-12 pt-2">
                    <div className="flex flex-col items-center gap-2">
                      <button
                        type="button"
                        onClick={declineCall}
                        aria-label="Decline call"
                        className="w-16 h-16 rounded-full bg-rose-500 hover:bg-rose-600 active:scale-95 text-white shadow-lg shadow-rose-900/40 flex items-center justify-center transition-all"
                      >
                        <PhoneOff className="w-7 h-7" />
                      </button>
                      <span className="text-xs font-semibold text-zinc-300">Decline</span>
                    </div>

                    <div className="flex flex-col items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void acceptCall()}
                        aria-label="Accept call"
                        className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-white shadow-lg shadow-emerald-900/40 flex items-center justify-center animate-pulse transition-all"
                      >
                        <Phone className="w-7 h-7" />
                      </button>
                      <span className="text-xs font-semibold text-white">Accept</span>
                    </div>
                  </div>
                ) : activeCall.stage === 'ended' ? (
                  <div className="flex justify-center pt-2">
                    <div className="px-4 py-2 rounded-full bg-white/[0.07] text-xs font-semibold text-zinc-300">
                      Call closed
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-5 pt-2">
                    <div className="flex flex-col items-center gap-1.5">
                      <button
                        type="button"
                        onClick={toggleMute}
                        aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                        className={`w-14 h-14 rounded-full flex items-center justify-center active:scale-95 transition-all border ${
                          isMuted
                            ? 'bg-white text-zinc-950 border-white'
                            : 'bg-white/10 hover:bg-white/15 text-white border-white/10'
                        }`}
                      >
                        {isMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
                      </button>
                      <span className="text-[11px] font-medium text-zinc-400">
                        {isMuted ? 'Unmute' : 'Mute'}
                      </span>
                    </div>

                    <div className="flex flex-col items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowOutputMenu((s) => !s)}
                        aria-label="Audio output"
                        className={`w-14 h-14 rounded-full flex items-center justify-center active:scale-95 transition-all border ${
                          showOutputMenu
                            ? 'bg-violet-600/35 text-white border-violet-400/50'
                            : 'bg-white/10 hover:bg-white/15 text-white border-white/10'
                        }`}
                      >
                        <Volume2 className="w-6 h-6" />
                      </button>
                      <span className="text-[11px] font-medium text-zinc-400">Audio</span>
                    </div>

                    <div className="flex flex-col items-center gap-1.5">
                      <button
                        type="button"
                        onClick={
                          activeCall.stage === 'outgoing_ringing' ? cancelCall : endCall
                        }
                        aria-label={
                          activeCall.stage === 'outgoing_ringing' ? 'Cancel call' : 'End call'
                        }
                        className="w-16 h-16 rounded-full bg-rose-500 hover:bg-rose-600 active:scale-95 text-white shadow-lg shadow-rose-900/40 flex items-center justify-center transition-all"
                      >
                        <PhoneOff className="w-7 h-7" />
                      </button>
                      <span className="text-[11px] font-semibold text-rose-300">
                        {activeCall.stage === 'outgoing_ringing' ? 'Cancel' : 'End'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
