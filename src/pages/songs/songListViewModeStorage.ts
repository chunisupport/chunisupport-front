import { readLocalStorage, writeLocalStorage } from '../../utils/localStorage'
import {
  DEFAULT_SONG_LIST_VIEW_MODE,
  SONG_LIST_VIEW_MODE_STORAGE_KEY,
  type SongListViewMode,
} from './constants'

/**
 * 楽曲一覧の表示形式を localStorage から読み取る。
 *
 * @returns 保存済みの表示形式。未設定・不正値・読み取り失敗時は既定値。
 */
export const readSongListViewMode = (): SongListViewMode => {
  const value = readLocalStorage(SONG_LIST_VIEW_MODE_STORAGE_KEY)
  return value === 'card' || value === 'table' ? value : DEFAULT_SONG_LIST_VIEW_MODE
}

/**
 * 楽曲一覧の表示形式を localStorage へ保存する。
 *
 * @param mode - 保存する表示形式。
 * @returns なし。
 */
export const saveSongListViewMode = (mode: SongListViewMode): void =>
  writeLocalStorage(SONG_LIST_VIEW_MODE_STORAGE_KEY, mode)
