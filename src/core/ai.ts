// =====================================================================
// 单词擂台 · 人机对战 AI 控制器（纯逻辑，无 DOM 依赖，兼容 ES2017）
// =====================================================================
import type { AiDifficulty, BattleState } from './types';

export interface AiProfile {
  difficulty: AiDifficulty;
  label: string;
  /** 答题反应时间区间 [minMs, maxMs] */
  reactionMs: [number, number];
  /** 基础正确率（0..1） */
  baseAccuracy: number;
  /** 大招满能量后的释放延迟区间 [minMs, maxMs] */
  superDelayMs: [number, number];
}

export const AI_PROFILES: Record<AiDifficulty, AiProfile> = {
  easy: {
    difficulty: 'easy',
    label: '简单',
    reactionMs: [2600, 4600],
    baseAccuracy: 0.58,
    superDelayMs: [1200, 2000],
  },
  normal: {
    difficulty: 'normal',
    label: '标准',
    reactionMs: [1600, 3200],
    baseAccuracy: 0.76,
    superDelayMs: [700, 1200],
  },
  hard: {
    difficulty: 'hard',
    label: '困难',
    reactionMs: [900, 2000],
    baseAccuracy: 0.9,
    superDelayMs: [350, 700],
  },
};

export function aiDisplayName(difficulty: AiDifficulty): string {
  const profile = AI_PROFILES[difficulty] || AI_PROFILES.normal;
  return 'AI · ' + profile.label;
}

export type AiAction =
  | { type: 'answer'; optionIndex: number }
  | { type: 'super' }
  | null;

export interface AiController {
  readonly difficulty: AiDifficulty;
  update(state: BattleState, now: number): AiAction;
  pause(now: number): void;
  resume(now: number): void;
  reset(): void;
}

function randRange(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

function clamp(v: number, min: number, max: number): number {
  if (v < min) return min;
  if (v > max) return max;
  return v;
}

export function createAiController(
  difficulty: AiDifficulty = 'normal',
  rng: () => number = Math.random,
): AiController {
  const profile = AI_PROFILES[difficulty] || AI_PROFILES.normal;
  let plannedQid = -1;
  let plannedAt = 0;
  let answeredQid = -1;
  let superAt = 0;
  let pausedAt = -1;

  function reset(): void {
    plannedQid = -1;
    plannedAt = 0;
    answeredQid = -1;
    superAt = 0;
    pausedAt = -1;
  }

  function pause(now: number): void {
    if (pausedAt < 0) pausedAt = now;
  }

  function resume(now: number): void {
    if (pausedAt < 0) return;
    const d = now - pausedAt;
    pausedAt = -1;
    if (plannedAt > 0) plannedAt += d;
    if (superAt > 0) superAt += d;
  }

  function update(state: BattleState, now: number): AiAction {
    if (state.status !== 'fighting') return null;

    const p2 = state.players.p2;
    const p1 = state.players.p1;

    // 优先检查大招释放
    if (p2.superReady) {
      if (superAt <= 0) {
        superAt = now + randRange(rng, profile.superDelayMs[0], profile.superDelayMs[1]);
        return null;
      }
      if (now >= superAt) {
        superAt = 0;
        return { type: 'super' };
      }
      return null;
    } else {
      superAt = 0;
    }

    // 答题阶段规划与执行
    if (p2.phase !== 'answering' || !p2.question) return null;
    const q = p2.question;
    if (answeredQid === q.id) return null;

    if (plannedQid !== q.id) {
      plannedQid = q.id;
      let delay = randRange(rng, profile.reactionMs[0], profile.reactionMs[1]);
      if (state.config.timePerQuestion > 0) {
        const cap = Math.max(400, state.config.timePerQuestion * 1000 - 300);
        if (delay > cap) delay = cap;
      }
      plannedAt = now + delay;
      return null;
    }

    if (now < plannedAt) return null;

    // 轻微比分动态调节：落后时稍专注，大幅领先时略放松
    let accuracy = profile.baseAccuracy;
    const hpGap = p1.hp - p2.hp;
    if (hpGap >= 400) accuracy += 0.06;
    else if (hpGap <= -500) accuracy -= 0.06;
    accuracy = clamp(accuracy, 0.35, 0.96);

    answeredQid = q.id;
    const hit = rng() < accuracy;
    if (hit) {
      return { type: 'answer', optionIndex: q.answerIndex };
    }
    const offset = 1 + Math.floor(rng() * 3);
    return { type: 'answer', optionIndex: (q.answerIndex + offset) % 4 };
  }

  return {
    difficulty: profile.difficulty,
    update,
    pause,
    resume,
    reset,
  };
}
