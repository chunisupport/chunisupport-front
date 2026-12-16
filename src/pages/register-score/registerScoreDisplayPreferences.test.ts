import assert from 'node:assert/strict'
import test from 'node:test'
import { REGISTER_SCORE_DISPLAY_PREFERENCES_STORAGE_KEY } from './constants'
import {
  applyRegisterScoreHiddenRows,
  DEFAULT_REGISTER_SCORE_DISPLAY_PREFERENCES,
  normalizeRegisterScoreDisplayPreferences,
  type RegisterScoreDisplayPreferences,
  readRegisterScoreDisplayPreferences,
  resolveRegisterScoreHiddenRows,
  saveRegisterScoreDisplayPreferences,
} from './registerScoreDisplayPreferences'
import type { RegisterScoreAggregateRowVisibility } from './registerScoreStatistics'

/** ALLとMASTERだけ更新がある集計行の初期表示状態 */
const DEFAULT_ROW_VISIBILITY: RegisterScoreAggregateRowVisibility = {
  ALL: true,
  BASIC: false,
  ADVANCED: false,
  EXPERT: false,
  MASTER: true,
  ULTIMA: false,
  WE: false,
}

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
    hiddenTotalHighScoreRows: ['BASIC'],
    hiddenStatisticRows: ['ALL', 'WE'],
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

test('不正な項目だけを既定値で補い、未知の集計行キーを取り除くこと', () => {
  // Given: 一部の項目が不正な保存値
  const value = {
    sortSettings: { primaryKey: 'unknown', primaryDirection: 'desc' },
    hideLampOnlyChanges: 'true',
    showClassEmblem: false,
    hiddenTotalHighScoreRows: ['WE', 'unknown', 'ALL'],
    hiddenStatisticRows: 'MASTER',
  }

  // When: 正規化する
  const preferences = normalizeRegisterScoreDisplayPreferences(value)

  // Then: 正しい項目は残し、不正な項目は既定値にする
  assert.deepEqual(preferences, {
    ...DEFAULT_REGISTER_SCORE_DISPLAY_PREFERENCES,
    sortSettings: { primaryKey: 'none', primaryDirection: 'desc' },
    showClassEmblem: false,
    hiddenTotalHighScoreRows: ['ALL', 'WE'],
    hiddenStatisticRows: [],
  })
})

test('非表示にした集計行は更新があっても初期表示しないこと', () => {
  // Given: 更新があるMASTER行を非表示にしていた設定

  // When: 初期表示状態へ反映する
  const visibility = applyRegisterScoreHiddenRows(DEFAULT_ROW_VISIBILITY, ['MASTER', 'BASIC'])

  // Then: MASTERは非表示、ALLは更新があるので表示、BASICは更新がないので非表示のまま
  assert.deepEqual(visibility, { ...DEFAULT_ROW_VISIBILITY, MASTER: false })
})

test('更新がある行を非表示にした場合は次回以降も非表示にする行として扱うこと', () => {
  // Given: 更新があるALL行を利用者が非表示にした
  const current = { ...DEFAULT_ROW_VISIBILITY, ALL: false }

  // When: 保存する非表示の行を求める
  const hiddenRows = resolveRegisterScoreHiddenRows([], DEFAULT_ROW_VISIBILITY, current)

  // Then: ALLだけを保存し、更新がないため非表示の行は保存しない
  assert.deepEqual(hiddenRows, ['ALL'])
})

test('更新がない行は保存済みの非表示設定を引き継ぎ、表示に切り替えた行は解除すること', () => {
  // Given: BASICとULTIMAを非表示にしていて、今回は両方とも更新がない。ULTIMAだけ利用者が表示に切り替えた
  const current = { ...DEFAULT_ROW_VISIBILITY, ULTIMA: true }

  // When: 保存する非表示の行を求める
  const hiddenRows = resolveRegisterScoreHiddenRows(
    ['BASIC', 'ULTIMA'],
    DEFAULT_ROW_VISIBILITY,
    current
  )

  // Then: BASICは引き継ぎ、ULTIMAは解除する
  assert.deepEqual(hiddenRows, ['BASIC'])
})
