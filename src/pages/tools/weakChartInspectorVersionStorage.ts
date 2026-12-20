import { readLocalStorage, writeLocalStorage } from '../../utils/localStorage'
import {
  WEAK_CHART_INSPECTOR_DEFAULT_VERSION,
  WEAK_CHART_INSPECTOR_VERSION_STORAGE_KEY,
  type WeakChartInspectorVersion,
} from './weakChartInspector.constants.ts'

/**
 * 苦手譜面インスペクターで選択したバージョンを localStorage から読み取る。
 *
 * @returns 保存済みのバージョン。未設定・不正値・読み取り失敗時は既定のバージョン。
 */
export const readWeakChartInspectorVersion = (): WeakChartInspectorVersion => {
  const value = readLocalStorage(WEAK_CHART_INSPECTOR_VERSION_STORAGE_KEY)
  return value === 'unified' || value === 'legacy' ? value : WEAK_CHART_INSPECTOR_DEFAULT_VERSION
}

/**
 * 苦手譜面インスペクターで選択したバージョンを localStorage へ保存する。
 *
 * @param version - 保存するバージョン。
 * @returns なし。
 */
export const saveWeakChartInspectorVersion = (version: WeakChartInspectorVersion): void =>
  writeLocalStorage(WEAK_CHART_INSPECTOR_VERSION_STORAGE_KEY, version)
