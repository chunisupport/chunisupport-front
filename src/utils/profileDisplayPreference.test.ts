import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PROFILE_RANK_TOTAL_VISIBLE_STORAGE_KEY,
  PROFILE_RANK_VISIBLE_STORAGE_KEY,
  readProfileLevelVisible,
  readProfileRankTotalVisible,
  readProfileRankVisible,
  saveProfileLevelVisible,
  saveProfileRankTotalVisible,
  saveProfileRankVisible,
} from './profileDisplayPreference'

/**
 * window.localStorage を差し替えた状態でテスト本体を実行する。
 * @param localStorage 差し替える localStorage の代替実装
 * @param run 差し替え中に実行するテスト本体
 * @returns なし
 */
const withLocalStorage = (localStorage: Partial<Storage>, run: () => void): void => {
  const previousWindow = globalThis.window
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage } })

  try {
    run()
  } finally {
    Object.defineProperty(globalThis, 'window', { configurable: true, value: previousWindow })
  }
}

for (const { name, stored } of [
  { name: '未設定', stored: null },
  { name: '不正な保存値', stored: 'invalid' },
]) {
  test(`${name}の場合はレベルと順位を表示し、全ユーザー数を表示しないこと`, () => {
    // Given
    withLocalStorage({ getItem: () => stored }, () => {
      // When & Then
      assert.equal(readProfileLevelVisible(), true)
      assert.equal(readProfileRankVisible(), true)
      assert.equal(readProfileRankTotalVisible(), false)
    })
  })
}

test('レベルと順位、全ユーザー数の表示設定を独立して保存・復元できること', () => {
  // Given: 書き込みを保持する localStorage
  const stored = new Map<string, string>()
  withLocalStorage(
    {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => {
        stored.set(key, value)
      },
    },
    () => {
      // When
      saveProfileLevelVisible(false)
      assert.equal(readProfileLevelVisible(), false)
      assert.equal(readProfileRankVisible(), true)
      saveProfileLevelVisible(true)
      saveProfileRankVisible(false)
      saveProfileRankTotalVisible(true)

      // Then
      assert.equal(stored.get(PROFILE_RANK_VISIBLE_STORAGE_KEY), 'false')
      assert.equal(stored.get(PROFILE_RANK_TOTAL_VISIBLE_STORAGE_KEY), 'true')
      assert.equal(readProfileLevelVisible(), true)
      assert.equal(readProfileRankVisible(), false)
      assert.equal(readProfileRankTotalVisible(), true)
    }
  )
})
