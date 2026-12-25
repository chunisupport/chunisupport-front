import { addMyLockedSong, deleteMyLockedSong } from '../../../api/users'
import { invalidateOwnLockedSongsQuery } from '../../../queries/users'
import type { SongSettingSource } from './createSongDetailSetting'

/** 楽曲全体とULTIMA専用の未解禁設定。 */
export type SongLockedSetting = {
  normal: boolean
  ultima: boolean
}

/**
 * 変更した未解禁設定だけを保存し、レコードやOVER POWERなどが共有する未解禁楽曲一覧を更新する。
 *
 * @param current - 保存前の設定。
 * @param next - 保存する設定。
 * @param source - 設定の所有者と対象楽曲。
 * @returns 保存と一覧の無効化が完了した時に解決するPromise。
 */
export const saveSongLockedSetting = async (
  current: SongLockedSetting,
  next: SongLockedSetting,
  { songId, username }: SongSettingSource
): Promise<void> => {
  for (const isUltima of [false, true]) {
    const key = isUltima ? 'ultima' : 'normal'
    if (current[key] === next[key]) continue
    const request = { id: songId, is_ultima: isUltima }
    if (next[key]) await addMyLockedSong(request)
    else await deleteMyLockedSong(request)
  }
  await invalidateOwnLockedSongsQuery(username)
}
