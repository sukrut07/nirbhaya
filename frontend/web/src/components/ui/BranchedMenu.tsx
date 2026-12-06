import type { LucideIcon } from 'lucide-react';

export interface Branch {
  id: string;
  label: string;
  icon: LucideIcon;
}

export function BranchedMenu({ label, items, value, onSelect }: {
  label: string;
  items: readonly Branch[];
  value: string;
  onSelect: (id: string) => void;
}) {
  return (
    <details className="branched-menu" open>
      <summary className="min-h-10 cursor-pointer font-semibold">{label}</summary>
      <ul>
        {items.map(({ id, label: text, icon: Icon }) => (
          <li key={id}>
            <button type="button" aria-pressed={value === id} onClick={() => onSelect(id)}>
              <Icon size={16} aria-hidden="true" /> {text}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
