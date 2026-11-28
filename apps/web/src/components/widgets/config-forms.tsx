'use client';
import { useEffect, useState } from 'react';
import { Field, Input, Select, Textarea } from '@/components/ui/primitives';
import { PROMPT_TOPICS, type ConfigOf, type WidgetConfig } from '@/lib/widgets/schema';
import { CREDIT_COSTS } from '@/lib/credits';
import { COMMON_TIME_ZONES, allTimeZones } from '@/lib/widgets/time';
import { NumberInput, Segmented, Toggle } from './controls';

type Patch<T> = (patch: Partial<T>) => void;

function useTimeZones() {
  const [zones, setZones] = useState<string[]>(COMMON_TIME_ZONES);
  useEffect(() => setZones(allTimeZones()), []);
  return zones;
}

function localZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function TimeZoneSelect({ value, onChange, allowLocal = false }: { value: string; onChange: (v: string) => void; allowLocal?: boolean }) {
  const zones = useTimeZones();
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Timezone">
      {allowLocal && <option value="">Local time on the OBS computer</option>}
      {!zones.includes(value) && value && <option value={value}>{value}</option>}
      {zones.map((z) => (
        <option key={z} value={z}>
          {z.replace(/_/g, ' ')}
        </option>
      ))}
    </Select>
  );
}

function linesToItems(text: string) {
  return text
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 30)
    .map((s) => s.slice(0, 100));
}

function ItemsField({ label, items, onChange, hint }: { label: string; items: string[]; onChange: (v: string[]) => void; hint?: string }) {
  const [text, setText] = useState(items.join('\n'));
  useEffect(() => {
    if (linesToItems(text).join('\n') !== items.join('\n')) setText(items.join('\n'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);
  return (
    <Field label={label} hint={hint ?? 'One per line, up to 30.'}>
      <Textarea
        value={text}
        rows={5}
        onChange={(e) => {
          setText(e.target.value);
          onChange(linesToItems(e.target.value));
        }}
      />
    </Field>
  );
}

const FORMAT_OPTIONS = [
  { value: 'auto' as const, label: 'Auto' },
  { value: 'mm:ss' as const, label: 'MM:SS' },
  { value: 'hh:mm:ss' as const, label: 'HH:MM:SS' },
];

function CountdownForm({ cfg, set }: { cfg: ConfigOf<'countdown'>; set: Patch<ConfigOf<'countdown'>> }) {
  return (
    <>
      <Field label="Count down">
        <Segmented
          label="Countdown mode"
          value={cfg.mode}
          onChange={(mode) => set(mode === 'target' && cfg.timezone === 'UTC' && !cfg.target ? { mode, timezone: localZone() } : { mode })}
          options={[
            { value: 'duration', label: 'Number of minutes' },
            { value: 'target', label: 'Until a date and time' },
          ]}
        />
      </Field>
      {cfg.mode === 'duration' ? (
        <Field label="Minutes" hint="The countdown starts when OBS loads the source, for example when you switch to your Starting Soon scene.">
          <NumberInput value={cfg.minutes} min={1} max={1440} onChange={(minutes) => set({ minutes: Math.round(minutes) })} aria-label="Minutes" />
        </Field>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Go-live time">
            <Input type="datetime-local" value={cfg.target} onChange={(e) => set({ target: e.target.value })} />
          </Field>
          <Field label="Timezone">
            <TimeZoneSelect value={cfg.timezone} onChange={(timezone) => set({ timezone })} />
          </Field>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Text above the timer" hint="Leave empty to hide it.">
          <Input value={cfg.caption} maxLength={48} onChange={(e) => set({ caption: e.target.value })} />
        </Field>
        <Field label="Text when it reaches zero">
          <Input value={cfg.endText} maxLength={48} onChange={(e) => set({ endText: e.target.value })} />
        </Field>
      </div>
      <Field label="Format">
        <Segmented label="Format" value={cfg.format} onChange={(format) => set({ format })} options={FORMAT_OPTIONS} />
      </Field>
    </>
  );
}

function RotatorForm({ cfg, set, brandItems }: { cfg: ConfigOf<'social-rotator'>; set: Patch<ConfigOf<'social-rotator'>>; brandItems: string[] }) {
  return (
    <>
      <Field label="Handles to show">
        <Segmented
          label="Items source"
          value={cfg.source}
          onChange={(source) => set(source === 'custom' && cfg.items.length === 0 ? { source, items: brandItems } : { source })}
          options={[
            { value: 'brand', label: 'Brand vault socials' },
            { value: 'custom', label: 'My own list' },
          ]}
        />
      </Field>
      {cfg.source === 'brand' ? (
        <div className="rounded-[6px] bg-ink-2 p-3 text-[14px]">
          {brandItems.length ? (
            <ul className="flex flex-col gap-1 text-bone-2">
              {brandItems.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          ) : (
            <p className="text-mute">
              Your brand vault has no socials yet.{' '}
              <a href="/brand" className="text-bone underline underline-offset-4">
                Add them
              </a>
              , or switch to your own list.
            </p>
          )}
          <p className="mt-2 text-[13px] text-mute">This list changes when you edit your brand vault.</p>
        </div>
      ) : (
        <ItemsField label="Items" items={cfg.items} onChange={(items) => set({ items })} />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Seconds per item">
          <NumberInput value={cfg.intervalSec} min={2} max={120} onChange={(intervalSec) => set({ intervalSec })} aria-label="Seconds per item" />
        </Field>
        <Field label="Transition">
          <Segmented label="Transition" value={cfg.transition} onChange={(transition) => set({ transition })} options={[{ value: 'fade', label: 'Fade' }, { value: 'slide', label: 'Slide' }]} />
        </Field>
      </div>
    </>
  );
}

function GoalForm({ cfg, set }: { cfg: ConfigOf<'goal-bar'>; set: Patch<ConfigOf<'goal-bar'>> }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Label">
          <Input value={cfg.label} maxLength={60} onChange={(e) => set({ label: e.target.value })} />
        </Field>
        <Field label="Target">
          <NumberInput value={cfg.target} min={1} max={1_000_000_000} onChange={(target) => set({ target: Math.round(target) })} aria-label="Target" />
        </Field>
      </div>
      <Toggle checked={cfg.showNumbers} onChange={(showNumbers) => set({ showNumbers })} label="Show numbers" hint="Shows the count next to the label, like 42 / 100." />
    </>
  );
}

const SEPARATORS = ['/', '•', '·', '|', '+', '×', '::'];

function TickerForm({ cfg, set }: { cfg: ConfigOf<'event-ticker'>; set: Patch<ConfigOf<'event-ticker'>> }) {
  return (
    <>
      <ItemsField label="Items" items={cfg.items} onChange={(items) => set({ items })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Speed in pixels per second">
          <NumberInput value={cfg.speed} min={10} max={600} onChange={(speed) => set({ speed })} aria-label="Speed" />
        </Field>
        <Field label="Separator">
          <Select value={cfg.separator} onChange={(e) => set({ separator: e.target.value })}>
            {[...new Set([...SEPARATORS, cfg.separator])].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </>
  );
}

function AnnouncementForm({ cfg, set }: { cfg: ConfigOf<'announcement'>; set: Patch<ConfigOf<'announcement'>> }) {
  return (
    <>
      <Field label="Text">
        <Input value={cfg.text} maxLength={140} onChange={(e) => set({ text: e.target.value })} />
      </Field>
      <Field label="Effect">
        <Segmented label="Effect" value={cfg.effect} onChange={(effect) => set({ effect })} options={[{ value: 'none', label: 'None' }, { value: 'blink', label: 'Blink' }, { value: 'pulse', label: 'Pulse' }]} />
      </Field>
    </>
  );
}

function SessionForm({ cfg, set }: { cfg: ConfigOf<'session-timer'>; set: Patch<ConfigOf<'session-timer'>> }) {
  return (
    <>
      <Field label="Start counting">
        <Segmented
          label="Start"
          value={cfg.mode}
          onChange={(mode) => set(mode === 'fixed' && cfg.timezone === 'UTC' && !cfg.startAt ? { mode, timezone: localZone() } : { mode })}
          options={[
            { value: 'load', label: 'When OBS loads it' },
            { value: 'fixed', label: 'From a set time' },
          ]}
        />
      </Field>
      {cfg.mode === 'fixed' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Stream started at">
            <Input type="datetime-local" value={cfg.startAt} onChange={(e) => set({ startAt: e.target.value })} />
          </Field>
          <Field label="Timezone">
            <TimeZoneSelect value={cfg.timezone} onChange={(timezone) => set({ timezone })} />
          </Field>
        </div>
      )}
      <Field label="Text before the time" hint="For example “Live for”. Leave empty to show only the time.">
        <Input value={cfg.prefix} maxLength={30} onChange={(e) => set({ prefix: e.target.value })} />
      </Field>
      <Field label="Format">
        <Segmented label="Format" value={cfg.format} onChange={(format) => set({ format })} options={FORMAT_OPTIONS} />
      </Field>
    </>
  );
}

function PromptsForm({ cfg, set }: { cfg: ConfigOf<'chat-prompts'>; set: Patch<ConfigOf<'chat-prompts'>> }) {
  return (
    <>
      <Field
        label="Topic"
        hint={
          <>
            AI writes fresh questions on this topic while the source is live in OBS. Each batch of 12 costs {CREDIT_COSTS.chat_prompts} AI credit (about {Math.round((3600 / Math.min(1800, Math.max(300, cfg.intervalSec * 12))) * CREDIT_COSTS.chat_prompts)} an hour at this speed). Without credits, your backup questions show instead.{' '}
            <a href="/credits" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-bone">
              Get credits
            </a>
          </>
        }
      >
        <Select value={cfg.topic} onChange={(e) => set({ topic: e.target.value as ConfigOf<'chat-prompts'>['topic'] })} aria-label="Topic">
          {PROMPT_TOPICS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </Select>
      </Field>
      {cfg.topic === 'custom' && (
        <Field label="My topic" hint="A few words, for example “cooking fails” or “my Elden Ring playthrough”.">
          <Input value={cfg.customTopic} maxLength={120} onChange={(e) => set({ customTopic: e.target.value })} />
        </Field>
      )}
      <Field label="Seconds per question">
        <NumberInput value={cfg.intervalSec} min={5} max={300} onChange={(intervalSec) => set({ intervalSec: Math.round(intervalSec) })} aria-label="Seconds per question" />
      </Field>
      <ItemsField
        label="Backup questions"
        items={cfg.items}
        onChange={(items) => set({ items })}
        hint="Shown until AI questions arrive, and whenever AI is unavailable. One per line."
      />
    </>
  );
}

function ClockForm({ cfg, set }: { cfg: ConfigOf<'clock'>; set: Patch<ConfigOf<'clock'>> }) {
  return (
    <>
      <Field label="Format">
        <Segmented label="Clock format" value={cfg.format} onChange={(format) => set({ format })} options={[{ value: '12h', label: '12-hour' }, { value: '24h', label: '24-hour' }]} />
      </Field>
      <Field label="Timezone">
        <TimeZoneSelect value={cfg.timezone} allowLocal onChange={(timezone) => set({ timezone })} />
      </Field>
    </>
  );
}

export function ConfigForm({ config, onChange, brandItems }: { config: WidgetConfig; onChange: (c: WidgetConfig) => void; brandItems: string[] }) {
  const set = (patch: object) => onChange({ ...config, ...patch } as WidgetConfig);
  switch (config.type) {
    case 'countdown':
      return <CountdownForm cfg={config} set={set} />;
    case 'social-rotator':
      return <RotatorForm cfg={config} set={set} brandItems={brandItems} />;
    case 'goal-bar':
      return <GoalForm cfg={config} set={set} />;
    case 'event-ticker':
      return <TickerForm cfg={config} set={set} />;
    case 'announcement':
      return <AnnouncementForm cfg={config} set={set} />;
    case 'session-timer':
      return <SessionForm cfg={config} set={set} />;
    case 'clock':
      return <ClockForm cfg={config} set={set} />;
    case 'chat-prompts':
      return <PromptsForm cfg={config} set={set} />;
  }
}
