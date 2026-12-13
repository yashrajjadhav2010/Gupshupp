import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Send, Trash2 } from 'lucide-react';
import { uploadAudioToCloudinary } from '../../services/cloudinaryService';

interface VoiceRecorderProps {
  onSendVoice: (audioUrl: string, durationSec: number, waveform: number[]) => Promise<void>;
  onCancel: () => void;
}

export function VoiceRecorder({ onSendVoice, onCancel }: VoiceRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>(Array(24).fill(12));
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const waveformHistoryRef = useRef<number[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const timerRef = useRef<number>(0);
  const secondsRef = useRef(0);

  useEffect(() => {
    let active = true;
    const start = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
          },
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';

        const recorder = new MediaRecorder(stream, {
          ...(mimeType ? { mimeType } : {}),
          audioBitsPerSecond: 16000,
        });
        mediaRecorderRef.current = recorder;
        chunksRef.current = [];
        waveformHistoryRef.current = [];

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.start(200);
        setRecording(true);

        // Live AudioContext AnalyserNode waveform
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (Ctx) {
          const ctx = new Ctx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          src.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);

          const sample = () => {
            analyser.getByteFrequencyData(data);
            const avg =
              data.reduce((sum, v) => sum + v, 0) / Math.max(1, data.length);
            const height = Math.max(10, Math.min(100, Math.round((avg / 140) * 100)));
            waveformHistoryRef.current.push(height);
            setLevels((prev) => [...prev.slice(1), height]);
            rafRef.current = requestAnimationFrame(sample);
          };
          rafRef.current = requestAnimationFrame(sample);
        }

        timerRef.current = window.setInterval(() => {
          secondsRef.current += 1;
          setSeconds(secondsRef.current);
        }, 1000);
      } catch {
        setError('Microphone permission denied or unavailable.');
      }
    };

    start();

    return () => {
      active = false;
      cancelAnimationFrame(rafRef.current);
      window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  const handleStopAndSend = async () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || uploading) return;
    setUploading(true);
    cancelAnimationFrame(rafRef.current);
    window.clearInterval(timerRef.current);

    recorder.onstop = async () => {
      try {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const url = await uploadAudioToCloudinary(blob);
        const raw = waveformHistoryRef.current;
        const sampled: number[] = [];
        for (let i = 0; i < 24; i++) {
          const idx = Math.floor((i / 24) * raw.length);
          sampled.push(raw[idx] || 20);
        }
        await onSendVoice(url, Math.max(1, secondsRef.current), sampled);
      } catch {
        setError('Failed to upload voice note');
      } finally {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        setUploading(false);
      }
    };
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
  };

  if (error) {
    return (
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
        <span>{error}</span>
        <button type="button" onClick={onCancel} className="font-bold underline min-h-[36px] px-2">
          Dismiss
        </button>
      </div>
    );
  }

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <div className="flex items-center gap-2.5 sm:gap-3 px-3 py-1.5 rounded-2xl bg-[#151721] border border-fuchsia-500/40">
      <button
        type="button"
        onClick={onCancel}
        disabled={uploading}
        title="Discard voice note"
        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-rose-400 hover:bg-rose-500/15 active:scale-95 transition-all"
      >
        <Trash2 className="w-4 h-4" />
      </button>

      <div className="flex items-center gap-1.5 text-xs font-bold text-rose-400 font-mono-num shrink-0">
        <Mic className={`w-4 h-4 ${recording ? 'animate-pulse' : ''}`} />
        <span>
          {mm}:{ss}
        </span>
      </div>

      <div className="flex-1 flex items-center justify-center gap-1 h-7 overflow-hidden">
        {levels.map((lvl, idx) => (
          <span
            key={idx}
            className="w-1 rounded-full bg-gradient-to-t from-violet-500 to-fuchsia-400 transition-all duration-75"
            style={{ height: `${Math.max(18, lvl)}%` }}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={handleStopAndSend}
        disabled={uploading}
        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-transform shrink-0"
      >
        {uploading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Send className="w-3.5 h-3.5" />
        )}
        <span>Send</span>
      </button>
    </div>
  );
}
