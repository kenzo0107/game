import { STAGES } from './stages';
import type { Stage } from './types';

export const MENU_HASH = '#/';

export const stageHash = (stage: Stage): string => `${MENU_HASH}${stage.id}`;

export const stageFromHash = (hash: string): Stage | undefined => STAGES.find((stage) => stageHash(stage) === hash);
