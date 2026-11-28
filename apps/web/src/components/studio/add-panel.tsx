'use client';
import { useEffect, useRef, useState } from 'react';
import { getArtboard, type Layer, type ProjectDocument, type Template } from '@wkey/templates';
import { addLayer, newLayerId } from '@/lib/studio/doc-ops';
import { STICKERS, type Sticker } from '@/lib/studio/stickers';
import { ACCEPT_IMAGES, api, errorMessage } from '@/lib/studio/client';
import { Hint, Icon, Label, Spinner, type IconName } from './ui';
import { AssetThumb } from './asset-thumb';

type Asset = { id: string; url: string; filename: string | null; width: number | null; height: number | null };

const BASE = { rotation: 0, opacity: 1, blend: 'normal', visible: true, locked: false } as const;

export function AddPanel({ template, doc, change, onAdded, uploadImage, signedIn, accent }: { template: Template; doc: ProjectDocument; change: (d: ProjectDocument) => void; onAdded: (id: string) => void; uploadImage: (file: File) => Promise<string>; signedIn: boolean; accent: string }) {
  const ab = getArtboard(template, doc.artboardId);
  const W = ab.width;
  const H = ab.height;
  const u = Math.min(W, H);
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [assets, setAssets] = useState<Asset[] | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    api<{ assets: Asset[] }>('/api/assets').then((r) => setAssets(r.assets), () => setAssets([]));
  }, [signedIn]);

  const add = (layer: Layer) => {
    change(addLayer(doc, ab.id, layer));
    onAdded(layer.id);
  };
  const center = (w: number, h: number) => ({ x: Math.round((W - w) / 2), y: Math.round((H - h) / 2), width: Math.round(w), height: Math.round(h) });

  const addText = () =>
    add({ ...BASE, id: newLayerId(), type: 'text', name: 'Text', text: 'YOUR TEXT', fontFamily: 'Anton', fontWeight: 400, italic: false, fontSize: Math.round(u / 7), lineHeight: 1, letterSpacing: 0, fill: '#F2F2EE', stroke: { color: '#0B0B0C', width: Math.max(2, Math.round(u / 160)), position: 'outside' }, align: 'center', verticalAlign: 'middle', transform: 'uppercase', autoFit: true, skewX: 0, ...center(W * 0.6, u / 5) } as Layer);
  const addShape = (shape: 'rect' | 'ellipse' | 'line') =>
    add({
      ...BASE,
      id: newLayerId(),
      type: 'shape',
      name: shape === 'rect' ? 'Rectangle' : shape === 'ellipse' ? 'Ellipse' : 'Line',
      shape,
      fill: shape === 'line' ? undefined : accent,
      stroke: shape === 'line' ? { color: accent, width: Math.max(4, Math.round(u / 120)), position: 'center' } : undefined,
      radius: 0,
      chamfer: 0,
      ...(shape === 'line' ? center(u * 0.5, Math.max(8, u / 60)) : center(u / 3, u / 3)),
    } as Layer);
  const addSticker = (s: Sticker) => {
    const w = (u / 4) * Math.min(2, s.aspect ?? 1);
    const h = w / (s.aspect ?? 1);
    add({
      ...BASE,
      id: newLayerId(),
      type: 'vector',
      name: s.label,
      path: s.path,
      viewBox: [0, 0, 100, 100],
      fillRule: s.fillRule ?? 'nonzero',
      fill: s.mode === 'fill' ? accent : undefined,
      stroke: s.mode === 'stroke' ? { color: accent, width: Math.max(4, Math.round(u / 90)), position: 'center' } : undefined,
      ...center(w, h),
    } as Layer);
  };
  const addImage = (src: string, iw?: number | null, ih?: number | null) => {
    const ratio = iw && ih ? iw / ih : 1;
    const w = Math.min(W * 0.5, H * 0.6 * ratio);
    add({ ...BASE, id: newLayerId(), type: 'image', name: 'Image', src, fit: 'contain', focusX: 0.5, focusY: 0.5, zoom: 1, mask: 'none', radius: 0, hideIfEmpty: true, ...center(w, w / ratio) } as Layer);
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    setError('');
    try {
      const bmp = await createImageBitmap(f).catch(() => null);
      const src = await uploadImage(f);
      addImage(src, bmp?.width, bmp?.height);
      bmp?.close();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  };

  const tiles: { icon: IconName; label: string; onClick: () => void }[] = [
    { icon: 'text', label: 'Text', onClick: addText },
    { icon: 'image', label: busy ? 'Uploading…' : 'Image', onClick: () => file.current?.click() },
    { icon: 'rect', label: 'Rectangle', onClick: () => addShape('rect') },
    { icon: 'ellipse', label: 'Ellipse', onClick: () => addShape('ellipse') },
    { icon: 'line', label: 'Line', onClick: () => addShape('line') },
  ];

  return (
    <div className="flex flex-col gap-5 px-4 pb-4 pt-1">
      <div className="flex flex-col gap-2">
        <Label>Elements</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {tiles.map((t) => (
            <button key={t.icon} type="button" onClick={t.onClick} disabled={busy && t.icon === 'image'} className="flex h-14 flex-col items-center justify-center gap-1 rounded-[6px] bg-ink-3 text-bone-2 transition-colors hover:bg-ink-4 hover:text-bone" data-add={t.icon}>
              {busy && t.icon === 'image' ? <Spinner /> : <Icon name={t.icon} />}
              <span className="text-[12px]">{t.label}</span>
            </button>
          ))}
        </div>
      </div>
      {error && <p className="text-[12px] text-danger">{error}</p>}
      <input ref={file} type="file" accept={ACCEPT_IMAGES} className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />

      <div className="flex flex-col gap-2">
        <Label>Stickers</Label>
        <div className="grid grid-cols-6 gap-1.5">
          {STICKERS.map((s) => (
            <button key={s.id} type="button" title={s.label} aria-label={`Add ${s.label}`} onClick={() => addSticker(s)} className="grid aspect-square place-items-center rounded-[6px] bg-ink-3 p-1.5 text-bone-2 transition-colors hover:bg-ink-4 hover:text-bone">
              <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden>
                <path d={s.path} fill={s.mode === 'fill' ? 'currentColor' : 'none'} stroke={s.mode === 'stroke' ? 'currentColor' : 'none'} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fillRule={s.fillRule} />
              </svg>
            </button>
          ))}
        </div>
      </div>

      {signedIn && (
        <div className="flex flex-col gap-2">
          <Label>Your uploads</Label>
          {assets === null ? (
            <div className="grid grid-cols-4 gap-1.5">{[0, 1, 2, 3].map((i) => <div key={i} className="aspect-square rounded-[6px] bg-ink-3" />)}</div>
          ) : assets.length ? (
            <div className="grid grid-cols-4 gap-1.5">
              {assets.map((a) => (
                <button key={a.id} type="button" title={a.filename ?? 'Upload'} onClick={() => addImage(a.url, a.width, a.height)} className="checker relative aspect-square overflow-hidden rounded-[6px] outline-offset-1 hover:outline hover:outline-1 hover:outline-bone-2">
                  <AssetThumb src={a.url} className="absolute inset-0 h-full w-full object-contain" />
                </button>
              ))}
            </div>
          ) : (
            <Hint>Images you upload show up here so you can reuse them.</Hint>
          )}
        </div>
      )}
    </div>
  );
}
