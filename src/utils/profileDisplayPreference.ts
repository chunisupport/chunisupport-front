import { readLocalStorage, writeLocalStorage } from './localStorage'

/** プロフィールカードの順位表示を保存する localStorage のキー */
export const PROFILE_RANK_VISIBLE_STORAGE_KEY = 'chunisupport-profile-rank-visible'
/** プロフィールカードの順位に添える全ユーザー数の表示を保存する localStorage のキー */
export const PROFILE_RANK_TOTAL_VISIBLE_STORAGE_KEY = 'chunisupport-profile-rank-total-visible'

/**
 * プロフィールカードに順位を表示するかを読み取る。
 * @returns 非表示で保存されている場合だけ false。未設定、不正値、読み取り不能の場合は true
 */
export const readProfileRankVisible = (): boolean =>
  readLocalStorage(PROFILE_RANK_VISIBLE_STORAGE_KEY) !== 'false'

/**
 * プロフィールカードに順位を表示するかを保存する。
 * @param visible 順位を表示するか
 * @returns なし
 */
export const saveProfileRankVisible = (visible: boolean): void =>
  writeLocalStorage(PROFILE_RANK_VISIBLE_STORAGE_KEY, String(visible))

/**
 * プロフィールカードの順位に全ユーザー数を添えるかを読み取る。
 * @returns 表示で保存されている場合だけ true。未設定、不正値、読み取り不能の場合は false
 */
export const readProfileRankTotalVisible = (): boolean =>
  readLocalStorage(PROFILE_RANK_TOTAL_VISIBLE_STORAGE_KEY) === 'true'

/**
 * プロフィールカードの順位に全ユーザー数を添えるかを保存する。
 * @param visible 全ユーザー数を表示するか
 * @returns なし
 */
export const saveProfileRankTotalVisible = (visible: boolean): void =>
  writeLocalStorage(PROFILE_RANK_TOTAL_VISIBLE_STORAGE_KEY, String(visible))

/** プロフィールカードのレベル表示を保存する localStorage のキー */
export const PROFILE_LEVEL_VISIBLE_STORAGE_KEY = 'chunisupport-profile-level-visible'

/** レベル表示の設定を読み取り、明示的に非表示にした場合だけ false を返す。 */
export const readProfileLevelVisible = (): boolean =>
  readLocalStorage(PROFILE_LEVEL_VISIBLE_STORAGE_KEY) !== 'false'

/**
 * プロフィールカードのレベル表示設定を保存する。
 * @param visible レベルを表示するか
 */
export const saveProfileLevelVisible = (visible: boolean): void =>
  writeLocalStorage(PROFILE_LEVEL_VISIBLE_STORAGE_KEY, String(visible))
