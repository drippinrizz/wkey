export const PLAN_IDS = ['chat-react', 'cohost', 'cohost-intelligence'] as const;
export type BuddyPlanId = (typeof PLAN_IDS)[number];

export const BUDDY_PLANS = {
  'chat-react': { name:'Chat React', monthlyCents:1500, visualHours:0, maxQuips:30, summary:'Mic and chat reactions, spoken AI replies in OBS, and your buddy dashboard.' },
  cohost: { name:'Cohost', monthlyCents:3900, visualHours:16, maxQuips:60, summary:'Chat React plus gameplay reactions and memories across streams.' },
  'cohost-intelligence': { name:'Cohost Intelligence', monthlyCents:8900, visualHours:30, maxQuips:60, summary:'Cohost plus Sonnet replies for direct questions and gameplay moments.' },
} as const satisfies Record<BuddyPlanId, {name:string; monthlyCents:number; visualHours:number; maxQuips:number; summary:string}>;

export const MS_PER_HOUR = 3_600_000;
export const ENHANCED_REPLIES = 500;
/** Minimum spacing between generated lines. Mic, chat and visual reflexes run independently. */
export const REPLY_GAP_MS = {'chat-react': 20_000, cohost: 15_000, 'cohost-intelligence': 8_000} as const;
export interface PlanAccess {
  plan: BuddyPlanId | null;
  legacy: boolean;
  memories: boolean;
  canWatch: boolean;
  remainingMs: number;
  periodEnd: string | null;
}
