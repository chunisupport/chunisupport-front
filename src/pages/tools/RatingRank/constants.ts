import type { PlayerRankMetric } from '../../../constants/routes'

/** 計算レート・計算OVER POWER順位ページの表示文言。 */
export const PLAYER_RANK_COPY = {
  title: 'プレイヤー順位',
  ratingTitle: 'RATING RANK',
  overPowerTitle: 'OP RANK',
  backToProfile: 'プロフィールに戻る',
  rank: '順位',
  player: 'プレイヤー',
  rating: 'RATING',
  overPower: 'OVER POWER',
  bestAverage: 'BEST',
  newAverage: 'NEW',
  missingAverage: '—',
  privatePlayer: 'PRIVATE',
  empty: '計算レート順位はまだありません。',
  overPowerEmpty: '計算OVER POWER順位はまだありません。',
  overPowerUnavailable: 'OVER POWER順位は準備中です。',
} as const

/** 順位表に切り替えて表示する指標。 */
export const PLAYER_RANK_TABS = [
  { value: 'rating', label: PLAYER_RANK_COPY.rating },
  { value: 'overpower', label: PLAYER_RANK_COPY.overPower },
] as const satisfies readonly { value: PlayerRankMetric; label: string }[]
