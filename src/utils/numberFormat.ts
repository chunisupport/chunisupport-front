const DECIMAL_BASE = 10
const FLOATING_POINT_EPSILON_SCALE = 8
const SCORE_KILO_DIVISOR = 1_000
const SCORE_KILO_MAXIMUM_FRACTION_DIGITS = 1
const SCORE_KILO_FORMATTER = new Intl.NumberFormat('ja-JP', {
  maximumFractionDigits: SCORE_KILO_MAXIMUM_FRACTION_DIGITS,
  useGrouping: false,
})

/**
 * 小数点以下桁数として扱える値か検証する。
 *
 * @param decimalPlaces 検証する小数点以下の桁数。
 * @returns 検証に成功した場合は何も返さない。
 */
const validateDecimalPlaces = (decimalPlaces: number): void => {
  if (!Number.isInteger(decimalPlaces) || decimalPlaces < 0) {
    throw new RangeError('decimalPlaces must be a non-negative integer')
  }
}

/**
 * 数回の四則演算で生じる浮動小数点誤差の許容幅を返す。
 *
 * @param value 計算結果の数値。
 * @returns 値の大きさに応じた許容幅。
 */
const calculateFloatingPointTolerance = (value: number): number =>
  Number.EPSILON * Math.max(1, Math.abs(value)) * FLOATING_POINT_EPSILON_SCALE

/**
 * 値が基準以上かを、浮動小数点誤差による境界の取り違えを除いて判定する。
 *
 * @param value 判定する値。
 * @param threshold 基準値。
 * @returns 誤差の範囲で等しい場合を含め、基準以上なら true。
 */
export const isAtLeast = (value: number, threshold: number): boolean =>
  value >= threshold - calculateFloatingPointTolerance(threshold)

/**
 * 数値を指定された小数点以下桁数で切り捨てる。
 *
 * @param value 切り捨てる数値。
 * @param decimalPlaces 小数点以下の桁数。
 * @returns 指定桁数で切り捨てた数値。
 */
export const truncateDecimal = (value: number, decimalPlaces: number): number => {
  validateDecimalPlaces(decimalPlaces)

  const factor = DECIMAL_BASE ** decimalPlaces
  const scaled = value * factor
  const epsilon = calculateFloatingPointTolerance(scaled)
  const adjusted = scaled > 0 ? scaled + epsilon : scaled < 0 ? scaled - epsilon : scaled
  return Math.trunc(adjusted) / factor
}

/**
 * 数値を指定された小数点以下桁数で切り捨てた固定小数点文字列へ整形する。
 *
 * @param value 整形する数値。
 * @param decimalPlaces 小数点以下の表示桁数。
 * @returns 指定桁数に0埋めした固定小数点文字列。
 */
export const formatTruncatedFixed = (value: number, decimalPlaces: number): string =>
  truncateDecimal(value, decimalPlaces).toFixed(decimalPlaces)

/**
 * 数値を指定された小数点以下桁数の固定小数点文字列へ整形する。
 *
 * @param value 整形する数値。
 * @param decimalPlaces 小数点以下の表示桁数。
 * @returns 指定桁数に0埋めした固定小数点文字列。
 */
export const formatFixed = (value: number, decimalPlaces: number): string =>
  value.toFixed(decimalPlaces)

/**
 * 数値を日本語ロケールの整数区切り文字列へ整形する。
 *
 * @param value 整形する数値。
 * @returns 3桁区切りの整数表示文字列。
 */
export const formatInteger = (value: number): string => value.toLocaleString('ja-JP')

/** 整数部と小数部に分けた数値の表示文字列。 */
export type DecimalDisplayParts = {
  /** 符号と3桁区切りを含む整数部。 */
  integerPart: string
  /** 小数点を含む小数部。小数点以下桁数が0の場合は空文字。 */
  fractionPart: string
}

/**
 * 数値を3桁区切りの固定小数点表記へ整形し、整数部と小数部に分けて返す。
 * 端数処理は呼び出し側で済ませた値を渡すことを前提とする。
 *
 * @param value 整形する数値。
 * @param decimalPlaces 小数点以下の表示桁数。
 * @param signDisplay 符号の表示方法。`always` は0や正数にも符号を付ける。
 * @returns 整数部と小数部に分けた表示文字列。
 */
export const formatDecimalParts = (
  value: number,
  decimalPlaces: number,
  signDisplay: 'auto' | 'always' = 'auto'
): DecimalDisplayParts => {
  validateDecimalPlaces(decimalPlaces)

  // -0 を 0 に正規化し、"-0.00" と表示されないようにする。
  const parts = new Intl.NumberFormat('ja-JP', {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
    signDisplay,
  }).formatToParts(value + 0)
  const decimalIndex = parts.findIndex((part) => part.type === 'decimal')
  const splitIndex = decimalIndex === -1 ? parts.length : decimalIndex
  const join = (target: Intl.NumberFormatPart[]) => target.map((part) => part.value).join('')

  return {
    integerPart: join(parts.slice(0, splitIndex)),
    fractionPart: join(parts.slice(splitIndex)),
  }
}

/**
 * スコアを小数点以下最大1桁のk表記へ整形する。
 *
 * @param value 整形するスコア。
 * @returns 1009.2k のような短縮スコア表記。
 */
export const formatScoreKilo = (value: number): string =>
  `${SCORE_KILO_FORMATTER.format(value / SCORE_KILO_DIVISOR)}k`
