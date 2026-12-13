import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { MusicTrack } from '../types';

interface MusicPlayerContextValue {
  currentTrack: MusicTrack | null;
  isPlaying: boolean;
  progress: number;
  duration: number;
  playTrack: (track: MusicTrack) => void;
  togglePlay: (track?: MusicTrack) => void;
  pause: () => void;
  seek: (fraction: number) => void;
}

const MusicPlayerContext = createContext<MusicPlayerContextValue | null>(null);

export function MusicPlayerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTrack, setCurrentTrack] = useState<MusicTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(30);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audioRef.current = audio;

    const handleTimeUpdate = () => {
      setProgress(audio.currentTime || 0);
      if (audio.duration && !Number.isNaN(audio.duration)) {
        setDuration(audio.duration);
      }
    };
    const handleEnded = () => {
      setIsPlaying(false);
      setProgress(0);
    };
    const handlePause = () => setIsPlaying(false);
    const handlePlay = () => setIsPlaying(true);

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('play', handlePlay);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('play', handlePlay);
    };
  }, []);

  const playTrack = useCallback(
    (track: MusicTrack) => {
      const audio = audioRef.current;
      if (!audio) return;

      if (!track.previewUrl) {
        setCurrentTrack(track);
        setIsPlaying(false);
        return;
      }

      if (currentTrack?.id === track.id && audio.src === track.previewUrl) {
        audio.play().catch(() => {});
        return;
      }

      audio.pause();
      audio.src = track.previewUrl;
      audio.currentTime = 0;
      setCurrentTrack(track);
      setProgress(0);
      setDuration(30);
      audio.play().catch(() => {
        setIsPlaying(false);
      });
    },
    [currentTrack]
  );

  const pause = useCallback(() => {
    audioRef.current?.pause();
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(
    (track?: MusicTrack) => {
      const audio = audioRef.current;
      if (!audio) return;

      if (track && track.id !== currentTrack?.id) {
        playTrack(track);
        return;
      }

      if (isPlaying) {
        pause();
      } else if (track || currentTrack) {
        const target = track || currentTrack!;
        if (!target.previewUrl) return;
        if (!audio.src || audio.src !== target.previewUrl) {
          playTrack(target);
        } else {
          audio.play().catch(() => {});
        }
      }
    },
    [currentTrack, isPlaying, pause, playTrack]
  );

  const seek = useCallback((fraction: number) => {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    const clamped = Math.max(0, Math.min(1, fraction));
    audio.currentTime = clamped * audio.duration;
    setProgress(audio.currentTime);
  }, []);

  return (
    <MusicPlayerContext.Provider
      value={{
        currentTrack,
        isPlaying,
        progress,
        duration,
        playTrack,
        togglePlay,
        pause,
        seek,
      }}
    >
      {children}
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
