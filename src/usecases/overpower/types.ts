import type { PlayerDataDifficulty, PlayerRecordDTO, SongDTO } from '../../types/api'
import type { ChartLevelLabel } from '../../utils/chartLevel'
import type { OVER_POWER_THEORETICAL_TARGET, OverPowerMasterUltimaTarget } from './constants'

export type OverPowerSummaryRow = {
  id: string
  label: string
  current: number
  max: number
  percent: number
  count: number
}

export type OverPowerLevelSummaryRow = OverPowerSummaryRow & {
  level: ChartLevelLabel
  isLowLevel: boolean
}

export type OverPowerSummary = {
  all: OverPowerSummaryRow
  genres: OverPowerSummaryRow[]
  levels: OverPowerLevelSummaryRow[]
  versions: OverPowerSummaryRow[]
}

export type OverPowerDifficulty = PlayerDataDifficulty

/** OVER POWER画面で選択できる曲単位または譜面単位の集計対象 */
export type OverPowerAggregationTarget =
  | OverPowerDifficulty
  | OverPowerMasterUltimaTarget
  | 'OP_TARGET'
  | typeof OVER_POWER_THEORETICAL_TARGET
  | 'ALL'

export type OverPowerLockedSong = {
  id: string
  is_ultima: boolean
}

/** 楽曲マスタを基準に生成した譜面単位の集計エントリ */
export type OverPowerChartEntry = {
  song: SongDTO
  difficulty: OverPowerDifficulty
  chartConst: number
  maxChartOverPower: number
  isMaxChartOverPowerUnknown: boolean
  level: ChartLevelLabel
  versionName: string | null
  record: PlayerRecordDTO | null
}

/** 選択された現在OP対象譜面と、利用可能な楽曲全体の理論値。 */
export type OverPowerSongEntry = {
  currentChart: OverPowerChartEntry
  maxSongOverPower: number
  isMaxSongOverPowerUnknown: boolean
}

/** 譜面自身の理論値で集計できる対象。 */
export type OverPowerChartAggregationTarget = Exclude<OverPowerAggregationTarget, 'OP_TARGET'>
