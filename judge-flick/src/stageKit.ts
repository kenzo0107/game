import type { PlayerDef, Vec } from './types';

export type Spots = Record<string, [number, number]>;

export function at(spots: Spots): Record<string, Vec> {
  return Object.fromEntries(Object.entries(spots).map(([id, [x, y]]) => [id, { x, y }]));
}

export function roster(home: string[], away: string[], ...keepers: string[]): PlayerDef[] {
  return [
    ...home.map((id): PlayerDef => ({ id, team: 'home', keeper: keepers.includes(id) })),
    ...away.map((id): PlayerDef => ({ id, team: 'away', keeper: keepers.includes(id) })),
  ];
}
