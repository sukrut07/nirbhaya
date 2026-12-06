import { useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import { Button } from '@/components/ui/Primitives';

export interface CapturedVoiceAudio {
  mimeType: 'audio/webm' | 'audio/mp4' | 'audio/ogg' | 'audio/wav' | 'audio/mpeg';
  data: string;
  durationSeconds: number;
  byteLength: number;
  capturedAt: number;
}

const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
const MAX_RECORDING_SECONDS = 60;

function normalizeAudioMime(rawType?: string): CapturedVoiceAudio['mimeType'] {
  const base = (rawType ?? '').split(';')[0]?.trim().toLowerCase();
  if (base === 'audio/mp4' || base === 'audio/x-m4a') return 'audio/mp4';
  if (base === 'audio/ogg') return 'audio/ogg';
  if (base === 'audio/wav' || base === 'audio/wave' || base === 'audio/x-wav') return 'audio/wav';
  if (base === 'audio/mpeg' || base === 'audio/mp3') return 'audio/mpeg';
  return 'audio/webm';
}

async function encodeAudioBlob(blob: Blob, durationSeconds: number): Promise<CapturedVoiceAudio> {
  if (!blob.size || blob.size > MAX_AUDIO_BYTES) {
    throw new Error('Recorded audio exceeds the 4 MB limit. Record a shorter clip.');
  }
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return {
    mimeType: normalizeAudioMime(blob.type),
    data: btoa(binary),
    durationSeconds: Math.max(0.5, Number(durationSeconds.toFixed(1))),
    byteLength: blob.size,
    capturedAt: Date.now(),
  };
}

export function VoiceNote({
  onAudioReady,
  aiAvailable = false,
}: {
  onAudioReady?: (audio: CapturedVoiceAudio | null) => void;
  aiAvailable?: boolean;
}) {
  const recorder = useRef<MediaRecorder | null>(null);
  const pending = useRef(0);
  const beganAt = useRef(0);
  const [stage, setStage] = useState<'idle' | 'requesting' | 'recording'>('idle');
  const [clip, setClip] = useState('');
  const [meta, setMeta] = useState<{ mimeType: string; bytes: number; seconds: number } | null>(null);
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(0);

  function stop(discard: boolean) {
    if (discard) pending.current++;
    const active = recorder.current;
    if (active?.state === 'recording') active.stop();
    active?.stream.getTracks().forEach((track) => track.stop());
    recorder.current = null;
  }

  useEffect(() => () => stop(true), []);
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip); }, [clip]);

  useEffect(() => {
    if (stage !== 'recording') return;
    beganAt.current = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - beganAt.current) / 1000);
      setSeconds(elapsed);
      if (elapsed >= MAX_RECORDING_SECONDS) stop(false);
    }, 250);
    return () => clearInterval(timer);
  }, [stage]);

  function clearRecording() {
    setClip('');
    setMeta(null);
    onAudioReady?.(null);
  }

  async function start() {
    const request = ++pending.current;
    setError('');
    setStage('requesting');
    let stream: MediaStream | undefined;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('Recording is unavailable in this browser. Type your observation below.');
      }
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (request !== pending.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const active = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      beganAt.current = Date.now();
      active.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      active.onstop = () => {
        active.stream.getTracks().forEach((track) => track.stop());
        if (request !== pending.current) return;
        setStage('idle');
        if (!chunks.length) return;
        const blob = new Blob(chunks, { type: active.mimeType || 'audio/webm' });
        const elapsedSec = Math.max(1, Math.round((Date.now() - beganAt.current) / 1000));
        setClip(URL.createObjectURL(blob));
        setMeta({ mimeType: normalizeAudioMime(blob.type), bytes: blob.size, seconds: elapsedSec });
        void encodeAudioBlob(blob, elapsedSec)
          .then((encoded) => onAudioReady?.(encoded))
          .catch((err) => {
            setError(err instanceof Error ? err.message : 'Recorded audio could not be encoded.');
            onAudioReady?.(null);
          });
      };
      active.onerror = () => {
        stop(true);
        setStage('idle');
        setError('Recording stopped unexpectedly. Try again or type your note.');
      };
      recorder.current = active;
      active.start();
      clearRecording();
      setSeconds(0);
      setStage('recording');
    } catch (cause) {
      stream?.getTracks().forEach((track) => track.stop());
      if (request !== pending.current) return;
      setStage('idle');
      setError(
        cause instanceof DOMException
          ? 'Microphone unavailable. Check the browser permission or type your note.'
          : cause instanceof Error
            ? cause.message
            : 'Recording unavailable.'
      );
    }
  }

  return (
    <div className="space-y-2 rounded-2xl border border-[var(--border)] p-3">
      <p className="text-sm font-medium">Voice note</p>
      <p className="text-xs text-[var(--text-muted)]">
        {aiAvailable
          ? 'Record up to 60 seconds (<= 4 MB). Audio stays on this device until you explicitly choose Analyze with Gemini; raw clips are never stored server-side.'
          : 'Record up to 60 seconds for playback on this device. Gemini audio analysis is currently unavailable here, so confirm key details in text below.'}
      </p>
      <div className="flex flex-wrap gap-2">
        {stage === 'idle' && (
          <Button type="button" size="sm" variant="outline" onClick={() => void start()}>
            <Mic size={15} aria-hidden="true" />
            Record voice note
          </Button>
        )}
        {stage === 'recording' && (
          <Button type="button" size="sm" onClick={() => stop(false)}>
            Stop recording ({seconds}s)
          </Button>
        )}
        {stage !== 'idle' && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              stop(true);
              setStage('idle');
            }}
          >
            Cancel
          </Button>
        )}
        {clip && (
          <Button type="button" size="sm" variant="outline" onClick={clearRecording}>
            Discard recording
          </Button>
        )}
      </div>
      {clip && (
        <div className="space-y-1">
          <audio className="max-w-full" controls src={clip} aria-label="Recorded voice note" />
          {meta && (
            <p className="text-xs text-[var(--text-muted)]">
              Captured {meta.mimeType} · {meta.seconds}s · {Math.max(1, Math.round(meta.bytes / 1024))} KB
            </p>
          )}
        </div>
      )}
      <p role="status" aria-live="polite" className="text-xs text-[var(--text-muted)]">
        {stage === 'requesting' ? 'Waiting for microphone permission…' : error}
      </p>
    </div>
  );
}
