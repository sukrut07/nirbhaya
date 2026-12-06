import { Briefcase, ChevronDown, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { UserProfile } from '@/types/api';

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join('').toUpperCase();
}

export function AvatarStack({ names }: { names: readonly string[] }) {
  return (
    <ul aria-label="Circle members" className="avatar-stack">
      {names.map((name, index) => (
        <li key={`${name}-${index}`} title={name} className="workspace-avatar">
          <span className="sr-only">{name}</span>
          <span aria-hidden="true">{initials(name)}</span>
        </li>
      ))}
    </ul>
  );
}

export function WorkspaceProfile({ profile, onSignOut }: { profile: UserProfile; onSignOut: () => Promise<void> }) {
  const operations = profile.roles.some((role) => role === 'civic_agent' || role === 'admin');
  const Icon = operations ? Briefcase : UserRound;
  return (
    <details className="workspace-profile">
      <summary>
        <span className="workspace-avatar" aria-hidden="true"><Icon size={16} /></span>
        <span className="min-w-0 truncate">{profile.fullName}</span>
        <ChevronDown className="ml-auto shrink-0" size={16} aria-hidden="true" />
      </summary>
      <div className="workspace-profile-panel">
        <p className="break-all font-semibold">@{profile.username}</p>
        <p className="text-[var(--text-muted)]">{operations ? 'Operations' : 'Community member'} · {profile.karmaPoints} karma</p>
        <Link to="/dashboard/settings">Account settings</Link>
        {operations && <Link to="/institution/dashboard">Operations workspace</Link>}
        <button type="button" onClick={() => void onSignOut()}>Sign out</button>
      </div>
    </details>
  );
}
