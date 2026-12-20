import assert from 'node:assert/strict'
import test from 'node:test'
import { comparePlayerDataDifficulty, normalizeDifficultyQueryValue } from './difficultyUtils.ts'

test('normalizeDifficultyQueryValue は難易度クエリを大文字のドメイン値へ正規化する', () => {
  // Given: 小文字と大文字の難易度クエリがある。
  const lowerCaseDifficulty = 'master'
  const upperCaseDifficulty = 'ULTIMA'

  // When: 難易度クエリを正規化する。
  const normalizedLowerCase = normalizeDifficultyQueryValue(lowerCaseDifficulty)
  const normalizedUpperCase = normalizeDifficultyQueryValue(upperCaseDifficulty)

  // Then: どちらも大文字のドメイン値として扱われる。
  assert.equal(normalizedLowerCase, 'MASTER')
  assert.equal(normalizedUpperCase, 'ULTIMA')
})

test('normalizeDifficultyQueryValue は配列クエリの先頭値を正規化する', () => {
  // Given: 複数値の難易度クエリがある。
  const difficulty = ['expert', 'master']

  // When: 難易度クエリを正規化する。
  const normalized = normalizeDifficultyQueryValue(difficulty)

  // Then: 先頭値が大文字のドメイン値として扱われる。
  assert.equal(normalized, 'EXPERT')
})

test('normalizeDifficultyQueryValue は未知の難易度を空文字列へ正規化する', () => {
  // Given
  const difficulty = 'worldsend'

  // When
  const normalized = normalizeDifficultyQueryValue(difficulty)

  // Then
  assert.equal(normalized, '')
})

test('comparePlayerDataDifficulty はゲーム内の難易度順で比較する', () => {
  // Given: アルファベット順とゲーム内順序が異なる難易度の並び。
  const difficulties = ['ULTIMA', 'ADVANCED', 'MASTER', 'BASIC', 'EXPERT'] as const

  // When: 比較関数でソートする。
  const sorted = [...difficulties].sort(comparePlayerDataDifficulty)

  // Then: BASIC → ADVANCED → EXPERT → MASTER → ULTIMA の順に並ぶ。
  assert.deepEqual(sorted, ['BASIC', 'ADVANCED', 'EXPERT', 'MASTER', 'ULTIMA'])
})
