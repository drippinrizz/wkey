import { describe, it, expect } from 'vitest';
import type { WidgetLayer } from '@wkey/templates';
import { widgetText } from '../src/widgets';

function promptLayer(config: Record<string, unknown> = {}): WidgetLayer {
  return {
    id: 'question',
    type: 'widget',
    widget: 'prompt',
    x: 0,
    y: 0,
    width: 1000,
    height: 100,
    rotation: 0,
    opacity: 1,
    blend: 'normal',
    visible: true,
    locked: false,
    fontFamily: 'Fredoka',
    fontWeight: 500,
    fontSize: 48,
    fill: '#000000',
    align: 'left',
    transform: 'none',
    letterSpacing: 0,
    config: { items: ['Fallback one?', 'Fallback two?'], ...config },
  } as WidgetLayer;
}

describe('prompt widget', () => {
  it('rotates through the authored fallback items when no live data is present', () => {
    const layer = promptLayer({ intervalMs: 10000 });
    expect(widgetText(layer, 0, 0).text).toBe('Fallback one?');
    expect(widgetText(layer, 0, 10500).text).toBe('Fallback two?');
    expect(widgetText(layer, 0, 20500).text).toBe('Fallback one?');
  });

  it('prefers live AI questions from data.promptItems over the fallbacks', () => {
    const layer = promptLayer({ intervalMs: 10000 });
    const data = { promptItems: ['AI question A?', 'AI question B?', 'AI question C?'] };
    expect(widgetText(layer, 0, 500, data).text).toBe('AI question A?');
    expect(widgetText(layer, 0, 10500, data).text).toBe('AI question B?');
  });

  it('crossfades between questions like the rotator', () => {
    const layer = promptLayer({ intervalMs: 10000 });
    const frame = widgetText(layer, 0, 10100);
    expect(frame.prevText).toBe('Fallback one?');
    expect(frame.text).toBe('Fallback two?');
    expect(frame.mix).toBeCloseTo(0.25, 2);
  });

  it('reads intervalSec when intervalMs is not set (template field wiring)', () => {
    const layer = promptLayer({ intervalSec: 5 });
    expect(widgetText(layer, 0, 4000).text).toBe('Fallback one?');
    expect(widgetText(layer, 0, 5500).text).toBe('Fallback two?');
  });

  it('renders empty with no items at all', () => {
    const layer = promptLayer({ items: [] });
    expect(widgetText(layer, 0, 0).text).toBe('');
  });
});
