'use client';
import { FONTS, getFont, type BrandProfile } from '@wkey/templates';
import { Select } from '@/components/ui/primitives';
import { cn } from '@/lib/cn';
import type { WidgetStyle } from '@/lib/widgets/schema';
import { PRESET_LIST, applyBrand, applyPreset } from '@/lib/widgets/presets';
import { ColorField, ControlLabel, Range, Segmented, Toggle } from './controls';

const CATEGORY_LABEL: Record<string, string> = { display: 'Display', sans: 'Sans', serif: 'Serif', mono: 'Mono', pixel: 'Pixel' };

export function StyleForm({ style, onChange, brand, usesTrack, maxFont = 300 }: { style: WidgetStyle; onChange: (s: WidgetStyle) => void; brand: BrandProfile | null; usesTrack: boolean; maxFont?: number }) {
  // manual edits detach the style from the preset it started from (font size / alignment don't)
  const set = (patch: Partial<WidgetStyle>) => {
    const keepsPreset = Object.keys(patch).every((k) => k === 'fontSize' || k === 'align');
    onChange({ ...style, ...patch, preset: keepsPreset ? style.preset : null });
  };
  const weights = getFont(style.fontFamily)?.files.filter((f) => f.style === 'normal').map((f) => f.weight) ?? [400];
  const categories = [...new Set(FONTS.map((f) => f.category))];

  return (
    <>
      <div className="flex flex-col gap-2">
        <ControlLabel>Start from a style</ControlLabel>
        <div className="grid grid-cols-2 gap-1.5">
          {PRESET_LIST.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => onChange(applyPreset(style, p.key))}
              aria-pressed={style.preset === p.key}
              className={cn(
                'flex items-center gap-2.5 rounded-[6px] px-2 py-2 text-left transition-colors',
                style.preset === p.key ? 'bg-ink-4 ring-1 ring-bone-2' : 'bg-ink-3 hover:bg-ink-4',
              )}
            >
              <span className="flex h-4 w-9 shrink-0 overflow-hidden rounded-[3px]">
                {p.swatch.map((c) => (
                  <span key={c} className="flex-1" style={{ background: c }} />
                ))}
              </span>
              <span className="truncate text-[13px] text-bone-2">{p.name}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={!brand}
          onClick={() => brand && onChange(applyBrand(style, brand))}
          className="mt-1 flex h-10 items-center justify-between rounded-[6px] bg-ink-3 px-3 text-[14px] font-semibold text-bone transition-colors hover:bg-ink-4 disabled:opacity-40"
        >
          <span>Use my brand colors</span>
          {brand ? (
            <span className="flex gap-1">
              {[brand.colors.primary, brand.colors.text, brand.colors.background].filter(Boolean).map((c, i) => (
                <span key={i} className="size-3.5 rounded-full ring-1 ring-line-2" style={{ background: c }} />
              ))}
            </span>
          ) : (
            <span className="text-[13px] font-normal text-mute">Set up your brand vault first</span>
          )}
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
        <label className="flex flex-col gap-1.5">
          <ControlLabel>Font</ControlLabel>
          <Select
            value={style.fontFamily}
            onChange={(e) => {
              const fam = e.target.value;
              const w = getFont(fam)?.files.map((f) => f.weight) ?? [400];
              const nearest = w.reduce((a, b) => (Math.abs(b - style.fontWeight) < Math.abs(a - style.fontWeight) ? b : a), w[0]);
              set({ fontFamily: fam, fontWeight: nearest });
            }}
          >
            {categories.map((cat) => (
              <optgroup key={cat} label={CATEGORY_LABEL[cat] ?? cat}>
                {FONTS.filter((f) => f.category === cat).map((f) => (
                  <option key={f.family} value={f.family}>
                    {f.family}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1.5">
          <ControlLabel>Weight</ControlLabel>
          <Select value={String(style.fontWeight)} onChange={(e) => set({ fontWeight: parseInt(e.target.value, 10) })}>
            {[...new Set(weights)].map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </Select>
        </label>
      </div>

      <Range label="Size" value={style.fontSize} min={12} max={maxFont} onChange={(fontSize) => set({ fontSize })} unit="px" />
      <Range label="Letter spacing" value={Math.round(style.letterSpacing * 100)} min={-10} max={50} onChange={(v) => set({ letterSpacing: v / 100 })} unit="%" />

      <div className="grid grid-cols-2 gap-4">
        <ColorField label="Text color" value={style.textColor} onChange={(textColor) => set({ textColor })} />
        <ColorField label="Accent color" value={style.accentColor} onChange={(accentColor) => set({ accentColor })} />
        {usesTrack && (
          <div className="col-span-2">
            <ColorField label="Bar track color" value={style.trackColor} alpha onChange={(trackColor) => set({ trackColor })} />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <ControlLabel>Background</ControlLabel>
        <Segmented label="Background" value={style.plate} onChange={(plate) => set({ plate })} options={[{ value: 'none', label: 'None' }, { value: 'solid', label: 'Solid' }, { value: 'glass', label: 'Glass' }]} />
      </div>
      {style.plate !== 'none' && <ColorField label="Background color" value={style.plateColor} onChange={(plateColor) => set({ plateColor })} />}

      <div className="flex flex-col gap-1.5">
        <ControlLabel>Alignment</ControlLabel>
        <Segmented label="Alignment" value={style.align} onChange={(align) => set({ align })} options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }, { value: 'right', label: 'Right' }]} />
      </div>
      <Toggle checked={style.uppercase} onChange={(uppercase) => set({ uppercase })} label="All caps" />
      <Toggle checked={style.shadow} onChange={(shadow) => set({ shadow })} label="Drop shadow" hint="Makes text easier to read over gameplay." />
    </>
  );
}
