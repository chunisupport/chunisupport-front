import assert from 'node:assert/strict'
import test from 'node:test'
import {
  clampNumber,
  normalizeChartConstRangeInput,
  normalizeHundredthsInput,
  normalizeNonNegativeDecimalInput,
  normalizeNonNegativeIntegerInput,
  normalizeScoreRangeInput,
  normalizeSignedDecimalInput,
  normalizeWorldsendLevelInput,
  parseCommittedNumberInput,
  parseNumberInput,
  parseOptionalRangeNumberInput,
  sanitizeRangeInput,
  toInputValue,
  updateOptionalNumberRange,
} from './rangeInput'

test('toInputValue は未指定値を空文字へ変換すること', () => {
  // Given, When & Then
  assert.equal(toInputValue(undefined), '')
  assert.equal(toInputValue(null), '')
  assert.equal(toInputValue(12.3), '12.3')
})

test('clampNumber は数値を指定範囲へ収めること', () => {
  // Given, When & Then
  assert.equal(clampNumber(-1, 0, 10), 0)
  assert.equal(clampNumber(5, 0, 10), 5)
  assert.equal(clampNumber(12, 0, 10), 10)
})

test('sanitizeRangeInput は許可された文字だけを残すこと', () => {
  // Given
  const rawValue = 'a1.2b3'

  // When
  const result = sanitizeRangeInput(rawValue, /[0-9.]/)

  // Then
  assert.equal(result, '1.23')
})

test('normalizeNonNegativeIntegerInput は半角数字と空文字だけを受け入れること', () => {
  // Given, When & Then
  assert.equal(normalizeNonNegativeIntegerInput(''), '')
  assert.equal(normalizeNonNegativeIntegerInput('0'), '0')
  assert.equal(normalizeNonNegativeIntegerInput('180'), '180')
})

test('normalizeNonNegativeIntegerInput は全角数字を半角へ変換して受け入れること', () => {
  // Given
  const fullWidth = '１８０'

  // When
  const result = normalizeNonNegativeIntegerInput(fullWidth)

  // Then
  assert.equal(result, '180')
})

test('normalizeNonNegativeIntegerInput は数字以外を含む入力を拒否すること', () => {
  // Given
  const invalidInputs = ['12a', 'abc', '1.5', '1e3', '-5', '+5', ' 12', '１２ａ']

  // When
  const results = invalidInputs.map(normalizeNonNegativeIntegerInput)

  // Then
  assert.deepEqual(
    results,
    invalidInputs.map(() => null)
  )
})

test('normalizeNonNegativeDecimalInput は入力途中を含む非負の小数を丸めずに受け入れること', () => {
  // Given, When & Then
  assert.equal(normalizeNonNegativeDecimalInput(''), '')
  assert.equal(normalizeNonNegativeDecimalInput('0'), '0')
  assert.equal(normalizeNonNegativeDecimalInput('13.'), '13.')
  assert.equal(normalizeNonNegativeDecimalInput('.5'), '.5')
  assert.equal(normalizeNonNegativeDecimalInput('99.75'), '99.75')
})

test('normalizeNonNegativeDecimalInput は全角数字と小数点のカンマを半角ピリオドへ揃えること', () => {
  // Given, When & Then
  assert.equal(normalizeNonNegativeDecimalInput('１３．５'), '13.5')
  assert.equal(normalizeNonNegativeDecimalInput('13,5'), '13.5')
})

test('normalizeNonNegativeDecimalInput は数字以外や負の値を拒否すること', () => {
  // Given
  const invalidInputs = ['12a', '1e3', '-5', '1.2.3', '1,2,3', ' 12']

  // When
  const results = invalidInputs.map(normalizeNonNegativeDecimalInput)

  // Then
  assert.deepEqual(
    results,
    invalidInputs.map(() => null)
  )
})

test('normalizeSignedDecimalInput は入力途中を含む負の小数を受け入れること', () => {
  // Given
  const validInputs = ['', '-', '-1', '-1.', '-1.25', '0.5', '.5', '12']

  // When
  const results = validInputs.map(normalizeSignedDecimalInput)

  // Then
  assert.deepEqual(results, validInputs)
})

test('normalizeSignedDecimalInput は全角の数字・マイナスと小数点のカンマを半角へ揃えること', () => {
  // Given, When & Then
  assert.equal(normalizeSignedDecimalInput('－１．５'), '-1.5')
  assert.equal(normalizeSignedDecimalInput('-1,5'), '-1.5')
})

test('normalizeSignedDecimalInput は IME で入力した長音符・数学用マイナス・句点を半角へ揃えること', () => {
  // Given, When & Then
  assert.equal(normalizeSignedDecimalInput('ー１。５'), '-1.5')
  assert.equal(normalizeSignedDecimalInput('−2'), '-2')
})

test('normalizeNonNegativeDecimalInput は IME で入力した句点を小数点として受け入れ、マイナスは拒否すること', () => {
  // Given, When & Then
  assert.equal(normalizeNonNegativeDecimalInput('１３。５'), '13.5')
  assert.equal(normalizeNonNegativeDecimalInput('ー5'), null)
})

test('normalizeSignedDecimalInput は数字以外や符号の位置が不正な入力を拒否すること', () => {
  // Given
  const invalidInputs = ['12a', '1e3', '1-', '--1', '+1', '1.2.3', ' 12']

  // When
  const results = invalidInputs.map(normalizeSignedDecimalInput)

  // Then
  assert.deepEqual(
    results,
    invalidInputs.map(() => null)
  )
})

test('normalizeWorldsendLevelInput は全角数字を半角へ揃え、レベルの範囲へ収めること', () => {
  // Given, When & Then
  assert.equal(normalizeWorldsendLevelInput(''), '')
  assert.equal(normalizeWorldsendLevelInput('3'), '3')
  assert.equal(normalizeWorldsendLevelInput('４'), '4')
  assert.equal(normalizeWorldsendLevelInput('0'), '1')
  assert.equal(normalizeWorldsendLevelInput('35'), '5')
})

test('normalizeWorldsendLevelInput は数字以外を含む入力を拒否すること', () => {
  // Given
  const invalidInputs = ['3a', '-1', '2.5', '1e2']

  // When
  const results = invalidInputs.map(normalizeWorldsendLevelInput)

  // Then
  assert.deepEqual(
    results,
    invalidInputs.map(() => null)
  )
})

test('normalizeChartConstRangeInput は小数入力を保持し譜面定数範囲へ収めること', () => {
  // Given, When & Then
  assert.equal(normalizeChartConstRangeInput('13.'), '13.')
  assert.equal(normalizeChartConstRangeInput('13.5'), '13.5')
  assert.equal(normalizeChartConstRangeInput('999'), '16.0')
  assert.equal(normalizeChartConstRangeInput('abc'), null)
})

test('normalizeChartConstRangeInput は全角数字と全角ピリオドを半角へ変換して受け入れること', () => {
  // Given
  const fullWidth = '１３．５'

  // When
  const result = normalizeChartConstRangeInput(fullWidth)

  // Then
  assert.equal(result, '13.5')
})

test('normalizeScoreRangeInput は整数だけを許可しスコア範囲へ収めること', () => {
  // Given, When & Then
  assert.equal(normalizeScoreRangeInput(''), '')
  assert.equal(normalizeScoreRangeInput('1007500'), '1007500')
  assert.equal(normalizeScoreRangeInput('1023401'), '1010000')
  assert.equal(normalizeScoreRangeInput('100.5'), null)
  assert.equal(normalizeScoreRangeInput('abc'), null)
})

test('normalizeScoreRangeInput は全角数字を半角へ変換して受け入れること', () => {
  // Given
  const fullWidth = '１００７５００'

  // When
  const result = normalizeScoreRangeInput(fullWidth)

  // Then
  assert.equal(result, '1007500')
})

test('parseNumberInput は確定済みの数値だけを返すこと', () => {
  // Given, When & Then
  assert.equal(parseNumberInput(''), undefined)
  assert.equal(parseNumberInput('.'), undefined)
  assert.equal(parseNumberInput('.5'), 0.5)
  assert.equal(parseNumberInput('5.'), undefined)
  assert.equal(parseNumberInput('12'), 12)
  assert.equal(parseNumberInput('abc'), undefined)
})

test('parseCommittedNumberInput は末尾の小数点を整数部分として確定すること', () => {
  // Given, When & Then
  assert.equal(parseCommittedNumberInput('14.'), 14)
  assert.equal(parseCommittedNumberInput('14.5'), 14.5)
  assert.equal(parseCommittedNumberInput('.5'), 0.5)
  assert.equal(parseCommittedNumberInput('.'), undefined)
  assert.equal(parseCommittedNumberInput(''), undefined)
  assert.equal(parseCommittedNumberInput('abc'), undefined)
})

test('parseOptionalRangeNumberInput は整数指定と小数桁数を正規化すること', () => {
  // Given, When & Then
  assert.equal(parseOptionalRangeNumberInput('', { min: 0, max: 10 }), null)
  assert.equal(parseOptionalRangeNumberInput('5', { min: 0, max: 10, integer: true }), 5)
  assert.equal(parseOptionalRangeNumberInput('5.5', { min: 0, max: 10, integer: true }), null)
  assert.equal(parseOptionalRangeNumberInput('12', { min: 0, max: 10 }), 10)
  assert.equal(
    parseOptionalRangeNumberInput('1.2345', { min: 0, max: 10, decimalPlaces: 3 }),
    1.235
  )
  assert.equal(parseOptionalRangeNumberInput('9.99', { min: 0, max: 9.99, decimalPlaces: 1 }), 9.99)
})

test('updateOptionalNumberRange は指定された範囲端だけ更新すること', () => {
  // Given
  const current = { min: 1, max: 10 }

  // When
  const result = updateOptionalNumberRange(current, 'min', '3', { min: 0, max: 20 })

  // Then
  assert.deepEqual(result, { min: 3, max: 10 })
})

test('normalizeHundredthsInput は小数第2位までの数値入力を受け入れる', () => {
  // Given
  const values = ['', '12', '12.', '12.3', '12.34', '.5']

  // When
  const results = values.map((value) => normalizeHundredthsInput(value))

  // Then
  assert.deepEqual(results, values)
})

test('normalizeHundredthsInput は数値以外や小数第3位以降を拒否する', () => {
  // Given
  const values = ['a', '12a', '-1', '1.2.3', '12.345', '1e3', ' 1']

  // When
  const results = values.map((value) => normalizeHundredthsInput(value))

  // Then
  assert.deepEqual(
    results,
    values.map(() => null)
  )
})

test('normalizeHundredthsInput は全角数字を半角へ変換し、上限を超える値を上限へ収める', () => {
  // Given, When
  const fullWidth = normalizeHundredthsInput('１２．３')
  const overMax = normalizeHundredthsInput('100.5', 100)

  // Then
  assert.equal(fullWidth, '12.3')
  assert.equal(overMax, '100.00')
})
