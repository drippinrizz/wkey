export const VB_W = 1153;
export const VB_H = 822;
// the drip silhouette, stroked thick into a mask (approximates the owner's drawn shape)
export const CENTERLINE =
  'M0,180 C110,320 210,470 330,600 C390,650 440,666 500,640 C545,618 582,586 620,600 C676,620 720,668 782,648 C862,620 910,470 975,345 C1035,235 1085,165 1140,150';

function buildLines(): string {
  const cycles = 3; // whole wave cycles across the width → tidy, seamless horizontally
  const wobble = 15;
  // [normalized x, depth px, gaussian width] — the drip lobes that give the lines their bunched topo look
  const drips: [number, number, number][] = [
    [0.12, 70, 0.05],
    [0.46, 48, 0.065],
    [0.8, 84, 0.04],
  ];
  const shape = (x: number) => {
    const t = (x / VB_W) * cycles * Math.PI * 2;
    let v = Math.sin(t) * wobble + Math.sin(t * 2.17 + 1.3) * wobble * 0.35;
    for (const [px, depth, wd] of drips) {
      let d = Math.abs(x / VB_W - px);
      d = Math.min(d, 1 - d);
      v += depth * Math.exp(-(d * d) / (2 * wd * wd));
    }
    return v;
  };
  const pts: string[] = [];
  for (let x = 0; x <= VB_W; x += 8) pts.push(`${x} ${shape(x).toFixed(1)}`);
  return 'M' + pts.join(' L');
}

export const LINE = buildLines();
export const rows = Array.from({ length: Math.floor((VB_H + 1120) / 40) + 1 }, (_, i) => i * 40 - 560);
