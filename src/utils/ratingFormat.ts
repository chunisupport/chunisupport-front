import { formatTruncatedFixed } from './numberFormat'
import { calculateDisplayedScoreDifference } from './scoreDifference'

const PLAYER_RATING_DECIMAL_PLACES = 4
const RATING_FIXED_2_DECIMAL_PLACES = 2
const NO_RATING_TEXT = '-'
const PLAYER_RATING_DIFFERENCE_FORMATTER = new Intl.NumberFormat('ja-JP', {
  signDisplay: 'always',
  minimumFractionDigits: PLAYER_RATING_DECIMAL_PLACES,
  maximumFractionDigits: PLAYER_RATING_DECIMAL_PLACES,
})

/**
 * プレイヤーレーティングを小数点以下4桁で切り捨てた表示文字列へ整形する。
 *
 * @param value 整形するプレイヤーレーティング。
 * @returns 小数点以下4桁に0埋めしたプレイヤーレーティングの表示文字列。
 */
export const formatPlayerRating = (value: number): string =>
  formatTruncatedFixed(value, PLAYER_RATING_DECIMAL_PLACES)

/**
 * 未計算を許容するプレイヤーレーティングを表示文字列へ整形する。
 *
 * @param value 整形するプレイヤーレーティング。未計算の場合はnull。
 * @returns 小数点以下4桁のレーティング、または未計算を示す文字列。
 */
export const formatNullablePlayerRating = (value: number | null): string =>
  value === null ? NO_RATING_TEXT : formatPlayerRating(value)

/**
 * 順位表の表示値どうしを比較し、符号付きの差分を整形する。
 * @param ownValue - 自分の計算レートまたは枠平均。未計算の場合は null。
 * @param otherValue - 対象プレイヤーの計算レートまたは枠平均。未計算の場合は null。
 * @returns 自分から対象を引いた差と表示文字列。比較できない場合は undefined。
 */
export const getPlayerRatingDifference = (ownValue: string | null, otherValue: string | null) => {
  const value = calculateDisplayedScoreDifference(
    ownValue === null ? undefined : Number(ownValue),
    otherValue === null ? null : Number(otherValue),
    PLAYER_RATING_DECIMAL_PLACES
  )
  return value === undefined
    ? undefined
    : { value, text: PLAYER_RATING_DIFFERENCE_FORMATTER.format(value) }
}

/**
 * レーティングを小数点以下2桁で切り捨てた表示文字列へ整形する。
 *
 * @param value 整形するレーティング。
 * @returns 小数点以下2桁に0埋めしたレーティングの表示文字列。
 */
export const formatRatingFixed2 = (value: number): string =>
  formatTruncatedFixed(value, RATING_FIXED_2_DECIMAL_PLACES)
