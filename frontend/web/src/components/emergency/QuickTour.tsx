import { useState } from 'react';
import { ArrowRight, Bot, Check, ChevronLeft, MapPin, NotebookPen, Users } from 'lucide-react';
import { Link } from 'react-router-dom';

const stops = [
  { topic: 'Report a condition', icon: NotebookPen, reply: 'Saw a broken light or a blocked footpath? Open Sentinel, describe what you saw and review the details before submitting your practice report.', action: 'Try the civic sandbox', to: '/demo' },
  { topic: 'Explore my route', icon: MapPin, reply: 'The route explorer shows nearby transit and public facilities. You can explore the map first and enable location when you want to centre it on yourself.', action: 'Open route explorer', to: '/dashboard/explore' },
  { topic: 'Choose my circle', icon: Users, reply: 'Your safety circle holds the people you choose for check-ins. Open your workspace to review trusted contacts and decide who can receive updates.', action: 'Open safety circles', to: '/dashboard/safety-circles' },
];

export function QuickTour({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<number | null>(null);
  const stop = step === null ? null : stops[step];
  return <div className="quick-tour">
    <p className="guide-reply"><Bot aria-hidden="true" size={18}/>Hi, I’m your Nirbhaya guide. What would you like to try?</p>
    <div className="guide-topics">
      {stops.map(({ topic, icon: Icon }, index) => <button type="button" key={topic} aria-pressed={step === index} onClick={() => setStep(index)}>
        <Icon aria-hidden="true" size={16}/>{topic}
      </button>)}
    </div>
    <div aria-live="polite">
      {stop && step !== null && <div className="guide-answer">
        <p>{stop.reply}</p>
        <Link to={stop.to} onClick={onClose}>{stop.action} <ArrowRight size={15}/></Link>
        <div className="guide-progress">
          <button type="button" aria-label="Previous tour stop" disabled={step === 0} onClick={() => setStep(step - 1)}><ChevronLeft size={17}/></button>
          <span>{step + 1} of {stops.length}</span>
          {step < stops.length - 1
            ? <button type="button" onClick={() => setStep(step + 1)}>Next <ArrowRight size={15}/></button>
            : <button type="button" onClick={onClose}>Finish <Check size={15}/></button>}
        </div>
      </div>}
    </div>
  </div>;
}
