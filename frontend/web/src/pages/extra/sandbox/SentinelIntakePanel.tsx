import { useRef, useState } from 'react';
import { LocateFixed, Sparkles } from 'lucide-react';
import { Badge, Button, Card, Input, Select, Textarea } from '@/components/ui/Primitives';
import type {
  PrototypeSegment,
  SentinelAnalyzeInput,
  SentinelIncident,
  SupportedLocale,
} from '@/types/api';
import { segments } from './reportFields';
import { type CapturedVoiceAudio, VoiceNote } from './VoiceNote';

const STAGES = [
  '1. Input',
  '2. Understanding',
  '3. Structured incident',
  '4. Verification',
  '5. Action',
] as const;

const sampleFootpathUrl = '/prototype-assets/footpath-sample.png';

async function encodeImageFile(blob: Blob) {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'] as const;
  const mimeType = allowed.find((type) => type === blob.type);
  if (!mimeType || blob.size > 2 * 1024 * 1024) {
    throw new Error('Choose a JPEG, PNG, or WebP image under 2 MB.');
  }
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return { mimeType, data: btoa(binary) };
}

export function SentinelIntakePanel({
  aiAvailable,
  busy,
  activeIncident,
  onAnalyze,
}: {
  aiAvailable: boolean;
  busy: boolean;
  activeIncident: SentinelIncident | null;
  onAnalyze: (input: SentinelAnalyzeInput, manualFallback: boolean) => Promise<boolean>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const [segment, setSegment] = useState<PrototypeSegment>('station_approach');
  const [text, setText] = useState('');
  const [weatherHint, setWeatherHint] = useState('');
  const [audio, setAudio] = useState<CapturedVoiceAudio | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [useSampleImage, setUseSampleImage] = useState(false);
  const [sourceHint, setSourceHint] = useState<'uploaded_image' | 'camera_photo' | 'message_screenshot'>('uploaded_image');
  const [locationConsent, setLocationConsent] = useState(false);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number; accuracyMeters: number; capturedAt: number } | null>(null);
  const [locationStatus, setLocationStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [voiceResetKey, setVoiceResetKey] = useState(0);

  const hasExecutedAction = Boolean(
    activeIncident?.proposedActions.some((action) => action.status === 'executed' || action.status === 'acknowledged')
  );
  const stageIndex = submitting
    ? 1
    : activeIncident
      ? hasExecutedAction
        ? 4
        : 3
      : text.trim().length >= 3 || audio || imageFile || useSampleImage
        ? 0
        : -1;

  function loadScenario(scenario: 'hindi_follow' | 'footpath_image' | 'threat_screenshot' | 'ambiguous') {
    setStatusMessage('');
    setAudio(null);
    setVoiceResetKey((k) => k + 1);
    setImageFile(null);
    setUseSampleImage(false);
    if (fileRef.current) fileRef.current.value = '';
    if (cameraRef.current) cameraRef.current.value = '';

    if (scenario === 'hindi_follow') {
      setLocale('hi');
      setSegment('station_approach');
      setText('शिवाजीनगर मेट्रो गेट 2 के बाहर पिछले दस मिनट से कोई मेरा पीछा कर रहा है और रास्ता अंधेरा है।');
      setSourceHint('uploaded_image');
      setStatusMessage('Scenario A loaded (Hindi following report). Submit for pipeline parsing.');
    } else if (scenario === 'footpath_image') {
      setLocale('en');
      setSegment('station_approach');
      setText('');
      setUseSampleImage(true);
      setSourceHint('uploaded_image');
      setStatusMessage('Scenario B loaded (image-only pedestrian infrastructure sample).');
    } else if (scenario === 'threat_screenshot') {
      setLocale('en');
      setSegment('market_lane');
      setText('Synthetic screenshot: unknown number texting "Wait outside the metro exit at 10pm or else."');
      setSourceHint('message_screenshot');
      setStatusMessage('Scenario C loaded (synthetic threatening message scenario).');
    } else {
      setLocale('en');
      setSegment('riverside_link');
      setText('Maybe something near the corner earlier.');
      setSourceHint('uploaded_image');
      setStatusMessage('Scenario D loaded (ambiguous input to test uncertainty preservation).');
    }
  }

  function requestConsentedLocation() {
    if (!navigator.geolocation) {
      setLocationStatus('Device geolocation is unavailable in this browser.');
      return;
    }
    setLocationStatus('Requesting single consented GPS fix…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyMeters: Math.round(pos.coords.accuracy),
          capturedAt: Date.now(),
        });
        setLocationConsent(true);
        setLocationStatus(`Location attached (±${Math.round(pos.coords.accuracy)} m).`);
      },
      () => {
        setLocationConsent(false);
        setLocationStatus('Location permission declined; analysis proceeds without GPS.');
      },
      { enableHighAccuracy: false, timeout: 8_000, maximumAge: 60_000 }
    );
  }

  async function runIntake(manualFallback: boolean) {
    setSubmitting(true);
    setStatusMessage(manualFallback ? 'Structuring incident manually…' : 'Analyzing unstructured input with Gemini…');
    try {
      let mediaBlob: Blob | null = imageFile;
      if (!mediaBlob && useSampleImage) {
        const res = await fetch(sampleFootpathUrl);
        if (!res.ok) throw new Error('Unable to load the sample footpath image.');
        mediaBlob = await res.blob();
      }
      const image = mediaBlob ? { ...(await encodeImageFile(mediaBlob)), capturedAt: Date.now(), sourceHint } : undefined;
      const payload: SentinelAnalyzeInput = {
        requestId: crypto.randomUUID(),
        ...(text.trim().length >= 3 ? { text: text.trim() } : {}),
        locale,
        ...(audio ? { audio: { mimeType: audio.mimeType, data: audio.data, durationSeconds: audio.durationSeconds, capturedAt: audio.capturedAt } } : {}),
        ...(image ? { image } : {}),
        locationContext: {
          consentGranted: locationConsent,
          segment,
          ...(locationConsent && coords ? coords : {}),
        },
        ...(weatherHint.trim() ? { contextHints: { weatherSummary: weatherHint.trim() } } : {}),
      };
      const ok = await onAnalyze(payload, manualFallback);
      if (ok) {
        setStatusMessage('Structured incident verified and action plan updated below.');
      }
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'Unable to process incident.');
    } finally {
      setSubmitting(false);
    }
  }

  const hasUsableInput = text.trim().length >= 3 || Boolean(audio) || Boolean(imageFile) || useSampleImage;
  const locked = busy || submitting;

  return (
    <Card className="space-y-4 border-[var(--border-strong)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Badge tone={aiAvailable ? 'sage' : 'amber'}>
            {aiAvailable ? 'Gemini multimodal connected' : 'Gemini unconfigured · manual verification active'}
          </Badge>
          <h2 className="mt-2 text-xl font-semibold">Turn any safety concern into verified action</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Enter unstructured text (English, Hindi, Marathi, or mixed), record spoken audio, upload a photo/screenshot, or supply audio/image alone.
          </p>
        </div>
        <Select aria-label="Sentinel intake language" value={locale} disabled={locked} onChange={(e) => setLocale(e.target.value as SupportedLocale)} className="w-auto">
          <option value="en">English</option>
          <option value="hi">हिन्दी</option>
          <option value="mr">मराठी</option>
        </Select>
      </div>

      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="Sentinel processing stages">
        {STAGES.map((label, idx) => {
          const active = idx <= stageIndex;
          return (
            <li
              key={label}
              className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                active
                  ? 'border-[var(--primary)] bg-[var(--surface-soft)] text-[var(--text)]'
                  : 'border-[var(--border)] text-[var(--text-muted)]'
              }`}
            >
              {label}
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[var(--text-muted)]">Acceptance test scenarios (synthetic):</span>
        <Button type="button" size="sm" variant="outline" disabled={locked} onClick={() => loadScenario('hindi_follow')}>A · Hindi following</Button>
        <Button type="button" size="sm" variant="outline" disabled={locked} onClick={() => loadScenario('footpath_image')}>B · Image only</Button>
        <Button type="button" size="sm" variant="outline" disabled={locked} onClick={() => loadScenario('threat_screenshot')}>C · Threat text</Button>
        <Button type="button" size="sm" variant="outline" disabled={locked} onClick={() => loadScenario('ambiguous')}>D · Ambiguous</Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <label className="block text-sm font-medium">Unstructured observation, transcript note, or screenshot context (optional if audio/image added)
            <Textarea
              rows={4}
              maxLength={2000}
              disabled={locked}
              value={text}
              placeholder="Describe what happened, paste a suspicious message snippet, or record audio on the right…"
              onChange={(e) => setText(e.target.value)}
              className="mt-1"
              lang={locale}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium">Corridor context
              <Select value={segment} disabled={locked} onChange={(e) => setSegment(e.target.value as PrototypeSegment)} className="mt-1">
                {Object.entries(segments).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </Select>
            </label>
            <label className="block text-xs font-medium">Weather / ambient note (optional)
              <Input value={weatherHint} disabled={locked} maxLength={240} placeholder="e.g. Heavy rain near exit" onChange={(e) => setWeatherHint(e.target.value)} className="mt-1" />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="outline" disabled={locked} onClick={requestConsentedLocation}>
              <LocateFixed size={14} aria-hidden="true" />
              {locationConsent ? 'Refresh consented GPS' : 'Attach optional GPS'}
            </Button>
            {locationConsent && (
              <Button type="button" size="sm" variant="outline" disabled={locked} onClick={() => { setLocationConsent(false); setCoords(null); setLocationStatus('GPS detached.'); }}>
                Withhold GPS
              </Button>
            )}
            {locationStatus && <span className="text-xs text-[var(--text-muted)]">{locationStatus}</span>}
          </div>
        </div>

        <div className="space-y-3">
          <VoiceNote
            key={voiceResetKey}
            aiAvailable={aiAvailable}
            onAudioReady={(recorded) => setAudio(recorded)}
          />
          <div className="space-y-2 rounded-2xl border border-[var(--border)] p-3">
            <p className="text-sm font-medium">Photo or threat screenshot (optional · EXIF stripped on server)</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block text-xs font-medium">Upload photo / screenshot
                <Input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={locked}
                  onChange={(e) => {
                    setImageFile(e.target.files?.[0] ?? null);
                    setUseSampleImage(false);
                    if (cameraRef.current) cameraRef.current.value = '';
                  }}
                  className="mt-1"
                />
              </label>
              <label className="block text-xs font-medium">Camera photo
                <Input
                  ref={cameraRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  disabled={locked}
                  onChange={(e) => {
                    setImageFile(e.target.files?.[0] ?? null);
                    setUseSampleImage(false);
                    setSourceHint('camera_photo');
                    if (fileRef.current) fileRef.current.value = '';
                  }}
                  className="mt-1"
                />
              </label>
            </div>
            <label className="block text-xs font-medium">Evidence source label
              <Select value={sourceHint} disabled={locked} onChange={(e) => setSourceHint(e.target.value as typeof sourceHint)} className="mt-1">
                <option value="uploaded_image">Uploaded hazard photo</option>
                <option value="camera_photo">Live camera capture</option>
                <option value="message_screenshot">Digital harassment screenshot</option>
              </Select>
            </label>
            {useSampleImage && <img src={sampleFootpathUrl} alt="Sample uneven footpath slab" className="max-h-28 rounded-xl object-cover" width={320} height={180} />}
            {imageFile && <p className="text-xs text-[var(--text-muted)]">Selected media: {imageFile.name}</p>}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {aiAvailable && (
          <Button type="button" variant="primary" disabled={locked || !hasUsableInput} onClick={() => void runIntake(false)}>
            <Sparkles size={15} aria-hidden="true" />
            {submitting ? 'Analyzing…' : 'Analyze with Gemini'}
          </Button>
        )}
        <Button type="button" variant={aiAvailable ? 'outline' : 'primary'} disabled={locked || !hasUsableInput} onClick={() => void runIntake(true)}>
          {aiAvailable ? 'Structure manually (no AI)' : submitting ? 'Structuring…' : 'Structure & verify manually'}
        </Button>
      </div>

      <p role="status" aria-live="polite" className="text-xs text-[var(--text-muted)]">
        {statusMessage}
      </p>
    </Card>
  );
}
