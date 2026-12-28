import assert from 'node:assert/strict'
import test from 'node:test'
import type { PlayerMetricHistoryEntryDTO } from '../types/api'
import {
  buildPlayerMetricHistoryAxisRange,
  buildPlayerMetricHistoryChartPoints,
  buildPlayerMetricHistoryDayRange,
  buildPlayerMetricHistoryDayTicks,
  buildPlayerMetricHistorySliderScale,
  expandPlayerMetricHistoryRangeToStep,
  formatPlayerMetricHistoryAxisTimestamp,
  formatPlayerMetricHistoryDateTime,
  formatPlayerMetricHistoryTooltipTimestamp,
  hasPlayerMetricHistoryValues,
  isPlayerMetricHistoryNotFoundError,
  normalizePlayerMetricHistoryRangeLimits,
  resolvePlayerMetricHistoryRange,
  sortPlayerMetricHistoryEntries,
  toPlayerMetricHistoryTimestampRange,
  updatePlayerMetricHistoryRangeLimits,
} from './playerMetricHistory'

/**
 * 公式指標履歴テスト用の1件を生成する。
 *
 * @param dataCollectedAt - データ取得日時。
 * @param rating - 公式RATING。
 * @param overpower - 公式OVER POWER。
 * @param overpowerPercent - 公式OP%。
 * @returns 指定値を持つ履歴DTO。
 */
const createHistoryEntry = (
  dataCollectedAt: string,
  rating: number,
  overpower: number,
  overpowerPercent: number | null = null
): PlayerMetricHistoryEntryDTO => ({
  rating,
  overpower,
  overpower_percent: overpowerPercent,
  data_collected_at: dataCollectedAt,
})

test('公式OPパーセントの未記録値をグラフの切れ目として残す', () => {
  // Given
  const oldest = createHistoryEntry('2026-07-01T12:00:00Z', 17.1, 12_000, null)
  const middle = createHistoryEntry('2026-07-15T12:00:00Z', 17.2, 12_100, 98.7)
  const latest = createHistoryEntry('2026-08-08T12:00:00Z', 17.25, 12_345.67, 98.76)

  // When
  const result = buildPlayerMetricHistoryChartPoints([latest, oldest, middle], 'overpower_percent')

  // Then
  assert.deepEqual(result, [
    { x: new Date(oldest.data_collected_at).getTime(), y: null },
    { x: new Date(middle.data_collected_at).getTime(), y: 98.7 },
    { x: new Date(latest.data_collected_at).getTime(), y: 98.76 },
  ])
})

test('履歴グラフの縦軸はデータが中央付近に来る範囲を返すこと', () => {
  // Given: 理論上限より十分低いレーティング履歴。
  const values = [16.2, 16.5, 16.8]

  // When: 上下に同じ割合の余白を乗せて縦軸範囲を算出する。
  const result = buildPlayerMetricHistoryAxisRange(values, {
    floor: 0,
    ceiling: 18,
    minPadding: 0.5,
    paddingRatio: 1,
  })

  // Then: 下限0や上限18に張り付かず、データの上下に余白が付く。
  assert.deepEqual(result, { min: 15.6, max: 17.4 })
})

test('履歴グラフの縦軸は下限と上限を超えないこと', () => {
  // Given: 上限付近のOP%履歴。
  const values = [96, 98, 99]

  // When: 余白付きの縦軸範囲を算出する。
  const result = buildPlayerMetricHistoryAxisRange(values, {
    floor: 0,
    ceiling: 100,
    minPadding: 5,
    paddingRatio: 1,
  })

  // Then: 上限100でクリップし、下限は余白分だけ下がる。
  assert.deepEqual(result, { min: 91, max: 100 })
})

test('履歴グラフの縦軸は下限0を下回らないこと', () => {
  // Given: 下限付近のOP%履歴。
  const values = [2, 3, 4]

  // When: 余白付きの縦軸範囲を算出する。
  const result = buildPlayerMetricHistoryAxisRange(values, {
    floor: 0,
    ceiling: 100,
    minPadding: 5,
    paddingRatio: 1,
  })

  // Then: 下限0でクリップし、上限は余白分だけ上がる。
  assert.deepEqual(result, { min: 0, max: 9 })
})

test('履歴グラフの縦軸は有効な値がなければ範囲を返さないこと', () => {
  // Given: 未記録のみのOP%履歴。

  // When: 縦軸範囲を算出する。
  const result = buildPlayerMetricHistoryAxisRange([null, null], {
    minPadding: 5,
    paddingRatio: 1,
  })

  // Then: 軸範囲を確定できない。
  assert.equal(result, undefined)
})

test('履歴グラフの縦軸は値が1件でも最小余白で中央に置くこと', () => {
  // Given: OVER POWERが1点だけの履歴。

  // When: 最小余白を使って縦軸範囲を算出する。
  const result = buildPlayerMetricHistoryAxisRange([12_000], {
    floor: 0,
    minPadding: 50,
    paddingRatio: 1,
  })

  // Then: 点の上下に最小余白が付く。
  assert.deepEqual(result, { min: 11_950, max: 12_050 })
})

test('公式指標に記録済みの値があるか判定する', () => {
  // Given
  const unknown = createHistoryEntry('2026-07-01T12:00:00Z', 17.1, 12_000, null)
  const known = createHistoryEntry('2026-08-08T12:00:00Z', 17.25, 12_345.67, 98.76)

  // When / Then
  assert.equal(hasPlayerMetricHistoryValues([unknown], 'overpower_percent'), false)
  assert.equal(hasPlayerMetricHistoryValues([unknown, known], 'overpower_percent'), true)
  assert.equal(hasPlayerMetricHistoryValues([unknown], 'rating'), true)
})

test('公式指標履歴を元配列を変更せず古い順へ並べ替える', () => {
  // Given
  const latest = createHistoryEntry('2026-08-08T12:00:00Z', 17.25, 12_345.67)
  const oldest = createHistoryEntry('2026-07-01T12:00:00Z', 17.1, 12_000)
  const entries = [latest, oldest]

  // When
  const result = sortPlayerMetricHistoryEntries(entries, 'ascending')

  // Then
  assert.deepEqual(result, [oldest, latest])
  assert.deepEqual(entries, [latest, oldest])
})

test('公式指標履歴を新しい順へ並べ替え、不正日時は末尾へ配置する', () => {
  // Given
  const oldest = createHistoryEntry('2026-07-01T12:00:00Z', 17.1, 12_000)
  const latest = createHistoryEntry('2026-08-08T12:00:00Z', 17.25, 12_345.67)
  const invalid = createHistoryEntry('invalid', 0, 0)

  // When
  const result = sortPlayerMetricHistoryEntries([oldest, invalid, latest], 'descending')

  // Then
  assert.deepEqual(result, [latest, oldest, invalid])
})

test('指定した公式指標を不正日時を除外した古い順のグラフ座標へ変換する', () => {
  // Given
  const latest = createHistoryEntry('2026-08-08T12:00:00Z', 17.25, 12_345.67)
  const oldest = createHistoryEntry('2026-07-01T12:00:00Z', 17.1, 12_000)
  const invalid = createHistoryEntry('invalid', 99, 99)

  // When
  const result = buildPlayerMetricHistoryChartPoints([latest, invalid, oldest], 'rating')

  // Then
  assert.deepEqual(result, [
    { x: new Date(oldest.data_collected_at).getTime(), y: 17.1 },
    { x: new Date(latest.data_collected_at).getTime(), y: 17.25 },
  ])
})

test('公式指標履歴の取得日時と横軸日時を日本時間で整形する', () => {
  // Given
  const value = '2026-08-08T12:34:00Z'
  const timestamp = new Date(value).getTime()

  // When
  const dateTime = formatPlayerMetricHistoryDateTime(value)
  const axisDate = formatPlayerMetricHistoryAxisTimestamp(timestamp)
  const tooltipDateTime = formatPlayerMetricHistoryTooltipTimestamp(timestamp)

  // Then
  assert.equal(dateTime, '2026/08/08 21:34')
  assert.equal(axisDate, '26/08/08')
  assert.equal(tooltipDateTime, '2026/08/08 21:34')
})

test('不正日時はハイフンへ変換する', () => {
  // Given / When / Then
  assert.equal(formatPlayerMetricHistoryDateTime('invalid'), '-')
  assert.equal(formatPlayerMetricHistoryAxisTimestamp(Number.NaN), '-')
  assert.equal(formatPlayerMetricHistoryTooltipTimestamp(Number.NaN), '-')
})

test('公式指標履歴なしのAPIエラーだけを識別する', () => {
  // Given
  const historyNotFound = { status: 404, code: 'player_metric_history_not_found' }
  const userNotFound = { status: 404, code: 'user_not_found' }

  // When / Then
  assert.equal(isPlayerMetricHistoryNotFoundError(historyNotFound), true)
  assert.equal(isPlayerMetricHistoryNotFoundError(userNotFound), false)
  assert.equal(isPlayerMetricHistoryNotFoundError(null), false)
})

test('コードを持つ関数を履歴なしエラーと判定しないこと', () => {
  // Given: エラーコードを持つ関数。
  const error = Object.assign(() => {}, { code: 'player_metric_history_not_found' })

  // When: 履歴なしエラーか判定する。
  const result = isPlayerMetricHistoryNotFoundError(error)

  // Then: オブジェクトではないため履歴なし扱いにならない。
  assert.equal(result, false)
})

test('履歴グラフの縦軸は数値でない値を無視すること', () => {
  // Given: NaNと無限大だけの履歴。
  const values = [Number.NaN, Number.POSITIVE_INFINITY]

  // When: 縦軸範囲を算出する。
  const result = buildPlayerMetricHistoryAxisRange(values, {
    minPadding: 5,
    paddingRatio: 1,
  })

  // Then: 有効な値がないため範囲を返さない。
  assert.equal(result, undefined)
})

test('履歴グラフの縦軸は下限だけでは異常範囲を確定しないこと', () => {
  // Given: 下限がデータより上で上限がない履歴。
  const values = [10]

  // When: 縦軸範囲を算出する。
  const result = buildPlayerMetricHistoryAxisRange(values, {
    floor: 15,
    minPadding: 5,
    paddingRatio: 1,
  })

  // Then: データを基準にした最小余白の範囲に戻る。
  assert.deepEqual(result, { min: 5, max: 15 })
})

test('履歴グラフの縦軸は上限だけでは異常範囲を確定しないこと', () => {
  // Given: 上限がデータより下で下限がない履歴。
  const values = [10]

  // When: 縦軸範囲を算出する。
  const result = buildPlayerMetricHistoryAxisRange(values, {
    ceiling: 5,
    minPadding: 5,
    paddingRatio: 1,
  })

  // Then: データを基準にした最小余白の範囲に戻る。
  assert.deepEqual(result, { min: 5, max: 15 })
})

test('縦軸スライダーは全期間の範囲を含むきりのよい刻みになること', () => {
  // Given: 大きく下がった記録を含むRATINGの縦軸範囲。
  const range = { min: 10.968, max: 17.952 }

  // When
  const result = buildPlayerMetricHistorySliderScale(range)

  // Then
  assert.deepEqual(result, { min: 10.9, max: 18, step: 0.1 })
})

test('縦軸スライダーの刻みは表示桁数より細かくならないこと', () => {
  // Given: 変化がほとんどないRATINGの縦軸範囲。
  const range = { min: 17.24, max: 17.38 }

  // When
  const result = buildPlayerMetricHistorySliderScale(range)

  // Then
  assert.deepEqual(result, { min: 17.24, max: 17.38, step: 0.01 })
})

test('刻みの倍数にある端は浮動小数点誤差で広がらないこと', () => {
  // Given: 0.1で割ると誤差が出る値。
  const range = { min: 17.2, max: 17.6 }

  // When
  const result = expandPlayerMetricHistoryRangeToStep(range, 0.1)

  // Then
  assert.deepEqual(result, range)
})

test('固定した端だけが残り、もう片方は自動の範囲に追従すること', () => {
  // Given: 下限だけを固定した状態。
  const scale = { min: 10.9, max: 18, step: 0.1 }
  const limits = { min: 17, max: null }

  // When
  const result = resolvePlayerMetricHistoryRange({ min: 10.97, max: 17.95 }, limits, scale)

  // Then
  assert.deepEqual(result, { min: 17, max: 17.95 })
})

test('固定した端が自動の端を越える場合は自動の端をスライダーの端まで広げること', () => {
  // Given: 期間内のデータがすべて固定値の外側にある状態。
  const scale = { min: 10.9, max: 18, step: 0.1 }

  // When
  const minFixed = resolvePlayerMetricHistoryRange(
    { min: 11, max: 14 },
    { min: 17, max: null },
    scale
  )
  const maxFixed = resolvePlayerMetricHistoryRange(
    { min: 17.2, max: 17.4 },
    { min: null, max: 14 },
    scale
  )

  // Then
  assert.deepEqual(minFixed, { min: 17, max: 18 })
  assert.deepEqual(maxFixed, { min: 10.9, max: 14 })
})

test('スライダーの範囲外に保存された固定値は範囲内へ収めること', () => {
  // Given: 両端ともスライダーの上限を超える固定値。
  const scale = { min: 10, max: 15, step: 0.5 }

  // When
  const result = resolvePlayerMetricHistoryRange(
    { min: 10, max: 15 },
    { min: 17, max: 17.5 },
    scale
  )

  // Then
  assert.deepEqual(result, { min: 14.5, max: 15 })
})

test('スライダーで動かした端だけを固定すること', () => {
  // Given: 両端とも自動の状態から下限を動かす。
  const current = { min: 10.9, max: 18 }

  // When
  const result = updatePlayerMetricHistoryRangeLimits({ min: null, max: null }, current, {
    min: 17.000000000000004,
    max: 18,
  })

  // Then
  assert.deepEqual(result, { min: 17, max: null })
})

test('保存された固定値のうち不正な値は自動に戻すこと', () => {
  // Given / When / Then
  const auto = { min: null, max: null }
  assert.deepEqual(normalizePlayerMetricHistoryRangeLimits({ min: 17, max: null }), {
    min: 17,
    max: null,
  })
  assert.deepEqual(normalizePlayerMetricHistoryRangeLimits({ min: '17', max: 18 }), {
    min: null,
    max: 18,
  })
  assert.deepEqual(normalizePlayerMetricHistoryRangeLimits({ min: 18, max: 17 }), auto)
  assert.deepEqual(normalizePlayerMetricHistoryRangeLimits(null), auto)
  assert.deepEqual(normalizePlayerMetricHistoryRangeLimits('17'), auto)
})

test('期間は日本時間の日付で区切り、終了日の終わりまでを含むこと', () => {
  // Given: 日本時間では8月2日と8月4日になる履歴。
  const first = createHistoryEntry('2026-08-01T15:00:00Z', 17.1, 12_000)
  const last = createHistoryEntry('2026-08-04T14:59:59Z', 17.2, 12_100)
  const invalid = createHistoryEntry('invalid', 0, 0)

  // When
  const days = buildPlayerMetricHistoryDayRange([last, invalid, first])

  // Then
  assert.ok(days)
  assert.equal(days.max - days.min, 2)
  assert.deepEqual(toPlayerMetricHistoryTimestampRange(days), {
    min: new Date('2026-08-02T00:00:00+09:00').getTime(),
    max: new Date('2026-08-04T23:59:59.999+09:00').getTime(),
  })
  assert.equal(buildPlayerMetricHistoryDayRange([invalid]), undefined)
})

test('横軸の目盛りは期間が短くても同じ日付を重複させないこと', () => {
  // Given: 8月2日から8月3日までと、8月2日から13日間の期間。
  const days = buildPlayerMetricHistoryDayRange([
    createHistoryEntry('2026-08-02T00:00:00+09:00', 17.1, 12_000),
  ])
  assert.ok(days)

  // When
  const short = buildPlayerMetricHistoryDayTicks({ min: days.min, max: days.min + 1 }, 6)
  const long = buildPlayerMetricHistoryDayTicks({ min: days.min, max: days.min + 12 }, 6)

  // Then
  assert.deepEqual(short.map(formatPlayerMetricHistoryAxisTimestamp), ['26/08/02', '26/08/03'])
  assert.deepEqual(long.map(formatPlayerMetricHistoryAxisTimestamp), [
    '26/08/02',
    '26/08/05',
    '26/08/08',
    '26/08/11',
    '26/08/14',
  ])
})
