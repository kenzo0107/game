export interface Vec {
  x: number;
  y: number;
}

export type Team = 'home' | 'away';
export type Grade = 'good' | 'ok' | 'risky';
export type OptionKind = 'pass' | 'dribble' | 'touch' | 'shoot';

export interface PlayerDef {
  id: string;
  team: Team;
  keeper?: boolean;
}

export type OptionResult =
  | { type: 'next'; beat: string }
  | { type: 'lost'; by: string }
  | { type: 'clear' }
  | { type: 'shot' };

export interface ActionOption {
  kind: OptionKind;
  to?: string;
  dir?: Vec;
  grade: Grade;
  multiplier?: number;
  result: OptionResult;
  note: string;
}

export interface Beat {
  id: string;
  caption: string;
  holder: string;
  positions: Record<string, Vec>;
  hidden?: { left?: string[]; right?: string[] };
  timeLimit?: number;
  options: ActionOption[];
}

export interface Stage {
  id: string;
  title: string;
  theme: string;
  tip: string;
  players: PlayerDef[];
  start: string;
  kickFrom?: string;
  cones?: Vec[];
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
  points: number;
  multiplier: number;
}
