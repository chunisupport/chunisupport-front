import {
  RECORD_STATISTIC_LAMP_COLUMNS,
  RECORD_STATISTIC_SCORE_COLUMNS,
  type RecordStatisticColumn,
} from '../../components/common/record/recordStatisticColumns'
import { PLAYER_DATA_STATISTICS_DIFFICULTIES } from '../../constants/difficulty'
import type {
  PlayerDataNullableNumberDiff,
  PlayerDataNumberDiff,
  PlayerDataStatistics,
  PlayerDataStatisticsDifficulty,
  PlayerDataStatisticsGroup,
} from '../../types/api'

/** 更新差分レポートで扱う固定難易度 */
export const REGISTER_SCORE_DIFFICULTIES: readonly PlayerDataStatisticsDifficulty[] =
  PLAYER_DATA_STATISTICS_DIFFICULTIES

/** 通常譜面の全難易度集計を表す設定キー */
export const REGISTER_SCORE_ALL_ROW_KEY = 'ALL' as const

/** 更新差分の集計行を識別するキー */
export type RegisterScoreAggregateRowKey =
  | typeof REGISTER_SCORE_ALL_ROW_KEY
  | PlayerDataStatisticsDifficulty

/** 更新差分の集計行ごとの表示状態 */
export type RegisterScoreAggregateRowVisibility = Record<RegisterScoreAggregateRowKey, boolean>

/** TOTAL HIGH SCOREの1行分の表示データ */
export type RegisterScoreTotalHighScoreRow = {
  key: RegisterScoreAggregateRowKey
  label: string
  difficulty: PlayerDataStatisticsDifficulty | null
  value: PlayerDataNumberDiff
}

/** RECORD STATISTICSの1行分の表示データ。旧形式のランプ別件数は件数や増減がnullになる */
export type RegisterScoreStatisticRow = {
  key: RegisterScoreAggregateRowKey
  label: string
  difficulty: PlayerDataStatisticsDifficulty | null
  values: Record<RecordStatisticColumn, PlayerDataNumberDiff | PlayerDataNullableNumberDiff>
}

/** 集計セクションで共通利用する行ごとの設定項目 */
export const REGISTER_SCORE_AGGREGATE_ROW_OPTIONS: readonly {
  key: RegisterScoreAggregateRowKey
  label: string
}[] = [
  { key: REGISTER_SCORE_ALL_ROW_KEY, label: 'ALL' },
  { key: 'BASIC', label: 'BAS' },
  { key: 'ADVANCED', label: 'ADV' },
  { key: 'EXPERT', label: 'EXP' },
  { key: 'MASTER', label: 'MAS' },
  { key: 'ULTIMA', label: 'ULT' },
  { key: 'WE', label: 'WE' },
]

/** 更新差分統計に表示する難易度キーの短縮ラベル */
const REGISTER_SCORE_DIFFICULTY_LABELS: Readonly<Record<PlayerDataStatisticsDifficulty, string>> = {
  BASIC: 'BAS',
  ADVANCED: 'ADV',
  EXPERT: 'EXP',
  MASTER: 'MAS',
  ULTIMA: 'ULT',
  WE: 'WE',
}

/**
 * 1統計グループを表示用の統計行へ変換する。
 *
 * @param key - 行を識別する設定キー。
 * @param label - 行見出し。
 * @param group - APIが返す統計グループ。
 * @param difficulty - 行に対応する難易度。全体行の場合はnull。
 * @returns 表示用の統計行。
 */
const toRegisterScoreStatisticRow = (
  key: RegisterScoreAggregateRowKey,
  label: string,
  group: PlayerDataStatisticsGroup,
  difficulty: PlayerDataStatisticsDifficulty | null = null
): RegisterScoreStatisticRow => ({
  key,
  label,
  difficulty,
  values: {
    AJ: group.record_statistics.aj,
    FC: group.record_statistics.fc,
    'FCH-R': group.record_statistics.fch_rainbow,
    'FCH-P': group.record_statistics.fch_platinum,
    'FCH-G': group.record_statistics.fch,
    CTS: group.record_statistics.catastrophy,
    ABS: group.record_statistics.absolute,
    BRV: group.record_statistics.brave,
    HRD: group.record_statistics.hard,
    CLR: group.record_statistics.clr,
    MAX: group.record_statistics.max,
    'SSS+': group.record_statistics.sss_plus,
    SSS: group.record_statistics.sss,
    'SS+': group.record_statistics.ss_plus,
    SS: group.record_statistics.ss,
    'S+': group.record_statistics.s_plus,
    S: group.record_statistics.s,
  },
})

/**
 * 通常譜面全体、固定5難易度、WORLD'S ENDの統計行を生成する。
 *
 * @param statistics - APIが返す全体および難易度別の統計差分。
 * @returns 全体、BASIC、ADVANCED、EXPERT、MASTER、ULTIMA、WEの表示行。
 */
export const toRegisterScoreStatisticRows = (
  statistics: PlayerDataStatistics
): RegisterScoreStatisticRow[] => [
  toRegisterScoreStatisticRow(
    REGISTER_SCORE_ALL_ROW_KEY,
    REGISTER_SCORE_ALL_ROW_KEY,
    statistics.overall
  ),
  ...REGISTER_SCORE_DIFFICULTIES.map((difficulty) =>
    toRegisterScoreStatisticRow(
      difficulty,
      REGISTER_SCORE_DIFFICULTY_LABELS[difficulty],
      statistics.by_difficulty[difficulty],
      difficulty
    )
  ),
]

/**
 * 通常譜面全体、固定5難易度、WORLD'S ENDのTOTAL HIGH SCORE行を生成する。
 *
 * @param statistics - APIが返す全体および難易度別の統計差分。
 * @returns 全体、BASIC、ADVANCED、EXPERT、MASTER、ULTIMA、WEの表示行。
 */
export const toRegisterScoreTotalHighScoreRows = (
  statistics: PlayerDataStatistics
): RegisterScoreTotalHighScoreRow[] => [
  {
    key: REGISTER_SCORE_ALL_ROW_KEY,
    label: REGISTER_SCORE_ALL_ROW_KEY,
    difficulty: null,
    value: statistics.overall.total_high_score,
  },
  ...REGISTER_SCORE_DIFFICULTIES.map((difficulty) => ({
    key: difficulty,
    label: REGISTER_SCORE_DIFFICULTY_LABELS[difficulty],
    difficulty,
    value: statistics.by_difficulty[difficulty].total_high_score,
  })),
]

/**
 * 更新があるTOTAL HIGH SCORE行だけを有効にした初期表示状態を生成する。
 *
 * @param statistics - APIが返す全体および難易度別の統計差分。
 * @returns TOTAL HIGH SCOREの行ごとの初期表示状態。
 */
export const createDefaultRegisterScoreTotalHighScoreRowVisibility = (
  statistics: PlayerDataStatistics
): RegisterScoreAggregateRowVisibility =>
  Object.fromEntries(
    toRegisterScoreTotalHighScoreRows(statistics).map((row) => [row.key, row.value.delta !== 0])
  ) as RegisterScoreAggregateRowVisibility

/**
 * RECORD STATISTICSの集計値の下に表示する増減を返す。
 * 旧形式で件数を復元できない値は件数を「-」で表示するため、増減も表示しない。
 *
 * @param value - 表示対象の集計値。
 * @returns 件数があり増減が0でない場合は増減。それ以外はnull。
 */
export const getRegisterScoreStatisticDisplayDelta = (
  value: PlayerDataNumberDiff | PlayerDataNullableNumberDiff
): number | null => (value.after === null || value.delta === 0 ? null : value.delta)

/**
 * RECORD STATISTICSの行に表示対象の更新があるか判定する。
 *
 * @param row - 判定対象の統計行。
 * @returns SCORE表・LAMP表のいずれかの列に表示する増減がある場合はtrue。
 */
export const hasRegisterScoreStatisticRowUpdate = (row: RegisterScoreStatisticRow): boolean =>
  [...RECORD_STATISTIC_SCORE_COLUMNS, ...RECORD_STATISTIC_LAMP_COLUMNS].some(
    (column) => getRegisterScoreStatisticDisplayDelta(row.values[column]) !== null
  )

/**
 * 更新がある統計行だけを有効にした初期表示状態を生成する。
 *
 * @param statistics - APIが返す全体および難易度別の統計差分。
 * @returns RECORD STATISTICSの行ごとの初期表示状態。
 */
export const createDefaultRegisterScoreStatisticRowVisibility = (
  statistics: PlayerDataStatistics
): RegisterScoreAggregateRowVisibility => {
  const rows = toRegisterScoreStatisticRows(statistics)

  return Object.fromEntries(
    rows.map((row) => [row.key, hasRegisterScoreStatisticRowUpdate(row)])
  ) as RegisterScoreAggregateRowVisibility
}
