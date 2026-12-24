import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  ActiveCallSession,
  CallLog,
  CallParticipantInfo,
  CallStatus,
  UserProfile,
} from '../types';
import { useApp } from './AppContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { getUserAvatarFallback } from '../services/avatarService';
import {
  RelayAudioTransport,
  unlockCallAudioElements,
} from '../services/audioRelayService';
import { triggerRemoteWebPush } from '../services/pushService';
import {
  playCallConnectedTone,
  playCallEndedTone,
  showBrowserNotification,
  startIncomingRingtone,
  startOutgoingRingtone,
  stopCallTones,
} from '../services/soundService';

export interface AudioOutputDevice {
  deviceId: string;
  label: string;
}

interface CallContextValue {
  activeCall: ActiveCallSession | null;
  callError: string | null;
  clearCallError: () => void;
  isMuted: boolean;
  peerMuted: boolean;
  isMinimized: boolean;
  setIsMinimized: (val: boolean) => void;
  durationSec: number;
  localAudioLevel: number;
  remoteAudioLevel: number;
  speakerSupported: boolean;
  audioOutputs: AudioOutputDevice[];
  selectedAudioOutputId: string;
  setAudioOutputDevice: (deviceId: string) => Promise<void>;
  socketConnected: boolean;
  callOnlineUserIds: Set<string>;
  callHistory: CallLog[];
  missedCallsCount: number;
  clearMissedBadge: () => void;
  refreshCallHistory: () => Promise<void>;
  startCall: (targetUser: UserProfile, chatId?: string | null) => Promise<void>;
  acceptCall: () => Promise<void>;
  declineCall: () => void;
  cancelCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  firewallRelayMode: boolean;
  setFirewallRelayMode: (enabled: boolean) => void;
  switchToFirewallRelay: () => void;
  audioPlaybackBlocked: boolean;
  resumeRemoteAudio: () => void;
  remoteAudioRef: React.RefObject<HTMLAudioElement | null>;
  getSocket: () => Socket | null;
  resolveAuthToken: () => Promise<string | null>;
}

const CallContext = createContext<CallContextValue | null>(null);

// Strictly zero-cost public STUN configuration (no paid TURN / calling APIs)
const FREE_STUN_ICE_SERVERS: RTCIceServer[] = [
  {
    urls: [
      'stun:stun.l.google.com:19302',
      'stun:stun1.l.google.com:19302',
    ],
  },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

const HISTORY_CACHE_PREFIX = 'gupshup_call_history_v1_';
const FIREWALL_RELAY_PREF_KEY = 'gupshup_firewall_relay_mode_v1';

function toParticipant(user: UserProfile): CallParticipantInfo {
  return {
    id: user.id,
    handle: user.handle,
    display_name: user.display_name,
    avatar_url: user.avatar_url || getUserAvatarFallback(user.handle),
    is_verified: user.is_verified,
    badges: user.badges,
  };
}

function mapMicErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : (err as { name?: string })?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Microphone permission was denied. Please allow microphone access in your browser settings to place or answer voice calls.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone was detected on this device.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Your microphone is currently in use by another application.';
  }
  if (name === 'SecurityError') {
    return 'Voice calling requires HTTPS or localhost for microphone access.';
  }
  return err instanceof Error && err.message
    ? err.message
    : 'Unable to access microphone for voice calling.';
}

function isJwtExpiringSoon(token: string, bufferSec = 15): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    if (typeof payload.exp !== 'number') return false;
    return Math.floor(Date.now() / 1000) + bufferSec >= payload.exp;
  } catch {
    return true;
  }
}

export function CallProvider({
  children,
  getAuthToken,
}: {
  children: React.ReactNode;
  getAuthToken?: (options?: { skipCache?: boolean }) => Promise<string | null>;
}) {
  const { isPreviewMode, currentUser, blockedUsers, soundEnabled } = useApp();

  const [activeCall, setActiveCall] = useState<ActiveCallSession | null>(null);
  const [callError, setCallError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [peerMuted, setPeerMuted] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [localAudioLevel, setLocalAudioLevel] = useState(0);
  const [remoteAudioLevel, setRemoteAudioLevel] = useState(0);
  const [audioOutputs, setAudioOutputs] = useState<AudioOutputDevice[]>([]);
  const [selectedAudioOutputId, setSelectedAudioOutputId] = useState<string>('default');
  const [socketConnected, setSocketConnected] = useState(false);
  const [callOnlineUserIds, setCallOnlineUserIds] = useState<Set<string>>(new Set());
  const [callHistory, setCallHistory] = useState<CallLog[]>([]);
  const [missedCallsCount, setMissedCallsCount] = useState(0);
  const [audioPlaybackBlocked, setAudioPlaybackBlocked] = useState(false);
  const [firewallRelayMode, setFirewallRelayModeState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(FIREWALL_RELAY_PREF_KEY) === '1';
    } catch {
      return false;
    }
  });

  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const activeCallRef = useRef<ActiveCallSession | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  const peerMutedRef = useRef(peerMuted);
  const firewallRelayModeRef = useRef(firewallRelayMode);
  const currentUserRef = useRef(currentUser);
  const blockedUsersRef = useRef(blockedUsers);
  const getAuthTokenRef = useRef(getAuthToken);
  const authTokenRef = useRef<string | null>(null);
  const previewTokenCacheRef = useRef<{ userId: string; token: string } | null>(null);
  const iceRestartAttemptedRef = useRef(false);
  const connectedTonePlayedForCallRef = useRef<string | null>(null);
  const callTransportRef = useRef<'socket' | 'realtime'>('socket');
  const lastSocketErrorRef = useRef<string | null>(null);
  const outboundRealtimeRef = useRef<
    Map<string, { channel: RealtimeChannel; ready: Promise<void> }>
  >(new Map());
  const pendingRealtimePingsRef = useRef<Map<string, (info: { busy: boolean }) => void>>(
    new Map()
  );
  const realtimeRingTimeoutRef = useRef<number | null>(null);
  const disconnectCleanupTimerRef = useRef<number | null>(null);
  const connectTimeoutRef = useRef<number | null>(null);
  const midConnectRestartTimerRef = useRef<number | null>(null);
  const audioLevelFrameRef = useRef<number | null>(null);
  const meterAudioCtxRef = useRef<AudioContext | null>(null);
  const meterClonedTracksRef = useRef<MediaStreamTrack[]>([]);
  const playbackAudioCtxRef = useRef<AudioContext | null>(null);
  const relayTransportRef = useRef<RelayAudioTransport | null>(null);
  const relayActiveForCallRef = useRef<string | null>(null);
  const statsMonitorTimerRef = useRef<number | null>(null);
  const endedDismissTimerRef = useRef<number | null>(null);

  const speakerSupported = useMemo(() => {
    if (typeof HTMLMediaElement === 'undefined') return false;
    return 'setSinkId' in HTMLMediaElement.prototype;
  }, []);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    peerMutedRef.current = peerMuted;
  }, [peerMuted]);

  useEffect(() => {
    firewallRelayModeRef.current = firewallRelayMode;
  }, [firewallRelayMode]);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    blockedUsersRef.current = blockedUsers;
  }, [blockedUsers]);

  useEffect(() => {
    getAuthTokenRef.current = getAuthToken;
  }, [getAuthToken]);

  const setFirewallRelayMode = useCallback((enabled: boolean) => {
    setFirewallRelayModeState(enabled);
    firewallRelayModeRef.current = enabled;
    try {
      localStorage.setItem(FIREWALL_RELAY_PREF_KEY, enabled ? '1' : '0');
    } catch {
      // Ignore storage error
    }
  }, []);

  const clearCallError = useCallback(() => setCallError(null), []);
  const clearMissedBadge = useCallback(() => setMissedCallsCount(0), []);

  // Load cached call history per user for instant display
  useEffect(() => {
    if (!currentUser) {
      setCallHistory([]);
      return;
    }
    try {
      const raw = localStorage.getItem(`${HISTORY_CACHE_PREFIX}${currentUser.id}`);
      if (raw) {
        const parsed = JSON.parse(raw) as CallLog[];
        if (Array.isArray(parsed)) setCallHistory(parsed);
      }
    } catch {
      // Ignore corrupt cache
    }
  }, [currentUser?.id]);

  // Persist call history cache
  useEffect(() => {
    if (!currentUser) return;
    try {
      localStorage.setItem(
        `${HISTORY_CACHE_PREFIX}${currentUser.id}`,
        JSON.stringify(callHistory.slice(0, 60))
      );
    } catch {
      // Ignore storage limits
    }
  }, [callHistory, currentUser?.id]);

  const resolveCallAuthToken = useCallback(async (): Promise<string | null> => {
    const user = currentUserRef.current;
    if (!user) return null;
    if (!isPreviewMode && getAuthTokenRef.current) {
      let clerkToken = await getAuthTokenRef.current().catch(() => null);
      if (!clerkToken || isJwtExpiringSoon(clerkToken, 15)) {
        clerkToken = await getAuthTokenRef.current({ skipCache: true }).catch(() => clerkToken);
      }
      if (!clerkToken) {
        await new Promise((r) => window.setTimeout(r, 350));
        clerkToken = (await getAuthTokenRef.current?.({ skipCache: true }).catch(() => null)) || null;
      }
      authTokenRef.current = clerkToken;
      return clerkToken;
    }
    if (
      previewTokenCacheRef.current &&
      previewTokenCacheRef.current.userId === user.id
    ) {
      return previewTokenCacheRef.current.token;
    }
    const res = await fetch('/api/calls/preview-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: user.id,
        ...toParticipant(user),
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { token?: string };
    if (!data.token) return null;
    previewTokenCacheRef.current = { userId: user.id, token: data.token };
    authTokenRef.current = data.token;
    return data.token;
  }, [isPreviewMode]);

  const refreshCallHistory = useCallback(async () => {
    if (!currentUser) return;
    try {
      const token = await resolveCallAuthToken();
      if (!token) return;
      const res = await fetch('/api/calls/history', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { logs?: CallLog[] };
      if (Array.isArray(data.logs)) {
        setCallHistory(data.logs);
      }
    } catch {
      // Ignore transient network errors
    }
  }, [currentUser, resolveCallAuthToken]);

  const stopAudioMeter = useCallback(() => {
    if (audioLevelFrameRef.current !== null) {
      window.cancelAnimationFrame(audioLevelFrameRef.current);
      audioLevelFrameRef.current = null;
    }
    for (const t of meterClonedTracksRef.current) {
      try {
        t.stop();
      } catch {
        // Ignore
      }
    }
    meterClonedTracksRef.current = [];
    if (meterAudioCtxRef.current) {
      meterAudioCtxRef.current.close().catch(() => {});
      meterAudioCtxRef.current = null;
    }
    setLocalAudioLevel(0);
    setRemoteAudioLevel(0);
  }, []);

  const startAudioMeter = useCallback(
    (localStream: MediaStream | null, remoteStream: MediaStream | null) => {
      stopAudioMeter();
      if (typeof window === 'undefined') return;
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;

      try {
        const ctx = new Ctx();
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        meterAudioCtxRef.current = ctx;

        const createAnalyser = (stream: MediaStream | null) => {
          if (!stream || stream.getAudioTracks().length === 0) return null;
          // Clone tracks so Web Audio AnalyserNode never interferes with <audio> or RTCPeerConnection sinks
          const clonedTracks = stream.getAudioTracks().map((t) => t.clone());
          meterClonedTracksRef.current.push(...clonedTracks);
          const clonedStream = new MediaStream(clonedTracks);
          const src = ctx.createMediaStreamSource(clonedStream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          src.connect(analyser);
          return {
            analyser,
            data: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)),
          };
        };

        const localMeter = createAnalyser(localStream);
        const remoteMeter = createAnalyser(remoteStream);
        if (!localMeter && !remoteMeter) return;

        const computeLevel = (
          meter: { analyser: AnalyserNode; data: Uint8Array<ArrayBuffer> } | null
        ) => {
          if (!meter) return 0;
          meter.analyser.getByteFrequencyData(meter.data);
          let sum = 0;
          for (let i = 0; i < meter.data.length; i++) sum += meter.data[i];
          const avg = sum / meter.data.length;
          return Math.min(100, Math.round((avg / 95) * 100));
        };

        const tick = () => {
          setLocalAudioLevel(computeLevel(localMeter));
          setRemoteAudioLevel(computeLevel(remoteMeter));
          audioLevelFrameRef.current = window.requestAnimationFrame(tick);
        };
        audioLevelFrameRef.current = window.requestAnimationFrame(tick);
      } catch {
        // Ignore meter setup restrictions
      }
    },
    [stopAudioMeter]
  );

  const sendRealtimeSignal = useCallback(
    async (targetUserId: string, event: string, payload: Record<string, unknown>): Promise<boolean> => {
      if (!isSupabaseConfigured || !targetUserId) return false;
      try {
        let entry = outboundRealtimeRef.current.get(targetUserId);
        if (!entry) {
          const ch = supabase.channel(`gupshup-call-user:${targetUserId}`, {
            config: { broadcast: { self: false } },
          });
          const ready = new Promise<void>((resolve) => {
            if ((ch as unknown as { state?: string }).state === 'joined') {
              resolve();
              return;
            }
            const timeout = window.setTimeout(resolve, 2500);
            ch.subscribe((status) => {
              if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                window.clearTimeout(timeout);
                resolve();
              }
            });
          });
          entry = { channel: ch, ready };
          outboundRealtimeRef.current.set(targetUserId, entry);
        }
        await entry.ready;
        const result = await entry.channel.send({
          type: 'broadcast',
          event,
          payload: {
            ...payload,
            fromUserId: currentUserRef.current?.id || '',
          },
        });
        return result === 'ok';
      } catch {
        return false;
      }
    },
    []
  );

  const closeOutboundRealtime = useCallback(() => {
    for (const entry of outboundRealtimeRef.current.values()) {
      try {
        void supabase.removeChannel(entry.channel);
      } catch {
        // Ignore
      }
    }
    outboundRealtimeRef.current.clear();
  }, []);

  const emitPeerSignal = useCallback(
    (peerId: string | undefined, event: string, payload: Record<string, unknown>) => {
      if (callTransportRef.current === 'realtime') {
        if (peerId) {
          void sendRealtimeSignal(peerId, event, payload);
        }
        return;
      }
      socketRef.current?.emit(event, payload);
    },
    [sendRealtimeSignal]
  );

  const recordLocalRealtimeLog = useCallback((log: CallLog) => {
    setCallHistory((prev) => [log, ...prev.filter((c) => c.id !== log.id)].slice(0, 60));
    if (isSupabaseConfigured) {
      supabase
        .from('call_logs')
        .upsert(log)
        .then(() => {});
    }
  }, []);

  const cleanupPeerAndMedia = useCallback(() => {
    stopCallTones();
    stopAudioMeter();
    if (realtimeRingTimeoutRef.current !== null) {
      window.clearTimeout(realtimeRingTimeoutRef.current);
      realtimeRingTimeoutRef.current = null;
    }
    if (disconnectCleanupTimerRef.current !== null) {
      window.clearTimeout(disconnectCleanupTimerRef.current);
      disconnectCleanupTimerRef.current = null;
    }
    if (connectTimeoutRef.current !== null) {
      window.clearTimeout(connectTimeoutRef.current);
      connectTimeoutRef.current = null;
    }
    if (midConnectRestartTimerRef.current !== null) {
      window.clearTimeout(midConnectRestartTimerRef.current);
      midConnectRestartTimerRef.current = null;
    }
    if (statsMonitorTimerRef.current !== null) {
      window.clearInterval(statsMonitorTimerRef.current);
      statsMonitorTimerRef.current = null;
    }
    if (relayTransportRef.current) {
      relayTransportRef.current.stop();
      relayTransportRef.current = null;
    }
    relayActiveForCallRef.current = null;
    iceRestartAttemptedRef.current = false;
    connectedTonePlayedForCallRef.current = null;
    pendingIceRef.current = [];
    closeOutboundRealtime();

    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.oniceconnectionstatechange = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // Ignore close errors
      }
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // Ignore
        }
      });
      localStreamRef.current = null;
    }

    remoteStreamRef.current = null;
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }

    setAudioPlaybackBlocked(false);
    setIsMuted(false);
    setPeerMuted(false);
    setIsMinimized(false);
  }, [closeOutboundRealtime, stopAudioMeter]);

  const primeRemoteAudioPlayback = useCallback(() => {
    const audioEl = remoteAudioRef.current;
    playbackAudioCtxRef.current = unlockCallAudioElements(audioEl, playbackAudioCtxRef.current);
    if (audioEl && audioEl.srcObject) {
      audioEl.muted = false;
      audioEl.volume = 1;
      audioEl
        .play()
        .then(() => setAudioPlaybackBlocked(false))
        .catch(() => {});
    }
  }, []);

  const resumeRemoteAudio = useCallback(() => {
    const audioEl = remoteAudioRef.current;
    playbackAudioCtxRef.current = unlockCallAudioElements(audioEl, playbackAudioCtxRef.current);
    if (!audioEl) return;
    audioEl.muted = false;
    audioEl.volume = 1;
    audioEl
      .play()
      .then(() => setAudioPlaybackBlocked(false))
      .catch((err) => {
        setCallError(
          err instanceof Error
            ? `Unable to play call audio: ${err.message}`
            : 'Tap again to enable speaker audio.'
        );
      });
  }, []);

  const enumerateOutputs = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const outputs = devices
        .filter((d) => d.kind === 'audiooutput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || (d.deviceId === 'default' ? 'System Default Speaker' : `Audio Output ${idx + 1}`),
        }));
      setAudioOutputs(outputs);
    } catch {
      // Ignore enumerate failure
    }
  }, []);

  const setAudioOutputDevice = useCallback(
    async (deviceId: string) => {
      setSelectedAudioOutputId(deviceId);
      const audioEl = remoteAudioRef.current as
        | (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> })
        | null;
      if (audioEl && typeof audioEl.setSinkId === 'function') {
        try {
          await audioEl.setSinkId(deviceId);
        } catch (err) {
          setCallError(
            err instanceof Error
              ? `Could not switch audio output: ${err.message}`
              : 'Could not switch audio output device.'
          );
        }
      }
    },
    []
  );

  const acquireMicrophone = useCallback(async (): Promise<MediaStream> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('Voice calling is not supported or requires HTTPS in this browser.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });
    localStreamRef.current = stream;
    void enumerateOutputs();
    return stream;
  }, [enumerateOutputs]);

  const flushPendingIce = useCallback(async (pc: RTCPeerConnection) => {
    if (!pc.remoteDescription) return;
    const queued = [...pendingIceRef.current];
    pendingIceRef.current = [];
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale ICE candidate
      }
    }
  }, []);

  const activateRelayMode = useCallback(
    (callId: string, notifyPeer: boolean) => {
      const cur = activeCallRef.current;
      const localStream = localStreamRef.current;
      if (!cur || cur.callId !== callId || !localStream) return;
      if (relayActiveForCallRef.current === callId) return;
      relayActiveForCallRef.current = callId;

      if (connectTimeoutRef.current !== null) {
        window.clearTimeout(connectTimeoutRef.current);
        connectTimeoutRef.current = null;
      }
      if (midConnectRestartTimerRef.current !== null) {
        window.clearTimeout(midConnectRestartTimerRef.current);
        midConnectRestartTimerRef.current = null;
      }
      if (disconnectCleanupTimerRef.current !== null) {
        window.clearTimeout(disconnectCleanupTimerRef.current);
        disconnectCleanupTimerRef.current = null;
      }
      if (statsMonitorTimerRef.current !== null) {
        window.clearInterval(statsMonitorTimerRef.current);
        statsMonitorTimerRef.current = null;
      }

      // Close stagnant P2P connection so audio never doubles if ICE wakes up later
      if (pcRef.current) {
        try {
          pcRef.current.onicecandidate = null;
          pcRef.current.ontrack = null;
          pcRef.current.oniceconnectionstatechange = null;
          pcRef.current.onconnectionstatechange = null;
          pcRef.current.close();
        } catch {
          // Ignore
        }
        pcRef.current = null;
      }
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = null;
      }
      stopAudioMeter();

      if (notifyPeer) {
        emitPeerSignal(cur.peer.id, 'call:relay-mode', { callId, active: true });
      }

      const transport = new RelayAudioTransport();
      const initiallyMuted = localStream.getAudioTracks().every((t) => !t.enabled);
      transport.setMuted(initiallyMuted);
      relayTransportRef.current = transport;
      playbackAudioCtxRef.current = transport.start(
        localStream,
        playbackAudioCtxRef.current,
        (frame, localLvl) => {
          setLocalAudioLevel(localLvl);
          emitPeerSignal(cur.peer.id, 'call:relay-audio', { callId, frame });
        },
        (remoteLvl) => {
          setRemoteAudioLevel(remoteLvl);
        }
      );

      setAudioPlaybackBlocked(false);
      setActiveCall((prev) =>
        prev && prev.callId === callId
          ? { ...prev, stage: 'active', status: 'active', connectionMode: 'relay' }
          : prev
      );
      if (connectedTonePlayedForCallRef.current !== callId) {
        connectedTonePlayedForCallRef.current = callId;
        playCallConnectedTone(soundEnabledRef.current);
      }
    },
    [emitPeerSignal, stopAudioMeter]
  );

  const setupPeerConnection = useCallback(
    (callId: string, isCaller: boolean): RTCPeerConnection => {
      if (pcRef.current) {
        try {
          pcRef.current.close();
        } catch {
          // Ignore
        }
      }
      if (statsMonitorTimerRef.current !== null) {
        window.clearInterval(statsMonitorTimerRef.current);
        statsMonitorTimerRef.current = null;
      }

      const pc = new RTCPeerConnection({
        iceServers: FREE_STUN_ICE_SERVERS,
        iceCandidatePoolSize: 2,
      });

      pcRef.current = pc;
      iceRestartAttemptedRef.current = false;

      const localStream = localStreamRef.current;
      if (localStream) {
        localStream.getAudioTracks().forEach((track) => {
          track.enabled = true;
          pc.addTrack(track, localStream);
        });
      }

      const ensureRemoteAudioPlaying = () => {
        const audioEl = remoteAudioRef.current;
        const stream = remoteStreamRef.current;
        if (!audioEl || !stream) return;
        if (audioEl.srcObject !== stream) {
          audioEl.srcObject = stream;
        }
        audioEl.muted = false;
        audioEl.volume = 1;
        audioEl
          .play()
          .then(() => setAudioPlaybackBlocked(false))
          .catch(() => {
            setAudioPlaybackBlocked(true);
          });
      };

      let hasSrflxCandidate = false;
      let stunErrorCount = 0;

      const accelerateFirewallFallback = (delayMs: number) => {
        if (relayActiveForCallRef.current === callId || pcRef.current !== pc) return;
        if (['connected', 'completed'].includes(pc.iceConnectionState) || pc.connectionState === 'connected') {
          return;
        }
        if (connectTimeoutRef.current !== null) {
          window.clearTimeout(connectTimeoutRef.current);
        }
        connectTimeoutRef.current = window.setTimeout(() => {
          const cur = activeCallRef.current;
          if (
            cur &&
            cur.callId === callId &&
            pcRef.current === pc &&
            relayActiveForCallRef.current !== callId &&
            !['connected', 'completed'].includes(pc.iceConnectionState) &&
            pc.connectionState !== 'connected'
          ) {
            activateRelayMode(callId, true);
          }
        }, delayMs);
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          if (
            event.candidate.type === 'srflx' ||
            event.candidate.type === 'prflx' ||
            event.candidate.type === 'relay'
          ) {
            hasSrflxCandidate = true;
          }
          const cur = activeCallRef.current;
          if (!cur || cur.callId !== callId) return;
          emitPeerSignal(cur.peer.id, 'webrtc:ice-candidate', {
            callId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.onicecandidateerror = () => {
        stunErrorCount += 1;
        if (stunErrorCount >= 2 && !hasSrflxCandidate) {
          accelerateFirewallFallback(1_800);
        }
      };

      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete' && !hasSrflxCandidate) {
          accelerateFirewallFallback(1_800);
        }
      };

      pc.ontrack = (event) => {
        const remoteStream =
          event.streams && event.streams[0]
            ? event.streams[0]
            : new MediaStream([event.track]);
        remoteStreamRef.current = remoteStream;
        ensureRemoteAudioPlaying();
        startAudioMeter(localStreamRef.current, remoteStream);
      };

      // Monitor WebRTC media packets (including one-way firewalls where only bytesIn OR bytesOut is blocked)
      let zeroInTicks = 0;
      let zeroOutTicks = 0;
      let stalledInTicks = 0;
      let prevBytesIn = 0;
      statsMonitorTimerRef.current = window.setInterval(async () => {
        if (pcRef.current !== pc || relayActiveForCallRef.current === callId) return;
        const cur = activeCallRef.current;
        if (!cur || cur.callId !== callId) return;
        if (!['connected', 'completed'].includes(pc.iceConnectionState)) return;
        try {
          const stats = await pc.getStats();
          let bytesIn = 0;
          let bytesOut = 0;
          stats.forEach((report) => {
            if (report.type === 'inbound-rtp' && report.kind === 'audio') {
              bytesIn += Number(report.bytesReceived || 0);
            } else if (report.type === 'outbound-rtp' && report.kind === 'audio') {
              bytesOut += Number(report.bytesSent || 0);
            }
          });

          zeroInTicks = bytesIn === 0 ? zeroInTicks + 1 : 0;
          zeroOutTicks = bytesOut === 0 ? zeroOutTicks + 1 : 0;

          if (bytesIn > 0 && bytesIn === prevBytesIn && !peerMutedRef.current) {
            stalledInTicks += 1;
          } else {
            stalledInTicks = 0;
          }
          prevBytesIn = bytesIn;

          if (zeroInTicks >= 3 || zeroOutTicks >= 3 || stalledInTicks >= 4) {
            activateRelayMode(callId, true);
          }
        } catch {
          // Ignore getStats errors
        }
      }, 1500);

      if (isCaller) {
        midConnectRestartTimerRef.current = window.setTimeout(() => {
          const cur = activeCallRef.current;
          if (
            cur &&
            cur.callId === callId &&
            pcRef.current === pc &&
            relayActiveForCallRef.current !== callId &&
            !iceRestartAttemptedRef.current &&
            !['connected', 'completed'].includes(pc.iceConnectionState) &&
            pc.connectionState !== 'connected'
          ) {
            iceRestartAttemptedRef.current = true;
            try {
              pc.restartIce();
              pc.createOffer({ iceRestart: true, offerToReceiveAudio: true })
                .then((offer) => pc.setLocalDescription(offer))
                .then(() => {
                  if (pc.localDescription) {
                    emitPeerSignal(cur.peer.id, 'webrtc:offer', {
                      callId,
                      sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
                    });
                  }
                })
                .catch(() => {});
            } catch {
              // Ignore
            }
          }
        }, 2_600);
      }

      // If direct P2P cannot connect within 5.0s (e.g. firewall/symmetric NAT/CGNAT), switch seamlessly to HTTPS relay audio
      connectTimeoutRef.current = window.setTimeout(() => {
        const cur = activeCallRef.current;
        if (
          cur &&
          cur.callId === callId &&
          pcRef.current === pc &&
          relayActiveForCallRef.current !== callId &&
          !['connected', 'completed'].includes(pc.iceConnectionState) &&
          pc.connectionState !== 'connected'
        ) {
          activateRelayMode(callId, true);
        }
      }, 5_000);

      pc.oniceconnectionstatechange = () => {
        const state = pc.iceConnectionState;
        const cur = activeCallRef.current;
        if (!cur || cur.callId !== callId || relayActiveForCallRef.current === callId) return;

        if (state === 'connected' || state === 'completed') {
          if (connectTimeoutRef.current !== null) {
            window.clearTimeout(connectTimeoutRef.current);
            connectTimeoutRef.current = null;
          }
          if (midConnectRestartTimerRef.current !== null) {
            window.clearTimeout(midConnectRestartTimerRef.current);
            midConnectRestartTimerRef.current = null;
          }
          if (disconnectCleanupTimerRef.current !== null) {
            window.clearTimeout(disconnectCleanupTimerRef.current);
            disconnectCleanupTimerRef.current = null;
          }
          ensureRemoteAudioPlaying();
          setActiveCall((prev) =>
            prev && prev.callId === callId
              ? { ...prev, stage: 'active', status: 'active', connectionMode: 'p2p' }
              : prev
          );
          if (connectedTonePlayedForCallRef.current !== callId) {
            connectedTonePlayedForCallRef.current = callId;
            playCallConnectedTone(soundEnabledRef.current);
          }
        } else if (state === 'disconnected') {
          setActiveCall((prev) =>
            prev && prev.callId === callId ? { ...prev, stage: 'reconnecting' } : prev
          );
          if (!iceRestartAttemptedRef.current && isCaller) {
            iceRestartAttemptedRef.current = true;
            try {
              pc.restartIce();
              pc.createOffer({ iceRestart: true })
                .then((offer) => pc.setLocalDescription(offer))
                .then(() => {
                  if (pc.localDescription) {
                    emitPeerSignal(cur.peer.id, 'webrtc:offer', {
                      callId,
                      sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
                    });
                  }
                })
                .catch(() => {});
            } catch {
              // Ignore
            }
          }
          if (disconnectCleanupTimerRef.current === null) {
            disconnectCleanupTimerRef.current = window.setTimeout(() => {
              if (
                pcRef.current === pc &&
                relayActiveForCallRef.current !== callId &&
                ['disconnected', 'failed', 'closed'].includes(pc.iceConnectionState)
              ) {
                activateRelayMode(callId, true);
              }
            }, 5000);
          }
        } else if (state === 'failed') {
          activateRelayMode(callId, true);
        }
      };

      pc.onconnectionstatechange = () => {
        if (relayActiveForCallRef.current === callId) return;
        if (pc.connectionState === 'connected') {
          if (connectTimeoutRef.current !== null) {
            window.clearTimeout(connectTimeoutRef.current);
            connectTimeoutRef.current = null;
          }
          if (midConnectRestartTimerRef.current !== null) {
            window.clearTimeout(midConnectRestartTimerRef.current);
            midConnectRestartTimerRef.current = null;
          }
          ensureRemoteAudioPlaying();
          setActiveCall((prev) =>
            prev && prev.callId === callId
              ? { ...prev, stage: 'active', status: 'active', connectionMode: 'p2p' }
              : prev
          );
          if (connectedTonePlayedForCallRef.current !== callId) {
            connectedTonePlayedForCallRef.current = callId;
            playCallConnectedTone(soundEnabledRef.current);
          }
        } else if (pc.connectionState === 'failed') {
          activateRelayMode(callId, true);
        }
      };

      return pc;
    },
    [activateRelayMode, emitPeerSignal, startAudioMeter]
  );

  // Manage live call duration counter
  useEffect(() => {
    if (!activeCall || !['active', 'reconnecting', 'connecting'].includes(activeCall.stage)) {
      setDurationSec(0);
      return;
    }
    if (!activeCall.answeredAt) {
      setDurationSec(0);
      return;
    }
    const updateElapsed = () => {
      const answeredMs = Date.parse(activeCall.answeredAt!);
      setDurationSec(Math.max(0, Math.floor((Date.now() - answeredMs) / 1000)));
    };
    updateElapsed();
    const timer = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(timer);
  }, [activeCall?.callId, activeCall?.stage, activeCall?.answeredAt]);

  const acquireMicrophoneRef = useRef(acquireMicrophone);
  const setupPeerConnectionRef = useRef(setupPeerConnection);
  const flushPendingIceRef = useRef(flushPendingIce);
  const refreshCallHistoryRef = useRef(refreshCallHistory);
  const cleanupPeerAndMediaRef = useRef(cleanupPeerAndMedia);
  const resolveCallAuthTokenRef = useRef(resolveCallAuthToken);
  const activateRelayModeRef = useRef(activateRelayMode);

  useEffect(() => {
    acquireMicrophoneRef.current = acquireMicrophone;
    setupPeerConnectionRef.current = setupPeerConnection;
    flushPendingIceRef.current = flushPendingIce;
    refreshCallHistoryRef.current = refreshCallHistory;
    cleanupPeerAndMediaRef.current = cleanupPeerAndMedia;
    resolveCallAuthTokenRef.current = resolveCallAuthToken;
    activateRelayModeRef.current = activateRelayMode;
  }, [
    acquireMicrophone,
    activateRelayMode,
    cleanupPeerAndMedia,
    flushPendingIce,
    refreshCallHistory,
    resolveCallAuthToken,
    setupPeerConnection,
  ]);

  // Connect & maintain authenticated Socket.IO signaling session (stable across unrelated UI re-renders)
  useEffect(() => {
    const activeUserId = currentUser?.id;
    const onboarded = Boolean(currentUser?.onboarding_completed);
    if (!activeUserId || !onboarded) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocketConnected(false);
      return;
    }

    let cancelled = false;
    previewTokenCacheRef.current = null;

    const socket = io({
      path: '/socket.io',
      transports: ['polling', 'websocket'],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 400,
      reconnectionDelayMax: 2000,
      auth: async (cb) => {
        try {
          const token = await resolveCallAuthTokenRef.current();
          const user = currentUserRef.current;
          const blockedIds = blockedUsersRef.current
            .filter((b) => b.blocker_id === activeUserId)
            .map((b) => b.blocked_id);
          cb({
            token: token || '',
            profile: user ? toParticipant(user) : undefined,
            blockedIds,
          });
        } catch {
          cb({ token: '' });
        }
      },
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      if (cancelled) return;
      lastSocketErrorRef.current = null;
      setSocketConnected(true);
      void refreshCallHistoryRef.current();
    });

    socket.on('connect_error', (err) => {
      if (cancelled) return;
      lastSocketErrorRef.current = err?.message || 'Unable to reach call server';
      setSocketConnected(false);
    });

    socket.on('disconnect', () => {
      if (cancelled) return;
      setSocketConnected(false);
    });

    socket.on('call:ready', (payload: { onlineUserIds?: string[] }) => {
      if (Array.isArray(payload?.onlineUserIds)) {
        setCallOnlineUserIds(new Set(payload.onlineUserIds));
      }
    });

    socket.on('call:presence', (payload: { userId?: string; online?: boolean }) => {
      const uid = payload?.userId;
      if (!uid) return;
      const isOnline = Boolean(payload.online);
      setCallOnlineUserIds((prev) => {
        if (prev.has(uid) === isOnline) return prev;
        const next = new Set(prev);
        if (isOnline) next.add(uid);
        else next.delete(uid);
        return next;
      });
    });

    socket.on(
      'call:presence-batch',
      (payload: { changes?: Array<{ userId?: string; online?: boolean }> }) => {
        if (!Array.isArray(payload?.changes) || payload.changes.length === 0) return;
        setCallOnlineUserIds((prev) => {
          let next: Set<string> | null = null;
          for (const ch of payload.changes!) {
            if (!ch?.userId) continue;
            const target = next || prev;
            const isOnline = Boolean(ch.online);
            if (target.has(ch.userId) !== isOnline) {
              if (!next) next = new Set(prev);
              if (isOnline) next.add(ch.userId);
              else next.delete(ch.userId);
            }
          }
          return next || prev;
        });
      }
    );

    socket.on(
      'call:incoming',
      (payload: {
        callId: string;
        callerId: string;
        calleeId: string;
        chatId?: string | null;
        caller: CallParticipantInfo;
        startedAt: string;
      }) => {
        if (endedDismissTimerRef.current !== null) {
          window.clearTimeout(endedDismissTimerRef.current);
          endedDismissTimerRef.current = null;
        }
        setCallError(null);
        setIsMinimized(false);
        const incomingSession: ActiveCallSession = {
          callId: payload.callId,
          callerId: payload.callerId,
          calleeId: payload.calleeId,
          chatId: payload.chatId ?? null,
          direction: 'incoming',
          peer: payload.caller,
          status: 'ringing',
          stage: 'incoming_ringing',
          startedAt: payload.startedAt,
        };
        activeCallRef.current = incomingSession;
        setActiveCall(incomingSession);
        startIncomingRingtone(soundEnabledRef.current);
        const masked = currentUserRef.current?.vault_settings?.maskNotifications ?? false;
        showBrowserNotification(
          'Incoming Voice Call',
          `${payload.caller.display_name} is calling you on Tashaan`,
          masked
        );
      }
    );

    socket.on(
      'call:accepted',
      async (payload: { callId: string; answeredAt: string }) => {
        stopCallTones();
        const current = activeCallRef.current;
        if (!current || current.callId !== payload.callId) return;

        setActiveCall((prev) =>
          prev && prev.callId === payload.callId
            ? {
                ...prev,
                status: 'active',
                stage: 'connecting',
                answeredAt: payload.answeredAt,
              }
            : prev
        );

        // Caller creates peer connection + SDP offer (or enters HTTPS relay immediately if firewall mode enabled or WebRTC blocked)
        if (current.direction === 'outgoing') {
          try {
            if (!localStreamRef.current) {
              await acquireMicrophoneRef.current();
            }
          } catch (err) {
            const msg = mapMicErrorMessage(err);
            setCallError(msg);
            socket.emit('call:end', { callId: current.callId, failed: true, reason: msg });
            return;
          }

          if (firewallRelayModeRef.current) {
            activateRelayModeRef.current(current.callId, true);
            return;
          }

          try {
            const pc = setupPeerConnectionRef.current(current.callId, true);
            const offer = await pc.createOffer({
              offerToReceiveAudio: true,
              offerToReceiveVideo: false,
            });
            await pc.setLocalDescription(offer);
            socket.emit('webrtc:offer', {
              callId: current.callId,
              sdp: { type: offer.type, sdp: offer.sdp },
            });
          } catch {
            // Browser/firewall blocked WebRTC P2P -> fall back immediately to HTTPS relay
            activateRelayModeRef.current(current.callId, true);
          }
        }
      }
    );

    socket.on('call:handled-elsewhere', (payload: { callId: string }) => {
      const cur = activeCallRef.current;
      if (cur && cur.callId === payload.callId) {
        cleanupPeerAndMediaRef.current();
        setActiveCall(null);
      }
    });

    socket.on(
      'webrtc:offer',
      async (payload: { callId: string; sdp: RTCSessionDescriptionInit }) => {
        const cur = activeCallRef.current;
        if (!cur || cur.callId !== payload.callId || relayActiveForCallRef.current === cur.callId) {
          return;
        }
        try {
          if (!localStreamRef.current) {
            await acquireMicrophoneRef.current();
          }
        } catch (err) {
          const msg = mapMicErrorMessage(err);
          setCallError(msg);
          socket.emit('call:end', { callId: cur.callId, failed: true, reason: msg });
          return;
        }

        if (firewallRelayModeRef.current) {
          activateRelayModeRef.current(cur.callId, true);
          return;
        }

        try {
          const pc =
            pcRef.current ||
            setupPeerConnectionRef.current(cur.callId, cur.direction === 'outgoing');
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          pc.getTransceivers().forEach((tr) => {
            if (tr.receiver.track?.kind === 'audio' && tr.direction !== 'sendrecv') {
              tr.direction = 'sendrecv';
            }
          });
          await flushPendingIceRef.current(pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('webrtc:answer', {
            callId: cur.callId,
            sdp: { type: answer.type, sdp: answer.sdp },
          });
        } catch {
          activateRelayModeRef.current(cur.callId, true);
        }
      }
    );

    socket.on(
      'webrtc:answer',
      async (payload: { callId: string; sdp: RTCSessionDescriptionInit }) => {
        const cur = activeCallRef.current;
        const pc = pcRef.current;
        if (!cur || cur.callId !== payload.callId || !pc) return;
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          await flushPendingIceRef.current(pc);
        } catch {
          // Ignore duplicate/late answer
        }
      }
    );

    socket.on(
      'webrtc:ice-candidate',
      async (payload: { callId: string; candidate: RTCIceCandidateInit }) => {
        const cur = activeCallRef.current;
        if (!cur || cur.callId !== payload.callId || !payload.candidate) return;
        const pc = pcRef.current;
        if (pc && pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
          } catch {
            // Ignore stale candidate
          }
        } else {
          pendingIceRef.current.push(payload.candidate);
        }
      }
    );

    socket.on(
      'call:peer-mute-state',
      (payload: { callId: string; muted: boolean }) => {
        const cur = activeCallRef.current;
        if (cur && cur.callId === payload.callId) {
          setPeerMuted(Boolean(payload.muted));
        }
      }
    );

    socket.on('call:renegotiate', async (payload: { callId: string }) => {
      const cur = activeCallRef.current;
      if (!cur || cur.callId !== payload.callId) return;
      try {
        if (!localStreamRef.current) {
          await acquireMicrophoneRef.current();
        }
        if (firewallRelayModeRef.current || relayActiveForCallRef.current === cur.callId) {
          relayActiveForCallRef.current = null;
          activateRelayModeRef.current(cur.callId, true);
          return;
        }
        const pc = setupPeerConnectionRef.current(cur.callId, true);
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: false,
          iceRestart: true,
        });
        await pc.setLocalDescription(offer);
        socket.emit('webrtc:offer', {
          callId: cur.callId,
          sdp: { type: offer.type, sdp: offer.sdp },
        });
      } catch {
        activateRelayModeRef.current(cur.callId, true);
      }
    });

    socket.on('call:relay-mode', (payload: { callId: string; active?: boolean }) => {
      const cur = activeCallRef.current;
      if (cur && cur.callId === payload.callId && payload.active) {
        activateRelayModeRef.current(cur.callId, false);
      }
    });

    socket.on('call:relay-audio', (payload: { callId: string; frame?: string }) => {
      const cur = activeCallRef.current;
      if (cur && cur.callId === payload.callId && payload.frame) {
        if (relayActiveForCallRef.current !== cur.callId) {
          activateRelayModeRef.current(cur.callId, false);
        }
        relayTransportRef.current?.playIncomingFrame(payload.frame);
      }
    });

    socket.on(
      'call:ended',
      (payload: {
        callId: string;
        status: CallStatus;
        endedReason?: string | null;
        log?: CallLog;
      }) => {
        const cur = activeCallRef.current;
        const endedLog = payload.log;
        if (endedLog) {
          setCallHistory((prev) => [endedLog, ...prev.filter((c) => c.id !== endedLog.id)]);
          if (endedLog.status === 'missed' && endedLog.callee_id === activeUserId) {
            setMissedCallsCount((n) => n + 1);
          }
        }

        if (!cur || cur.callId !== payload.callId) return;

        cleanupPeerAndMediaRef.current();
        playCallEndedTone(soundEnabledRef.current);

        setActiveCall({
          ...cur,
          status: payload.status,
          stage: 'ended',
          endedReason: payload.endedReason || 'Call ended',
        });

        endedDismissTimerRef.current = window.setTimeout(() => {
          setActiveCall((latest) =>
            latest && latest.callId === payload.callId ? null : latest
          );
        }, 2200);
      }
    );

    socket.on('call:history-updated', (log: CallLog) => {
      if (!log?.id) return;
      setCallHistory((prev) => [log, ...prev.filter((c) => c.id !== log.id)].slice(0, 60));
    });

    socket.on('official:alert', (payload: Record<string, unknown>) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('gupshup:official-alert', { detail: payload }));
      }
    });

    // Restore ringing or active call across page refresh or brief reconnect
    socket.on(
      'call:sync-state',
      (payload: {
        activeCall: {
          callId: string;
          callerId: string;
          calleeId: string;
          chatId?: string | null;
          direction: 'incoming' | 'outgoing';
          peer: CallParticipantInfo;
          status: 'ringing' | 'active';
          startedAt: string;
          answeredAt?: string | null;
        } | null;
      }) => {
        const synced = payload?.activeCall;
        if (!synced) return;
        const current = activeCallRef.current;
        if (current && current.callId === synced.callId && pcRef.current) return;

        if (synced.status === 'ringing') {
          setActiveCall({
            callId: synced.callId,
            callerId: synced.callerId,
            calleeId: synced.calleeId,
            chatId: synced.chatId ?? null,
            direction: synced.direction,
            peer: synced.peer,
            status: 'ringing',
            stage: synced.direction === 'incoming' ? 'incoming_ringing' : 'outgoing_ringing',
            startedAt: synced.startedAt,
            answeredAt: synced.answeredAt ?? null,
          });
          if (synced.direction === 'incoming') {
            startIncomingRingtone(soundEnabledRef.current);
          } else {
            startOutgoingRingtone(soundEnabledRef.current);
          }
        } else if (synced.status === 'active') {
          // Tab reloaded during an active call: re-acquire mic & ask peer to renegotiate
          setActiveCall({
            callId: synced.callId,
            callerId: synced.callerId,
            calleeId: synced.calleeId,
            chatId: synced.chatId ?? null,
            direction: synced.direction,
            peer: synced.peer,
            status: 'active',
            stage: 'reconnecting',
            startedAt: synced.startedAt,
            answeredAt: synced.answeredAt ?? null,
          });
          acquireMicrophoneRef
            .current()
            .then(() => {
              setupPeerConnectionRef.current(synced.callId, false);
              socket.emit('call:renegotiate', { callId: synced.callId });
            })
            .catch((err) => {
              const msg = mapMicErrorMessage(err);
              setCallError(msg);
              socket.emit('call:end', { callId: synced.callId, failed: true, reason: msg });
            });
        }
      }
    );

    return () => {
      cancelled = true;
      cleanupPeerAndMediaRef.current();
      socket.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
    };
  }, [currentUser?.id, currentUser?.onboarding_completed, isPreviewMode]);

  // Cross-instance Supabase Realtime signaling bridge (ensures live calls work across dev/shared containers & proxy reconnects)
  useEffect(() => {
    const activeUserId = currentUser?.id;
    const onboarded = Boolean(currentUser?.onboarding_completed);
    if (isPreviewMode || !isSupabaseConfigured || !activeUserId || !onboarded) {
      return;
    }

    const isPairBlocked = (peerId: string) =>
      blockedUsersRef.current.some(
        (b) =>
          (b.blocker_id === activeUserId && b.blocked_id === peerId) ||
          (b.blocker_id === peerId && b.blocked_id === activeUserId)
      );

    const finalizeLocalRealtimeCall = (
      cur: ActiveCallSession,
      status: CallStatus,
      endedReason: string
    ) => {
      cleanupPeerAndMediaRef.current();
      playCallEndedTone(soundEnabledRef.current);

      const endedAt = new Date().toISOString();
      const durationSec = cur.answeredAt
        ? Math.max(0, Math.round((Date.parse(endedAt) - Date.parse(cur.answeredAt)) / 1000))
        : 0;
      const log: CallLog = {
        id: cur.callId,
        caller_id: cur.callerId,
        callee_id: cur.calleeId,
        chat_id: cur.chatId ?? null,
        status,
        ended_reason: endedReason,
        started_at: cur.startedAt,
        answered_at: cur.answeredAt ?? null,
        ended_at: endedAt,
        duration_sec: durationSec,
        created_at: cur.startedAt,
      };
      recordLocalRealtimeLog(log);
      if (status === 'missed' && cur.calleeId === activeUserId) {
        setMissedCallsCount((n) => n + 1);
      }

      const endedSession: ActiveCallSession = {
        ...cur,
        status,
        stage: 'ended',
        endedReason,
      };
      activeCallRef.current = endedSession;
      setActiveCall(endedSession);

      endedDismissTimerRef.current = window.setTimeout(() => {
        setActiveCall((latest) => {
          if (latest && latest.callId === cur.callId) {
            activeCallRef.current = null;
            return null;
          }
          return latest;
        });
      }, 2200);
    };

    const inboundChannel = supabase
      .channel(`gupshup-call-user:${activeUserId}`, {
        config: { broadcast: { self: false } },
      })
      .on('broadcast', { event: 'call:ping' }, ({ payload }) => {
        const fromUserId = typeof payload?.fromUserId === 'string' ? payload.fromUserId : '';
        const pingId = typeof payload?.pingId === 'string' ? payload.pingId : '';
        if (!fromUserId || !pingId || fromUserId === activeUserId || isPairBlocked(fromUserId)) {
          return;
        }
        const busy = Boolean(activeCallRef.current && activeCallRef.current.stage !== 'ended');
        void sendRealtimeSignal(fromUserId, 'call:pong', { pingId, busy });
      })
      .on('broadcast', { event: 'call:pong' }, ({ payload }) => {
        const pingId = typeof payload?.pingId === 'string' ? payload.pingId : '';
        const resolver = pendingRealtimePingsRef.current.get(pingId);
        if (resolver) {
          pendingRealtimePingsRef.current.delete(pingId);
          resolver({ busy: Boolean(payload?.busy) });
        }
      })
      .on('broadcast', { event: 'call:incoming' }, ({ payload }) => {
        const callId = typeof payload?.callId === 'string' ? payload.callId : '';
        const callerId = typeof payload?.callerId === 'string' ? payload.callerId : '';
        const caller = payload?.caller as CallParticipantInfo | undefined;
        if (!callId || !callerId || !caller || callerId === activeUserId || isPairBlocked(callerId)) {
          return;
        }
        if (activeCallRef.current && activeCallRef.current.stage !== 'ended') {
          void sendRealtimeSignal(callerId, 'call:decline', {
            callId,
            reason: 'User is busy on another call',
          });
          return;
        }
        if (endedDismissTimerRef.current !== null) {
          window.clearTimeout(endedDismissTimerRef.current);
          endedDismissTimerRef.current = null;
        }
        callTransportRef.current = 'realtime';
        setCallError(null);
        setIsMinimized(false);
        const incomingSession: ActiveCallSession = {
          callId,
          callerId,
          calleeId: activeUserId,
          chatId: typeof payload?.chatId === 'string' ? payload.chatId : null,
          direction: 'incoming',
          peer: caller,
          status: 'ringing',
          stage: 'incoming_ringing',
          startedAt: typeof payload?.startedAt === 'string' ? payload.startedAt : new Date().toISOString(),
        };
        activeCallRef.current = incomingSession;
        setActiveCall(incomingSession);
        startIncomingRingtone(soundEnabledRef.current);
        const masked = currentUserRef.current?.vault_settings?.maskNotifications ?? false;
        showBrowserNotification(
          'Incoming Voice Call',
          `${caller.display_name} is calling you on Tashaan`,
          masked
        );
      })
      .on('broadcast', { event: 'call:accepted' }, async ({ payload }) => {
        const callId = typeof payload?.callId === 'string' ? payload.callId : '';
        const fromUserId = typeof payload?.fromUserId === 'string' ? payload.fromUserId : '';
        const cur = activeCallRef.current;
        if (
          !cur ||
          callTransportRef.current !== 'realtime' ||
          cur.callId !== callId ||
          fromUserId !== cur.peer.id
        ) {
          return;
        }
        if (realtimeRingTimeoutRef.current !== null) {
          window.clearTimeout(realtimeRingTimeoutRef.current);
          realtimeRingTimeoutRef.current = null;
        }
        stopCallTones();
        const answeredAt =
          typeof payload?.answeredAt === 'string' ? payload.answeredAt : new Date().toISOString();
        const nextSession: ActiveCallSession = {
          ...cur,
          status: 'active',
          stage: 'connecting',
          answeredAt,
        };
        activeCallRef.current = nextSession;
        setActiveCall(nextSession);

        if (cur.direction === 'outgoing') {
          try {
            if (!localStreamRef.current) {
              await acquireMicrophoneRef.current();
            }
          } catch (err) {
            const msg = mapMicErrorMessage(err);
            setCallError(msg);
            void sendRealtimeSignal(cur.peer.id, 'call:end', {
              callId: cur.callId,
              failed: true,
              reason: msg,
            });
            finalizeLocalRealtimeCall(nextSession, 'failed', msg);
            return;
          }

          if (firewallRelayModeRef.current) {
            activateRelayModeRef.current(cur.callId, true);
            return;
          }

          try {
            const pc = setupPeerConnectionRef.current(cur.callId, true);
            const offer = await pc.createOffer({
              offerToReceiveAudio: true,
              offerToReceiveVideo: false,
            });
            await pc.setLocalDescription(offer);
            await sendRealtimeSignal(cur.peer.id, 'webrtc:offer', {
              callId: cur.callId,
              sdp: { type: offer.type, sdp: offer.sdp },
            });
          } catch {
            activateRelayModeRef.current(cur.callId, true);
          }
        }
      })
      .on('broadcast', { event: 'webrtc:offer' }, async ({ payload }) => {
        const callId = typeof payload?.callId === 'string' ? payload.callId : '';
        const fromUserId = typeof payload?.fromUserId === 'string' ? payload.fromUserId : '';
        const sdp = payload?.sdp as RTCSessionDescriptionInit | undefined;
        const cur = activeCallRef.current;
        if (
          !cur ||
          callTransportRef.current !== 'realtime' ||
          cur.callId !== callId ||
          fromUserId !== cur.peer.id ||
          !sdp ||
          relayActiveForCallRef.current === cur.callId
        ) {
          return;
        }
        try {
          if (!localStreamRef.current) {
            await acquireMicrophoneRef.current();
          }
        } catch (err) {
          const msg = mapMicErrorMessage(err);
          setCallError(msg);
          void sendRealtimeSignal(cur.peer.id, 'call:end', {
            callId: cur.callId,
            failed: true,
            reason: msg,
          });
          finalizeLocalRealtimeCall(cur, 'failed', msg);
          return;
        }

        if (firewallRelayModeRef.current) {
          activateRelayModeRef.current(cur.callId, true);
          return;
        }

        try {
          const pc =
            pcRef.current ||
            setupPeerConnectionRef.current(cur.callId, cur.direction === 'outgoing');
          await pc.setRemoteDescription(new RTCSessionDescription(sdp));
          pc.getTransceivers().forEach((tr) => {
            if (tr.receiver.track?.kind === 'audio' && tr.direction !== 'sendrecv') {
              tr.direction = 'sendrecv';
            }
          });
          await flushPendingIceRef.current(pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendRealtimeSignal(cur.peer.id, 'webrtc:answer', {
            callId: cur.callId,
            sdp: { type: answer.type, sdp: answer.sdp },
          });
        } catch {
          activateRelayModeRef.current(cur.callId, true);
        }
      })
      .on('broadcast', { event: 'webrtc:answer' }, async ({ payload }) => {
        const callId = typeof payload?.callId === 'string' ? payload.callId : '';
        const fromUserId = typeof payload?.fromUserId === 'string' ? payload.fromUserId : '';
        const sdp = payload?.sdp as RTCSessionDescriptionInit | undefined;
        const cur = activeCallRef.current;
        const pc = pcRef.current;
        if (
          !cur ||
          !pc ||
          callTransportRef.current !== 'realtime' ||
          cur.callId !== callId ||
          fromUserId !== cur.peer.id ||
          !sdp
        ) {
          return;
        }
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(sdp));
          await flushPendingIceRef.current(pc);
        } catch {
          // Ignore duplicate answer
        }
      })
      .on('broadcast', { event: 'webrtc:ice-candidate' }, async ({ payload }) => {
        const callId = typeof payload?.callId === 'string' ? payload.callId : '';
        const fromUserId = typeof payload?.fromUserId === 'string' ? payload.fromUserId : '';
        const candidate = payload?.candidate as RTCIceCandidateInit | undefined;
        const cur = activeCallRef.current;
        if (
          !cur ||
          callTransportRef.current !== 'realtime' ||
          cur.callId !== callId ||
          fromUserId !== cur.peer.id ||
          !candidate
        ) {
          return;
        }
        const pc = pcRef.current;
        if (pc && pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } catch {
            // Ignore stale candidate
          }
        } else {
          pendingIceRef.current.push(candidate);
        }
      })
      .on('broadcast', { event: 'call:mute-state' }, ({ payload }) => {
        const callId = typeof payload?.callId === 'string' ? payload.callId : '';
        const fromUserId = typeof payload?.fromUserId === 'string' ? payload.fromUserId : '';
        const cur = activeCallRef.current;
        if (
          cur &&
          callTransportRef.current === 'realtime' &&
          cur.callId === callId &&
          fromUserId === cur.peer.id
        ) {
          setPeerMuted(Boolean(payload?.muted));
        }
      })
      .on('broadcast', { event: 'call:decline' }, ({ payload }) => {
        const callId = typeof payload?.callId === 'string' ? payload.callId : '';
        const fromUserId = typeof payload?.fromUserId === 'string' ? payload.fromUserId : '';
        const cur = activeCallRef.current;
        if (
          cur &&
          callTransportRef.current === 'realtime' &&
          cur.callId === callId &&
          fromUserId === cur.peer.id
        ) {
          finalizeLocalRealtimeCall(
            cur,
            'declined',
            typeof payload?.reason === 'string' ? payload.reason : 'Declined'
          );
        }
      })
      .on('broadcast', { event: 'call:cancel' }, ({ payload }) => {
        const callId = typeof payload?.callId === 'string' ? payload.callId : '';
        const fromUserId = typeof payload?.fromUserId === 'string' ? payload.fromUserId : '';
        const cur = activeCallRef.current;
        if (
          cur &&
          callTransportRef.current === 'realtime' &&
          cur.callId === callId &&
          fromUserId === cur.peer.id
        ) {
          finalizeLocalRealtimeCall(cur, 'cancelled', 'Cancelled by caller');
        }
      })
      .on('broadcast', { event: 'call:end' }, ({ payload }) => {
        const callId = typeof payload?.callId === 'string' ? payload.callId : '';
        const fromUserId = typeof payload?.fromUserId === 'string' ? payload.fromUserId : '';
        const cur = activeCallRef.current;
        if (
          cur &&
          callTransportRef.current === 'realtime' &&
          cur.callId === callId &&
          fromUserId === cur.peer.id
        ) {
          const isFailed = payload?.failed === true;
          const isMissed = payload?.missed === true;
          finalizeLocalRealtimeCall(
            cur,
            isFailed ? 'failed' : isMissed ? 'missed' : 'ended',
            typeof payload?.reason === 'string' ? payload.reason : 'Call ended'
          );
        }
      })
      .on('broadcast', { event: 'call:relay-mode' }, ({ payload }) => {
        const callId = typeof payload?.callId === 'string' ? payload.callId : '';
        const fromUserId = typeof payload?.fromUserId === 'string' ? payload.fromUserId : '';
        const cur = activeCallRef.current;
        if (
          cur &&
          callTransportRef.current === 'realtime' &&
          cur.callId === callId &&
          fromUserId === cur.peer.id &&
          payload?.active
        ) {
          activateRelayModeRef.current(cur.callId, false);
        }
      })
      .on('broadcast', { event: 'call:relay-audio' }, ({ payload }) => {
        const callId = typeof payload?.callId === 'string' ? payload.callId : '';
        const fromUserId = typeof payload?.fromUserId === 'string' ? payload.fromUserId : '';
        const frame = typeof payload?.frame === 'string' ? payload.frame : '';
        const cur = activeCallRef.current;
        if (
          cur &&
          callTransportRef.current === 'realtime' &&
          cur.callId === callId &&
          fromUserId === cur.peer.id &&
          frame
        ) {
          if (relayActiveForCallRef.current !== cur.callId) {
            activateRelayModeRef.current(cur.callId, false);
          }
          relayTransportRef.current?.playIncomingFrame(frame);
        }
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(inboundChannel);
    };
  }, [
    currentUser?.id,
    currentUser?.onboarding_completed,
    isPreviewMode,
    recordLocalRealtimeLog,
    sendRealtimeSignal,
  ]);

  // Keep server-side block enforcement synced in real time
  useEffect(() => {
    if (!currentUser || !socketRef.current?.connected) return;
    const blockedIds = blockedUsers
      .filter((b) => b.blocker_id === currentUser.id)
      .map((b) => b.blocked_id);
    socketRef.current.emit('call:sync-blocks', { blockedIds });
  }, [blockedUsers, currentUser, socketConnected]);

  // Graceful handling on browser tab close
  useEffect(() => {
    const handleBeforeUnload = () => {
      const cur = activeCallRef.current;
      if (cur && cur.stage !== 'ended') {
        if (cur.status === 'ringing' && cur.direction === 'outgoing') {
          emitPeerSignal(cur.peer.id, 'call:cancel', { callId: cur.callId });
        } else if (cur.status === 'active') {
          emitPeerSignal(cur.peer.id, 'call:end', { callId: cur.callId, reason: 'Tab closed' });
        }
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [emitPeerSignal]);

  const startCall = useCallback(
    async (targetUser: UserProfile, chatId?: string | null) => {
      setCallError(null);
      if (!currentUser) return;
      if (targetUser.id === currentUser.id) {
        setCallError('You cannot place a voice call to yourself.');
        return;
      }
      const isBlocked = blockedUsers.some(
        (b) =>
          (b.blocker_id === currentUser.id && b.blocked_id === targetUser.id) ||
          (b.blocker_id === targetUser.id && b.blocked_id === currentUser.id)
      );
      if (isBlocked) {
        setCallError('Cannot call a blocked user.');
        return;
      }
      if (activeCallRef.current && activeCallRef.current.stage !== 'ended') {
        setCallError('Finish your current call before starting a new one.');
        return;
      }
      const socket = socketRef.current;
      if (!socket && (isPreviewMode || !isSupabaseConfigured)) {
        setCallError('Call service is initializing. Please try again in a moment.');
        return;
      }

      // Prime audio element within the user's click gesture for iOS Safari / mobile autoplay
      primeRemoteAudioPlayback();

      if (endedDismissTimerRef.current !== null) {
        window.clearTimeout(endedDismissTimerRef.current);
        endedDismissTimerRef.current = null;
      }

      const peer = toParticipant(targetUser);
      setIsMinimized(false);
      const requestingSession: ActiveCallSession = {
        callId: 'pending',
        callerId: currentUser.id,
        calleeId: targetUser.id,
        chatId: chatId ?? null,
        direction: 'outgoing',
        peer,
        status: 'ringing',
        stage: 'requesting_mic',
        startedAt: new Date().toISOString(),
      };
      activeCallRef.current = requestingSession;
      setActiveCall(requestingSession);

      try {
        await acquireMicrophone();
      } catch (err) {
        cleanupPeerAndMedia();
        activeCallRef.current = null;
        setActiveCall(null);
        setCallError(mapMicErrorMessage(err));
        return;
      }

      // If Socket.IO isn't connected yet, reset backoff and try connecting immediately
      if (socket && !socket.connected) {
        socket.disconnect();
        socket.connect();
        await new Promise<boolean>((resolve) => {
          if (socket.connected) {
            resolve(true);
            return;
          }
          const timer = window.setTimeout(() => {
            socket.off('connect', onConnect);
            resolve(false);
          }, 2500);
          const onConnect = () => {
            window.clearTimeout(timer);
            resolve(true);
          };
          socket.once('connect', onConnect);
        });
      }

      const startRealtimeCall = async () => {
        const pingId =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `ping_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

        const pongResult = await new Promise<{ reachable: boolean; busy: boolean }>((resolve) => {
          const timer = window.setTimeout(() => {
            pendingRealtimePingsRef.current.delete(pingId);
            resolve({ reachable: false, busy: false });
          }, 2800);
          pendingRealtimePingsRef.current.set(pingId, (info) => {
            window.clearTimeout(timer);
            resolve({ reachable: true, busy: info.busy });
          });
          void sendRealtimeSignal(targetUser.id, 'call:ping', { pingId });
        });

        if (!pongResult.reachable) {
          const nowIso = new Date().toISOString();
          recordLocalRealtimeLog({
            id:
              typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                ? crypto.randomUUID()
                : `call_${Date.now()}`,
            caller_id: currentUser.id,
            callee_id: targetUser.id,
            chat_id: chatId ?? null,
            status: 'missed',
            ended_reason: 'User is offline or unreachable',
            started_at: nowIso,
            answered_at: null,
            ended_at: nowIso,
            duration_sec: 0,
            created_at: nowIso,
          });
          cleanupPeerAndMedia();
          activeCallRef.current = null;
          setActiveCall(null);
          setCallError(`${targetUser.display_name} is currently offline.`);
          return;
        }

        if (pongResult.busy) {
          cleanupPeerAndMedia();
          activeCallRef.current = null;
          setActiveCall(null);
          setCallError(`${targetUser.display_name} is on another call.`);
          return;
        }

        const rtCallId =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `call_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        const startedAt = new Date().toISOString();
        callTransportRef.current = 'realtime';

        const callerProfile = toParticipant(currentUser);
        const sent = await sendRealtimeSignal(targetUser.id, 'call:incoming', {
          callId: rtCallId,
          callerId: currentUser.id,
          calleeId: targetUser.id,
          chatId: chatId ?? null,
          caller: callerProfile,
          startedAt,
        });

        if (!sent) {
          cleanupPeerAndMedia();
          activeCallRef.current = null;
          setActiveCall(null);
          setCallError('Unable to reach recipient. Please try again.');
          return;
        }

        triggerRemoteWebPush({
          recipientIds: [targetUser.id],
          category: 'calls',
          title: `Incoming call from ${currentUser.display_name}`,
          body: 'Tap to answer voice call on Tashaan',
          maskedTitle: 'Tashaan',
          maskedBody: 'Incoming voice call',
          chatId: chatId || undefined,
          tab: 'chats',
          tag: `tashaan-call-${rtCallId}`,
          requireInteraction: true,
        });

        const rtSession: ActiveCallSession = {
          callId: rtCallId,
          callerId: currentUser.id,
          calleeId: targetUser.id,
          chatId: chatId ?? null,
          direction: 'outgoing',
          peer,
          status: 'ringing',
          stage: 'outgoing_ringing',
          startedAt,
        };
        activeCallRef.current = rtSession;
        setActiveCall(rtSession);
        startOutgoingRingtone(soundEnabledRef.current);

        realtimeRingTimeoutRef.current = window.setTimeout(() => {
          const cur = activeCallRef.current;
          if (cur && cur.callId === rtCallId && cur.status === 'ringing') {
            void sendRealtimeSignal(targetUser.id, 'call:end', {
              callId: rtCallId,
              missed: true,
              reason: 'No answer',
            });
            recordLocalRealtimeLog({
              id: rtCallId,
              caller_id: currentUser.id,
              callee_id: targetUser.id,
              chat_id: chatId ?? null,
              status: 'missed',
              ended_reason: 'No answer',
              started_at: startedAt,
              answered_at: null,
              ended_at: new Date().toISOString(),
              duration_sec: 0,
              created_at: startedAt,
            });
            cleanupPeerAndMedia();
            activeCallRef.current = null;
            setActiveCall(null);
            setCallError(`${targetUser.display_name} did not answer.`);
          }
        }, 35_000);
      };

      if (socket && socket.connected) {
        callTransportRef.current = 'socket';
        socket.emit(
          'call:initiate',
          {
            calleeId: targetUser.id,
            chatId: chatId ?? null,
            calleeProfile: peer,
          },
          (resp: {
            ok?: boolean;
            offline?: boolean;
            error?: string;
            call?: { callId: string; startedAt: string; callee: CallParticipantInfo };
          }) => {
            if (!resp?.ok || !resp.call) {
              if (resp?.offline && !isPreviewMode && isSupabaseConfigured) {
                void startRealtimeCall();
                return;
              }
              cleanupPeerAndMedia();
              activeCallRef.current = null;
              setActiveCall(null);
              setCallError(resp?.error || 'Could not place the call.');
              void refreshCallHistory();
              return;
            }

            const startedSession: ActiveCallSession = {
              callId: resp.call.callId,
              callerId: currentUser.id,
              calleeId: targetUser.id,
              chatId: chatId ?? null,
              direction: 'outgoing',
              peer: resp.call.callee || peer,
              status: 'ringing',
              stage: 'outgoing_ringing',
              startedAt: resp.call.startedAt,
            };
            triggerRemoteWebPush({
              recipientIds: [targetUser.id],
              category: 'calls',
              title: `Incoming call from ${currentUser.display_name}`,
              body: 'Tap to answer voice call on Tashaan',
              maskedTitle: 'Tashaan',
              maskedBody: 'Incoming voice call',
              chatId: chatId || undefined,
              tab: 'chats',
              tag: `tashaan-call-${resp.call.callId}`,
              requireInteraction: true,
            });
            activeCallRef.current = startedSession;
            setActiveCall(startedSession);
            startOutgoingRingtone(soundEnabledRef.current);
          }
        );
        return;
      }

      if (!isPreviewMode && isSupabaseConfigured) {
        await startRealtimeCall();
        return;
      }

      cleanupPeerAndMedia();
      activeCallRef.current = null;
      setActiveCall(null);
      setCallError(
        lastSocketErrorRef.current
          ? `Call service unavailable (${lastSocketErrorRef.current}). Please try again.`
          : 'Call service is reconnecting. Please try again in a moment.'
      );
    },
    [
      acquireMicrophone,
      blockedUsers,
      cleanupPeerAndMedia,
      currentUser,
      isPreviewMode,
      primeRemoteAudioPlayback,
      recordLocalRealtimeLog,
      refreshCallHistory,
      sendRealtimeSignal,
    ]
  );

  const acceptCall = useCallback(async () => {
    const cur = activeCallRef.current;
    if (!cur || cur.direction !== 'incoming' || cur.status !== 'ringing') return;
    if (callTransportRef.current === 'socket' && !socketRef.current) return;

    stopCallTones();
    setCallError(null);
    primeRemoteAudioPlayback();
    setActiveCall((prev) =>
      prev && prev.callId === cur.callId ? { ...prev, stage: 'connecting' } : prev
    );

    try {
      await acquireMicrophone();
    } catch (err) {
      const msg = mapMicErrorMessage(err);
      setCallError(msg);
      emitPeerSignal(cur.peer.id, 'call:decline', { callId: cur.callId });
      cleanupPeerAndMedia();
      activeCallRef.current = null;
      setActiveCall(null);
      return;
    }

    if (!firewallRelayModeRef.current) {
      try {
        setupPeerConnection(cur.callId, false);
      } catch {
        // Defer cleanly to relay fallback once call:accept completes
      }
    }

    if (callTransportRef.current === 'realtime') {
      const answeredAt = new Date().toISOString();
      const sent = await sendRealtimeSignal(cur.peer.id, 'call:accepted', {
        callId: cur.callId,
        answeredAt,
      });
      if (!sent) {
        cleanupPeerAndMedia();
        activeCallRef.current = null;
        setActiveCall(null);
        setCallError('Could not connect to caller.');
        return;
      }
      const nextSession: ActiveCallSession = {
        ...cur,
        status: 'active',
        stage: 'connecting',
        answeredAt,
      };
      activeCallRef.current = nextSession;
      setActiveCall(nextSession);
      if (firewallRelayModeRef.current) {
        activateRelayMode(cur.callId, true);
      }
      return;
    }

    socketRef.current?.emit(
      'call:accept',
      { callId: cur.callId },
      (resp: { ok?: boolean; error?: string; answeredAt?: string }) => {
        if (!resp?.ok) {
          cleanupPeerAndMedia();
          activeCallRef.current = null;
          setActiveCall(null);
          setCallError(resp?.error || 'Could not answer call.');
          return;
        }
        setActiveCall((prev) =>
          prev && prev.callId === cur.callId
            ? {
                ...prev,
                status: 'active',
                stage: prev.stage === 'active' ? 'active' : 'connecting',
                answeredAt: resp.answeredAt || prev.answeredAt || new Date().toISOString(),
              }
            : prev
        );
        if (firewallRelayModeRef.current || !pcRef.current) {
          activateRelayMode(cur.callId, true);
        }
      }
    );
  }, [
    acquireMicrophone,
    activateRelayMode,
    cleanupPeerAndMedia,
    emitPeerSignal,
    primeRemoteAudioPlayback,
    sendRealtimeSignal,
    setupPeerConnection,
  ]);

  const declineCall = useCallback(() => {
    const cur = activeCallRef.current;
    if (!cur || cur.direction !== 'incoming') return;
    emitPeerSignal(cur.peer.id, 'call:decline', { callId: cur.callId });
    if (callTransportRef.current === 'realtime') {
      recordLocalRealtimeLog({
        id: cur.callId,
        caller_id: cur.callerId,
        callee_id: cur.calleeId,
        chat_id: cur.chatId ?? null,
        status: 'declined',
        ended_reason: 'Declined',
        started_at: cur.startedAt,
        answered_at: null,
        ended_at: new Date().toISOString(),
        duration_sec: 0,
        created_at: cur.startedAt,
      });
    }
    cleanupPeerAndMedia();
    activeCallRef.current = null;
    setActiveCall(null);
  }, [cleanupPeerAndMedia, emitPeerSignal, recordLocalRealtimeLog]);

  const cancelCall = useCallback(() => {
    const cur = activeCallRef.current;
    if (!cur) return;
    if (cur.callId !== 'pending') {
      emitPeerSignal(cur.peer.id, 'call:cancel', { callId: cur.callId });
      if (callTransportRef.current === 'realtime') {
        recordLocalRealtimeLog({
          id: cur.callId,
          caller_id: cur.callerId,
          callee_id: cur.calleeId,
          chat_id: cur.chatId ?? null,
          status: 'cancelled',
          ended_reason: 'Cancelled by caller',
          started_at: cur.startedAt,
          answered_at: null,
          ended_at: new Date().toISOString(),
          duration_sec: 0,
          created_at: cur.startedAt,
        });
      }
    }
    cleanupPeerAndMedia();
    activeCallRef.current = null;
    setActiveCall(null);
  }, [cleanupPeerAndMedia, emitPeerSignal, recordLocalRealtimeLog]);

  const endCall = useCallback(() => {
    const cur = activeCallRef.current;
    if (!cur) return;
    if (cur.status === 'ringing' && cur.direction === 'outgoing') {
      if (cur.callId !== 'pending') {
        emitPeerSignal(cur.peer.id, 'call:cancel', { callId: cur.callId });
      }
    } else if (cur.status === 'ringing' && cur.direction === 'incoming') {
      emitPeerSignal(cur.peer.id, 'call:decline', { callId: cur.callId });
    } else if (cur.callId !== 'pending') {
      emitPeerSignal(cur.peer.id, 'call:end', { callId: cur.callId, reason: 'Call ended' });
      if (callTransportRef.current === 'realtime') {
        const endedAt = new Date().toISOString();
        const durationSec = cur.answeredAt
          ? Math.max(0, Math.round((Date.parse(endedAt) - Date.parse(cur.answeredAt)) / 1000))
          : 0;
        recordLocalRealtimeLog({
          id: cur.callId,
          caller_id: cur.callerId,
          callee_id: cur.calleeId,
          chat_id: cur.chatId ?? null,
          status: 'ended',
          ended_reason: 'Call ended',
          started_at: cur.startedAt,
          answered_at: cur.answeredAt ?? null,
          ended_at: endedAt,
          duration_sec: durationSec,
          created_at: cur.startedAt,
        });
      }
    }
    cleanupPeerAndMedia();
    activeCallRef.current = null;
    setActiveCall(null);
  }, [cleanupPeerAndMedia, emitPeerSignal, recordLocalRealtimeLog]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    const cur = activeCallRef.current;
    if (!stream || !cur) return;
    const nextMuted = !isMuted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    relayTransportRef.current?.setMuted(nextMuted);
    if (nextMuted) {
      setLocalAudioLevel(0);
    }
    setIsMuted(nextMuted);
    emitPeerSignal(cur.peer.id, 'call:mute-state', {
      callId: cur.callId,
      muted: nextMuted,
    });
  }, [emitPeerSignal, isMuted]);

  const switchToFirewallRelay = useCallback(() => {
    const cur = activeCallRef.current;
    if (!cur || !['connecting', 'reconnecting', 'active'].includes(cur.stage)) return;
    if (relayActiveForCallRef.current === cur.callId) return;
    activateRelayMode(cur.callId, true);
  }, [activateRelayMode]);

  const getSocket = useCallback(() => socketRef.current, []);

  const value = useMemo<CallContextValue>(
    () => ({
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
      socketConnected,
      callOnlineUserIds,
      callHistory,
      missedCallsCount,
      clearMissedBadge,
      refreshCallHistory,
      startCall,
      acceptCall,
      declineCall,
      cancelCall,
      endCall,
      toggleMute,
      firewallRelayMode,
      setFirewallRelayMode,
      switchToFirewallRelay,
      audioPlaybackBlocked,
      resumeRemoteAudio,
      remoteAudioRef,
      getSocket,
      resolveAuthToken: resolveCallAuthToken,
    }),
    [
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
      socketConnected,
      callOnlineUserIds,
      callHistory,
      missedCallsCount,
      clearMissedBadge,
      refreshCallHistory,
      startCall,
      acceptCall,
      declineCall,
      cancelCall,
      endCall,
      toggleMute,
      firewallRelayMode,
      setFirewallRelayMode,
      switchToFirewallRelay,
      audioPlaybackBlocked,
      resumeRemoteAudio,
      getSocket,
      resolveCallAuthToken,
    ]
  );

  return (
    <CallContext.Provider value={value}>
      {children}
      {/* Persistent audio element required for WebRTC remote playback across minimized/fullscreen views and iOS Safari */}
      <audio
        ref={remoteAudioRef}
        autoPlay
        playsInline
        className="fixed w-0 h-0 opacity-0 pointer-events-none"
      />
    </CallContext.Provider>
  );
}

export function useCall(): CallContextValue {
  const ctx = useContext(CallContext);
  if (!ctx) {
    throw new Error('useCall must be used inside CallProvider');
  }
  return ctx;
}
