import localFont from 'next/font/local';

/** Interface typeface: Archivo (OFL). Template fonts are loaded separately by the renderer. */
export const archivo = localFont({
  src: [
    { path: '../../public/fonts/archivo-400.ttf', weight: '400' },
    { path: '../../public/fonts/archivo-500.ttf', weight: '500' },
    { path: '../../public/fonts/archivo-600.ttf', weight: '600' },
    { path: '../../public/fonts/archivo-700.ttf', weight: '700' },
    { path: '../../public/fonts/archivo-800.ttf', weight: '800' },
  ],
  variable: '--font-archivo',
  display: 'swap',
});
export const jetbrains = localFont({
  src: [{ path: '../../public/fonts/jetbrains-mono-400.ttf', weight: '400' }],
  variable: '--font-jetbrains',
  display: 'swap',
});
