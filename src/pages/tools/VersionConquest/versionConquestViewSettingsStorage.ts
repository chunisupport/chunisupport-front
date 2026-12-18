import { readLocalStorage, writeLocalStorage } from '../../../utils/localStorage'
import {
  normalizeVersionConquestViewSettings,
  type VersionConquestViewSettings,
} from '../../../utils/versionConquest'
import {
  VERSION_CONQUEST_ACHIEVEMENTS,
  VERSION_CONQUEST_DEFAULT_VIEW_SETTINGS,
  VERSION_CONQUEST_VIEW_SETTINGS_STORAGE_KEY,
} from './constants'

/**
 * バージョン制覇の表示設定を localStorage から読み取る。
 *
 * @returns 保存済みの表示設定。未設定・不正値・読み取り失敗時は既定値で補った設定。
 */
export const readVersionConquestViewSettings = (): VersionConquestViewSettings => {
  try {
    const value = readLocalStorage(VERSION_CONQUEST_VIEW_SETTINGS_STORAGE_KEY)
    return normalizeVersionConquestViewSettings(
      value === null ? null : JSON.parse(value),
      VERSION_CONQUEST_ACHIEVEMENTS,
      VERSION_CONQUEST_DEFAULT_VIEW_SETTINGS
    )
  } catch {
    return VERSION_CONQUEST_DEFAULT_VIEW_SETTINGS
  }
}

/**
 * バージョン制覇の表示設定を localStorage へ保存する。
 *
 * @param settings - 保存する表示設定。
 * @returns なし。
 */
export const saveVersionConquestViewSettings = (settings: VersionConquestViewSettings): void =>
  writeLocalStorage(VERSION_CONQUEST_VIEW_SETTINGS_STORAGE_KEY, JSON.stringify(settings))
