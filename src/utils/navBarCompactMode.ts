import { readLocalStorage, writeLocalStorage } from './localStorage'

/** 横バーのコンパクトモードを保存する localStorage のキー */
export const NAV_BAR_COMPACT_MODE_STORAGE_KEY = 'chunisupport-nav-bar-compact-mode'

/**
 * localStorageから横バーのコンパクトモードを読み取る。
 * @returns コンパクトモードが有効なら true。未設定、不正値、読み取り不能の場合は false
 */
export const readNavBarCompactMode = (): boolean =>
  readLocalStorage(NAV_BAR_COMPACT_MODE_STORAGE_KEY) === 'true'

/**
 * 横バーのコンパクトモードをlocalStorageへ保存する。
 * @param enabled コンパクトモードを有効にするか
 * @returns なし
 */
export const saveNavBarCompactMode = (enabled: boolean): void =>
  writeLocalStorage(NAV_BAR_COMPACT_MODE_STORAGE_KEY, String(enabled))
