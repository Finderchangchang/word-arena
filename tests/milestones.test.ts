import { describe, expect, it } from 'vitest';
import { comboMilestone, computeBadges } from '../src/core/milestones';
import type { BattleSummary } from '../src/core/types';

function makeSummary(overrides: Partial<BattleSummary> = {}): BattleSummary {
  return {
    winner: 'p1',
    durationMs: 60000,
    players: {
      p1: {
        correct: 8,
        wrong: 0,
        timeouts: 0,
        answered: 8,
        accuracy: 1,
        maxCombo: 6,
        damageDealt: 2000,
        hpLeft: 200,
        missedWords: [],
      },
      p2: {
        correct: 5,
        wrong: 3,
        timeouts: 0,
        answered: 8,
        accuracy: 5 / 8,
        maxCombo: 3,
        damageDealt: 1800,
        hpLeft: 0,
        missedWords: [],
      },
    },
    ...overrides,
  };
}

describe('milestones', () => {
  it('returns milestone banners at key combo streaks', () => {
    expect(comboMilestone(2)).toBeNull();
    expect(comboMilestone(3)).toBe('三连破防！');
    expect(comboMilestone(4)).toBeNull();
    expect(comboMilestone(5)).toBe('势不可挡！');
    expect(comboMilestone(8)).toBe('超神连击！');
    expect(comboMilestone(10)).toBe('词海无双！');
    expect(comboMilestone(15)).toBe('词海无双！');
  });

  it('computes badges capped at 2 per player', () => {
    const badges = computeBadges(makeSummary(), 2000);
    expect(badges.p1).toEqual(['绝地反杀', '全对无瑕']);
    expect(badges.p2).toEqual([]);
  });

  it('awards sharpshooter and combo king when applicable', () => {
    const s = makeSummary({
      winner: 'p2',
      players: {
        p1: {
          correct: 9,
          wrong: 1,
          timeouts: 0,
          answered: 10,
          accuracy: 0.9,
          maxCombo: 6,
          damageDealt: 1200,
          hpLeft: 0,
          missedWords: [],
        },
        p2: {
          correct: 6,
          wrong: 2,
          timeouts: 0,
          answered: 8,
          accuracy: 0.75,
          maxCombo: 4,
          damageDealt: 2000,
          hpLeft: 900,
          missedWords: [],
        },
      },
    });
    const badges = computeBadges(s, 2000);
    expect(badges.p1).toEqual(['神射手', '连击之王']);
    expect(badges.p2).toEqual(['火力全开']);
  });
});
