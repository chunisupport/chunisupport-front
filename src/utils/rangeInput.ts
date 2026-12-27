import {
  CHART_CONST_MAX,
  CHART_CONST_MIN,
  SCORE_MIN,
  WORLDSEND_LEVEL_STAR_MAX,
  WORLDSEND_LEVEL_STAR_MIN,
} from '../constants/chart'
import type { NumericRangeFilter } from '../types/record'
import { formatChartConst } from './chartConstFormat'
import { clampNumericInput } from './numberInput'
import { MAX_SCORE } from './scoreRank'

const DECIMAL_BASE = 10
const DECIMAL_RANGE_INPUT_PATTERN = /^\d*(?:\.\d*)?$/
const INTEGER_RANGE_INPUT_PATTERN = /^\d*$/
const SIGNED_INTEGER_INPUT_PATTERN = /^-?\d*$/
/** IME で入力されやすい、NFKC では半角にならないマイナス相当の文字 */
const IME_MINUS_PATTERN = /[−ー‐–]/g
const HUNDREDTHS_INPUT_PATTERN = /^\d*(?:\.\d{0,2})?$/
const HUNDREDTHS_DECIMAL_PLACES = 2

export type OptionalRangeInputOptions = {
  /** 許可する最小値 */
  min: number
  /** 許可する最大値 */
  max: number
  /** 整数のみ許可するか */
  integer?: boolean
  /** 正規化後に揃える小数点以下桁数 */
  decimalPlaces?: number
}

/** IME で入力されやすい小数点（句点） */
const IME_DECIMAL_POINT_PATTERN = /。/g

/**
 * 数値入力の全角文字を半角へ揃える。
 * NFKC で変換できない IME 由来の句点「。」は小数点へ揃える。
 *
 * @param value - 入力欄から受け取った文字列。
 * @returns 半角へ揃えた文字列。
 */
const toHalfWidthNumberInput = (value: string): string =>
  value.normalize('NFKC').replace(IME_DECIMAL_POINT_PATTERN, '.')

/**
 * 数値を入力欄用の文字列へ変換する。
 *
 * @param value - 入力欄へ表示する数値。未指定の場合は空文字へ変換する。
 * @returns 入力欄へ渡す文字列。
 */
export const toInputValue = (value?: number | null): string =>
  value === undefined || value === null ? '' : String(value)

/**
 * 数値を許可範囲内へ丸め込む。
 *
 * @param value - 正規化する数値。
 * @param min - 許可する最小値。
 * @param max - 許可する最大値。
 * @returns 許可範囲内に収まる数値。
 */
export const clampNumber = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(value, max))

/**
 * 範囲入力欄へ入力できる文字だけを残す。
 *
 * @param value - 入力欄から受け取った文字列。
 * @param allowedInput - 許可する1文字を表す正規表現。
 * @returns 許可文字だけで構成された入力値。
 */
export const sanitizeRangeInput = (value: string, allowedInput: RegExp): string =>
  Array.from(value)
    .filter((char) => {
      allowedInput.lastIndex = 0
      return allowedInput.test(char)
    })
    .join('')

/**
 * 非負整数の入力途中文字列だけを受け入れる。
 * 全角数字は半角へ変換して受け入れる。
 *
 * @param value - 入力欄から受け取った文字列。
 * @returns 半角へ揃えた入力値。数字以外を含む場合は null。
 */
export const normalizeNonNegativeIntegerInput = (value: string): string | null => {
  const halfWidthValue = toHalfWidthNumberInput(value)
  return INTEGER_RANGE_INPUT_PATTERN.test(halfWidthValue) ? halfWidthValue : null
}

/**
 * 非負の小数の入力途中文字列だけを受け入れる。範囲への丸めはしない。
 * 全角数字・全角ピリオドは半角へ変換し、小数点のカンマはピリオドへ揃える。
 *
 * @param value - 入力欄から受け取った文字列。
 * @returns 半角へ揃えた入力値。非負の小数として不正な場合は null。
 */
export const normalizeNonNegativeDecimalInput = (value: string): string | null => {
  const halfWidthValue = toHalfWidthNumberInput(value).replace(',', '.')
  return DECIMAL_RANGE_INPUT_PATTERN.test(halfWidthValue) ? halfWidthValue : null
}

/**
 * WORLD'S END のレベル（★の数）の入力を、整数だけ許可して有効範囲へ収める。
 * 全角数字は半角へ変換して受け入れる。
 *
 * @param value - 入力欄から受け取った文字列。
 * @returns 入力を受け入れる場合は正規化後の文字列。数字以外を含む場合は null。
 */
export const normalizeWorldsendLevelInput = (value: string): string | null => {
  const halfWidthValue = toHalfWidthNumberInput(value)
  if (!INTEGER_RANGE_INPUT_PATTERN.test(halfWidthValue)) return null
  return clampNumericInput(halfWidthValue, WORLDSEND_LEVEL_STAR_MIN, WORLDSEND_LEVEL_STAR_MAX)
}

/**
 * 譜面定数入力を、入力途中の小数を保ったまま有効範囲へ収める。
 * 全角数字・全角ピリオドは半角へ変換して受け入れる。
 *
 * @param value - 入力欄から受け取った文字列。
 * @returns 入力を受け入れる場合は正規化後の文字列。不正な文字列の場合は null。
 */
export const normalizeChartConstRangeInput = (value: string): string | null => {
  const halfWidthValue = toHalfWidthNumberInput(value)
  if (!DECIMAL_RANGE_INPUT_PATTERN.test(halfWidthValue)) return null
  return clampNumericInput(halfWidthValue, CHART_CONST_MIN, CHART_CONST_MAX, formatChartConst)
}

/**
 * スコア入力を、整数だけ許可して有効なスコア範囲へ収める。
 * 全角数字は半角へ変換して受け入れる。
 *
 * @param value - 入力欄から受け取った文字列。
 * @returns 入力を受け入れる場合は正規化後の文字列。不正な文字列の場合は null。
 */
export const normalizeScoreRangeInput = (value: string): string | null => {
  const halfWidthValue = toHalfWidthNumberInput(value)
  if (!INTEGER_RANGE_INPUT_PATTERN.test(halfWidthValue)) return null
  return clampNumericInput(halfWidthValue, SCORE_MIN, MAX_SCORE)
}

/**
 * スコア差入力を、符号付き整数だけ許可して有効な範囲へ収める。
 * 全角数字と全角マイナス・長音符は半角へ変換し、入力途中の「-」は保つ。
 *
 * @param value - 入力欄から受け取った文字列。
 * @returns 入力を受け入れる場合は正規化後の文字列。不正な文字列の場合は null。
 */
export const normalizeScoreDifferenceInput = (value: string): string | null => {
  const halfWidthValue = toHalfWidthNumberInput(value).replace(IME_MINUS_PATTERN, '-')
  if (!SIGNED_INTEGER_INPUT_PATTERN.test(halfWidthValue)) return null
  return clampNumericInput(halfWidthValue, -MAX_SCORE, MAX_SCORE)
}

/**
 * 小数第2位までの非負数入力を、入力途中の小数を保ったまま有効範囲へ収める。
 * 全角数字・全角ピリオドは半角へ変換して受け入れる。
 *
 * @param value - 入力欄から受け取った文字列。
 * @param max - 許可する最大値。未指定なら上限なし。
 * @returns 入力を受け入れる場合は正規化後の文字列。数値以外を含む場合や小数第3位以降がある場合は null。
 */
export const normalizeHundredthsInput = (
  value: string,
  max = Number.POSITIVE_INFINITY
): string | null => {
  const halfWidthValue = toHalfWidthNumberInput(value)
  if (!HUNDREDTHS_INPUT_PATTERN.test(halfWidthValue)) return null
  return clampNumericInput(halfWidthValue, 0, max, (clamped) =>
    clamped.toFixed(HUNDREDTHS_DECIMAL_PLACES)
  )
}

/**
 * 数値入力欄の文字列を数値へ変換する。
 *
 * @param value - 入力欄から受け取った文字列。
 * @returns 確定した数値。空欄や未確定の小数はundefined。
 */
export function parseNumberInput(value: string): number | undefined {
  if (value === '' || value === '.') return undefined
  if (/^\.\d+$/.test(value)) return parseFloat(`0${value}`)
  if (/^\d+\.$/.test(value)) return undefined
  const num = Number(value)
  return Number.isNaN(num) ? undefined : num
}

/**
 * 入力欄の確定時の文字列を数値へ変換する。
 * 確定時には入力が終わっているため、「14.」のような末尾の小数点は整数部分として扱う。
 *
 * @param value - 入力欄から受け取った文字列。
 * @returns 確定した数値。空欄や数値として解釈できない入力はundefined。
 */
export const parseCommittedNumberInput = (value: string): number | undefined =>
  parseNumberInput(value.endsWith('.') ? value.slice(0, -1) : value)

/**
 * 数値を範囲入力用の小数桁数へ正規化する。
 *
 * @param value - 正規化する数値。
 * @param min - 許可する最小値。
 * @param max - 許可する最大値。
 * @param decimalPlaces - 小数点以下桁数。
 * @returns 小数桁数と許可範囲を反映した数値。
 */
const normalizeRangeDecimalPlaces = (
  value: number,
  min: number,
  max: number,
  decimalPlaces: number
): number => {
  const factor = DECIMAL_BASE ** decimalPlaces
  const normalized = Math.round(value * factor) / factor
  return clampNumber(normalized, min, max)
}

/**
 * 空欄を許す範囲入力値をフィルター用の数値へ正規化する。
 *
 * @param value - 入力欄から受け取った文字列。
 * @param options - 許可範囲、整数指定、小数桁数の設定。
 * @returns 正規化済みの数値。空欄または不正値の場合はnull。
 */
export function parseOptionalRangeNumberInput(
  value: string,
  options: OptionalRangeInputOptions
): number | null {
  const parsed = parseNumberInput(value)
  if (parsed === undefined) return null
  if (options.integer && !Number.isInteger(parsed)) return null
  if (!Number.isFinite(parsed)) return null

  const normalized = clampNumber(parsed, options.min, options.max)
  if (typeof options.decimalPlaces === 'number') {
    return normalizeRangeDecimalPlaces(normalized, options.min, options.max, options.decimalPlaces)
  }

  return normalized
}

/**
 * 範囲の片側入力を更新した次の範囲値を返す。
 *
 * @param current - 現在の範囲値。
 * @param key - 更新対象（下限または上限）。
 * @param value - 入力欄から受け取った文字列。
 * @param options - 許可範囲、整数指定、小数桁数の設定。
 * @returns 更新後の範囲値。
 */
export function updateOptionalNumberRange(
  current: NumericRangeFilter<number | null>,
  key: keyof NumericRangeFilter<number | null>,
  value: string,
  options: OptionalRangeInputOptions
): NumericRangeFilter<number | null> {
  return {
    ...current,
    [key]: parseOptionalRangeNumberInput(value, options),
  }
}
