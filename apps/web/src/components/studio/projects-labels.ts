import { TOOL_ROUTES } from '@wkey/templates';

export const TOOL_ROUTES_LABEL: Record<string, string> = Object.fromEntries(Object.entries(TOOL_ROUTES).map(([k, v]) => [k, v.label]));
