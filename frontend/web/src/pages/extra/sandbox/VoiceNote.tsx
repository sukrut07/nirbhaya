import { useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import { Button } from '@/components/ui/Primitives';

export function VoiceNote() {
  const recorder = useRef<MediaRecorder | null>(null);
  const pending = useRef(0);
  const [stage, setStage] = useState<'idle' | 'requesting' | 'recording'>('idle');
  const [clip, setClip] = useState('');
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(0);

  function stop(discard: boolean) {
    if (discard) pending.current++;
    const active = recorder.current;
    if (active?.state === 'recording') active.stop();
    active?.stream.getTracks().forEach(track => track.stop());
    recorder.current = null;
  }
  useEffect(() => () => stop(true), []);
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip); }, [clip]);
  useEffect(() => {
    if (stage !== 'recording') return;
    const began = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - began) / 1000);
      setSeconds(elapsed);
      if (elapsed >= 30) stop(false);
    }, 250);
    return () => clearInterval(timer);
  }, [stage]);

  async function start() {
    const request = ++pending.current;
    setError('');
    setStage('requesting');
    let stream: MediaStream | undefined;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('Recording is unavailable in this browser. Type your observation below.');
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (request !== pending.current) { stream.getTracks().forEach(track => track.stop()); return; }
      const active = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      active.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      active.onstop = () => {
        active.stream.getTracks().forEach(track => track.stop());
        if (request !== pending.current) return;
        if (chunks.length) setClip(URL.createObjectURL(new Blob(chunks, { type: active.mimeType })));
        setStage('idle');
      };
      active.onerror = () => {
        stop(true);
        setStage('idle');
        setError('Recording stopped unexpectedly. Try again or type your note.');
      };
      recorder.current = active;
      active.start();
      setClip('');
      setSeconds(0);
      setStage('recording');
    } catch (cause) {
      stream?.getTracks().forEach(track => track.stop());
      if (request !== pending.current) return;
      setStage('idle');
      setError(cause instanceof DOMException ? 'Microphone unavailable. Check the browser permission or type your note.' : cause instanceof Error ? cause.message : 'Recording unavailable.');
    }
  }
  return <div className="space-y-2 rounded-2xl border border-[var(--border)] p-3">
    <p className="text-sm font-medium">Voice note</p>
    <p className="text-xs text-[var(--text-muted)]">Record up to 30 seconds for playback on this device. Enter the details you want included in the written report.</p>
    <div className="flex flex-wrap gap-2">
      {stage === 'idle' && <Button size="sm" variant="outline" onClick={() => void start()}><Mic size={15}/>Record voice note</Button>}
      {stage === 'recording' && <Button size="sm" onClick={() => stop(false)}>Stop recording ({seconds}s)</Button>}
      {stage !== 'idle' && <Button size="sm" variant="outline" onClick={() => { stop(true); setStage('idle'); }}>Cancel</Button>}
      {clip && <Button size="sm" variant="outline" onClick={() => setClip('')}>Discard recording</Button>}
    </div>
    {clip && <audio className="max-w-full" controls src={clip} aria-label="Recorded voice note"/>}
    <p role="status" className="text-xs">{stage === 'requesting' ? 'Waiting for microphone permission…' : error}</p>
  </div>;
}
