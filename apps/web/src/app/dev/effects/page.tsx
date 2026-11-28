'use client';
import { useMemo, useState } from 'react';
import { parseTemplate, resolveArtboard, type ResolvedArtboard } from '@wkey/templates';
import { LiveCanvas } from '@/components/widgets/live-canvas';

/**
 * /dev/effects — developer demo page for curated effect layers.
 * Renders a throwaway template with a `paper-crumple` effect layer through the exact same
 * path OBS hosted sources use (LiveCanvas → @wkey/renderer + browser effect runtimes).
 * Not linked from anywhere; it ships no data and exists to eyeball effects while developing.
 */

function demoArtboard(intensity: number, fps: number, tint: string, seed: number): ResolvedArtboard {
  const template = parseTemplate({
    schemaVersion: 1,
    id: 'dev-effects-demo',
    version: 1,
    kind: 'stream-screen',
    name: 'Effects demo',
    style: 'cozy',
    license: { tier: 'free' },
    fields: [],
    artboards: [
      {
        id: 'main',
        label: 'Demo',
        width: 1280,
        height: 720,
        aspect: '16:9',
        background: '#2A2522',
        layers: [
          { id: 'paper', type: 'effect', effect: 'paper-crumple', x: 80, y: 60, width: 1120, height: 600, config: { intensity, fps, tint, seed } },
          {
            id: 'headline', type: 'text', text: 'PAPER CRUMPLE', fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 96,
            fill: '#3B342E', x: 160, y: 280, width: 960, height: 160, align: 'center', verticalAlign: 'middle',
          },
        ],
      },
    ],
  });
  return resolveArtboard(template, null, null);
}

export default function EffectsDevPage() {
  const [intensity, setIntensity] = useState(0.6);
  const [fps, setFps] = useState(10);
  const [tint, setTint] = useState('#E8E4D8');
  const [seed, setSeed] = useState(7);
  const artboard = useMemo(() => demoArtboard(intensity, fps, tint, seed), [intensity, fps, tint, seed]);

  return (
    <main style={{ minHeight: '100vh', background: '#141210', color: '#E8E4D8', padding: 24, fontFamily: 'monospace' }}>
      <h1 style={{ fontSize: 18, marginBottom: 12 }}>effect layers — dev demo</h1>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
        <label>
          intensity {intensity.toFixed(2)}{' '}
          <input type="range" min={0} max={1} step={0.05} value={intensity} onChange={(e) => setIntensity(parseFloat(e.target.value))} />
        </label>
        <label>
          fps {fps}{' '}
          <input type="range" min={4} max={24} step={1} value={fps} onChange={(e) => setFps(parseInt(e.target.value, 10))} />
        </label>
        <label>
          tint <input type="color" value={tint} onChange={(e) => setTint(e.target.value)} />
        </label>
        <label>
          seed <input type="number" value={seed} style={{ width: 60 }} onChange={(e) => setSeed(parseInt(e.target.value, 10) || 1)} />
        </label>
      </div>
      <LiveCanvas artboard={artboard} label="Paper crumple effect demo" className="demo" fps={30} />
      <style>{`.demo { width: min(1120px, 100%); aspect-ratio: 16 / 9; }`}</style>
    </main>
  );
}
