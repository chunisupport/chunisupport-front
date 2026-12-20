import assert from 'node:assert/strict'
import test from 'node:test'
import { readLocalStorage, writeLocalStorage } from './localStorage'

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

test('保存した値を読み取れること', () => {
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
      writeLocalStorage('key', 'value')

      // Then
      assert.equal(readLocalStorage('key'), 'value')
    }
  )
})

test('localStorage が使えない環境では読み取りは null を返し、書き込みは例外を投げないこと', () => {
  // Given: 読み書きで例外を投げる localStorage
  const fail = () => {
    throw new Error('SecurityError')
  }
  withLocalStorage({ getItem: fail, setItem: fail }, () => {
    // When & Then
    assert.equal(readLocalStorage('key'), null)
    assert.doesNotThrow(() => writeLocalStorage('key', 'value'))
  })
})
