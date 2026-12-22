import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Pause, Play, RotateCcw, Send, Square, Trash2 } from 'lucide-react';
import { uploadAudioToCloudinary } from '../../services/cloudinaryService';

interface VoiceRecorderProps {
  onSendVoice: (audioUrl: string, durationSec: number, waveform: number[]) => Promise<void>;
  onCancel: () => void;
}

type RecorderStage = 'recording' | 'preview';

function sampleWaveform(raw: number[], targetCount = 24): number[] {
  const out: number[] = [];
  for (let i = 0; i < targetCount; i++) {
    const idx = Math.floor((i / targetCount) * raw.length);
    out.push(Math.max(14, Math.min(100, raw[idx] || 22)));
  }
  return out;
}

function formatSec(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function VoiceRecorder({ onSendVoice, onCancel }: VoiceRecorderProps) {
  const [stage, setStage] = useState<RecorderStage>('recording');
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>(Array(24).fill(14));
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  // Preview state (listen before sending)
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewWaveform, setPreviewWaveform] = useState<number[]>(Array(24).fill(22));
  const [previewDurationSec, setPreviewDurationSec] = useState(1);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [previewProgress, setPreviewProgress] = useState(0);
  const [previewTimeSec, setPreviewTimeSec] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5 | 2>(1);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const waveformHistoryRef = useRef<number[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const timerRef = useRef<number>(0);
  const secondsRef = useRef(0);
  const mountedRef = useRef(true);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const stopHardwareStreams = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    window.clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
  }, []);

  const revokePreviewUrl = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
  }, []);

  const beginRecording = useCallback(async () => {
    setError('');
    setStage('recording');
    setRecording(false);
    setSeconds(0);
    secondsRef.current = 0;
    setLevels(Array(24).fill(14));
    setRecordedBlob(null);
    setIsPlayingPreview(false);
    setPreviewProgress(0);
    setPreviewTimeSec(0);
    revokePreviewUrl();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      if (!mountedRef.current) {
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
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
          const avg = data.reduce((sum, v) => sum + v, 0) / Math.max(1, data.length);
          const height = Math.max(12, Math.min(100, Math.round((avg / 140) * 100)));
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
  }, [revokePreviewUrl]);

  useEffect(() => {
    mountedRef.current = true;
    void beginRecording();

    return () => {
      mountedRef.current = false;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      }
      stopHardwareStreams();
      revokePreviewUrl();
    };
  }, [beginRecording, revokePreviewUrl, stopHardwareStreams]);

  const handleStopToPreview = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || uploading || stage === 'preview') return;
    stopHardwareStreams();
    setRecording(false);

    const finalizePreview = () => {
      const blob = new Blob(chunksRef.current, {
        type: recorder.mimeType || 'audio/webm',
      });
      const url = URL.createObjectURL(blob);
      previewUrlRef.current = url;
      setRecordedBlob(blob);
      setPreviewUrl(url);
      setPreviewWaveform(sampleWaveform(waveformHistoryRef.current));
      setPreviewDurationSec(Math.max(1, secondsRef.current));
      setPreviewProgress(0);
      setPreviewTimeSec(0);
      setIsPlayingPreview(false);
      setStage('preview');
    };

    if (recorder.state !== 'inactive') {
      recorder.onstop = finalizePreview;
      recorder.stop();
    } else {
      finalizePreview();
    }
  };

  const handleSendRecorded = async () => {
    if (uploading) return;
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    setIsPlayingPreview(false);

    // Fast one-tap send straight from live recording
    if (stage === 'recording') {
      const recorder = mediaRecorderRef.current;
      if (!recorder) return;
      setUploading(true);
      stopHardwareStreams();
      setRecording(false);

      const uploadFromChunks = async () => {
        try {
          const blob = new Blob(chunksRef.current, {
            type: recorder.mimeType || 'audio/webm',
          });
          const url = await uploadAudioToCloudinary(blob);
          const sampled = sampleWaveform(waveformHistoryRef.current);
          await onSendVoice(url, Math.max(1, secondsRef.current), sampled);
        } catch {
          setError('Failed to upload voice note');
        } finally {
          setUploading(false);
        }
      };

      if (recorder.state !== 'inactive') {
        recorder.onstop = () => {
          void uploadFromChunks();
        };
        recorder.stop();
      } else {
        await uploadFromChunks();
      }
      return;
    }

    // Upload already-reviewed recording from preview stage
    if (!recordedBlob) return;
    setUploading(true);
    try {
      const url = await uploadAudioToCloudinary(recordedBlob);
      await onSendVoice(url, previewDurationSec, previewWaveform);
      revokePreviewUrl();
    } catch {
      setError('Failed to upload voice note');
    } finally {
      setUploading(false);
    }
  };

  const handleDiscard = () => {
    if (uploading) return;
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }
    stopHardwareStreams();
    revokePreviewUrl();
    onCancel();
  };

  const handleReRecord = () => {
    if (uploading) return;
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    void beginRecording();
  };

  const togglePlayPreview = () => {
    const el = previewAudioRef.current;
    if (!el || !previewUrl) return;
    if (isPlayingPreview) {
      el.pause();
      setIsPlayingPreview(false);
    } else {
      el.playbackRate = playbackRate;
      el.play().catch(() => {});
      setIsPlayingPreview(true);
    }
  };

  const cycleRate = () => {
    const nextRate: 1 | 1.5 | 2 = playbackRate === 1 ? 1.5 : playbackRate === 1.5 ? 2 : 1;
    setPlaybackRate(nextRate);
    if (previewAudioRef.current) {
      previewAudioRef.current.playbackRate = nextRate;
    }
  };

  const handleSeekPreview = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = previewAudioRef.current;
    if (!el) return;
    const dur =
      Number.isFinite(el.duration) && el.duration > 0 ? el.duration : previewDurationSec;
    if (!dur || dur <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    el.currentTime = pct * dur;
    setPreviewProgress(pct);
    setPreviewTimeSec(Math.round(pct * dur));
  };

  if (error) {
    return (
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
        <span>{error}</span>
        <button type="button" onClick={handleDiscard} className="font-bold underline min-h-[36px] px-2">
          Dismiss
        </button>
      </div>
    );
  }

  if (stage === 'preview' && previewUrl) {
    const shownSec = isPlayingPreview || previewTimeSec > 0 ? previewTimeSec : previewDurationSec;
    return (
      <div className="flex items-center gap-1.5 sm:gap-2.5 px-2.5 sm:px-3 py-1.5 rounded-2xl bg-[#151721] border border-violet-500/45 shadow-lg">
        <audio
          ref={previewAudioRef}
          src={previewUrl}
          onLoadedMetadata={(e) => {
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0) {
              setPreviewDurationSec(Math.max(1, Math.round(dur)));
            }
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            const dur =
              Number.isFinite(el.duration) && el.duration > 0 ? el.duration : previewDurationSec;
            if (dur > 0) {
              setPreviewProgress(Math.min(1, el.currentTime / dur));
              setPreviewTimeSec(Math.floor(el.currentTime));
            }
          }}
          onEnded={() => {
            setIsPlayingPreview(false);
            setPreviewProgress(0);
            setPreviewTimeSec(0);
          }}
          onPause={() => setIsPlayingPreview(false)}
        />

        <button
          type="button"
          onClick={handleDiscard}
          disabled={uploading}
          title="Discard voice note"
          aria-label="Discard voice note"
          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-rose-400 hover:bg-rose-500/15 active:scale-95 transition-all shrink-0"
        >
          <Trash2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={togglePlayPreview}
          disabled={uploading}
          title={isPlayingPreview ? 'Pause preview' : 'Listen before sending'}
          aria-label={isPlayingPreview ? 'Pause voice preview' : 'Play voice preview'}
          className="min-w-[38px] min-h-[38px] rounded-full bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center active:scale-95 transition-all shrink-0 shadow"
        >
          {isPlayingPreview ? (
            <Pause className="w-4 h-4" />
          ) : (
            <Play className="w-4 h-4 ml-0.5" />
          )}
        </button>

        <div className="flex-1 min-w-0 flex items-center gap-2">
          <div
            role="slider"
            tabIndex={0}
            aria-label="Seek voice note preview"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(previewProgress * 100)}
            onClick={handleSeekPreview}
            className="flex-1 min-w-[60px] flex items-center gap-[2px] h-7 cursor-pointer"
          >
            {previewWaveform.map((lvl, idx) => {
              const barPct = (idx + 1) / previewWaveform.length;
              const filled = previewProgress > 0 && barPct <= previewProgress + 0.02;
              return (
                <span
                  key={idx}
                  className={`flex-1 rounded-full transition-colors ${
                    filled
                      ? 'bg-gradient-to-t from-violet-400 to-fuchsia-400'
                      : 'bg-white/20 hover:bg-white/35'
                  }`}
                  style={{ height: `${Math.max(20, lvl)}%` }}
                />
              );
            })}
          </div>
          <span className="text-[11px] font-bold text-zinc-300 font-mono-num shrink-0">
            {formatSec(shownSec)}
          </span>
        </div>

        <button
          type="button"
          onClick={cycleRate}
          disabled={uploading}
          title="Playback speed"
          aria-label="Toggle preview playback speed"
          className="hidden sm:inline-flex min-h-[34px] px-2 rounded-lg bg-white/[0.07] hover:bg-white/15 text-[11px] font-bold text-zinc-200 font-mono-num items-center justify-center shrink-0"
        >
          {playbackRate}x
        </button>

        <button
          type="button"
          onClick={handleReRecord}
          disabled={uploading}
          title="Re-record voice note"
          aria-label="Re-record voice note"
          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-white/[0.06] hover:bg-white/12 text-zinc-300 hover:text-white active:scale-95 transition-all shrink-0"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={handleSendRecorded}
          disabled={uploading}
          className="min-h-[38px] px-3 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-transform shrink-0 shadow"
        >
          {uploading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-3.5 h-3.5" />
          )}
          <span className="hidden xs:inline sm:inline">Send</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 sm:gap-2.5 px-2.5 sm:px-3 py-1.5 rounded-2xl bg-[#151721] border border-fuchsia-500/40">
      <button
        type="button"
        onClick={handleDiscard}
        disabled={uploading}
        title="Discard voice note"
        aria-label="Discard voice note"
        className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-rose-400 hover:bg-rose-500/15 active:scale-95 transition-all shrink-0"
      >
        <Trash2 className="w-4 h-4" />
      </button>

      <div className="flex items-center gap-1.5 text-xs font-bold text-rose-400 font-mono-num shrink-0">
        <Mic className={`w-4 h-4 ${recording ? 'animate-pulse' : ''}`} />
        <span>{formatSec(seconds)}</span>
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
        onClick={handleStopToPreview}
        disabled={uploading || !recording}
        title="Stop & listen before sending"
        aria-label="Stop and preview voice note"
        className="min-h-[38px] px-2.5 rounded-xl bg-white/[0.08] hover:bg-white/15 border border-white/10 text-zinc-100 text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all shrink-0 disabled:opacity-40"
      >
        <Square className="w-3 h-3 fill-rose-400 text-rose-400" />
        <span className="hidden sm:inline">Preview</span>
      </button>

      <button
        type="button"
        onClick={handleSendRecorded}
        disabled={uploading}
        title="Send voice note now"
        aria-label="Send voice note now"
        className="min-h-[38px] px-3 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-transform shrink-0"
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
