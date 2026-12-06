import { MicOff } from 'lucide-react';
import { AvatarStack } from '@/components/workspace/WorkspaceProfile';

const participants = ['Aarohi Deshmukh', 'Sana Kulkarni', 'Meera Patil'];

export function VoiceChatDisclosure() {
  return (
    <details className="voice-disclosure">
      <summary>
        <MicOff size={18} aria-hidden="true" />
        <span className="flex-1">Voice room preview</span>
        <AvatarStack names={participants} />
      </summary>
      <div className="space-y-2 px-4 pb-4 text-sm text-[var(--text-muted)]">
        <p>Simulated room. Audio and microphone access are off.</p>
        <ul className="space-y-1">{participants.map((name) => <li key={name}>{name} · Sample participant</li>)}</ul>
      </div>
    </details>
  );
}
