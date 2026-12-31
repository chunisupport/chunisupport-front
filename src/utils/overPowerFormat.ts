import { formatTruncatedFixed } from './numberFormat'
import { calculateDisplayedScoreDifference } from './scoreDifference'

const OVER_POWER_PERCENT_DECIMAL_PLACES = 5
const OVER_POWER_VALUE_DECIMAL_PLACES = 3
const OVER_POWER_VALUE_SCALE = 10 ** OVER_POWER_VALUE_DECIMAL_PLACES
const OVER_POWER_DIFFERENCE_FORMATTER = new Intl.NumberFormat('ja-JP', {
  signDisplay: 'always',
  minimumFractionDigits: OVER_POWER_VALUE_DECIMAL_PLACES,
  maximumFractionDigits: OVER_POWER_VALUE_DECIMAL_PLACES,
})

/**
 * OVER POWERの合計から、小数の加算でたまる浮動小数点誤差を取り除く。
 * 譜面ごとのOVER POWERは小数点以下3桁までの値なので、合計も3桁へ丸めれば正確な値に戻る。
 *
 * @param total 譜面ごとのOVER POWERを加算した合計。
 * @returns 小数点以下3桁へ丸めた合計。
 */
export const roundOverPowerTotal = (total: number): number =>
  Math.round(total * OVER_POWER_VALUE_SCALE) / OVER_POWER_VALUE_SCALE

/**
 * OVER POWER値を小数点以下3桁の固定小数点表示文字列へ整形する。
 *
 * @param value 整形するOVER POWER値。
 * @returns 小数点以下3桁に0埋めしたOVER POWER値の表示文字列。
 */
export const formatOverPowerValue = (value: number): string =>
  formatTruncatedFixed(value, OVER_POWER_VALUE_DECIMAL_PLACES)

/**
 * 順位表の計算OVER POWERを比較し、小数3桁で符号付きの差分を整形する。
 * @param ownValue - ログイン本人の表示値。未計算または比較不要の場合は null。
 * @param otherValue - 比較相手の表示値。未計算の場合は null。
 * @returns 自分から対象を引いた差と表示文字列。比較できない場合は undefined。
 */
export const getPlayerOverPowerDifference = (
  ownValue: string | null,
  otherValue: string | null
) => {
  const value = calculateDisplayedScoreDifference(
    ownValue === null ? undefined : Number(ownValue),
    otherValue === null ? null : Number(otherValue),
    OVER_POWER_VALUE_DECIMAL_PLACES
  )
  return value === undefined
    ? undefined
    : { value, text: OVER_POWER_DIFFERENCE_FORMATTER.format(value) }
}

/**
 * OVER POWER達成率を指定桁数で切り捨てた表示文字列へ整形する。
 *
 * @param value 整形するOVER POWER達成率。
 * @param decimalPlaces 小数点以下の表示桁数。
 * @returns 指定桁数に0埋めしたOVER POWER達成率の表示文字列。
 */
export const formatOverPowerPercent = (
  value: number,
  decimalPlaces = OVER_POWER_PERCENT_DECIMAL_PLACES
): string => formatTruncatedFixed(value, decimalPlaces)
