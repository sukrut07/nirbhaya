import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Orbit, Pause, Play, Sparkles } from 'lucide-react';
import { HeroVectorFallback } from '@/components/brand/NirbhayaBrand';
import { Badge } from '@/components/ui/Primitives';

type SceneMode = 'ecosystem' | 'circles' | 'corridors';

const MODE_LABELS: Record<SceneMode, { title: string; subtitle: string; badge: string }> = {
  ecosystem: {
    title: 'Pune Mobility Beacon',
    subtitle: 'Drag to orbit · 3 concentric consent layers',
    badge: 'Interactive 3D',
  },
  circles: {
    title: 'Friends-First Rings',
    subtitle: 'Trusted peers orbit closer than institutional relays',
    badge: 'Consent Orbit',
  },
  corridors: {
    title: 'Aqua & Purple Metro Links',
    subtitle: 'Shivajinagar · Deccan · FC Road · Kothrud · Vanaz',
    badge: '5 Corridors',
  },
};

export function Hero3DMobilityScene({
  heightClass = 'h-[360px] sm:h-[420px]',
  compact = false,
}: {
  heightClass?: string;
  compact?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<SceneMode>('ecosystem');
  const pausedRef = useRef(false);
  const [mode, setMode] = useState<SceneMode>('ecosystem');
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const matchMotion = () => { if (reducedMotion.matches) setPaused(true); };
    reducedMotion.addEventListener('change', matchMotion);

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      reducedMotion.removeEventListener('change', matchMotion);
      queueMicrotask(() => setWebglReady(false));
      return;
    }

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 260);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.cursor = 'grab';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 1.35, 6.2);
    camera.lookAt(0, 0, 0);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.95);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0xf655b5, 2.0);
    keyLight.position.set(4, 5, 4);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x6a2cf5, 1.8);
    rimLight.position.set(-4, -2, 3);
    scene.add(rimLight);
    const sageLight = new THREE.PointLight(0x2f7d65, 1.4, 15);
    sageLight.position.set(0, 2.5, 2);
    scene.add(sageLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // 1. Central 3D Nirbhaya Three-Petal Lotus Core
    const lotusGroup = new THREE.Group();
    const centerMat = new THREE.MeshPhysicalMaterial({
      color: 0xf655b5,
      emissive: 0x6a2cf5,
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.15,
      clearcoat: 0.8,
    });
    const wingMat = new THREE.MeshPhysicalMaterial({
      color: 0x6a2cf5,
      emissive: 0xf655b5,
      emissiveIntensity: 0.2,
      roughness: 0.25,
      metalness: 0.2,
      clearcoat: 0.8,
    });

    const petalGeo = new THREE.ConeGeometry(0.42, 1.35, 24);
    petalGeo.scale(0.85, 1, 0.42);

    const topPetal = new THREE.Mesh(petalGeo, centerMat);
    topPetal.position.y = 0.25;
    lotusGroup.add(topPetal);

    const leftPetal = new THREE.Mesh(petalGeo, wingMat);
    leftPetal.position.set(-0.46, -0.05, 0);
    leftPetal.rotation.z = 0.85;
    lotusGroup.add(leftPetal);

    const rightPetal = new THREE.Mesh(petalGeo, wingMat);
    rightPetal.position.set(0.46, -0.05, 0);
    rightPetal.rotation.z = -0.85;
    lotusGroup.add(rightPetal);

    const coreOrb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.24, 2),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf655b5, emissiveIntensity: 0.65 })
    );
    coreOrb.position.y = -0.22;
    lotusGroup.add(coreOrb);
    rootGroup.add(lotusGroup);

    // 2. Three Concentric 3D Orbital Circle Rings
    const ringConfigs = [
      { radius: 1.45, tube: 0.032, color: 0xf655b5, tiltX: 1.15, tiltY: 0.2 },
      { radius: 2.05, tube: 0.028, color: 0x6a2cf5, tiltX: 1.32, tiltY: -0.35 },
      { radius: 2.65, tube: 0.024, color: 0x2f7d65, tiltX: 0.95, tiltY: 0.48 },
    ];
    const rings: THREE.Mesh[] = [];
    for (const cfg of ringConfigs) {
      const ringMesh = new THREE.Mesh(
        new THREE.TorusGeometry(cfg.radius, cfg.tube, 18, 96),
        new THREE.MeshStandardMaterial({
          color: cfg.color,
          emissive: cfg.color,
          emissiveIntensity: 0.35,
          roughness: 0.3,
          metalness: 0.35,
        })
      );
      ringMesh.rotation.set(cfg.tiltX, cfg.tiltY, 0);
      rootGroup.add(ringMesh);
      rings.push(ringMesh);
    }

    // 3. Orbiting Pune Waypoint Satellites
    const nodeColors = [0xf655b5, 0x6a2cf5, 0x2f7d65, 0xcdb9fc, 0xf655b5];
    const satellites: Array<{ mesh: THREE.Mesh; radius: number; speed: number; offset: number; tilt: number }> = [];
    for (let i = 0; i < 5; i++) {
      const sat = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 20, 20),
        new THREE.MeshStandardMaterial({
          color: nodeColors[i],
          emissive: nodeColors[i],
          emissiveIntensity: 0.75,
        })
      );
      rootGroup.add(sat);
      satellites.push({
        mesh: sat,
        radius: 1.45 + (i % 3) * 0.6,
        speed: 0.45 + i * 0.12,
        offset: (i * Math.PI * 2) / 5,
        tilt: (i % 2 === 0 ? 1 : -1) * 0.45,
      });
    }

    // 4. Ambient Starfield / Particle Halo
    const particleCount = 140;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 2.6 + Math.random() * 1.6;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.7;
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0xcdb9fc, size: 0.045, transparent: true, opacity: 0.78 })
    );
    rootGroup.add(particles);

    // Interactive pointer drag & hover tilt
    let dragging = false;
    let prevX = 0;
    let prevY = 0;
    let targetRotY = 0.2;
    let targetRotX = 0.1;

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      dragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
      if (renderer) renderer.domElement.style.cursor = 'grabbing';
    };
    const onMove = (e: PointerEvent) => {
      if (dragging) {
        targetRotY += (e.clientX - prevX) * 0.008;
        targetRotX = Math.max(-0.7, Math.min(0.7, targetRotX + (e.clientY - prevY) * 0.006));
        prevX = e.clientX;
        prevY = e.clientY;
      } else if (!reducedMotion.matches && e.pointerType === 'mouse') {
        const rect = container.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        targetRotY = nx * 0.55;
        targetRotX = ny * 0.32;
      }
    };
    const onUp = () => {
      dragging = false;
      if (renderer) renderer.domElement.style.cursor = 'grab';
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onDown);
    domEl.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const onResize = () => {
      if (!renderer || !container) return;
      const w = Math.max(container.clientWidth, 300);
      const h = Math.max(container.clientHeight, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let visible = true;
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    observer.observe(container);

    const scale = new THREE.Vector3();
    let lastFrame = 0;
    let elapsed = 0;
    const renderLoop = (now: number) => {
      const dt = Math.min((now - lastFrame) / 1000, 0.05);
      lastFrame = now;
      rafId = window.requestAnimationFrame(renderLoop);
      if (!visible) return;
      if (!pausedRef.current) elapsed += dt;

      const curMode = modeRef.current;
      const targetScale = curMode === 'corridors' ? 1.12 : curMode === 'circles' ? 1.04 : 1.0;
      rootGroup.scale.lerp(scale.setScalar(targetScale), reducedMotion.matches ? 1 : 0.06);

      lotusGroup.position.y = Math.sin(elapsed * 1.4) * 0.08;
      lotusGroup.rotation.y = elapsed * 0.45;

      rings.forEach((ring, i) => {
        ring.rotation.z = elapsed * (i % 2 === 0 ? 0.22 : -0.18);
        const emphasized =
          curMode === 'ecosystem' ||
          (curMode === 'circles' && i < 2) ||
          (curMode === 'corridors' && i === 2);
        const s = emphasized ? 1.0 : 0.88;
        ring.scale.lerp(scale.setScalar(s), reducedMotion.matches ? 1 : 0.08);
      });

      satellites.forEach((sat) => {
        const angle = elapsed * sat.speed + sat.offset;
        sat.mesh.position.set(
          Math.cos(angle) * sat.radius,
          Math.sin(angle * 1.2) * sat.tilt,
          Math.sin(angle) * sat.radius
        );
      });

      particles.rotation.y = elapsed * 0.05;
      rootGroup.rotation.y += (targetRotY + elapsed * 0.08 - rootGroup.rotation.y) * 0.06;
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.06;

      renderer?.render(scene, camera);
    };
    rafId = window.requestAnimationFrame(renderLoop);

    return () => {
      window.cancelAnimationFrame(rafId);
      domEl.removeEventListener('pointerdown', onDown);
      domEl.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
      reducedMotion.removeEventListener('change', matchMotion);
      observer.disconnect();
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
          geometries.add(object.geometry);
          for (const material of [object.material].flat()) materials.add(material);
        }
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      renderer?.dispose();
      domEl.remove();
    };
  }, []);

  const currentMeta = MODE_LABELS[mode];

  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-[var(--border)] bg-gradient-to-br from-[#F7F3FF] via-[#FFFFFF] to-[#FCE9F5] dark:from-[#1B1233] dark:via-[#150E29] dark:to-[#281438] p-3 shadow-sm">
      <div className="relative">
        {webglReady ? (
          <div
            ref={hostRef}
            data-testid="hero-3d-canvas"
            aria-label="Interactive 3D Nirbhaya Mobility & Trusted Circle Visualization"
            className={`w-full rounded-[1.5rem] ${heightClass}`}
          />
        ) : (
          <HeroVectorFallback />
        )}

        {/* Top floating HUD bar */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
          <Badge tone="lavender" className="bg-[var(--surface)]/90 backdrop-blur-md">
            <Orbit className="h-3.5 w-3.5 text-[var(--secondary)]" />
            <span>{currentMeta.badge}</span>
          </Badge>
          {webglReady && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Play 3D motion' : 'Pause 3D motion'}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)]/90 px-3 py-1 text-xs font-semibold text-[var(--text)] backdrop-blur-md hover:bg-[var(--surface-soft)] cursor-pointer"
            >
              {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              <span>{paused ? 'Play' : 'Pause'}</span>
            </button>
          )}
        </div>

        {/* Bottom interactive mode selector */}
        {!compact && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/85 px-3.5 py-2.5 backdrop-blur-md">
            <div>
              <p className="flex items-center gap-1.5 font-display text-xs font-bold text-[var(--text)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
                {currentMeta.title}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">{currentMeta.subtitle}</p>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="3D scene mode">
              {(['ecosystem', 'circles', 'corridors'] as SceneMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  aria-pressed={mode === m}
                  className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition ${
                    mode === m
                      ? 'bg-[var(--secondary)] text-[var(--on-secondary)]'
                      : 'border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]'
                  }`}
                >
                  {m === 'ecosystem' ? 'All 3D' : m === 'circles' ? 'Circles' : 'Corridors'}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
