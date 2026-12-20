import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatNullablePlayerRating,
  formatPlayerRating,
  formatRatingFixed2,
  getPlayerRatingDifference,
} from './ratingFormat'

test('プレイヤーレーティングは小数点以下4桁で切り捨てられること', () => {
  // Given
  const roundedUpByToFixed = 16.99999

  // When
  const result = formatPlayerRating(roundedUpByToFixed)

  // Then
  assert.equal(result, '16.9999')
})

test('未計算のプレイヤーレーティングはハイフンを返すこと', () => {
  // Given
  const rating = null

  // When
  const result = formatNullablePlayerRating(rating)

  // Then
  assert.equal(result, '-')
})

test('表示済みレートの差を自分基準の符号付き4桁で返す', () => {
  assert.deepEqual(getPlayerRatingDifference('16.4200', '16.4199'), {
    value: 0.0001,
    text: '+0.0001',
  })
  assert.deepEqual(getPlayerRatingDifference('16.4200', '16.4201'), {
    value: -0.0001,
    text: '-0.0001',
  })
  assert.deepEqual(getPlayerRatingDifference('0.0000', '0.0000'), { value: 0, text: '+0.0000' })
  assert.equal(getPlayerRatingDifference(null, '16.4200'), undefined)
  assert.equal(getPlayerRatingDifference('16.4200', null), undefined)
})

test('レーティングは小数点以下2桁で切り捨てられること', () => {
  // Given
  const roundedUpByToFixed = 15.239

  // When
  const result = formatRatingFixed2(roundedUpByToFixed)

  // Then
  assert.equal(result, '15.23')
})
