// =====================================================================
// 单词擂台 · 连击里程碑与结算高光称号（纯逻辑，无 DOM 依赖）
// =====================================================================
import type { BattleSummary, PlayerId } from './types';

export function comboMilestone(streak: number): string | null {
  if (streak === 3) return '三连破防！';
  if (streak === 5) return '势不可挡！';
  if (streak === 8) return '超神连击！';
  if (streak >= 10 && streak % 5 === 0) return '词海无双！';
  return null;
}

export function computeBadges(
  summary: BattleSummary,
  maxHp: number,
): Record<PlayerId, string[]> {
  const safeMaxHp = maxHp > 0 ? maxHp : 2000;
  const lowHpLine = Math.max(100, Math.round(safeMaxHp * 0.15));

  const pickFor = (id: PlayerId): string[] => {
    const foeId: PlayerId = id === 'p1' ? 'p2' : 'p1';
    const me = summary.players[id];
    const foe = summary.players[foeId];
    const badges: string[] = [];

    if (summary.winner === id && me.hpLeft > 0 && me.hpLeft <= lowHpLine) {
      badges.push('绝地反杀');
    }

    const flawless = me.answered >= 4 && me.wrong === 0 && me.timeouts === 0;
    if (flawless) {
      badges.push('全对无瑕');
    } else if (me.answered >= 5 && me.accuracy >= 0.9) {
      badges.push('神射手');
    }

    if (me.maxCombo >= 5 && me.maxCombo >= foe.maxCombo) {
      badges.push('连击之王');
    }

    if (me.damageDealt >= safeMaxHp) {
      badges.push('火力全开');
    }

    return badges.slice(0, 2);
  };

  return {
    p1: pickFor('p1'),
    p2: pickFor('p2'),
  };
}
