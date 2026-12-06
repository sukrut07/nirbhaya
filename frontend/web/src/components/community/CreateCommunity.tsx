import { useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Plus } from 'lucide-react';
import { FloatingInput } from '@/components/ui/InteractionControls';
import { Button, Textarea } from '@/components/ui/Primitives';
import type { Community } from '@/types/api';

export function CreateCommunity({ disabled, onCreate }: {
  disabled: boolean;
  onCreate: (details: { name: string; description: string; isPrivate: boolean }) => Promise<Community>;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') ?? '').trim();
    const description = String(data.get('description') ?? '').trim();
    if (name.length < 3 || description.length < 10) {
      setError('Enter a community name and a description of at least 10 characters.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const community = await onCreate({ name, description, isPrivate: false });
      setConfirmation(`${community.name} was created.`);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create the community.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Dialog.Root open={open} onOpenChange={(next) => {
        if (busy) return;
        setError('');
        setOpen(next);
      }}>
        <Dialog.Trigger asChild>
          <Button variant="secondary" disabled={disabled}><Plus size={17} aria-hidden="true" /> Create community</Button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="interaction-dialog">
            <Dialog.Title className="text-xl font-semibold">Create a community</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-[var(--text-muted)]">Set up a public space for a neighbourhood, campus, or commute.</Dialog.Description>
            <form className="mt-5 space-y-4" onSubmit={submit}>
              <FloatingInput id="community-name" label="Community name" name="name" required minLength={3} maxLength={60} />
              <label className="block text-sm font-medium">
                Description
                <Textarea className="mt-1" name="description" required minLength={10} maxLength={500} rows={3} />
              </label>
              {error && <p role="alert" className="text-sm text-[var(--emergency)]">{error}</p>}
              <div className="flex justify-end gap-2">
                <Dialog.Close asChild><Button variant="outline" disabled={busy}>Cancel</Button></Dialog.Close>
                <Button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create'}</Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <p role="status" className="text-xs text-[var(--text-muted)]">{confirmation}</p>
    </div>
  );
}
