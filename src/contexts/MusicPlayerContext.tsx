import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { MusicTrack } from '../types';

interface MusicPlayerContextValue {
  currentTrack: MusicTrack | null;
  isPlaying: boolean;
  activeContextId: string | null;
  lastEndedContextId: string | null;
  endedSignal: number;
  isMuted: boolean;
  playTrack: (track: MusicTrack, contextId?: string) => void;
  resumeTrack: () => void;
  pauseTrack: () => void;
  pause: () => void;
  togglePlay: (track?: MusicTrack, contextId?: string) => void;
  seek: (fraction: number) => void;
  toggleMute: () => void;
  stop: () => void;
}

interface MusicProgressContextValue {
  progress: number; // 0 to 1 normalized fraction
  currentTime: number; // seconds elapsed
  duration: number; // seconds (defaults to 30)
}

const MusicPlayerContext = createContext<MusicPlayerContextValue | null>(null);
const MusicProgressContext = createContext<MusicProgressContextValue | null>(null);

const PROGRESS_THROTTLE_MS = 180;

export function MusicPlayerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentTrackRef = useRef<MusicTrack | null>(null);
  const activeContextIdRef = useRef<string | null>(null);
  const isPlayingRef = useRef(false);
  const lastProgressUpdateRef = useRef(0);

  const [currentTrack, setCurrentTrack] = useState<MusicTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(30);
  const [activeContextId, setActiveContextId] = useState<string | null>(null);
  const [lastEndedContextId, setLastEndedContextId] = useState<string | null>(null);
  const [endedSignal, setEndedSignal] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audioRef.current = audio;

    const handleTimeUpdate = () => {
      const now = performance.now();
      if (now - lastProgressUpdateRef.current < PROGRESS_THROTTLE_MS) return;
      lastProgressUpdateRef.current = now;
      const elapsed = audio.currentTime || 0;
      const total =
        audio.duration && !Number.isNaN(audio.duration) && audio.duration > 0
          ? audio.duration
          : 30;
      setCurrentTime(elapsed);
      setDuration(total);
      setProgress(Math.max(0, Math.min(1, elapsed / total)));
    };
    const handleLoadedMetadata = () => {
      if (audio.duration && !Number.isNaN(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const handleEnded = () => {
      lastProgressUpdateRef.current = 0;
      isPlayingRef.current = false;
      setIsPlaying(false);
      setCurrentTime(0);
      setProgress(1);
      setLastEndedContextId(activeContextIdRef.current);
      setEndedSignal((n) => n + 1);
    };
    const handlePause = () => {
      isPlayingRef.current = false;
      setIsPlaying(false);
    };
    const handlePlay = () => {
      isPlayingRef.current = true;
      setIsPlaying(true);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('play', handlePlay);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('play', handlePlay);
    };
  }, []);

  const playTrack = useCallback((track: MusicTrack, contextId?: string) => {
    const audio = audioRef.current;
    if (!audio) return;

    const nextCtx = contextId ?? null;
    activeContextIdRef.current = nextCtx;
    setActiveContextId(nextCtx);

    if (!track.previewUrl) {
      currentTrackRef.current = track;
      setCurrentTrack(track);
      isPlayingRef.current = false;
      setIsPlaying(false);
      return;
    }

    lastProgressUpdateRef.current = 0;

    if (currentTrackRef.current?.id === track.id && audio.src === track.previewUrl) {
      audio.currentTime = 0;
      setCurrentTime(0);
      setProgress(0);
      audio.play().catch(() => {
        isPlayingRef.current = false;
        setIsPlaying(false);
      });
      return;
    }

    audio.pause();
    audio.src = track.previewUrl;
    audio.currentTime = 0;
    audio.load();
    currentTrackRef.current = track;
    setCurrentTrack(track);
    setCurrentTime(0);
    setProgress(0);
    setDuration(30);
    audio.play().catch(() => {
      isPlayingRef.current = false;
      setIsPlaying(false);
    });
  }, []);

  const resumeTrack = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;
    if (!audio.paused) return;
    audio.play().catch(() => {
      isPlayingRef.current = false;
      setIsPlaying(false);
    });
  }, []);

  const pauseTrack = useCallback(() => {
    audioRef.current?.pause();
    isPlayingRef.current = false;
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(
    (track?: MusicTrack, contextId?: string) => {
      const audio = audioRef.current;
      if (!audio) return;

      const sameTrack = !track || track.id === currentTrackRef.current?.id;
      const sameContext =
        !contextId || !activeContextIdRef.current || contextId === activeContextIdRef.current;

      if (track && (!sameTrack || !sameContext)) {
        playTrack(track, contextId);
        return;
      }

      if (isPlayingRef.current) {
        pauseTrack();
      } else if (track || currentTrackRef.current) {
        const target = track || currentTrackRef.current!;
        if (!target.previewUrl) return;
        if (contextId) {
          activeContextIdRef.current = contextId;
          setActiveContextId(contextId);
        }
        if (!audio.src || audio.src !== target.previewUrl) {
          playTrack(target, contextId);
        } else {
          audio.play().catch(() => {});
        }
      }
    },
    [pauseTrack, playTrack]
  );

  const seek = useCallback((fraction: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const total =
      audio.duration && !Number.isNaN(audio.duration) && audio.duration > 0 ? audio.duration : 30;
    const clamped = Math.max(0, Math.min(1, fraction));
    const nextTime = clamped * total;
    lastProgressUpdateRef.current = performance.now();
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
    setProgress(clamped);
  }, []);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    setIsMuted((prev) => {
      const next = !prev;
      if (audio) audio.muted = next;
      return next;
    });
  }, []);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    lastProgressUpdateRef.current = 0;
    isPlayingRef.current = false;
    currentTrackRef.current = null;
    activeContextIdRef.current = null;
    setIsPlaying(false);
    setCurrentTrack(null);
    setActiveContextId(null);
    setCurrentTime(0);
    setProgress(0);
  }, []);

  const playerValue = useMemo<MusicPlayerContextValue>(
    () => ({
      currentTrack,
      isPlaying,
      activeContextId,
      lastEndedContextId,
      endedSignal,
      isMuted,
      playTrack,
      resumeTrack,
      pauseTrack,
      pause: pauseTrack,
      togglePlay,
      seek,
      toggleMute,
      stop,
    }),
    [
      currentTrack,
      isPlaying,
      activeContextId,
      lastEndedContextId,
      endedSignal,
      isMuted,
      playTrack,
      resumeTrack,
      pauseTrack,
      togglePlay,
      seek,
      toggleMute,
      stop,
    ]
  );

  const progressValue = useMemo<MusicProgressContextValue>(
    () => ({ progress, currentTime, duration }),
    [progress, currentTime, duration]
  );

  return (
    <MusicPlayerContext.Provider value={playerValue}>
      <MusicProgressContext.Provider value={progressValue}>
        {children}
      </MusicProgressContext.Provider>
    </MusicPlayerContext.Provider>
  );
}

export function useMusicPlayer(): MusicPlayerContextValue {
  const ctx = useContext(MusicPlayerContext);
  if (!ctx) {
    throw new Error('useMusicPlayer must be used within MusicPlayerProvider');
  }
  return ctx;
}

export function useMusicProgress(): MusicProgressContextValue {
  const ctx = useContext(MusicProgressContext);
  if (!ctx) {
    throw new Error('useMusicProgress must be used within MusicPlayerProvider');
  }
  return ctx;
}
