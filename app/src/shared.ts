// The site's own modules. Ranking, wording, tolls, the chart and the sky are
// decided there, once, for the site and the app.
export * from '../../assets/logic.js';
export * from '../../assets/normalize.js';
export * from '../../assets/strings.js';
export * from '../../assets/derive.js';
export * from '../../assets/sky.js';
export * from '../../assets/logo-motion.js';
export * from '../../assets/share.js';

export type Lang = 'es' | 'en';
export type Mode = 'car' | 'ready' | 'sentri' | 'walk';
export type LaneState = 'open' | 'closed' | 'pending' | 'na';
export type Status = 'short' | 'medium' | 'long' | 'none';
export type Lane = { state: LaneState; min?: number; open?: number | null; at?: string | null; held?: boolean };
export type Bridge = { port: string; status: string; hours: string; notice: string; lanes: Record<string, Lane> };
export type Reading = { fetched: string; source: string; bridges: Record<string, Bridge> };
export type Row = {
  id: string; order: number; state: LaneState; min: number | null; lanesOpen: number | null;
  at: string | null; held: boolean; drive: number; total: number | null; score: number | null;
};
export type Verdict = { best: Row; next: Row | null; diff: number | null; isMine: boolean; faster: Row | null; saves: number; shut: Row | null } | null;
