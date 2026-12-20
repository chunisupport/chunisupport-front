import assert from 'node:assert/strict'
import test from 'node:test'
import { formatChartConst, formatChartConstLabel, truncateChartConst } from './chartConstFormat'

test('譜面定数は小数点以下1桁で切り捨てられること', () => {
  // Given
  const roundedUpByToFixed = 14.999

  // When
  const result = formatChartConst(roundedUpByToFixed)

  // Then
  assert.equal(result, '14.9')
})

test('譜面定数を小数点以下1桁の数値へ切り捨てること', () => {
  // Given
  const roundedUpByToFixed = 12.789

  // When
  const result = truncateChartConst(roundedUpByToFixed)

  // Then
  assert.equal(result, 12.7)
})

test('定数が判明している譜面は譜面定数を、不明な譜面はレベルを表示すること', () => {
  // Given
  const knownChart = { const: 14.5, is_const_unknown: false }
  const unknownChart = { const: 14.5, is_const_unknown: true }

  // When
  const knownLabel = formatChartConstLabel(knownChart)
  const unknownLabel = formatChartConstLabel(unknownChart)

  // Then
  assert.equal(knownLabel, '14.5')
  assert.equal(unknownLabel, 'Lv.14+')
})
