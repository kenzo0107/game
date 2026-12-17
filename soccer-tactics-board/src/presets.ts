import type { BoardData, PresetCategory, PresetEntry } from './types';

/** Android 版 BoardRepository の PRESET_FILE_NAMES と同じ並び順 */
const PRESET_FILES: Array<{ file: string; category: PresetCategory }> = [
  { file: '2vs1-1.json', category: 'tips' },
  { file: '2vs1-2.json', category: 'tips' },
  { file: 'training-2vs1-1.json', category: 'training' },
  { file: '3vs2-1.json', category: 'tips' },
  { file: '3vs2-2.json', category: 'tips' },
  { file: '3vs2-3.json', category: 'tips' },
  { file: '3vs2-4.json', category: 'tips' },
  { file: 'lesson-pitch-map.json', category: 'lesson' },
  { file: 'lesson-three-spaces.json', category: 'lesson' },
  { file: 'lesson-five-advantages.json', category: 'lesson' },
  { file: 'lesson-support-types.json', category: 'lesson' },
  { file: 'lesson-wall-pass.json', category: 'lesson' },
  { file: 'lesson-carry-dribble.json', category: 'lesson' },
  { file: 'lesson-small-squares.json', category: 'lesson' },
  { file: 'lesson-desmarque.json', category: 'lesson' },
  { file: 'lesson-counter-3lanes.json', category: 'lesson' },
  { file: 'lesson-trajectory-change.json', category: 'lesson' },
  { file: 'lesson-circular-movement.json', category: 'lesson' },
  { file: 'lesson-linked-run.json', category: 'lesson' },
  { file: 'lesson-role-change.json', category: 'lesson' },
  { file: 'lesson-cross-movements.json', category: 'lesson' },
  { file: 'lesson-rondo-support.json', category: 'lesson' },
  { file: 'lesson-rondo-vertical.json', category: 'lesson' },
  { file: 'lesson-rondo-mistakes.json', category: 'lesson' },
];

/** サイドメニューでの表示順 */
export const PRESET_CATEGORY_ORDER: PresetCategory[] = ['lesson', 'training', 'tips'];

export const PRESET_CATEGORY_LABELS: Record<PresetCategory, string> = {
  lesson: 'サッカーのきそちしき',
  training: 'トレーニング',
  tips: 'くずし方のヒント（2対1・3対2）',
};

export class PresetManager {
  presets: PresetEntry[] = [];

  async loadPresets(): Promise<PresetEntry[]> {
    const loaded = await Promise.all(
      PRESET_FILES.map(async ({ file, category }): Promise<PresetEntry | null> => {
        try {
          const response = await fetch(`${import.meta.env.BASE_URL}presets/${file}`);
          if (!response.ok) return null;
          const data = (await response.json()) as BoardData;
          const id = file.replace('.json', '');
          return {
            id,
            title: data.title || id,
            description: data.description || '',
            category,
            data,
          };
        } catch (error) {
          console.warn(`プリセット ${file} の読み込みに失敗しました:`, error);
          return null;
        }
      }),
    );
    this.presets = loaded.filter((p): p is PresetEntry => p !== null);
    return this.presets;
  }

  getPresets(): PresetEntry[] {
    return this.presets;
  }

  getPreset(id: string): PresetEntry | undefined {
    return this.presets.find((p) => p.id === id);
  }

  /** 用意されている問題の数。0 なら問題なし */
  static quizCount(preset: PresetEntry): number {
    return preset.data.quiz?.length ?? 0;
  }
}
