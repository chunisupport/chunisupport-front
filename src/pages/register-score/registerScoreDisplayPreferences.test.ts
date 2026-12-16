import assert from 'node:assert/strict'
import test from 'node:test'
import { REGISTER_SCORE_DISPLAY_PREFERENCES_STORAGE_KEY } from './constants'
import {
  DEFAULT_REGISTER_SCORE_DISPLAY_PREFERENCES,
  normalizeRegisterScoreDisplayPreferences,
  type RegisterScoreDisplayPreferences,
  readRegisterScoreDisplayPreferences,
  saveRegisterScoreDisplayPreferences,
} from './registerScoreDisplayPreferences'

/**
 * localStorage を差し替えた状態で処理を実行する。
 *
 * @param values - localStorage の保存内容。
 * @param run - 差し替え中に実行する処理。
 * @returns なし。
 */
const withLocalStorage = (values: Map<string, string>, run: () => void): void => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
      },
    },
  })
  try {
    run()
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow)
    else Reflect.deleteProperty(globalThis, 'window')
  }
}

test('保存した表示設定を次回の読み取りで復元できること', () => {
  // Given: 既定値から変更した表示設定
  const preferences: RegisterScoreDisplayPreferences = {
    sortSettings: { primaryKey: 'singleRating', primaryDirection: 'desc' },
    hideLampOnlyChanges: true,
    showClassEmblem: false,
    showTotalHighScore: false,
    showRecordStatistics: false,
  }

  withLocalStorage(new Map(), () => {
    // When: 保存してから読み直す
    saveRegisterScoreDisplayPreferences(preferences)
    const restored = readRegisterScoreDisplayPreferences()

    // Then: 保存した設定をそのまま復元する
    assert.deepEqual(restored, preferences)
  })
})

test('保存値がない場合や壊れている場合は既定の表示設定を返すこと', () => {
  // Given: 未保存のストレージと、JSONとして読めない保存値
  const broken = new Map([[REGISTER_SCORE_DISPLAY_PREFERENCES_STORAGE_KEY, '{']])

  // When & Then: どちらも既定値になる
  withLocalStorage(new Map(), () => {
    assert.deepEqual(
      readRegisterScoreDisplayPreferences(),
      DEFAULT_REGISTER_SCORE_DISPLAY_PREFERENCES
    )
  })
  withLocalStorage(broken, () => {
    assert.deepEqual(
      readRegisterScoreDisplayPreferences(),
      DEFAULT_REGISTER_SCORE_DISPLAY_PREFERENCES
    )
  })
})

test('不正な項目だけを既定値で補うこと', () => {
  // Given: 一部の項目が不正な保存値
  const value = {
    sortSettings: { primaryKey: 'unknown', primaryDirection: 'desc' },
    hideLampOnlyChanges: 'true',
    showClassEmblem: false,
  }

  // When: 正規化する
  const preferences = normalizeRegisterScoreDisplayPreferences(value)

  // Then: 正しい項目は残し、不正な項目は既定値にする
  assert.deepEqual(preferences, {
    ...DEFAULT_REGISTER_SCORE_DISPLAY_PREFERENCES,
    sortSettings: { primaryKey: 'none', primaryDirection: 'desc' },
    showClassEmblem: false,
  })
})
