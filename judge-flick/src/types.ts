export interface Vec {
  x: number;
  y: number;
}

export type Team = 'home' | 'away';
export type Grade = 'cool' | 'good' | 'ok' | 'risky';
export type OptionKind = 'pass' | 'dribble' | 'touch' | 'shoot' | 'support';

export interface PlayerDef {
  id: string;
  team: Team;
  keeper?: boolean;
}

export type OptionResult =
  | { type: 'next'; beat: string }
  | { type: 'lost'; by: string; how?: 'pressed' | 'offside' | 'rule' }
  | { type: 'clear' }
  | { type: 'shot' };

export interface ActionOption {
  kind: OptionKind;
  to?: string;
  dir?: Vec;
  spot?: Vec;
  grade: Grade;
  result: OptionResult;
  note: string;
  implicit?: boolean;
}

export interface Beat {
  id: string;
  caption: string;
  holder: string;
  mover?: string;
  positions: Record<string, Vec>;
  hidden?: { left?: string[]; right?: string[] };
  timeLimit?: number;
  options: ActionOption[];
}

export interface BookRef {
  pages: string;
  title: string;
  text: string;
}

export interface Stage {
  id: string;
  title: string;
  theme: string;
  tip: string;
  mission: { goal: string; key: string };
  clearHeadline?: string;
  book: BookRef[];
  players: PlayerDef[];
  start: string;
  kickFrom?: string;
  cones?: Vec[];
  markers?: Vec[];
  beats: Record<string, Beat>;
}

export interface Flick {
  dir: Vec;
  power: number;
  dribble: boolean;
}

export interface DecisionRecord {
  beat: string;
  from: Vec;
  to: Vec;
  grade: Grade;
  note: string;
  scanned: boolean | null;
}
