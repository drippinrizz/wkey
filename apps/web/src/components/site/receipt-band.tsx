import { useId } from 'react';
import s from './receipt.module.css';

// The dotted rails and moving imprint share the centreline of the stock.
export function ReceiptBand({ index }: { index: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg aria-hidden="true" focusable="false" className={s.band} data-band={index} preserveAspectRatio="none">
      <defs>
        <linearGradient id={id+'-light'}>
          <stop stopColor="#eeeade" />
          <stop offset=".24" stopColor="#e6e1d4" />
          <stop offset=".53" stopColor="#f2eee4" />
          <stop offset=".78" stopColor="#ddd8cb" />
          <stop offset="1" stopColor="#eeeade" />
        </linearGradient>
        <linearGradient id={id+'-ink'} data-ink-fade="" gradientUnits="userSpaceOnUse">
          <stop stopColor="#37362f" stopOpacity="0" />
          <stop offset=".12" stopColor="#37362f" />
          <stop offset=".88" stopColor="#37362f" />
          <stop offset="1" stopColor="#37362f" stopOpacity="0" />
        </linearGradient>
        <pattern id={id+'-fibre'} width="144" height="144" patternUnits="userSpaceOnUse">
          <image href="/home/receipt-grain.png" width="144" height="144" />
        </pattern>
        <path id={id+'-edge'} data-edge="" />
        <path id={id+'-line'} data-line="" />
        <clipPath id={id+'-cut'}><use href={'#'+id+'-edge'} /></clipPath>
      </defs>
      <use href={'#'+id+'-edge'} fill={'url(#'+id+'-light)'} />
      <use href={'#'+id+'-edge'} fill={'url(#'+id+'-fibre)'} />
      <path data-rails="" fill="none" stroke="#827d70" strokeDasharray="2 6" strokeWidth=".8" />
      <g clipPath={'url(#'+id+'-cut)'}>
        <text className={s.tapeInk} fill={'url(#'+id+'-ink)'} dy=".33em">
          <textPath href={'#'+id+'-line'} data-feed="">
            {Array.from({length: 18}, (_, i) => (
              <tspan key={i} textLength="224" lengthAdjust="spacingAndGlyphs">WKEYCLUB　 /　 </tspan>
            ))}
          </textPath>
        </text>
      </g>
    </svg>
  );
}
