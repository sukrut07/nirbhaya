import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, AlertTriangle, BatteryLow, CheckCircle2, MapPin, Plus, Shield, Trash2, WifiOff } from 'lucide-react';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { Badge, Button, Card, Input, Select, StatusNotice } from '@/components/ui/Primitives';
import { EmergencyControls } from '@/components/emergency/EmergencyControls';
import { JourneyTimelineLineChart } from '@/components/charts/LazyNirbhayaCharts';
import { PuneSafetyMap } from '@/components/maps/LazyPuneSafetyMap';
import { NearbyWorkspace } from '@/components/nearby/NearbyWorkspace';
import { LocationControl } from '@/components/nearby/LocationControl';
import { useDeviceLocation } from '@/stores/locationStore';
import { extractCoords, formatTimestamp } from '@/lib/utils';
import { nirbhayaApi } from '@/services/api';
import { useAuth } from '@/stores/authStore';

export function ExploreMapPage() {
  return (
    <DashboardLayout>
      <div>
        <h1 className="font-display text-3xl font-semibold">Explore Corridors &amp; Assistance Points</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">Find nearby transit and assistance, then compare mapped conditions and open directions.</p>
      </div>
      <NearbyWorkspace mapHeight="h-[460px]" />
    </DashboardLayout>
  );
}

export function JourneysPage() {
  const { firebaseUser, profile } = useAuth();
  const qc = useQueryClient();
  const [destination, setDestination] = useState('Kothrud Metro Station');
  const [duration, setDuration] = useState(30);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: session } = useQuery({
    queryKey: ['active-session', firebaseUser?.uid],
    queryFn: () => nirbhayaApi.getActiveSession(),
    enabled: Boolean(firebaseUser),
  });

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await nirbhayaApi.startSession({
        destinationName: destination,
        expectedDurationMinutes: duration,
        activeCircles: [],
      });
      setFeedback('Safety journey started with foreground check-in timer.');
      qc.invalidateQueries({ queryKey: ['active-session'] });
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to start journey.');
    }
  };

  return (
    <DashboardLayout>
      <div>
        <Badge tone="magenta">Timed Outing</Badge>
        <h1 className="mt-1 font-display text-3xl font-extrabold">Journeys &amp; Scheduled Check-Ins</h1>
      </div>
      {feedback && <StatusNotice tone="sage">{feedback}</StatusNotice>}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 space-y-4">
          {!session ? (
            <form onSubmit={handleStart} className="space-y-4">
              <h2 className="font-display text-lg font-bold">Open a Safety Journey</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Current outing preset: <strong>{profile?.privacySettings.activePreset ?? 'friends_first'}</strong>
              </p>
              <div>
                <label htmlFor="j-dest" className="block text-xs font-semibold">Destination</label>
                <Input id="j-dest" value={destination} onChange={(e) => setDestination(e.target.value)} required className="mt-1" />
              </div>
              <div>
                <label htmlFor="j-dur" className="block text-xs font-semibold">Expected duration (minutes)</label>
                <Select id="j-dur" value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="mt-1">
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                  <option value={45}>45 minutes</option>
                  <option value={60}>60 minutes</option>
                </Select>
              </div>
              <Button type="submit" disabled={!firebaseUser} className="w-full">
                Start Timed Check-In
              </Button>
            </form>
          ) : (
            <div className="space-y-4">
              <Badge tone="sage">Session Active · {session.id.slice(0, 8)}</Badge>
              <h2 className="font-display text-xl font-bold">{session.destinationName || 'Active Corridor'}</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Check-in deadline: {formatTimestamp(session.scheduledCheckinDeadline)}
              </p>
              {session.lastKnownLocation?.trackingLimitationNotice && (
                <StatusNotice tone="neutral">{session.lastKnownLocation.trackingLimitationNotice}</StatusNotice>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="sage"
                  onClick={async () => {
                    try {
                      await nirbhayaApi.checkinSession(session.id, { status: 'ok' });
                      qc.invalidateQueries({ queryKey: ['active-session'] });
                      setFeedback('Check-in recorded — deadline reset.');
                    } catch (err) {
                      setFeedback(err instanceof Error ? err.message : 'Unable to record check-in.');
                    }
                  }}
                >
                  <CheckCircle2 className="h-4 w-4" /> I’m Safe — Check In
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    try {
                      await nirbhayaApi.checkinSession(session.id, { status: 'extend_journey', extensionMinutes: 15 });
                      qc.invalidateQueries({ queryKey: ['active-session'] });
                      setFeedback('Journey extended by 15 minutes.');
                    } catch (err) {
                      setFeedback(err instanceof Error ? err.message : 'Unable to extend journey.');
                    }
                  }}
                >
                  Extend +15m
                </Button>
                <Button
                  size="sm"
                  variant="plum"
                  onClick={async () => {
                    try {
                      await nirbhayaApi.endSession(session.id, 'arrived_safely');
                      qc.invalidateQueries({ queryKey: ['active-session'] });
                      setFeedback('Journey ended safely. Circle sharing revoked.');
                    } catch (err) {
                      setFeedback(err instanceof Error ? err.message : 'Unable to end journey.');
                    }
                  }}
                >
                  Arrived Safely · End
                </Button>
              </div>
            </div>
          )}
        </Card>

        <div className="lg:col-span-7">
          <PuneSafetyMap heightClass="h-[360px]" compact />
        </div>
      </div>
    </DashboardLayout>
  );
}

export function SafetyCirclesPage() {
  const { firebaseUser, profile, refreshProfile } = useAuth();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relationship, setRelationship] = useState<'friend' | 'family' | 'colleague'>('friend');
  const [canAmber, setCanAmber] = useState(true);
  const [isPrimary, setIsPrimary] = useState(false);
  const [circleName, setCircleName] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: contacts = [] } = useQuery({
    queryKey: ['contacts-preview', firebaseUser?.uid],
    queryFn: () => nirbhayaApi.listContacts(),
    enabled: Boolean(firebaseUser),
  });

  const { data: circles = [] } = useQuery({
    queryKey: ['circles', firebaseUser?.uid],
    queryFn: () => nirbhayaApi.listCircles(),
    enabled: Boolean(firebaseUser),
  });

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await nirbhayaApi.addContact({
        name,
        phoneNumber: phone,
        relationship,
        isPrimaryEmergencyContact: isPrimary,
        canReceiveSOS: true,
        canViewLocationOnAmber: canAmber,
        canViewLocationOnRed: true,
      });
      setName('');
      setPhone('');
      setFeedback('Trusted contact saved.');
      qc.invalidateQueries({ queryKey: ['contacts-preview'] });
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to add contact.');
    }
  };

  const handlePreset = async (preset: string) => {
    try {
      await nirbhayaApi.updatePrivacy({ activePreset: preset });
      await refreshProfile();
      setFeedback(`Privacy preset updated to ${preset.replace(/_/g, ' ')}.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update preset.');
    }
  };

  return (
    <DashboardLayout>
      <div>
        <Badge tone="sage">Friends-First Privacy</Badge>
        <h1 className="mt-1 font-display text-3xl font-extrabold">Trusted Contacts, Circles &amp; Outing Presets</h1>
      </div>
      {feedback && <StatusNotice tone="sage">{feedback}</StatusNotice>}

      <Card className="space-y-3">
        <h2 className="font-display text-lg font-bold">Outing Privacy &amp; Parental Escalation Policy</h2>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'friends_first', label: 'Friends First' },
            { id: 'private_outing', label: 'Private Outing' },
            { id: 'party_mode', label: 'Party Mode' },
            { id: 'family_emergency_only', label: 'Family Emergency Only' },
          ].map((p) => (
            <Button
              key={p.id}
              size="sm"
              disabled={!firebaseUser}
              variant={profile?.privacySettings.activePreset === p.id ? 'primary' : 'outline'}
              onClick={() => handlePreset(p.id)}
            >
              {p.label}
            </Button>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-lg font-bold">Add Trusted Contact</h2>
          <form onSubmit={handleAddContact} className="space-y-3">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contact full name" required />
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+919822012345" required />
            <Select value={relationship} onChange={(e) => setRelationship(e.target.value as typeof relationship)}>
              <option value="friend">Friend (Yellow Ping default)</option>
              <option value="family">Parent / Family</option>
              <option value="colleague">Colleague / Campus Peer</option>
            </Select>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={canAmber} onChange={(e) => setCanAmber(e.target.checked)} />
              Allow location visibility on Yellow Ping
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={isPrimary} onChange={(e) => setIsPrimary(e.target.checked)} />
              Mark as Primary Red SOS contact
            </label>
            <Button type="submit" disabled={!firebaseUser} className="w-full">
              <Plus className="h-4 w-4" /> Save Trusted Contact
            </Button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!circleName.trim()) return;
              try {
                await nirbhayaApi.createCircle({
                  name: circleName.trim(),
                  memberContactIds: contacts.map((c) => c.id),
                  autoAlertOnAmber: true,
                  autoAlertOnRed: true,
                });
                setCircleName('');
                qc.invalidateQueries({ queryKey: ['circles'] });
                setFeedback('Circle created.');
              } catch (err) {
                setFeedback(err instanceof Error ? err.message : 'Unable to create circle.');
              }
            }}
            className="pt-4 border-t border-[var(--border)] flex gap-2"
          >
            <Input value={circleName} onChange={(e) => setCircleName(e.target.value)} placeholder="New circle (e.g. Hostel Wing)" />
            <Button type="submit" size="sm" variant="plum" disabled={!firebaseUser}>Add Circle</Button>
          </form>
        </Card>

        <Card className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-lg font-bold">Saved Contacts &amp; Circles</h2>
          {contacts.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-2xl border border-[var(--border)] p-3.5 text-sm">
              <div>
                <p className="font-bold">{c.name}</p>
                <p className="text-xs text-[var(--text-muted)]">
                  {c.relationship} · {c.phoneNumber} · {c.canViewLocationOnAmber ? 'Yellow Ping enabled' : 'Red SOS only'}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Remove ${c.name}`}
                onClick={async () => {
                  try {
                    await nirbhayaApi.deleteContact(c.id);
                    qc.invalidateQueries({ queryKey: ['contacts-preview'] });
                  } catch (err) {
                    setFeedback(err instanceof Error ? err.message : 'Unable to delete contact.');
                  }
                }}
              >
                <Trash2 className="h-4 w-4 text-[var(--emergency)]" />
              </Button>
            </div>
          ))}
          {circles.length > 0 && (
            <div className="pt-2 border-t border-[var(--border)] space-y-2">
              <p className="text-xs font-bold uppercase text-[var(--text-muted)]">Circles</p>
              <div className="flex flex-wrap gap-2">
                {circles.map((circle) => (
                  <Badge key={circle.id} tone="lavender">
                    <Shield className="h-3 w-3" /> {circle.name} ({circle.memberContactIds.length})
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function EmergencyPage() {
  const { firebaseUser } = useAuth();
  const qc = useQueryClient();
  const [cancelReason, setCancelReason] = useState('Reached safe location — false alarm');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: alerts = [] } = useQuery({
    queryKey: ['sos-alerts', firebaseUser?.uid],
    queryFn: () => nirbhayaApi.listAlerts(),
    enabled: Boolean(firebaseUser),
  });

  return (
    <DashboardLayout>
      <div>
        <Badge tone="emergency">AI-Independent Emergency Controls</Badge>
        <h1 className="mt-1 font-display text-3xl font-extrabold">Yellow Ping, Red SOS &amp; Helplines</h1>
      </div>

      <Card className="space-y-4">
        <p className="text-sm text-[var(--text-secondary)]">
          Both controls operate independently of Gemini AI. In local/sandbox builds, alerts are stored in Firestore Emulator or workspace memory and never contact external authorities or carriers.
        </p>
        <EmergencyControls
          onDispatched={(msg) => {
            setFeedback(msg);
            qc.invalidateQueries({ queryKey: ['sos-alerts'] });
          }}
        />
        {feedback && <StatusNotice tone="sage">{feedback}</StatusNotice>}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-display text-lg font-bold">Recent Emergency Signals</h2>
        {alerts.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">No SOS alerts recorded in this account.</p>
        ) : (
          alerts.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] p-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone={a.severity === 'red' ? 'emergency' : 'amber'}>{a.severity.toUpperCase()}</Badge>
                  <Badge tone={a.status === 'cancelled' ? 'sage' : 'neutral'}>{a.status}</Badge>
                  <span className="text-xs text-[var(--text-muted)]">{formatTimestamp(a.createdAt)}</span>
                </div>
                <p className="mt-1 text-sm">{a.notes || `Triggered via ${a.triggerSource}`}</p>
              </div>
              {a.status === 'active' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    try {
                      await nirbhayaApi.cancelAlert(a.id, cancelReason);
                      qc.invalidateQueries({ queryKey: ['sos-alerts'] });
                      setFeedback('Alert cancelled and All Clear logged.');
                    } catch (err) {
                      setFeedback(err instanceof Error ? err.message : 'Unable to cancel alert.');
                    }
                  }}
                >
                  Mark All Clear
                </Button>
              )}
            </div>
          ))
        )}
      </Card>
    </DashboardLayout>
  );
}

export function DeviceContinuityPage() {
  const { firebaseUser } = useAuth();
  const qc = useQueryClient();
  const { position } = useDeviceLocation();
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: session } = useQuery({
    queryKey: ['active-session', firebaseUser?.uid],
    queryFn: () => nirbhayaApi.getActiveSession(),
    enabled: Boolean(firebaseUser),
  });

  const coords = extractCoords(session?.lastKnownLocation?.coordinates);

  return (
    <DashboardLayout>
      <div>
        <Badge tone="sage">Continuity &amp; Honest Limits</Badge>
        <h1 className="mt-1 font-display text-3xl font-extrabold">Device Heartbeats &amp; Expected Offline</h1>
      </div>

      <StatusNotice tone="neutral">
        <strong>Hardware Reality:</strong> If a phone is powered off or destroyed, it cannot continue transmitting live GPS coordinates. Nirbhaya preserves only the last-known authenticated heartbeat timestamp and logs planned offline windows to reduce false alarms.
      </StatusNotice>

      {feedback && <StatusNotice tone="sage">{feedback}</StatusNotice>}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-[#528573]" />
            <h2 className="font-display text-lg font-bold">Session Telemetry Controls</h2>
          </div>

          {!session ? (
            <p className="text-sm text-[var(--text-muted)]">
              Start a Safety Journey first on the Journeys tab to stream heartbeats and test expected offline periods.
            </p>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="rounded-2xl bg-[var(--surface-soft)] p-4 border border-[var(--border)] space-y-1.5">
                <p><strong>Status:</strong> {session.status}</p>
                <p><strong>Last heartbeat:</strong> {formatTimestamp(session.lastHeartbeatAt)}</p>
                <p><strong>Last-known coordinates:</strong> {coords ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : 'Unavailable'}</p>
                <p><strong>Expected shutdown logged:</strong> {session.expectedShutdown ? 'Yes' : 'No'}</p>
              </div>
              <LocationControl />
              <p className="text-xs text-[var(--text-muted)]">Sending a heartbeat shares your current fix with this journey’s authorized recipients.</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="sage"
                  disabled={!position}
                  onClick={async () => {
                    if (!position) return;
                    try {
                      await nirbhayaApi.sendHeartbeat(session.id, {
                        latitude: position.coords.latitude,
                        longitude: position.coords.longitude,
                        accuracyMeters: position.coords.accuracy,
                        connectivity: navigator.onLine ? 'unknown' : 'offline',
                      });
                      qc.invalidateQueries({ queryKey: ['active-session'] });
                      setFeedback('Current position sent to the journey.');
                    } catch (err) {
                      setFeedback(err instanceof Error ? err.message : 'Unable to send heartbeat.');
                    }
                  }}
                >
                  <MapPin className="h-4 w-4" /> Send Heartbeat
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    try {
                      await nirbhayaApi.recordShutdown(session.id, {
                        reason: 'low_battery',
                      });
                      qc.invalidateQueries({ queryKey: ['active-session'] });
                      setFeedback('Expected low-battery shutdown logged for trusted contacts.');
                    } catch (err) {
                      setFeedback(err instanceof Error ? err.message : 'Unable to record expected shutdown.');
                    }
                  }}
                >
                  <BatteryLow className="h-4 w-4" /> Log Expected Shutdown
                </Button>
              </div>
            </div>
          )}
        </Card>

        <div className="lg:col-span-7">
          <JourneyTimelineLineChart />
        </div>
      </div>
    </DashboardLayout>
  );
}
