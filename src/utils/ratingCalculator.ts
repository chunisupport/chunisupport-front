import { CHART_CONST_MAX, CHART_CONST_MIN, SINGLE_RATING_MAX } from '../constants/chart'
import { RATING_SLOT_COUNT } from '../constants/rating'
import type { UserRatingDTO } from '../types/api'
import { getScoreRank, type ScoreRank } from './scoreRank'
import {
  calculateSingleRatingHundredths,
  fromRatingHundredths,
  MAX_RATING_SCORE,
  MIN_RATING_SCORE,
  toRatingHundredths,
} from './singleRating'

const CHART_CONST_SCALE = 10
const RATING_SCALE = 100
const PLAYER_RATING_SCALE = 10_000
const TOTAL_RATING_SLOT_COUNT = RATING_SLOT_COUNT.best + RATING_SLOT_COUNT.new
const DEFAULT_TABLE_STEP_RANGE = 5

/** 単曲レートから必要最小スコアを逆算した結果。 */
export type MinScoreForSingleRatingResult =
  | {
      status: 'reachable'
      /** 目標単曲レートを達成する最小スコア。 */
      minScore: number
      /** 最小スコア時に実際に得られる単曲レート。 */
      achievedRating: number
    }
  | {
      status: 'unreachable'
      /** 指定譜面定数での理論値単曲レート。 */
      maxRating: number
    }

/** 譜面定数ごとの必要スコア早見表の1行。 */
export type RequiredScoreByConstantRow = {
  /** 譜面定数。 */
  chartConstant: number
  /** 基準の譜面定数と一致する行か。 */
  isBase: boolean
  /** 目標単曲レートを達成する最小スコア。到達不能なら null。 */
  minScore: number | null
  /** 最小スコアに対応するスコアランク。到達不能なら null。 */
  scoreRank: ScoreRank | null
}

/** 1つのレーティング枠に対する単曲レート挿入プレビュー。 */
export type FrameSlotInsertionPreview = {
  /** 枠に入るか。 */
  entersFrame: boolean
  /** 枠に入った場合の1始まりの順位。枠外なら null。 */
  rank: number | null
  /** 現在の枠下限（空き枠がある場合は 0）。 */
  currentFloor: number
  /** 現在の枠下限との差（target - currentFloor）。 */
  floorDiff: number
  /** 挿入後の総合レーティング変化量（小数点以下4桁切り捨て同士の差）。 */
  overallRatingDelta: number
}

/** ベスト枠・新曲枠の双方に対する枠入りプレビュー。 */
export type FrameInsertionPreview = {
  /** 現在の総合レーティング。 */
  currentOverallRating: number
  /** ベスト枠への挿入プレビュー。 */
  best: FrameSlotInsertionPreview
  /** 新曲枠への挿入プレビュー。 */
  new: FrameSlotInsertionPreview
}

/** 目標総合レートに対するベスト枠・新曲枠の達成プラン。 */
export type TargetRatingPlan = {
  /** 現在の総合レーティング。 */
  currentOverallRating: number
  /** 目標総合レーティングとの差。 */
  overallDelta: number
  /** 目標達成に必要なベスト枠平均。 */
  requiredBestAverage: number
  /** ベスト枠平均の必要増加量。 */
  bestAverageDelta: number
  /** ベスト枠合計の必要増加量（30曲合計）。 */
  bestTotalDelta: number
  /** 目標達成に必要な新曲枠平均。 */
  requiredNewAverage: number
  /** 新曲枠平均の必要増加量。 */
  newAverageDelta: number
  /** 新曲枠合計の必要増加量（20曲合計）。 */
  newTotalDelta: number
  /** 算出された必要平均が理論上限内に収まるか。 */
  isReachable: boolean
}

/**
 * 0.01単位の合計値と枠数から、小数点以下4桁切り捨てのレーティングを整数演算で算出する。
 *
 * @param sumHundredths - 0.01を1とした単曲レート合計。
 * @param slotCount - 除算する規定枠数。
 * @returns 小数点以下4桁で切り捨てたレーティング値。
 */
const divideHundredthsToPlayerRating = (sumHundredths: number, slotCount: number): number =>
  Math.floor((sumHundredths * RATING_SCALE) / slotCount) / PLAYER_RATING_SCALE

/**
 * 1枠分の単曲レート一覧（0.01単位整数）を降順で規定枠数に揃えて合計を返す。
 *
 * @param ratings - 枠内の単曲レート一覧。
 * @param slotCount - 規定枠数。
 * @returns 上位規定枠数分の0.01単位整数合計と降順配列。
 */
const normalizeFrameHundredths = (
  ratings: readonly number[],
  slotCount: number
): { values: number[]; sum: number } => {
  const values = ratings
    .map((rating) => toRatingHundredths(rating))
    .sort((a, b) => b - a)
    .slice(0, slotCount)
  const sum = values.reduce((acc, value) => acc + value, 0)
  return { values, sum }
}

/**
 * スコアと譜面定数から単曲レーティングを算出する。
 *
 * @param score - スコア（0〜1,010,000）。
 * @param chartConstant - 譜面定数。
 * @returns 小数点以下2桁で切り捨てた単曲レーティング。
 */
export const calculateSingleRatingFromScore = (score: number, chartConstant: number): number =>
  fromRatingHundredths(calculateSingleRatingHundredths(score, chartConstant))

/**
 * 指定した譜面定数で目標単曲レーティングを達成する最小スコアを二分探索で逆算する。
 *
 * @param targetRating - 目標単曲レーティング。
 * @param chartConstant - 譜面定数。
 * @returns 到達可能な場合は最小スコアと達成単曲レート、到達不能な場合は理論値単曲レート。
 */
export const calculateMinScoreForSingleRating = (
  targetRating: number,
  chartConstant: number
): MinScoreForSingleRatingResult => {
  const targetHundredths = toRatingHundredths(targetRating)
  const maxHundredths = calculateSingleRatingHundredths(MAX_RATING_SCORE, chartConstant)

  if (targetHundredths > maxHundredths) {
    return {
      status: 'unreachable',
      maxRating: fromRatingHundredths(maxHundredths),
    }
  }

  if (targetHundredths <= 0) {
    return {
      status: 'reachable',
      minScore: MIN_RATING_SCORE,
      achievedRating: fromRatingHundredths(
        calculateSingleRatingHundredths(MIN_RATING_SCORE, chartConstant)
      ),
    }
  }

  let low = MIN_RATING_SCORE
  let high = MAX_RATING_SCORE

  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    if (calculateSingleRatingHundredths(mid, chartConstant) >= targetHundredths) {
      high = mid
    } else {
      low = mid + 1
    }
  }

  return {
    status: 'reachable',
    minScore: low,
    achievedRating: fromRatingHundredths(calculateSingleRatingHundredths(low, chartConstant)),
  }
}

/**
 * 基準の譜面定数の前後について、目標単曲レーティングを達成するための必要スコア早見表を生成する。
 *
 * @param targetRating - 目標単曲レーティング。
 * @param baseChartConstant - 基準となる譜面定数。
 * @param stepRange - 基準定数の前後何段階（0.1刻み）を含めるか。既定は5（±0.5）。
 * @returns 譜面定数昇順の必要スコア一覧。
 */
export const buildRequiredScoresByConstant = (
  targetRating: number,
  baseChartConstant: number,
  stepRange = DEFAULT_TABLE_STEP_RANGE
): RequiredScoreByConstantRow[] => {
  const baseTenths = Math.round(baseChartConstant * CHART_CONST_SCALE)
  const minTenths = Math.max(
    Math.round(CHART_CONST_MIN * CHART_CONST_SCALE),
    baseTenths - stepRange
  )
  const maxTenths = Math.min(
    Math.round(CHART_CONST_MAX * CHART_CONST_SCALE),
    baseTenths + stepRange
  )

  const rows: RequiredScoreByConstantRow[] = []

  for (let tenths = minTenths; tenths <= maxTenths; tenths += 1) {
    const chartConstant = tenths / CHART_CONST_SCALE
    const result = calculateMinScoreForSingleRating(targetRating, chartConstant)

    rows.push({
      chartConstant,
      isBase: tenths === baseTenths,
      minScore: result.status === 'reachable' ? result.minScore : null,
      scoreRank: result.status === 'reachable' ? getScoreRank(result.minScore) : null,
    })
  }

  return rows
}

/**
 * 単曲レーティングを現在のベスト枠または新曲枠へ1曲追加したときの順位と上昇量を試算する。
 *
 * @param singleRating - 試算する単曲レーティング。
 * @param userRating - 現在のユーザーレーティングデータ。
 * @returns ベスト枠・新曲枠それぞれに対する挿入プレビュー。
 */
export const calculateFrameInsertionPreview = (
  singleRating: number,
  userRating: Pick<UserRatingDTO, 'best' | 'new'>
): FrameInsertionPreview => {
  const targetHundredths = toRatingHundredths(singleRating)
  const bestFrame = normalizeFrameHundredths(
    userRating.best.map((record) => record.rating),
    RATING_SLOT_COUNT.best
  )
  const newFrame = normalizeFrameHundredths(
    userRating.new.map((record) => record.rating),
    RATING_SLOT_COUNT.new
  )

  const currentOverallRating = divideHundredthsToPlayerRating(
    bestFrame.sum + newFrame.sum,
    TOTAL_RATING_SLOT_COUNT
  )

  const buildSlotPreview = (
    frame: { values: number[]; sum: number },
    otherSum: number,
    slotCount: number
  ): FrameSlotInsertionPreview => {
    const isFull = frame.values.length >= slotCount
    const currentFloorHundredths = isFull ? (frame.values[slotCount - 1] ?? 0) : 0
    const currentFloor = fromRatingHundredths(currentFloorHundredths)
    const floorDiff = fromRatingHundredths(targetHundredths - currentFloorHundredths)

    const entersFrame = !isFull || targetHundredths > currentFloorHundredths
    if (!entersFrame) {
      return {
        entersFrame: false,
        rank: null,
        currentFloor,
        floorDiff,
        overallRatingDelta: 0,
      }
    }

    const nextValues = [...frame.values, targetHundredths].sort((a, b) => b - a).slice(0, slotCount)
    const nextSum = nextValues.reduce((acc, value) => acc + value, 0)
    const rankIndex = nextValues.indexOf(targetHundredths)
    const nextOverallRating = divideHundredthsToPlayerRating(
      nextSum + otherSum,
      TOTAL_RATING_SLOT_COUNT
    )
    const overallRatingDelta =
      Math.round((nextOverallRating - currentOverallRating) * PLAYER_RATING_SCALE) /
      PLAYER_RATING_SCALE

    return {
      entersFrame: true,
      rank: rankIndex >= 0 ? rankIndex + 1 : null,
      currentFloor,
      floorDiff,
      overallRatingDelta: Math.max(overallRatingDelta, 0),
    }
  }

  return {
    currentOverallRating,
    best: buildSlotPreview(bestFrame, newFrame.sum, RATING_SLOT_COUNT.best),
    new: buildSlotPreview(newFrame, bestFrame.sum, RATING_SLOT_COUNT.new),
  }
}

/**
 * ベスト枠平均（30曲）と新曲枠平均（20曲）から総合レーティングを算出する。
 *
 * @param bestAverage - ベスト枠平均レーティング。
 * @param newAverage - 新曲枠平均レーティング。
 * @returns 総合レーティング。
 */
export const calculateOverallFromFrames = (bestAverage: number, newAverage: number): number =>
  (bestAverage * RATING_SLOT_COUNT.best + newAverage * RATING_SLOT_COUNT.new) /
  TOTAL_RATING_SLOT_COUNT

/**
 * 総合レーティングと新曲枠平均から、必要なベスト枠平均を逆算する。
 *
 * @param overallRating - 総合レーティング。
 * @param newAverage - 新曲枠平均レーティング。
 * @returns 必要なベスト枠平均レーティング。
 */
export const calculateBestAverageFromOverall = (
  overallRating: number,
  newAverage: number
): number =>
  (overallRating * TOTAL_RATING_SLOT_COUNT - newAverage * RATING_SLOT_COUNT.new) /
  RATING_SLOT_COUNT.best

/**
 * 総合レーティングとベスト枠平均から、必要な新曲枠平均を逆算する。
 *
 * @param overallRating - 総合レーティング。
 * @param bestAverage - ベスト枠平均レーティング。
 * @returns 必要な新曲枠平均レーティング。
 */
export const calculateNewAverageFromOverall = (
  overallRating: number,
  bestAverage: number
): number =>
  (overallRating * TOTAL_RATING_SLOT_COUNT - bestAverage * RATING_SLOT_COUNT.best) /
  RATING_SLOT_COUNT.new

/** 枠平均計算で相互に算出し合う3項目。 */
export type FrameRatingField = 'overall' | 'best' | 'new'

/**
 * 総合レート・ベスト枠平均・新曲枠平均のうち、残り2項目から算出対象1項目を求める。
 *
 * @param solvedField - 算出対象の項目。
 * @param values - 各項目の数値。未入力の項目は undefined。
 * @param maxRating - 算出結果として受け入れるレーティングの上限。
 * @returns 小数点以下4桁に丸めた算出値。算出に必要な入力が欠けている場合、または結果が0未満・上限超過の場合は null。
 */
export const solveFrameRatingField = (
  solvedField: FrameRatingField,
  values: { overall: number | undefined; best: number | undefined; new: number | undefined },
  maxRating: number
): number | null => {
  const { overall, best, new: newAverage } = values
  let solved: number
  if (solvedField === 'overall') {
    if (best === undefined || newAverage === undefined) return null
    solved = calculateOverallFromFrames(best, newAverage)
  } else if (solvedField === 'best') {
    if (overall === undefined || newAverage === undefined) return null
    solved = calculateBestAverageFromOverall(overall, newAverage)
  } else {
    if (overall === undefined || best === undefined) return null
    solved = calculateNewAverageFromOverall(overall, best)
  }
  // 浮動小数点誤差で上限・下限ちょうどの値を弾かないよう、表示桁数へ丸めてから判定する。
  // 丸めで生じる -0 は `|| 0` で 0 に正規化する。
  const rounded = Math.round(solved * PLAYER_RATING_SCALE) / PLAYER_RATING_SCALE || 0
  return rounded >= 0 && rounded <= maxRating ? rounded : null
}

/**
 * 目標総合レーティングに対するベスト枠・新曲枠の配分達成プランを算出する。
 *
 * @param params - 現在の各枠平均、目標総合レーティング、ベスト枠の担当比率（0〜100）。
 * @returns 各枠の必要平均・増加量と到達可否。
 */
export const calculateTargetRatingPlan = (params: {
  currentBestAverage: number
  currentNewAverage: number
  targetOverallRating: number
  bestWeightPercent: number
}): TargetRatingPlan => {
  const currentOverallRating = calculateOverallFromFrames(
    params.currentBestAverage,
    params.currentNewAverage
  )
  const overallDelta = params.targetOverallRating - currentOverallRating
  const totalNeededSum = overallDelta * TOTAL_RATING_SLOT_COUNT
  const clampedWeight = Math.max(0, Math.min(100, params.bestWeightPercent))
  const bestTotalDelta = totalNeededSum * (clampedWeight / 100)
  const newTotalDelta = totalNeededSum - bestTotalDelta
  const bestAverageDelta = bestTotalDelta / RATING_SLOT_COUNT.best
  const newAverageDelta = newTotalDelta / RATING_SLOT_COUNT.new
  const requiredBestAverage = params.currentBestAverage + bestAverageDelta
  const requiredNewAverage = params.currentNewAverage + newAverageDelta

  const isReachable =
    requiredBestAverage >= 0 &&
    requiredBestAverage <= SINGLE_RATING_MAX &&
    requiredNewAverage >= 0 &&
    requiredNewAverage <= SINGLE_RATING_MAX

  return {
    currentOverallRating,
    overallDelta,
    requiredBestAverage,
    bestAverageDelta,
    bestTotalDelta,
    requiredNewAverage,
    newAverageDelta,
    newTotalDelta,
    isReachable,
  }
}
