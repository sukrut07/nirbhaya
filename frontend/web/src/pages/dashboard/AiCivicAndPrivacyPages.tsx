import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileText, HelpCircle, Lock, Mic, Phone, Sparkles, Trash2, Volume2 } from 'lucide-react';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { Badge, Button, Card, Input, Select, StatusNotice, Textarea } from '@/components/ui/Primitives';
import { LOCALE_LABELS } from '@/lib/i18n';
import { formatTimestamp } from '@/lib/utils';
import { nirbhayaApi } from '@/services/api';
import { useAuth } from '@/stores/authStore';
import type { SupportedLocale } from '@/types/api';

export function VoiceAiPage() {
  const { firebaseUser } = useAuth();
  const [rawText, setRawText] = useState('शिवाजीनगर मेट्रो स्थानकाजवळ दोन पथदिवे बंद आहेत आणि पदपथ असमान आहे.');
  const [lang, setLang] = useState<'en' | 'mr' | 'hi'>('mr');
  const [structured, setStructured] = useState<Record<string, unknown> | null>(null);
  const [translated, setTranslated] = useState<string | null>(null);
  const [transcriptNote, setTranscriptNote] = useState<string | null>(null);
  const [listening, setListening] = useState(false);

  const startSpeechRecognition = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setTranscriptNote('Web Speech Recognition API unavailable in this browser. Calling simulated backend transcription endpoint.');
      nirbhayaApi
        .transcribeSimulated({ audioBase64: 'c2FtcGxl', mimeType: 'audio/webm', language: lang })
        .then((res) => {
          setRawText(res.transcript);
          setTranscriptNote(`Simulated backend transcription returned (${res.provider || 'simulated'}). Review before submitting.`);
        })
        .catch((err) => setTranscriptNote(err instanceof Error ? err.message : 'Sign in to call /api/v1/ai/transcribe.'));
      return;
    }

    const recognition = new SpeechRec() as {
      lang: string;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    recognition.lang = lang === 'mr' ? 'mr-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
    setListening(true);
    recognition.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript;
      if (text) setRawText(text);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const speakBrowserVoice = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'mr' ? 'mr-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
    window.speechSynthesis.speak(utter);
  };

  return (
    <DashboardLayout>
      <div>
        <Badge tone="lavender">Multilingual AI &amp; Accessibility</Badge>
        <h1 className="mt-1 font-display text-3xl font-extrabold">Gemini Structuring, Translation &amp; Voice</h1>
      </div>

      <StatusNotice tone="amber">
        <strong>Provider Honesty:</strong> Gemini drafts &amp; translations fall back deterministically when live credentials are absent. ElevenLabs voice synthesis is currently <strong>planned / simulated</strong>—browser SpeechRecognition &amp; SpeechSynthesis run locally.
      </StatusNotice>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Describe an Observation</h2>
            <Select value={lang} onChange={(e) => setLang(e.target.value as typeof lang)} className="w-36">
              <option value="en">English</option>
              <option value="mr">मराठी</option>
              <option value="hi">हिन्दी</option>
            </Select>
          </div>
          <Textarea rows={4} value={rawText} onChange={(e) => setRawText(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={startSpeechRecognition}>
              <Mic className="h-4 w-4" /> {listening ? 'Listening…' : 'Voice Dictation'}
            </Button>
            <Button variant="outline" size="sm" onClick={() => speakBrowserVoice(rawText)}>
              <Volume2 className="h-4 w-4" /> Read Aloud (Local TTS)
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!firebaseUser}
              onClick={async () => {
                try {
                  const res = await nirbhayaApi.structureReport({ rawText, preferredLanguage: lang });
                  setStructured(res);
                  setTranscriptNote(null);
                } catch (err) {
                  setTranscriptNote(err instanceof Error ? err.message : 'Unable to reach AI structuring endpoint.');
                }
              }}
            >
              <Sparkles className="h-4 w-4" /> Structure Draft
            </Button>
            <Button
              variant="plum"
              size="sm"
              disabled={!firebaseUser}
              onClick={async () => {
                try {
                  const res = await nirbhayaApi.translateText({
                    text: rawText,
                    targetLanguage: lang === 'en' ? 'mr' : 'en',
                  });
                  setTranslated(res.translatedText);
                  setTranscriptNote(null);
                } catch (err) {
                  setTranscriptNote(err instanceof Error ? err.message : 'Unable to reach AI translation endpoint.');
                }
              }}
            >
              Translate
            </Button>
          </div>
          {transcriptNote && <p className="text-xs text-[var(--text-muted)]">{transcriptNote}</p>}
        </Card>

        <Card className="lg:col-span-6 space-y-4">
          <h2 className="font-display text-lg font-bold">Validated Draft Output</h2>
          {structured ? (
            <pre className="overflow-x-auto rounded-2xl bg-[var(--surface-soft)] p-4 text-xs border border-[var(--border)]">
              {JSON.stringify(structured, null, 2)}
            </pre>
          ) : (
            <p className="text-sm text-[var(--text-muted)]">
              Click <strong>Structure Draft</strong> (signed in) or open the <a href="/demo" className="underline text-[var(--primary)]">Civic Sandbox</a> to test Gemini draft schemas.
            </p>
          )}
          {translated && (
            <div className="rounded-2xl bg-[var(--surface-elevated)] p-4 text-sm">
              <strong>Translation:</strong> {translated}
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function ReportsPage() {
  const { firebaseUser } = useAuth();
  const qc = useQueryClient();
  const [issueType, setIssueType] = useState('broken_streetlight');
  const [title, setTitle] = useState('');
  const [locationName, setLocationName] = useState('Shivajinagar Metro Gate 2');
  const [description, setDescription] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: reports = [] } = useQuery({
    queryKey: ['civic-reports', firebaseUser?.uid],
    queryFn: () => nirbhayaApi.listReports(),
    enabled: Boolean(firebaseUser),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await nirbhayaApi.createReport({
        issueType,
        title,
        description,
        locationName,
        latitude: 18.5319,
        longitude: 73.8492,
        isAnonymous,
      });
      setTitle('');
      setDescription('');
      setFeedback('Infrastructure report submitted to moderation & deduplication queue.');
      qc.invalidateQueries({ queryKey: ['civic-reports'] });
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to submit report.');
    }
  };

  return (
    <DashboardLayout>
      <div>
        <Badge tone="magenta">Civic Infrastructure Intake</Badge>
        <h1 className="mt-1 font-display text-3xl font-extrabold">Submit &amp; Confirm Civic Reports</h1>
      </div>
      {feedback && <StatusNotice tone="sage">{feedback}</StatusNotice>}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 h-fit">
          <h2 className="font-display text-lg font-bold">New Infrastructure Report</h2>
          <form onSubmit={handleSubmit} className="mt-3 space-y-3">
            <Select value={issueType} onChange={(e) => setIssueType(e.target.value)}>
              <option value="broken_streetlight">Broken streetlight</option>
              <option value="dark_stretch">Dark stretch</option>
              <option value="broken_footpath">Broken / uneven footpath</option>
              <option value="inaccessible_transit">Inaccessible transit stop</option>
              <option value="deserted_underpass">Deserted underpass</option>
              <option value="harassment_hotspot">Loitering / harassment hotspot</option>
            </Select>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short descriptive title" required minLength={5} />
            <Input value={locationName} onChange={(e) => setLocationName(e.target.value)} placeholder="Location / landmark" required />
            <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Observed condition & landmarks…" required minLength={10} />
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
              Mask reporter identity publicly
            </label>
            <Button type="submit" disabled={!firebaseUser} className="w-full">
              <FileText className="h-4 w-4" /> Submit Civic Report
            </Button>
          </form>
        </Card>

        <div className="lg:col-span-7 space-y-3">
          {reports.map((r) => (
            <Card key={r.id} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge tone="lavender">{r.issueType.replace(/_/g, ' ')}</Badge>
                  <Badge tone={r.civicStatus === 'resolved' ? 'sage' : 'amber'}>{r.civicStatus}</Badge>
                </div>
                <span className="text-xs text-[var(--text-muted)]">{formatTimestamp(r.createdAt)}</span>
              </div>
              <h3 className="font-display text-base font-bold">{r.title}</h3>
              <p className="text-xs text-[var(--text-muted)]">{r.locationName} · {r.provenanceCategory.replace(/_/g, ' ')}</p>
              <p className="text-sm text-[var(--text-secondary)]">{r.description}</p>
              <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                <span className="text-xs font-semibold">Confirmations: {r.verificationUpvotes}</span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!firebaseUser}
                  onClick={async () => {
                    try {
                      await nirbhayaApi.verifyReport(r.id, { isConfirming: true });
                      qc.invalidateQueries({ queryKey: ['civic-reports'] });
                      setFeedback('Verification recorded.');
                    } catch (err) {
                      setFeedback(err instanceof Error ? err.message : 'Unable to record verification.');
                    }
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Observation
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}

export function VaultPage() {
  const { firebaseUser } = useAuth();
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [incidentType, setIncidentType] = useState('commute_note');
  const [notesEncrypted, setNotesEncrypted] = useState('');
  const [retentionDays, setRetentionDays] = useState(90);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: items = [] } = useQuery({
    queryKey: ['private-evidence', firebaseUser?.uid],
    queryFn: () => nirbhayaApi.listPrivateEvidence(),
    enabled: Boolean(firebaseUser),
  });

  return (
    <DashboardLayout>
      <div>
        <Badge tone="lavender">Owner-Only Storage</Badge>
        <h1 className="mt-1 font-display text-3xl font-extrabold">Private Incident Vault</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Strictly restricted to your authenticated UID. Institutional portals, moderators, and public feeds cannot query this collection.
        </p>
      </div>
      {feedback && <StatusNotice tone="sage">{feedback}</StatusNotice>}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 h-fit">
          <h2 className="font-display text-lg font-bold">Record Protected Note</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await nirbhayaApi.createPrivateEvidence({
                  title,
                  incidentType,
                  notesEncrypted,
                  incidentTimestamp: new Date().toISOString(),
                  retentionDays,
                });
                setTitle('');
                setNotesEncrypted('');
                setFeedback('Private record saved with explicit retention window.');
                qc.invalidateQueries({ queryKey: ['private-evidence'] });
              } catch (err) {
                setFeedback(err instanceof Error ? err.message : 'Unable to save private vault record.');
              }
            }}
            className="mt-3 space-y-3"
          >
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Personal reference title" required minLength={3} />
            <Input value={incidentType} onChange={(e) => setIncidentType(e.target.value)} placeholder="Category" required />
            <Textarea rows={4} value={notesEncrypted} onChange={(e) => setNotesEncrypted(e.target.value)} placeholder="Protected observation notes…" />
            <Select value={retentionDays} onChange={(e) => setRetentionDays(Number(e.target.value))}>
              <option value={30}>Retain 30 days</option>
              <option value={90}>Retain 90 days</option>
              <option value={365}>Retain 1 year</option>
            </Select>
            <Button type="submit" disabled={!firebaseUser} className="w-full">
              <Lock className="h-4 w-4" /> Save to Private Vault
            </Button>
          </form>
        </Card>

        <div className="lg:col-span-7 space-y-3">
          {items.length === 0 ? (
            <Card><p className="text-sm text-[var(--text-muted)]">No private vault records stored.</p></Card>
          ) : (
            items.map((item) => (
              <Card key={item.id} className="flex items-start justify-between gap-4">
                <div>
                  <Badge tone="neutral">Retain {item.retentionDays}d</Badge>
                  <h3 className="mt-1.5 font-display text-base font-bold">{item.title}</h3>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">{item.notesEncrypted}</p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Delete ${item.title}`}
                  onClick={async () => {
                    try {
                      await nirbhayaApi.deletePrivateEvidence(item.id);
                      qc.invalidateQueries({ queryKey: ['private-evidence'] });
                      setFeedback('Private record permanently deleted.');
                    } catch (err) {
                      setFeedback(err instanceof Error ? err.message : 'Unable to delete private record.');
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4 text-[var(--emergency)]" />
                </Button>
              </Card>
            ))
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

export function HelpPage() {
  return (
    <DashboardLayout>
      <div>
        <Badge tone="emergency">24/7 Support</Badge>
        <h1 className="mt-1 font-display text-3xl font-extrabold">Emergency Numbers &amp; Pune Help Centres</h1>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <HelpCircle className="h-5 w-5 text-[var(--emergency)]" />
          <h2 className="mt-2 font-display text-lg font-bold">112 National Emergency</h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">Police, Fire &amp; Medical Response</p>
          <a href="tel:112" className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--emergency)]">
            <Phone className="h-4 w-4" /> Dial 112
          </a>
        </Card>
        <Card>
          <HelpCircle className="h-5 w-5 text-[var(--primary)]" />
          <h2 className="mt-2 font-display text-lg font-bold">181 Women Helpline</h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">Sakhi One-Stop Crisis Centre</p>
          <a href="tel:181" className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--primary)]">
            <Phone className="h-4 w-4" /> Dial 181
          </a>
        </Card>
        <Card>
          <HelpCircle className="h-5 w-5 text-[#528573]" />
          <h2 className="mt-2 font-display text-lg font-bold">1091 Women Police Cell</h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">Dedicated Pune Police women cell</p>
          <a href="tel:1091" className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-[#528573]">
            <Phone className="h-4 w-4" /> Dial 1091
          </a>
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function SettingsPage() {
  const { darkMode, toggleDarkMode, locale, setLocale, firebaseUser, profile, refreshProfile } = useAuth();
  const [status, setStatus] = useState<string | null>(null);

  return (
    <DashboardLayout>
      <div>
        <Badge tone="lavender">Account &amp; Preferences</Badge>
        <h1 className="mt-1 font-display text-3xl font-extrabold">Settings &amp; Privacy Control</h1>
      </div>
      {status && <StatusNotice tone="sage">{status}</StatusNotice>}

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="font-display text-lg font-bold">Appearance &amp; Language</h2>
          <div className="flex items-center justify-between">
            <span className="text-sm">Dark Mode</span>
            <Button size="sm" variant="outline" onClick={toggleDarkMode}>
              {darkMode ? 'Dark active' : 'Light active'}
            </Button>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm">Display Language</span>
            <Select
              value={locale}
              onChange={async (e) => {
                const next = e.target.value as SupportedLocale;
                setLocale(next);
                if (firebaseUser) {
                  try {
                    await nirbhayaApi.updateMe({ preferredLanguage: next });
                    await refreshProfile();
                    setStatus('Preferred language saved to Firestore profile.');
                  } catch (err) {
                    setStatus(err instanceof Error ? err.message : 'Language updated locally; backend profile sync failed.');
                  }
                }
              }}
              className="w-40"
            >
              {(Object.keys(LOCALE_LABELS) as SupportedLocale[]).map((c) => (
                <option key={c} value={c}>{LOCALE_LABELS[c]}</option>
              ))}
            </Select>
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-display text-lg font-bold">Profile &amp; Account Deletion</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Signed in as: <strong>{profile?.fullName ?? 'Guest'}</strong> ({profile?.email ?? 'unauthenticated'})
          </p>
          <Button
            size="sm"
            variant="emergency"
            disabled={!firebaseUser}
            onClick={async () => {
              try {
                await nirbhayaApi.deleteMe('User requested account erasure from settings');
                setStatus('Data erasure job scheduled via /api/v1/users/me.');
              } catch (err) {
                setStatus(err instanceof Error ? err.message : 'Unable to schedule account erasure.');
              }
            }}
          >
            Schedule Account Erasure
          </Button>
        </Card>
      </div>
    </DashboardLayout>
  );
}
