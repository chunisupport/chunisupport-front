import { readLocalStorage, writeLocalStorage } from '../../utils/localStorage'
import { REGISTER_SCORE_DISPLAY_PREFERENCES_STORAGE_KEY } from './constants'
import {
  DEFAULT_REGISTER_SCORE_SORT_SETTINGS,
  REGISTER_SCORE_PRIMARY_SORT_OPTIONS,
  REGISTER_SCORE_SORT_DIRECTION_OPTIONS,
  type RegisterScoreSortSettings,
} from './registerScoreSorting'

/**
 * 次回以降の更新差分にも引き継ぐ表示設定。
 *
 * 集計行は更新の有無で毎回初期表示を決めるため、保存しない。
 */
export type RegisterScoreDisplayPreferences = {
  /** 楽曲カードのソート設定 */
  sortSettings: RegisterScoreSortSettings
  /** ランプのみの更新を非表示にするか */
  hideLampOnlyChanges: boolean
  /** クラスエンブレムを表示するか */
  showClassEmblem: boolean
  /** TOTAL HIGH SCOREを表示するか */
  showTotalHighScore: boolean
  /** RECORD STATISTICSを表示するか */
  showRecordStatistics: boolean
}

/** 保存値がない場合の更新差分の表示設定 */
export const DEFAULT_REGISTER_SCORE_DISPLAY_PREFERENCES: RegisterScoreDisplayPreferences = {
  sortSettings: DEFAULT_REGISTER_SCORE_SORT_SETTINGS,
  hideLampOnlyChanges: false,
  showClassEmblem: true,
  showTotalHighScore: true,
  showRecordStatistics: true,
}

/**
 * 保存値の真偽値を読み取る。
 *
 * @param value - 保存値。
 * @param fallback - 真偽値でない場合の値。
 * @returns 真偽値、または既定値。
 */
const normalizeBoolean = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback

/**
 * 保存値を更新差分の表示設定へ正規化する。
 *
 * @param value - JSONとして読み取った保存値。
 * @returns 不正な項目を既定値で補った表示設定。
 */
export const normalizeRegisterScoreDisplayPreferences = (
  value: unknown
): RegisterScoreDisplayPreferences => {
  const fallback = DEFAULT_REGISTER_SCORE_DISPLAY_PREFERENCES
  const source: Partial<Record<keyof RegisterScoreDisplayPreferences, unknown>> =
    typeof value === 'object' && value !== null ? value : {}
  const sortSource: Partial<Record<keyof RegisterScoreSortSettings, unknown>> =
    typeof source.sortSettings === 'object' && source.sortSettings !== null
      ? source.sortSettings
      : {}

  return {
    sortSettings: {
      primaryKey:
        REGISTER_SCORE_PRIMARY_SORT_OPTIONS.find((option) => option.value === sortSource.primaryKey)
          ?.value ?? fallback.sortSettings.primaryKey,
      primaryDirection:
        REGISTER_SCORE_SORT_DIRECTION_OPTIONS.find(
          (option) => option.value === sortSource.primaryDirection
        )?.value ?? fallback.sortSettings.primaryDirection,
    },
    hideLampOnlyChanges: normalizeBoolean(source.hideLampOnlyChanges, fallback.hideLampOnlyChanges),
    showClassEmblem: normalizeBoolean(source.showClassEmblem, fallback.showClassEmblem),
    showTotalHighScore: normalizeBoolean(source.showTotalHighScore, fallback.showTotalHighScore),
    showRecordStatistics: normalizeBoolean(
      source.showRecordStatistics,
      fallback.showRecordStatistics
    ),
  }
}

/**
 * 更新差分の表示設定を localStorage から読み取る。
 *
 * @returns 保存済みの表示設定。未設定・不正値・読み取り失敗時は既定値で補った設定。
 */
export const readRegisterScoreDisplayPreferences = (): RegisterScoreDisplayPreferences => {
  try {
    const value = readLocalStorage(REGISTER_SCORE_DISPLAY_PREFERENCES_STORAGE_KEY)
    return normalizeRegisterScoreDisplayPreferences(value === null ? null : JSON.parse(value))
  } catch {
    return DEFAULT_REGISTER_SCORE_DISPLAY_PREFERENCES
  }
}

/**
 * 更新差分の表示設定を localStorage へ保存する。
 *
 * @param preferences - 保存する表示設定。
 * @returns なし。
 */
export const saveRegisterScoreDisplayPreferences = (
  preferences: RegisterScoreDisplayPreferences
): void =>
  writeLocalStorage(REGISTER_SCORE_DISPLAY_PREFERENCES_STORAGE_KEY, JSON.stringify(preferences))
