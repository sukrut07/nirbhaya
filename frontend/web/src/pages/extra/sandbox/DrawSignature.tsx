import { useRef, useState, type PointerEvent } from 'react';
import { Download, PenLine } from 'lucide-react';
import { Button } from '@/components/ui/Primitives';
import { FloatingInput } from '@/components/ui/InteractionControls';

const width = 600;
const height = 180;

export function DrawSignature() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activePointer = useRef<number | null>(null);
  const [sketch, setSketch] = useState(false);
  const [name, setName] = useState('');
  const [preview, setPreview] = useState('');

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * width / rect.width, y: (event.clientY - rect.top) * height / rect.height };
  }

  function start(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0 || activePointer.current !== null) return;
    const context = event.currentTarget.getContext('2d');
    if (!context) return;
    const { x, y } = point(event);
    activePointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    context.strokeStyle = '#1a0c42';
    context.lineWidth = 3;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + 0.1, y);
    context.stroke();
    setSketch(true);
  }

  function draw(event: PointerEvent<HTMLCanvasElement>) {
    if (activePointer.current !== event.pointerId) return;
    const context = event.currentTarget.getContext('2d');
    if (!context) return;
    const { x, y } = point(event);
    context.lineTo(x, y);
    context.stroke();
  }

  function clear() {
    canvasRef.current?.getContext('2d')?.clearRect(0, 0, width, height);
    setSketch(false);
    setName('');
    setPreview('');
  }

  function finish() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    if (!sketch && name.trim()) {
      context.fillStyle = '#1a0c42';
      context.font = '36px system-ui, sans-serif';
      context.fillText(name.trim(), 25, 104, width - 50);
    }
    setPreview(canvas.toDataURL('image/png'));
  }

  return (
    <details className="voice-disclosure">
      <summary><PenLine size={17} aria-hidden="true" /> Practice evidence sign-off</summary>
      <div className="space-y-3 px-4 pb-4">
        <p className="text-sm text-[var(--text-muted)]">Use a fictional name. This practice signature stays in this tab unless you download it.</p>
        <canvas ref={canvasRef} className="signature-pad" width={width} height={height} hidden={Boolean(preview)}
          aria-label="Draw a practice signature" onPointerDown={start} onPointerMove={draw}
          onLostPointerCapture={() => { activePointer.current = null; }}>
          Use the sample name field below to sign with a keyboard.
        </canvas>
        {preview
          ? <img src={preview} alt="Completed practice signature" width={width} height={height} className="signature-pad object-contain" />
          : <FloatingInput id="practice-signature-name" label="Or type a fictional name" value={name} maxLength={60} disabled={sketch} onChange={(event) => setName(event.target.value)} />}
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={clear} disabled={!sketch && !name && !preview}>Clear signature</Button>
          {preview ? (
            <a download="nirbhaya-practice-signature.png" href={preview} className="inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-[var(--primary)] underline">
              <Download size={16} aria-hidden="true" /> Download practice signature
            </a>
          ) : <Button size="sm" disabled={!sketch && !name.trim()} onClick={finish}>Finish signing</Button>}
        </div>
      </div>
    </details>
  );
}
