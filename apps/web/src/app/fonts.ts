import localFont from 'next/font/local';

export const anton = localFont({ src: '../../public/fonts/anton-400.ttf', variable: '--font-anton', display: 'swap', weight: '400' });
export const interTight = localFont({
  src: [
    { path: '../../public/fonts/inter-tight-400.ttf', weight: '400' },
    { path: '../../public/fonts/inter-tight-500.ttf', weight: '500' },
    { path: '../../public/fonts/inter-tight-700.ttf', weight: '700' },
    { path: '../../public/fonts/inter-tight-800.ttf', weight: '800' },
  ],
  variable: '--font-inter-tight',
  display: 'swap',
});
export const jetbrains = localFont({
  src: [
    { path: '../../public/fonts/jetbrains-mono-400.ttf', weight: '400' },
    { path: '../../public/fonts/jetbrains-mono-700.ttf', weight: '700' },
  ],
  variable: '--font-jetbrains',
  display: 'swap',
});
export const fraunces = localFont({
  src: [
    { path: '../../public/fonts/fraunces-400.ttf', weight: '400' },
    { path: '../../public/fonts/fraunces-400-italic.ttf', weight: '400', style: 'italic' },
    { path: '../../public/fonts/fraunces-900.ttf', weight: '900' },
  ],
  variable: '--font-fraunces',
  display: 'swap',
});
