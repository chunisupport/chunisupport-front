import { SCORE_MIN } from '../constants/chart'
import type { FilterState } from '../types/recordFilter'
import { COMBO_LAMP_UNACHIEVED_FILTERS, HARD_LAMP_UNACHIEVED_FILTERS } from './goalLamp'
import type { PlayerStatsAchievement } from './playerStatsDashboard'
import { MAX_SCORE, SCORE_RANK_MIN_SCORES } from './scoreRank'

/**
 * スコア上限を指定した未達成条件を作る。
 *
 * @param maxScore - 表示するスコアの上限。
 * @returns スコア範囲を数値指定にした部分フィルター。
 */
const toScoreBelowFilter = (maxScore: number): Pick<FilterState, 'score' | 'scoreFilterMode'> => ({
  score: { min: SCORE_MIN, max: Math.max(SCORE_MIN, maxScore) },
  scoreFilterMode: 'number',
})

/**
 * 埋め条件を満たしていない譜面だけを表示する条件へ変換する。
 *
 * @param achievement - 埋め終わりとみなす到達条件。
 * @returns 未達成譜面を絞り込む部分フィルター。プレイ済みだけ未プレイのみを使う。
 */
export const resolveUnachievedFilter = (
  achievement: PlayerStatsAchievement
): Partial<FilterState> => {
  switch (achievement) {
    case 'played':
      // プレイ済み0点は達成扱いのため、スコア0ではなく未プレイ譜面だけを対象にする
      return { unplayedOnly: true }
    case 's':
      return toScoreBelowFilter(SCORE_RANK_MIN_SCORES.S - 1)
    case 'sPlus':
      return toScoreBelowFilter(SCORE_RANK_MIN_SCORES['S+'] - 1)
    case 'ss':
      return toScoreBelowFilter(SCORE_RANK_MIN_SCORES.SS - 1)
    case 'ssPlus':
      return toScoreBelowFilter(SCORE_RANK_MIN_SCORES['SS+'] - 1)
    case 'sss':
      return toScoreBelowFilter(SCORE_RANK_MIN_SCORES.SSS - 1)
    case 'sssPlus':
      return toScoreBelowFilter(SCORE_RANK_MIN_SCORES['SSS+'] - 1)
    case 'max':
      return toScoreBelowFilter(MAX_SCORE - 1)
    case 'fc':
      return { combo_lamp: [...COMBO_LAMP_UNACHIEVED_FILTERS.FC] }
    case 'aj':
      return { combo_lamp: [...COMBO_LAMP_UNACHIEVED_FILTERS.AJ] }
    case 'ajc':
      return { combo_lamp: ['ALL JUSTICE', ...COMBO_LAMP_UNACHIEVED_FILTERS.AJ] }
    case 'clear':
      return { hard_lamp: ['FAILED', null] }
    case 'hard':
      return { hard_lamp: [...HARD_LAMP_UNACHIEVED_FILTERS.HRD] }
    case 'brave':
      return { hard_lamp: [...HARD_LAMP_UNACHIEVED_FILTERS.BRV] }
    case 'absolute':
      return { hard_lamp: [...HARD_LAMP_UNACHIEVED_FILTERS.ABS] }
    case 'catastrophe':
      return { hard_lamp: [...HARD_LAMP_UNACHIEVED_FILTERS.CTS] }
  }
}
