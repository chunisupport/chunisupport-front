import { niceNum } from 'chart.js/helpers'
import type { PlayerMetricHistoryEntryDTO } from '../types/api'
import { toApiErrorLike } from './apiError'
import { formatJstDateTimeMinute, formatJstShortDate } from './jstDateTime'
import { clampNumber } from './rangeInput'

/** 公式指標履歴の並び順 */
export type PlayerMetricHistorySortOrder = 'ascending' | 'descending'

/** 公式指標履歴でグラフ化する値 */
export type PlayerMetricHistoryMetric = 'rating' | 'overpower' | 'overpower_percent'

/** Chart.jsへ渡す公式指標履歴の座標 */
export type PlayerMetricHistoryChartPoint = { x: number; y: number | null }

/** 公式指標履歴グラフの縦軸範囲 */
export type PlayerMetricHistoryAxisRange = {
  min: number
  max: number
}

/** スライダーで固定した範囲の両端。nullの側はデータに合わせて自動で決める */
export type PlayerMetricHistoryRangeLimits = {
  min: number | null
  max: number | null
}

/** スライダーで選べる範囲と刻み */
export type PlayerMetricHistorySliderScale = PlayerMetricHistoryAxisRange & {
  step: number
}

/** 公式指標履歴グラフの縦軸範囲を算出する条件 */
export type PlayerMetricHistoryAxisRangeOptions = {
  /** 縦軸の値域下限。未指定なら下限を設けない */
  floor?: number
  /** 縦軸の値域上限。未指定なら上限を設けない */
  ceiling?: number
  /** データ範囲が狭いときに確保する最小余白 */
  minPadding: number
  /** データ範囲に対して上下へ確保する余白の割合 */
  paddingRatio: number
}

const PLAYER_METRIC_HISTORY_NOT_FOUND_CODE = 'player_metric_history_not_found'
const INVALID_DATE_LABEL = '-'
const PLAYER_METRIC_HISTORY_AXIS_RANGE_DECIMAL_PLACES = 10
/** 縦軸スライダーの全長を分割するおおよその段階数 */
const PLAYER_METRIC_HISTORY_SLIDER_STEP_COUNT = 100
/** 縦軸スライダーの最小の刻み。公式指標の表示桁数（小数第2位）に合わせる */
const PLAYER_METRIC_HISTORY_SLIDER_MIN_STEP = 0.01
const JST_OFFSET_MS = 9 * 60 * 60 * 1000

/** 1日のミリ秒数 */
const PLAYER_METRIC_HISTORY_DAY_MS = 24 * 60 * 60 * 1000

/** 両端とも自動で決める範囲 */
export const PLAYER_METRIC_HISTORY_AUTO_LIMITS: PlayerMetricHistoryRangeLimits = {
  min: null,
  max: null,
}

/**
 * 縦軸範囲の浮動小数点誤差を除去する。
 *
 * @param value - 丸める縦軸値。
 * @returns 固定小数点へ丸めた縦軸値。
 */
const roundPlayerMetricHistoryAxisValue = (value: number): number =>
  Number(value.toFixed(PLAYER_METRIC_HISTORY_AXIS_RANGE_DECIMAL_PLACES))

/**
 * 公式指標履歴を取得日時で並べ替える。
 *
 * @param entries - APIが返した公式指標履歴。
 * @param order - 古い順または新しい順。
 * @returns 元配列を変更せず、指定順へ並べ替えた履歴。不正日時は末尾へ配置する。
 */
export const sortPlayerMetricHistoryEntries = (
  entries: readonly PlayerMetricHistoryEntryDTO[],
  order: PlayerMetricHistorySortOrder
): PlayerMetricHistoryEntryDTO[] =>
  [...entries].sort((left, right) => {
    const leftTimestamp = new Date(left.data_collected_at).getTime()
    const rightTimestamp = new Date(right.data_collected_at).getTime()
    const leftIsInvalid = Number.isNaN(leftTimestamp)
    const rightIsInvalid = Number.isNaN(rightTimestamp)

    if (leftIsInvalid && rightIsInvalid) return 0
    if (leftIsInvalid) return 1
    if (rightIsInvalid) return -1

    return order === 'ascending' ? leftTimestamp - rightTimestamp : rightTimestamp - leftTimestamp
  })

/**
 * 公式指標履歴をChart.js用の古い順の座標へ変換する。
 *
 * @param entries - APIが返した公式指標履歴。
 * @param metric - RATING、OVER POWER、OP%のいずれか。
 * @returns 不正日時を除外し、未記録値を線の切れ目として残した古い順のグラフ座標。
 */
export const buildPlayerMetricHistoryChartPoints = (
  entries: readonly PlayerMetricHistoryEntryDTO[],
  metric: PlayerMetricHistoryMetric
): PlayerMetricHistoryChartPoint[] =>
  sortPlayerMetricHistoryEntries(entries, 'ascending').flatMap((entry) => {
    const timestamp = new Date(entry.data_collected_at).getTime()
    if (Number.isNaN(timestamp)) return []

    const value = entry[metric]
    return [{ x: timestamp, y: value }]
  })

/**
 * 公式指標履歴グラフの縦軸範囲を、値が中央付近に来るよう算出する。
 *
 * @param values - グラフ化する値。nullは無視する。
 * @param options - 指標ごとの下限・上限と余白。
 * @returns 算出した縦軸範囲。有効な値がなければundefined。
 */
export const buildPlayerMetricHistoryAxisRange = (
  values: readonly (number | null)[],
  options: PlayerMetricHistoryAxisRangeOptions
): PlayerMetricHistoryAxisRange | undefined => {
  const numbers = values.filter(
    (value): value is number => value !== null && Number.isFinite(value)
  )
  if (numbers.length === 0) {
    return undefined
  }

  const dataMin = Math.min(...numbers)
  const dataMax = Math.max(...numbers)
  const padding = Math.max((dataMax - dataMin) * options.paddingRatio, options.minPadding)
  let min = dataMin - padding
  let max = dataMax + padding

  if (options.floor !== undefined) {
    min = Math.max(min, options.floor)
  }
  if (options.ceiling !== undefined) {
    max = Math.min(max, options.ceiling)
  }

  if (max > min) {
    return {
      min: roundPlayerMetricHistoryAxisValue(min),
      max: roundPlayerMetricHistoryAxisValue(max),
    }
  }

  if (options.floor !== undefined && options.ceiling !== undefined) {
    return { min: options.floor, max: options.ceiling }
  }

  return {
    min: roundPlayerMetricHistoryAxisValue(dataMin - options.minPadding),
    max: roundPlayerMetricHistoryAxisValue(dataMax + options.minPadding),
  }
}

/**
 * 範囲を刻みの倍数へ外側に広げる。
 *
 * @param range - 広げる範囲。
 * @param step - 刻み。
 * @returns 元の範囲を含み、両端が刻みの倍数になる範囲。
 */
export const expandPlayerMetricHistoryRangeToStep = (
  range: PlayerMetricHistoryAxisRange,
  step: number
): PlayerMetricHistoryAxisRange => ({
  min: roundPlayerMetricHistoryAxisValue(
    Math.floor(roundPlayerMetricHistoryAxisValue(range.min / step)) * step
  ),
  max: roundPlayerMetricHistoryAxisValue(
    Math.ceil(roundPlayerMetricHistoryAxisValue(range.max / step)) * step
  ),
})

/**
 * 全期間の縦軸範囲から、縦軸スライダーで選べる範囲と刻みを決める。
 *
 * @param range - 全期間のデータから算出した縦軸範囲。
 * @returns 全期間の範囲を含む、きりのよい刻みのスライダー範囲。
 */
export const buildPlayerMetricHistorySliderScale = (
  range: PlayerMetricHistoryAxisRange
): PlayerMetricHistorySliderScale => {
  const step = Math.max(
    niceNum((range.max - range.min) / PLAYER_METRIC_HISTORY_SLIDER_STEP_COUNT),
    PLAYER_METRIC_HISTORY_SLIDER_MIN_STEP
  )
  return { ...expandPlayerMetricHistoryRangeToStep(range, step), step }
}

/**
 * 固定した端と自動の端を組み合わせて、表示する範囲を決める。
 *
 * @param autoRange - データから自動で決めた範囲。
 * @param limits - スライダーで固定した両端。
 * @param scale - スライダーで選べる範囲と刻み。固定値はこの範囲内に収める。
 * @returns 表示する範囲。固定した端が自動の端を越える場合、自動の端はスライダーの端まで広げる。
 */
export const resolvePlayerMetricHistoryRange = (
  autoRange: PlayerMetricHistoryAxisRange,
  limits: PlayerMetricHistoryRangeLimits,
  scale: PlayerMetricHistorySliderScale
): PlayerMetricHistoryAxisRange => {
  const min =
    limits.min === null ? autoRange.min : clampNumber(limits.min, scale.min, scale.max - scale.step)
  const max =
    limits.max === null ? autoRange.max : clampNumber(limits.max, scale.min + scale.step, scale.max)

  if (min < max) return { min, max }
  return limits.max === null ? { min, max: scale.max } : { min: scale.min, max }
}

/**
 * スライダーの操作で動いた端だけを固定する。
 *
 * @param limits - 操作前に固定していた両端。
 * @param current - 操作前のスライダーの両端。
 * @param next - 操作後のスライダーの両端。
 * @returns 動いた端を固定した範囲。動いていない端は操作前のまま残す。
 */
export const updatePlayerMetricHistoryRangeLimits = (
  limits: PlayerMetricHistoryRangeLimits,
  current: PlayerMetricHistoryAxisRange,
  next: PlayerMetricHistoryAxisRange
): PlayerMetricHistoryRangeLimits => ({
  min: next.min === current.min ? limits.min : roundPlayerMetricHistoryAxisValue(next.min),
  max: next.max === current.max ? limits.max : roundPlayerMetricHistoryAxisValue(next.max),
})

/**
 * 保存されていた縦軸の固定値を検証する。
 *
 * @param value - JSONとして読み取った値。
 * @returns 検証済みの固定値。数値でない端は自動とし、上下が逆の場合は両端とも自動にする。
 */
export const normalizePlayerMetricHistoryRangeLimits = (
  value: unknown
): PlayerMetricHistoryRangeLimits => {
  if (typeof value !== 'object' || value === null) return PLAYER_METRIC_HISTORY_AUTO_LIMITS

  const { min, max } = value as Record<string, unknown>
  const limits = {
    min: typeof min === 'number' && Number.isFinite(min) ? min : null,
    max: typeof max === 'number' && Number.isFinite(max) ? max : null,
  }
  return limits.min !== null && limits.max !== null && limits.min >= limits.max
    ? PLAYER_METRIC_HISTORY_AUTO_LIMITS
    : limits
}

/**
 * 公式指標履歴の最初と最後の日を、日本時間の通算日で求める。
 *
 * @param entries - APIが返した公式指標履歴。
 * @returns 最初と最後の通算日。有効な日時がなければundefined。
 */
export const buildPlayerMetricHistoryDayRange = (
  entries: readonly PlayerMetricHistoryEntryDTO[]
): PlayerMetricHistoryAxisRange | undefined => {
  const days = entries
    .map((entry) => new Date(entry.data_collected_at).getTime())
    .filter((timestamp) => !Number.isNaN(timestamp))
    .map((timestamp) => Math.floor((timestamp + JST_OFFSET_MS) / PLAYER_METRIC_HISTORY_DAY_MS))
  return days.length === 0 ? undefined : { min: Math.min(...days), max: Math.max(...days) }
}

/**
 * 日本時間の通算日を、その日の0時の時刻へ変換する。
 *
 * @param day - 日本時間の通算日。
 * @returns UNIXエポックからの経過ミリ秒。
 */
export const toPlayerMetricHistoryDayStart = (day: number): number =>
  day * PLAYER_METRIC_HISTORY_DAY_MS - JST_OFFSET_MS

/**
 * 日本時間の通算日の範囲を、開始日の0時から終了日の終わりまでの時刻へ変換する。
 *
 * @param days - 開始日と終了日。
 * @returns UNIXエポックからの経過ミリ秒で表した範囲。
 */
export const toPlayerMetricHistoryTimestampRange = (
  days: PlayerMetricHistoryAxisRange
): PlayerMetricHistoryAxisRange => ({
  min: toPlayerMetricHistoryDayStart(days.min),
  max: toPlayerMetricHistoryDayStart(days.max + 1) - 1,
})

/**
 * 横軸の目盛りを、開始日から等間隔の日の0時に作る。
 *
 * @param days - 開始日と終了日。
 * @param maxCount - 目盛りの最大数。
 * @returns UNIXエポックからの経過ミリ秒で表した目盛り。同じ日は重複しない。
 */
export const buildPlayerMetricHistoryDayTicks = (
  days: PlayerMetricHistoryAxisRange,
  maxCount: number
): number[] => {
  const dayCount = days.max - days.min + 1
  const step = Math.ceil(dayCount / maxCount)
  return Array.from({ length: Math.ceil(dayCount / step) }, (_, index) =>
    toPlayerMetricHistoryDayStart(days.min + index * step)
  )
}

/**
 * 指定した公式指標に記録済みの値が1件以上あるか判定する。
 *
 * @param entries - APIが返した公式指標履歴。
 * @param metric - 判定対象の公式指標。
 * @returns nullでない値が1件以上あればtrue。
 */
export const hasPlayerMetricHistoryValues = (
  entries: readonly PlayerMetricHistoryEntryDTO[],
  metric: PlayerMetricHistoryMetric
): boolean => entries.some((entry) => entry[metric] !== null)

/**
 * 公式指標履歴の取得日時を日本時間の日時表示へ整形する。
 *
 * @param value - ISO 8601形式の取得日時。
 * @returns yyyy/MM/dd HH:mm形式の日時。不正値の場合はハイフン。
 */
export const formatPlayerMetricHistoryDateTime = (value: string): string =>
  formatJstDateTimeMinute(value) ?? INVALID_DATE_LABEL

/**
 * 公式指標履歴グラフの横軸日時を日本時間の日付表示へ整形する。
 *
 * @param value - UNIXエポックからの経過ミリ秒。
 * @returns yy/MM/dd形式の日付。不正値の場合はハイフン。
 */
export const formatPlayerMetricHistoryAxisTimestamp = (value: number): string =>
  formatJstShortDate(value) ?? INVALID_DATE_LABEL

/**
 * 公式指標履歴グラフのツールチップ日時を日本時間で整形する。
 *
 * @param value - UNIXエポックからの経過ミリ秒。
 * @returns yyyy/MM/dd HH:mm形式の日時。不正値の場合はハイフン。
 */
export const formatPlayerMetricHistoryTooltipTimestamp = (value: number): string =>
  formatJstDateTimeMinute(value) ?? INVALID_DATE_LABEL

/**
 * APIエラーが公式指標履歴なしを表すか判定する。
 *
 * @param error - 判定対象のエラー。
 * @returns player_metric_history_not_foundの場合はtrue。
 */
export const isPlayerMetricHistoryNotFoundError = (error: unknown): boolean =>
  toApiErrorLike(error)?.code === PLAYER_METRIC_HISTORY_NOT_FOUND_CODE
