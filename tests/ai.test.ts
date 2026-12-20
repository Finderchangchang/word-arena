import { describe, expect, it } from 'vitest';
import { AI_PROFILES, aiDisplayName, createAiController } from '../src/core/ai';
import { createBattle } from '../src/core/engine';
import { mulberry32 } from '../src/core/rng';
import { DEFAULT_CONFIG, type BattleConfig, type WordEntry } from '../src/core/types';

const WORDS: WordEntry[] = [
  { en: 'always', zh: '总是' },
  { en: 'usually', zh: '通常' },
  { en: 'often', zh: '经常' },
  { en: 'sometimes', zh: '有时' },
  { en: 'seldom', zh: '很少' },
  { en: 'never', zh: '从不' },
];

function makeBattle(patch: Partial<BattleConfig> = {}, seed = 1001) {
  return createBattle(WORDS, { ...DEFAULT_CONFIG, ...patch }, mulberry32(seed));
}

describe('ai controller', () => {
  it('formats display names for all difficulties', () => {
    expect(aiDisplayName('easy')).toBe('AI · 简单');
    expect(aiDisplayName('normal')).toBe('AI · 标准');
    expect(aiDisplayName('hard')).toBe('AI · 困难');
  });

  it('returns null when battle is not fighting', () => {
    const e = makeBattle();
    const ai = createAiController('normal', mulberry32(42));
    expect(ai.update(e.state, 0)).toBeNull();
    e.start(0);
    e.pause(100);
    expect(ai.update(e.state, 5000)).toBeNull();
  });

  it('plans answer within configured reaction range and answers only once per question', () => {
    const e = makeBattle({ timePerQuestion: 10 }, 7);
    e.start(0);
    const ai = createAiController('hard', mulberry32(7));
    expect(ai.update(e.state, 0)).toBeNull();
    const min = AI_PROFILES.hard.reactionMs[0];
    const max = AI_PROFILES.hard.reactionMs[1];
    expect(ai.update(e.state, min - 1)).toBeNull();

    let action = null;
    for (let t = min; t <= max; t += 50) {
      action = ai.update(e.state, t);
      if (action) break;
    }
    expect(action).not.toBeNull();
    expect(action!.type).toBe('answer');
    // Same question must not fire again
    expect(ai.update(e.state, max + 1000)).toBeNull();
  });

  it('releases super after delay when superReady', () => {
    const e = makeBattle({ superCharge: 1, timePerQuestion: 0, feedbackMs: 5 }, 11);
    e.start(0);
    const p2q = e.state.players.p2.question!;
    e.answer('p2', p2q.answerIndex, 10);
    expect(e.state.players.p2.superReady).toBe(true);

    const ai = createAiController('easy', mulberry32(11));
    expect(ai.update(e.state, 100)).toBeNull();
    expect(ai.update(e.state, 100 + AI_PROFILES.easy.superDelayMs[0] - 1)).toBeNull();
    const act = ai.update(e.state, 100 + AI_PROFILES.easy.superDelayMs[1] + 1);
    expect(act).toEqual({ type: 'super' });
  });

  it('freezes reaction timers while paused and shifts them on resume', () => {
    const e = makeBattle({ timePerQuestion: 10 }, 13);
    e.start(0);
    const ai = createAiController('normal', mulberry32(13));
    expect(ai.update(e.state, 0)).toBeNull();

    ai.pause(500);
    e.pause(500);
    expect(ai.update(e.state, 5000)).toBeNull();

    ai.resume(3500);
    e.resume(3500);
    // Shifted by +3000ms, so original min reactionMs must still be waiting
    expect(ai.update(e.state, AI_PROFILES.normal.reactionMs[0] + 2900)).toBeNull();
    const act = ai.update(e.state, AI_PROFILES.normal.reactionMs[1] + 3100);
    expect(act).not.toBeNull();
    expect(act!.type).toBe('answer');
  });

  it('plays a full battle to KO without errors', () => {
    const e = makeBattle({ maxHp: 600, shields: 0, timePerQuestion: 10, feedbackMs: 200 }, 99);
    const ai = createAiController('hard', mulberry32(99));
    e.start(0);
    let now = 0;
    while (e.state.status === 'fighting' && now < 120000) {
      e.update(now);
      const act = ai.update(e.state, now);
      if (act) {
        if (act.type === 'super') e.releaseSuper('p2', now);
        else e.answer('p2', act.optionIndex, now);
      }
      now += 100;
    }
    expect(e.state.status).toBe('ko');
    expect(e.state.winner).toBe('p2');
  });
});
