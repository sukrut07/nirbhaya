import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ScanText } from 'lucide-react';
import { Modal, Select } from '@/components/ui/Primitives';

const scenarios = [
  { title: 'Broken streetlight', input: 'The lamp beside the station exit stayed dark on my walk home.', unknown: 'The pole number and cause of the outage.' },
  { title: 'Blocked footpath', input: 'A loose paving slab sticks up across the walking path near the station.', unknown: 'The height of the slab and the width of the remaining path.' },
  { title: 'Access barrier', input: 'A barrier is across the ramp at the station entrance.', unknown: 'How long the barrier has been there and whether another ramp is open.' },
];

export function SentinelPreview() {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const scenario = scenarios[index];
  return <>
    <button className="roam-preview" onClick={() => setOpen(true)}><ScanText size={16} /> Preview a field note</button>
    <Modal open={open} onOpenChange={setOpen} title="From field note to observation" description="Fictional examples illustrate what needs independent review.">
      <label className="block space-y-2 text-sm">Sample observation
        <Select value={index} onChange={event => setIndex(Number(event.target.value))}>
          {scenarios.map((item, i) => <option key={item.title} value={i}>{item.title}</option>)}
        </Select>
      </label>
      <div className="my-5 space-y-4 text-sm" aria-live="polite">
        <blockquote className="rounded-2xl bg-[var(--surface-soft)] p-4">“{scenario.input}”</blockquote>
        <p><strong>Evidence status</strong><br/>Reported by one commuter. Awaiting independent review.</p>
        <p><strong>Still unknown</strong><br/>{scenario.unknown}</p>
      </div>
      <Link to="/demo" state={{ sampleNote: scenario.input }} className="inline-flex items-center gap-2 font-semibold underline">
        Review this note in Sentinel <ArrowUpRight size={16}/>
      </Link>
    </Modal>
  </>;
}
