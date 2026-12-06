import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PublicLayout } from '@/layouts/PublicLayout';
import { Badge, Button, Card, Input, Select, StatusNotice } from '@/components/ui/Primitives';
import { FloatingInput } from '@/components/ui/InteractionControls';
import { DEMO_USERS, isFirebaseConfigured, isFirebaseEmulatorMode, isGoogleSignInEnabled } from '@/lib/firebase';
import { useAuth } from '@/stores/authStore';
import { isBackendConfigured, nirbhayaApi } from '@/services/api';
import { AUTH_COPY, WORKSPACE_COPY } from '@/lib/i18n';
import { IdentityVerificationNotice } from './IdentityVerificationNotice';
import { AuthShell, GoogleMark } from './AuthShell';

const emailSchema = z.string().trim().email('Enter a valid email address');
const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(6, 'Password must be at least 6 characters'),
  remember: z.boolean(),
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(100),
  username: z.string().trim().min(3, 'Minimum 3 characters').max(30).regex(/^[a-zA-Z0-9_]+$/, 'Letters, numbers, and underscore only'),
  email: z.string(),
  password: z.string(),
  preferredLanguage: z.enum(['en', 'mr', 'hi']),
  privacyPreset: z.enum(['friends_first', 'private_outing', 'family_emergency_only']),
});

function AuthAvailability() {
  if (!isFirebaseConfigured) return <StatusNotice tone="amber">Sign-in is unavailable in this deployment. You can still try the civic sandbox.</StatusNotice>;
  if (!isBackendConfigured) return <StatusNotice tone="amber">The workspace API is unavailable. Account features may be limited.</StatusNotice>;
  return null;
}

function useGoogleSignIn() {
  const navigate = useNavigate();
  const { signInWithGoogle } = useAuth();
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState('');

  async function handleGoogle() {
    setGoogleError('');
    setGoogleBusy(true);
    try {
      const status = await signInWithGoogle();
      navigate(status === 'new' ? '/register?provider=google' : '/dashboard');
    } catch (error) {
      if ((error as { code?: string })?.code !== 'auth/popup-closed-by-user') {
        setGoogleError('Google sign-in could not be completed. Try again or continue with email.');
      }
    } finally {
      setGoogleBusy(false);
    }
  }

  return { googleBusy, googleError, handleGoogle };
}

function PasswordReset({ getEmail, disabled }: { getEmail: () => string; disabled: boolean }) {
  const { resetPassword, locale } = useAuth();
  const authText = AUTH_COPY[locale];
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [initialEmail, setInitialEmail] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    setBusy(true);
    setMessage('');
    const email = String(new FormData(event.currentTarget).get('email') ?? '').trim();
    try {
      await resetPassword(email);
      setSent(true);
      setMessage('If an account exists for that email, you will receive a reset link.');
    } catch {
      setMessage('The reset email could not be requested. Try again in a moment.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog.Root onOpenChange={(open) => {
      if (open) { setInitialEmail(getEmail()); setMessage(''); setSent(false); }
    }}>
      <Dialog.Trigger asChild>
        <button type="button" disabled={disabled} className="text-sm font-semibold text-[var(--primary)] underline underline-offset-4 disabled:opacity-50">{authText.forgot}</button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="interaction-dialog">
          <Dialog.Title className="text-xl font-semibold">{authText.reset}</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-[var(--text-muted)]">Enter your account email to request a reset link.</Dialog.Description>
          <form className="mt-5 space-y-3" onSubmit={submit}>
            <FloatingInput id="reset-email" label={authText.email} name="email" type="email" autoComplete="email" defaultValue={initialEmail} required />
            <p role="status" className="text-sm text-[var(--text-muted)]">{message}</p>
            <div className="flex justify-end gap-2">
              <Dialog.Close asChild><Button variant="outline">{sent ? 'Done' : 'Cancel'}</Button></Dialog.Close>
              {!sent && <Button type="submit" disabled={busy}>{busy ? 'Requesting…' : authText.resetAction}</Button>}
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const { signInWithEmail, signInDemoAccount, locale } = useAuth();
  const copy = WORKSPACE_COPY[locale];
  const authText = AUTH_COPY[locale];
  const { googleBusy, googleError, handleGoogle } = useGoogleSignIn();
  const [error, setError] = useState('');
  const [busyDemo, setBusyDemo] = useState<keyof typeof DEMO_USERS | null>(null);
  const { register, getValues, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', remember: true },
  });

  const busy = isSubmitting || googleBusy || busyDemo !== null;
  const onSubmit = async ({ email, password, remember }: z.infer<typeof loginSchema>) => {
    setError('');
    try {
      await signInWithEmail(email, password, remember);
      navigate('/dashboard');
    } catch {
      setError('Sign-in failed. Check your email and password, then try again.');
    }
  };

  const handleDemo = async (kind: keyof typeof DEMO_USERS) => {
    setError('');
    setBusyDemo(kind);
    try {
      await signInDemoAccount(kind);
      navigate(kind === 'civic' ? '/institution/dashboard' : '/dashboard');
    } catch {
      setError('Unable to sign in with the local emulator account.');
    } finally {
      setBusyDemo(null);
    }
  };

  return (
    <AuthShell title={locale === 'en' ? 'Sign in to Nirbhaya' : `निर्भया · ${copy.signIn}`} description={authText.loginIntro}>
      <AuthAvailability />
      {(error || googleError) && <StatusNotice tone="emergency">{error || googleError}</StatusNotice>}
      {isGoogleSignInEnabled && isBackendConfigured && (
        <Button variant="outline" size="lg" disabled={busy} className="w-full" onClick={() => { setError(''); void handleGoogle(); }}>
          <GoogleMark /> {googleBusy ? authText.connecting : copy.google}
        </Button>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <FloatingInput id="login-email" label={authText.email} type="email" autoComplete="username" error={errors.email?.message} {...register('email')} />
        <FloatingInput id="login-password" label={authText.password} type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        <div className="flex flex-wrap justify-between gap-3">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register('remember')} /> {authText.remember}</label>
          <PasswordReset getEmail={() => getValues('email')} disabled={busy || !isFirebaseConfigured} />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={busy || !isFirebaseConfigured}>{isSubmitting ? 'Signing in…' : copy.signIn}</Button>
      </form>
      {isFirebaseEmulatorMode && (
        <div className="space-y-2 border-t border-[var(--border)] pt-4">
          <p className="text-xs font-semibold text-[var(--text-muted)]">Local emulator accounts</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => void handleDemo('commuter')}>Demo Commuter</Button>
            <Button variant="outline" size="sm" disabled={busy} onClick={() => void handleDemo('civic')}>Demo Civic Officer</Button>
          </div>
        </div>
      )}
      <IdentityVerificationNotice />
      <p className="text-sm text-[var(--text-muted)]">New here? <Link to="/register" className="font-semibold text-[var(--primary)] underline">Create an account</Link></p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { registerWithEmail, completeGoogleProfile, firebaseUser, loading, locale } = useAuth();
  const copy = WORKSPACE_COPY[locale];
  const authText = AUTH_COPY[locale];
  const { googleBusy, googleError, handleGoogle } = useGoogleSignIn();
  const [error, setError] = useState('');
  const google = params.get('provider') === 'google';
  const googleReady = Boolean(firebaseUser?.emailVerified && firebaseUser.providerData.some(({ providerId }) => providerId === 'google.com'));
  const { register, handleSubmit, setError: setFieldError, formState: { errors, isSubmitting } } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', password: '', preferredLanguage: locale, privacyPreset: 'friends_first' },
  });

  const onSubmit = async ({ email, password, ...profile }: z.infer<typeof registerSchema>) => {
    setError('');
    const validatedEmail = emailSchema.safeParse(email);
    if (!google && !validatedEmail.success) {
      setFieldError('email', { message: 'Enter a valid email address' }, { shouldFocus: true });
      return;
    }
    if (!google && password.length < 8) {
      setFieldError('password', { message: 'Use at least 8 characters' }, { shouldFocus: true });
      return;
    }
    try {
      if (google) await completeGoogleProfile(profile);
      else await registerWithEmail({ ...profile, email: email.trim(), password });
      navigate('/onboarding');
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'USERNAME_TAKEN') {
        setFieldError('username', { message: 'Username is already taken' }, { shouldFocus: true });
        return;
      }
      setError(code === 'auth/email-already-in-use'
        ? 'This email is already registered. Sign in or request a password reset.'
        : err instanceof Error ? err.message : 'Account creation failed.');
    }
  };

  return (
    <AuthShell title={google ? authText.finish : locale === 'en' ? 'Create your account' : copy.register} description={authText.registerIntro}>
      <AuthAvailability />
      {(error || googleError) && <StatusNotice tone="emergency">{error || googleError}</StatusNotice>}
      {google && !googleReady ? (
        <p className="text-sm text-[var(--text-muted)]">
          {loading ? 'Checking your Google session…' : <>Your Google session is unavailable. <Link to="/login" className="font-semibold text-[var(--primary)] underline">Return to sign in</Link>.</>}
        </p>
      ) : (
        <>
          {!google && isGoogleSignInEnabled && isBackendConfigured && (
            <Button variant="outline" size="lg" className="w-full" disabled={googleBusy || isSubmitting} onClick={() => { setError(''); void handleGoogle(); }}>
              <GoogleMark /> {googleBusy ? authText.connecting : copy.google}
            </Button>
          )}
          {google && <p className="text-sm text-[var(--text-muted)]">{firebaseUser?.email}</p>}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FloatingInput id="reg-name" label={authText.name} autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
              <FloatingInput id="reg-username" label={authText.username} autoComplete="username" error={errors.username?.message} {...register('username')} />
            </div>
            {!google && (
              <>
                <FloatingInput id="reg-email" label={authText.email} type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
                <FloatingInput id="reg-pass" label={authText.password} type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
              </>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold">{copy.language}
                <Select {...register('preferredLanguage')} className="mt-1.5">
                  <option value="en">English</option><option value="mr">मराठी</option><option value="hi">हिन्दी</option>
                </Select>
              </label>
              <label className="text-xs font-semibold">{authText.preset}
                <Select {...register('privacyPreset')} className="mt-1.5">
                  <option value="friends_first">Friends First</option>
                  <option value="private_outing">Private Outing</option>
                  <option value="family_emergency_only">Family Emergency Only</option>
                </Select>
              </label>
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={googleBusy || isSubmitting || !isFirebaseConfigured || !isBackendConfigured}>
              {isSubmitting ? 'Creating profile…' : authText.continue}
            </Button>
          </form>
        </>
      )}
      <IdentityVerificationNotice />
      {!google && <p className="text-sm text-[var(--text-muted)]">Already a member? <Link to="/login" className="font-semibold text-[var(--primary)] underline">Sign in</Link></p>}
    </AuthShell>
  );
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const { profile, refreshProfile, firebaseUser } = useAuth();
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [preset, setPreset] = useState<'friends_first' | 'private_outing' | 'family_emergency_only'>(
    (profile?.privacySettings.activePreset as 'friends_first' | 'private_outing' | 'family_emergency_only') || 'friends_first'
  );
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      if (firebaseUser) {
        await nirbhayaApi.updateMe({ privacySettings: { activePreset: preset } });
        if (contactName.trim() && contactPhone.trim()) {
          await nirbhayaApi.addContact({
            name: contactName.trim(),
            phoneNumber: contactPhone.trim(),
            relationship: 'friend',
            canReceiveSOS: true,
            canViewLocationOnAmber: preset === 'friends_first',
            canViewLocationOnRed: true,
          });
        }
        await refreshProfile();
      }
      navigate('/dashboard');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Unable to save onboarding settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-2xl px-4 py-14">
        <Card className="p-7 md:p-9 space-y-6">
          <div>
            <Badge tone="lavender">Step 2 · Onboarding &amp; Verification</Badge>
            <h1 className="mt-2 font-display text-3xl font-extrabold">Tune your privacy &amp; first trusted contact</h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Optional identity/Aadhaar checks remain clearly marked approval-required; community peer vouching is active right away.
            </p>
          </div>
          {status && <StatusNotice tone="emergency">{status}</StatusNotice>}
          <form onSubmit={handleComplete} className="space-y-4">
            <div>
              <label htmlFor="onb-preset" className="block text-xs font-semibold">Outing Privacy Default</label>
              <Select id="onb-preset" value={preset} onChange={(e) => setPreset(e.target.value as typeof preset)} className="mt-1.5">
                <option value="friends_first">Friends First (Trusted friends on Yellow Ping)</option>
                <option value="private_outing">Private Outing (Max isolation; Red SOS only)</option>
                <option value="family_emergency_only">Family Emergency Only</option>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="onb-cname" className="block text-xs font-semibold">First Trusted Contact (Optional)</label>
                <Input id="onb-cname" value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Sana Kulkarni" className="mt-1.5" />
              </div>
              <div>
                <label htmlFor="onb-cphone" className="block text-xs font-semibold">Phone (+91…)</label>
                <Input id="onb-cphone" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="+919822012345" className="mt-1.5" />
              </div>
            </div>
            <div className="flex flex-wrap justify-between gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => navigate('/dashboard')}>
                Skip for now
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving…' : 'Finish & Open Dashboard'}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </PublicLayout>
  );
}
