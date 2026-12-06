import { useLocation } from 'react-router-dom';
import { useRef, useState } from 'react';
import { Button, Card, Input, Select, Textarea } from '@/components/ui/Primitives';
import { nirbhayaApi } from '@/services/api';
import type { PrototypeDraft, PrototypeSegment, PrototypeSubmission, SupportedLocale } from '@/types/api';
import { VoiceNote } from './VoiceNote';
import { categories, samples, segments } from './reportFields';

const sampleImage = '/prototype-assets/footpath-sample.png';
const emptyDraft: PrototypeDraft = { category: 'unknown', summary: '', observation: null, unknowns: [] };

async function encodeImage(blob: Blob) {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'] as const;
  const mimeType = allowed.find((type) => type === blob.type);
  if (!mimeType || blob.size > 2 * 1024 * 1024) throw new Error('Choose a JPEG, PNG, or WebP image under 2 MB.');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let chars = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    chars += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return { mimeType, data: btoa(chars) };
}

export function SandboxReportForm({ aiAvailable, busy, onSubmit }: {
  aiAvailable: boolean;
  busy: boolean;
  onSubmit: (report: PrototypeSubmission) => Promise<boolean>;
}) {
  const { state } = useLocation();
  const initialNote = typeof state?.sampleNote === 'string' ? state.sampleNote.slice(0, 480) : '';
  const cameraInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const [segment, setSegment] = useState<PrototypeSegment>('station_approach');
  const [retentionHours, setRetention] = useState<1 | 2>(1);
  const [description, setDescription] = useState(initialNote);
  const [unknowns, setUnknowns] = useState('');
  const [draft, setDraft] = useState({ ...emptyDraft, summary: initialNote });
  const [file, setFile] = useState<File | null>(null);
  const [usingSample, setUsingSample] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [message, setMessage] = useState('');
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());

  function edit(change: Partial<PrototypeDraft>) {
    setDraft((previous) => ({ ...previous, ...change }));
  }

  function loadSample() {
    setRequestId(crypto.randomUUID());
    setDescription(samples[locale]);
    setDraft({ ...emptyDraft, summary: samples[locale], category: 'broken_footpath' });
    setUnknowns('');
    setSegment('station_approach');
    setFile(null);
    setUsingSample(true);
    if (fileInput.current) fileInput.current.value = '';
    if (cameraInput.current) cameraInput.current.value = '';
    setMessage('Sample loaded. Review the report before submitting.');
  }

  async function generateDraft() {
    setDrafting(true);
    setMessage('');
    try {
      let media: Blob | null = file;
      if (usingSample) {
        const response = await fetch(sampleImage);
        if (!response.ok) throw new Error('The sample image could not be loaded.');
        media = await response.blob();
      }
      const { draft: result } = await nirbhayaApi.prototypeDraft({
        description: description.trim(),
        locale,
        ...(media ? { image: await encodeImage(media) } : {}),
      });
      setDraft(result);
      setUnknowns(result.unknowns.join('\n'));
      setMessage('Draft ready. Verify each field before you submit.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Continue with manual entry.');
    } finally {
      setDrafting(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    const uncertain = unknowns.split('\n').map((item) => item.trim()).filter(Boolean);
    if (uncertain.length > 5 || uncertain.some((item) => item.length > 100)) {
      setMessage('Enter up to five uncertain details, with at most 100 characters per line.');
      return;
    }
    const submitted = await onSubmit({
      ...draft,
      summary: draft.summary.trim(),
      observation: draft.observation?.trim() || null,
      unknowns: uncertain,
      requestId, locale, segment, retentionHours,
    });
    if (submitted) {
      setDescription('');
      setFile(null);
      setUsingSample(false);
      if (fileInput.current) fileInput.current.value = '';
      if (cameraInput.current) cameraInput.current.value = '';
      setDraft(emptyDraft);
      setUnknowns('');
      setRequestId(crypto.randomUUID());
    }
  }

  const disabled = busy || drafting;
  return (
    <Card className="space-y-4">
      <h2 className="text-lg font-semibold">Report an observation</h2>
      <div className="flex flex-wrap gap-2">
        <Select aria-label="Report language" value={locale} disabled={disabled} onChange={(event) => setLocale(event.target.value as SupportedLocale)} className="w-auto">
          <option value="en">English</option><option value="mr">मराठी</option><option value="hi">हिन्दी</option>
        </Select>
        <Button variant="outline" disabled={disabled} onClick={loadSample}>Load sample</Button>
      </div>
      {usingSample && <img src={sampleImage} alt="Sample uneven footpath slab" className="max-h-36 rounded-xl object-cover" />}
      <VoiceNote key={requestId} />
      {aiAvailable ? (
        <div className="space-y-2 rounded-2xl bg-[var(--surface-soft)] p-3">
          <label className="block text-sm font-medium">Describe the condition for Gemini (use fictional details)
            <Textarea value={description} maxLength={1000} rows={3} disabled={disabled} onChange={(event) => setDescription(event.target.value)} className="mt-1" />
          </label>
          <label className="block text-xs font-medium">Optional photo or screenshot (JPEG, PNG or WebP, up to 2 MB)
            <Input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled}
              onChange={(event) => { setFile(event.target.files?.[0] ?? null); setUsingSample(false); if (cameraInput.current) cameraInput.current.value = ''; }} className="mt-1" />
          </label>
          <label className="block text-xs font-medium">Take a photo with your camera
            <Input ref={cameraInput} type="file" accept="image/*" capture="environment" disabled={disabled}
              onChange={event => { setFile(event.target.files?.[0] ?? null); setUsingSample(false); if (fileInput.current) fileInput.current.value = ''; }} />
          </label>
          {file && <p className="text-xs">Selected evidence: {file.name}</p>}
          <p className="text-xs text-[var(--text-muted)]">Generating a draft sends the description and selected image to Gemini. Review the result before submitting.</p>
          <Button variant="secondary" size="sm" disabled={disabled || description.trim().length < 5} onClick={() => void generateDraft()}>
            {drafting ? 'Drafting…' : 'Generate editable draft'}
          </Button>
        </div>
      ) : <p className="text-sm text-[var(--text-muted)]">Gemini is unavailable here. You can enter the report manually.</p>}
      <form className="space-y-3" onSubmit={(event) => void submit(event)}>
        <fieldset disabled={disabled} className="space-y-3">
          <label className="block text-sm font-medium">Segment
            <Select value={segment} onChange={(event) => setSegment(event.target.value as PrototypeSegment)} className="mt-1">
              {Object.entries(segments).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
            </Select>
          </label>
          <label className="block text-sm font-medium">Condition
            <Select value={draft.category} onChange={(event) => edit({ category: event.target.value as PrototypeDraft['category'] })} className="mt-1">
              {Object.entries(categories).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
            </Select>
          </label>
          <label className="block text-sm font-medium">Summary
            <Textarea value={draft.summary} onChange={(event) => edit({ summary: event.target.value })} minLength={5} maxLength={480} required rows={3} className="mt-1" lang={locale} />
          </label>
          <label className="block text-sm font-medium">Observed detail (optional)
            <Input value={draft.observation ?? ''} onChange={(event) => edit({ observation: event.target.value })} minLength={3} maxLength={240} className="mt-1" lang={locale} />
          </label>
          <label className="block text-sm font-medium">Uncertain details (one per line)
            <Textarea value={unknowns} onChange={(event) => setUnknowns(event.target.value)} rows={2} className="mt-1" lang={locale} />
          </label>
          <label className="block text-sm font-medium">Observation retention
            <Select value={retentionHours} onChange={(event) => setRetention(event.target.value === '2' ? 2 : 1)} className="mt-1">
              <option value="1">1 hour</option><option value="2">2 hours</option>
            </Select>
          </label>
          <Button type="submit">Submit to sandbox queue</Button>
        </fieldset>
      </form>
      <p role="status" className="text-sm text-[var(--text-muted)]">{message}</p>
    </Card>
  );
}
