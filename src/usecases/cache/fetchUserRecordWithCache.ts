import { fetchUserRecord } from '../../api/users'
import {
  readCachedUserRecord,
  saveCachedUserRecord,
} from '../../repositories/userApiCacheRepository'
import type { UserRecordDTO } from '../../types/api'
import { fetchUserApiCacheTimestamps, isAuthenticatedOwnUser } from './userApiCache'

/**
 * ログインユーザー本人の全楽曲レコードを IndexedDB キャッシュ判定付きで取得する。
 *
 * @param username - レコード取得対象のユーザー名。
 * @param signal - 更新前の取得を中止するシグナル。
 * @returns キャッシュ、または API から取得したレコードレスポンス。
 */
export const fetchUserRecordWithCache = async (
  username: string,
  signal?: AbortSignal
): Promise<UserRecordDTO> => {
  if (!(await isAuthenticatedOwnUser(username))) {
    return fetchUserRecord(username, signal)
  }

  let timestamps: Awaited<ReturnType<typeof fetchUserApiCacheTimestamps>>

  try {
    timestamps = await fetchUserApiCacheTimestamps(username)
  } catch {
    return fetchUserRecord(username, signal)
  }

  try {
    const cachedRecord = await readCachedUserRecord({ username, ...timestamps })
    if (cachedRecord) {
      return cachedRecord
    }
  } catch {
    return fetchUserRecord(username, signal)
  }

  const response = await fetchUserRecord(username, signal)
  signal?.throwIfAborted()

  try {
    await saveCachedUserRecord(
      username,
      timestamps.userUpdatedAt,
      timestamps.songsRevision,
      timestamps.statsRevision,
      response
    )
  } catch {
    // IndexedDB への保存失敗は画面表示を止めない。
  }

  return response
}
