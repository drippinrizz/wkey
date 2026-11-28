// Product shots of a custom W keycap, rendered in 3D on a transparent ground.
import { renderKeycap, PALETTES } from '/scene/scene.js';
const shot = (o) => (ctx, w) => ctx.drawImage(renderKeycap(w, PALETTES.studio, o), 0, 0);
export const DESIGNS = [
  { id: 'keycap-cream', w: 1400, h: 1400, draw: shot({ capColor: '#ece4d2', legendColor: '#1E3A2F', legendFont: '700 560px "Libre Caslon Text"', exposure: 0.95, dist: 1.22, sheen: 0 }) },
  { id: 'keycap-green', w: 1400, h: 1400, draw: shot({ capColor: '#24463a', legendColor: '#EFE7D6', legendFont: '700 560px "Libre Caslon Text"', exposure: 0.7, dist: 1.22, sheen: 0 }) },
];
