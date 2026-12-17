import type { State } from './state';
import type { SavedAnimation } from './types';

const STORAGE_KEY = 'soccer-tactics-saved-animations';

type SaveResult =
  | { exists: true; id: string; name: string }
  | { exists: false; animation: SavedAnimation };

export class AnimationManager {
  state: State;
  savedAnimations: SavedAnimation[];

  constructor(state: State) {
    this.state = state;
    this.savedAnimations = this.loadSavedAnimations();
  }

  loadSavedAnimations(): SavedAnimation[] {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as SavedAnimation[]) : [];
    } catch (error) {
      console.error('保存済みアニメーションの読み込みエラー:', error);
      return [];
    }
  }

  saveSavedAnimations(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.savedAnimations));
    } catch (error) {
      console.error('保存済みアニメーションの保存エラー:', error);
    }
  }

  findAnimationByName(name: string): SavedAnimation | undefined {
    return this.savedAnimations.find((a) => a.name === name.trim());
  }

  saveAnimation(name: string): SaveResult {
    if (!name || name.trim() === '') {
      throw new Error('アニメーション名を入力してください');
    }

    if (this.state.steps.length === 0) {
      throw new Error('保存するステップがありません');
    }

    const existingAnimation = this.findAnimationByName(name);
    if (existingAnimation) {
      return { exists: true, id: existingAnimation.id, name: existingAnimation.name };
    }

    const animation: SavedAnimation = {
      id: Date.now().toString(),
      name: name.trim(),
      timestamp: Date.now(),
      steps: structuredClone(this.state.steps),
      background: this.state.background,
    };

    this.savedAnimations.unshift(animation);
    this.saveSavedAnimations();
    this.state.setCurrentLoadedAnimationId(animation.id);

    return { exists: false, animation };
  }

  updateAnimation(id: string, name: string): SavedAnimation {
    const animation = this.savedAnimations.find((a) => a.id === id);
    if (!animation) {
      throw new Error('アニメーションが見つかりません');
    }

    if (this.state.steps.length === 0) {
      throw new Error('保存するステップがありません');
    }

    animation.name = name.trim();
    animation.timestamp = Date.now();
    animation.steps = structuredClone(this.state.steps);
    animation.background = this.state.background;

    this.saveSavedAnimations();
    this.state.setCurrentLoadedAnimationId(animation.id);

    return animation;
  }

  loadAnimation(id: string): SavedAnimation {
    const animation = this.savedAnimations.find((a) => a.id === id);
    if (!animation) {
      throw new Error('アニメーションが見つかりません');
    }

    this.state.reset();
    this.state.steps = structuredClone(animation.steps);
    this.state.background = animation.background === 'grass' ? 'grass' : 'pitch';
    this.state.currentStepIndex = 0;
    this.state.nextPlayerId = { red: 10, blue: 10 };

    if (this.state.steps.length > 0) {
      this.state.objects = structuredClone(this.state.steps[0].objects);
      this.state.comments = structuredClone(this.state.steps[0].comments ?? []);
    }

    this.state.setCurrentLoadedAnimationId(id);
    this.state.notifyListeners();

    return animation;
  }

  deleteAnimation(id: string): void {
    const index = this.savedAnimations.findIndex((a) => a.id === id);
    if (index === -1) {
      throw new Error('アニメーションが見つかりません');
    }

    this.savedAnimations.splice(index, 1);
    this.saveSavedAnimations();
  }

  reorderAnimations(fromIndex: number, toIndex: number): void {
    const [removed] = this.savedAnimations.splice(fromIndex, 1);
    this.savedAnimations.splice(toIndex, 0, removed);
    this.saveSavedAnimations();
  }

  getSavedAnimations(): SavedAnimation[] {
    return this.savedAnimations;
  }
}
