import type { Metadata } from 'next';
import { WClicker } from '@/components/site/w-clicker';
export const metadata:Metadata={title:'W Key Clicker',description:'Pick a keycap and press W. Track your presses alongside everyone in the club.'};
export default function ClickerPage(){return <WClicker/>;}
