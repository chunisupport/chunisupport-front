import { createSignal } from 'solid-js'
import {
  readProfileLevelVisible,
  readProfileRankTotalVisible,
  readProfileRankVisible,
  saveProfileLevelVisible,
  saveProfileRankTotalVisible,
  saveProfileRankVisible,
} from '../utils/profileDisplayPreference'

/** プロフィールカードに順位を表示するかを表す共有状態 */
const [profileRankVisible, setProfileRankVisibleSignal] = createSignal(readProfileRankVisible())

/** プロフィールカードの順位に全ユーザー数を添えるかを表す共有状態 */
const [profileRankTotalVisible, setProfileRankTotalVisibleSignal] = createSignal(
  readProfileRankTotalVisible()
)

/** プロフィールカードのレベル表示を共有する。 */
const [profileLevelVisible, setProfileLevelVisibleSignal] = createSignal(readProfileLevelVisible())

export { profileLevelVisible, profileRankTotalVisible, profileRankVisible }

/**
 * 順位の表示を共有状態と永続ストレージへ反映する。
 * @param visible 順位を表示するか
 * @returns なし
 */
export const updateProfileRankVisible = (visible: boolean): void => {
  saveProfileRankVisible(visible)
  setProfileRankVisibleSignal(visible)
}

/**
 * 全ユーザー数の表示を共有状態と永続ストレージへ反映する。
 * @param visible 全ユーザー数を表示するか
 * @returns なし
 */
export const updateProfileRankTotalVisible = (visible: boolean): void => {
  saveProfileRankTotalVisible(visible)
  setProfileRankTotalVisibleSignal(visible)
}

/**
 * レベルの表示を共有状態と永続ストレージへ反映する。
 * @param visible レベルを表示するか
 */
export const updateProfileLevelVisible = (visible: boolean): void => {
  saveProfileLevelVisible(visible)
  setProfileLevelVisibleSignal(visible)
}
