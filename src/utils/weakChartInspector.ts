import {
  SCORE_MIN,
  SCORE_THEORETICAL_MAX,
  THEORETICAL_OVER_POWER_TARGET_FILTER,
} from '../constants/chart'
import type { PlayerDataDifficulty, PlayerRecordDTO } from '../types/api'
import { truncateChartConst } from './chartConstFormat'
import { comparePlayerDataDifficulty } from './difficultyUtils'
import { quantile } from './quantile'
import { compareSongsByReading } from './songTitleSorting'
import { isTheoreticalOverPowerTargetDifficulty } from './theoreticalOverPowerTarget'

/** 苦手譜面インスペクターで理論値OVER POWER対象を表す選択値 */
export const WEAK_CHART_OP_TARGET_FILTER = THEORETICAL_OVER_POWER_TARGET_FILTER

/** 苦手譜面インスペクターで選択できる通常難易度または理論値OVER POWER対象 */
export type WeakChartAggregationDifficulty =
  | PlayerDataDifficulty
  | typeof WEAK_CHART_OP_TARGET_FILTER

/** Tukey法の下側フェンスに掛けるIQR係数。苦手側はfar out相当で絞る。 */
export const WEAK_CHART_LOWER_FENCE_MULTIPLIER = 2

/** Tukey法の上側フェンスに掛けるIQR係数。得意側は上限頭打ちに配慮して緩める。 */
export const WEAK_CHART_UPPER_FENCE_MULTIPLIER = 0.6

/** 苦手譜面インスペクターの集計対象範囲 */
export type WeakChartAggregationRange = {
  /** 集計対象とするスコアの最小値 */
  scoreMin: number
  /** 集計対象とするスコアの最大値 */
  scoreMax: number
  /** 集計対象とする譜面定数の最小値 */
  constMin: number
  /** 集計対象とする譜面定数の最大値 */
  constMax: number
}

/** 外れ値と判定された譜面レコード */
export type WeakChartOutlier = {
  record: PlayerRecordDTO
  direction: 'LOW' | 'HIGH'
  distance: number
}

/** 外れ値表で利用できるソートキー */
export type WeakChartSortKey = 'title' | 'difficulty' | 'const' | 'score'

/** 苦手譜面分析の算出結果 */
export type WeakChartInspection = {
  outliers: WeakChartOutlier[]
}

/**
 * レコードが苦手譜面インスペクターの分析条件を満たすか判定する。
 *
 * @param record - 判定対象の通常譜面レコード。
 * @returns 分析対象の場合はtrue。
 */
export const isWeakChartInspectionTarget = (record: PlayerRecordDTO): boolean =>
  record.is_played && record.score <= SCORE_THEORETICAL_MAX

/**
 * レコードを選択難易度と集計範囲で絞り込む。
 *
 * @param records - 絞り込み前の通常譜面レコード。
 * @param targetDifficultyBySongId - 曲IDごとの理論値OVER POWER対象難易度。
 * @param difficulties - 通常難易度または理論値OVER POWER対象の選択値。
 * @param range - スコアと譜面定数の集計対象範囲。
 * @returns 苦手譜面分析の集計対象となるプレイ済みレコード。
 */
export const filterWeakChartAggregationRecords = (
  records: readonly PlayerRecordDTO[],
  targetDifficultyBySongId: ReadonlyMap<string, PlayerDataDifficulty>,
  difficulties: readonly WeakChartAggregationDifficulty[],
  range: WeakChartAggregationRange
): PlayerRecordDTO[] => {
  const opTargetOnly = difficulties.includes(WEAK_CHART_OP_TARGET_FILTER)

  return records.filter((record) => {
    if (!isWeakChartInspectionTarget(record)) return false

    const difficultyMatched = opTargetOnly
      ? isTheoreticalOverPowerTargetDifficulty(
          targetDifficultyBySongId.get(record.id),
          record.difficulty
        )
      : difficulties.includes(record.difficulty)

    return (
      difficultyMatched &&
      record.score >= range.scoreMin &&
      record.score <= range.scoreMax &&
      record.const >= range.constMin &&
      record.const <= range.constMax
    )
  })
}

/**
 * プレイ済みレコードを譜面定数ごとに集計し、Tukey法で外れ値を抽出する。
 *
 * 下側フェンスは `Q1 - 2 * IQR`、上側フェンスは `Q3 + 0.6 * IQR` の非対称とし、
 * スコア上限の頭打ちで得意側が出にくく苦手側が出やすい偏りを補正する。
 *
 * @param records - 通常譜面のユーザーレコード。
 * @returns 外れ値一覧。
 */
export const inspectWeakCharts = (records: PlayerRecordDTO[]): WeakChartInspection => {
  const playedRecords = records.filter(isWeakChartInspectionTarget)
  const groupedRecords = new Map<number, PlayerRecordDTO[]>()

  for (const record of playedRecords) {
    const chartConst = truncateChartConst(record.const)
    const group = groupedRecords.get(chartConst) ?? []
    group.push(record)
    groupedRecords.set(chartConst, group)
  }

  const outliers: WeakChartOutlier[] = []

  for (const group of groupedRecords.values()) {
    const scores = group.map((record) => record.score).sort((left, right) => left - right)
    const firstQuartile = quantile(scores, 0.25)
    const thirdQuartile = quantile(scores, 0.75)
    const interquartileRange = thirdQuartile - firstQuartile
    const lowerFence = firstQuartile - interquartileRange * WEAK_CHART_LOWER_FENCE_MULTIPLIER
    const upperFence = thirdQuartile + interquartileRange * WEAK_CHART_UPPER_FENCE_MULTIPLIER

    for (const record of group) {
      if (record.score < lowerFence) {
        outliers.push({ record, direction: 'LOW', distance: lowerFence - record.score })
      } else if (record.score > upperFence) {
        outliers.push({ record, direction: 'HIGH', distance: record.score - upperFence })
      }
    }
  }

  outliers.sort(
    (left, right) =>
      right.distance - left.distance ||
      left.record.const - right.record.const ||
      compareSongsByReading(left.record, right.record)
  )

  return { outliers }
}

/**
 * 外れ値表を指定列でソートする。
 *
 * @param outliers - 外れ値の一覧。
 * @param sortKey - ソート対象列。
 * @param sortDirection - ソート方向。
 * @returns ソート済みの新しい外れ値配列。ソート未指定時は元の配列。
 */
export const sortWeakChartOutliers = (
  outliers: WeakChartOutlier[],
  sortKey: WeakChartSortKey | null,
  sortDirection: 'asc' | 'desc' | null
): WeakChartOutlier[] => {
  if (!sortKey || !sortDirection) return outliers

  const direction = sortDirection === 'asc' ? 1 : -1

  return outliers
    .map((outlier, index) => ({ outlier, index }))
    .sort((left, right) => {
      const leftRecord = left.outlier.record
      const rightRecord = right.outlier.record
      let comparison = 0

      switch (sortKey) {
        case 'title':
          comparison = compareSongsByReading(leftRecord, rightRecord)
          break
        case 'difficulty':
          comparison = comparePlayerDataDifficulty(leftRecord.difficulty, rightRecord.difficulty)
          break
        case 'const':
          comparison = leftRecord.const - rightRecord.const
          break
        case 'score':
          comparison = leftRecord.score - rightRecord.score
          break
      }

      return comparison === 0 ? left.index - right.index : comparison * direction
    })
    .map(({ outlier }) => outlier)
}

/** 旧苦手譜面インスペクターのスコア範囲入力の検証エラー種別 */
export type WeakChartScoreRangeError = 'invalid' | 'reversed'

/** 旧苦手譜面インスペクターのスコア範囲入力の検証結果 */
export type WeakChartScoreRangeValidation =
  | { valid: true; min: number; max: number; error: null }
  | { valid: false; min: null; max: null; error: WeakChartScoreRangeError }

/**
 * 旧苦手譜面インスペクターのスコア入力文字列を検証して整数へ変換する。
 *
 * 空文字・空白のみは 0 として扱わず null を返す。
 *
 * @param value - スコア入力欄の文字列。
 * @returns 0 ～ 1,010,000 の整数。空欄や範囲外・小数・非数値の場合は null。
 */
export const parseWeakChartScoreInput = (value: string): number | null => {
  const trimmed = value.trim()
  if (trimmed === '') return null

  const parsed = Number(trimmed)
  if (!Number.isInteger(parsed) || parsed < SCORE_MIN || parsed > SCORE_THEORETICAL_MAX) {
    return null
  }
  return parsed
}

/**
 * 旧苦手譜面インスペクターのスコア最小値・最大値の入力を検証する。
 *
 * @param minInput - スコア最小値の入力文字列。
 * @param maxInput - スコア最大値の入力文字列。
 * @returns 有効なら数値化した範囲、空欄・不正値・範囲逆転ならエラー種別。
 */
export const validateWeakChartScoreRange = (
  minInput: string,
  maxInput: string
): WeakChartScoreRangeValidation => {
  const min = parseWeakChartScoreInput(minInput)
  const max = parseWeakChartScoreInput(maxInput)
  if (min === null || max === null) {
    return { valid: false, min: null, max: null, error: 'invalid' }
  }
  if (min > max) {
    return { valid: false, min: null, max: null, error: 'reversed' }
  }
  return { valid: true, min, max, error: null }
}
