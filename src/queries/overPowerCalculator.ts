import { queryOptions } from '@tanstack/solid-query'
import { fetchUserLockedSongs, fetchUserProfileSummary } from '../api/users'
import { fetchGenres, fetchVersions } from './masterData'
import { fetchNameFolders } from './nameFolders'
import { fetchUserRecordQuery } from './users'

/** OVER POWER計算機queryのkey factory。 */
export const overPowerCalculatorQueryKeys = {
  /**
   * 本人データの取り込みキーを生成する。
   * @param username - 取り込み対象の本人のユーザー名。
   * @returns 取り込みqueryのキー。
   */
  importedBase: (username: string) => ['over-power-calculator', username, 'imported'] as const,
}

/**
 * OVER POWER計算機に取り込む本人のレコード・マスタ・未解禁楽曲・プロフィールを取得する。
 *
 * @param username - 取り込み対象の本人のユーザー名。
 * @returns 計算機の初期値に使う取り込みデータ。
 */
const fetchOverPowerCalculatorImportedBase = async (username: string) => {
  const [record, versions, lockedSongs, genres, nameFolders, profile] = await Promise.all([
    fetchUserRecordQuery(username),
    fetchVersions(),
    fetchUserLockedSongs(username),
    fetchGenres(),
    fetchNameFolders(),
    fetchUserProfileSummary(username),
  ])
  return {
    username,
    record,
    versions: versions.versions,
    lockedSongs: lockedSongs.items,
    genres,
    nameFolders,
    player: profile.player,
  }
}

/**
 * OVER POWER計算機の取り込みデータのquery optionsを生成する。
 * 本人データのため画面を離れたら保持せず、計算結果の作り直しを避けるためフォーカス復帰時は再取得しない。
 *
 * @param username - 取り込み対象の本人のユーザー名。未登録・判定中は null。
 * @returns 取り込みデータのquery options。
 */
export const overPowerCalculatorImportedBaseQueryOptions = (username: string | null) =>
  queryOptions({
    queryKey: overPowerCalculatorQueryKeys.importedBase(username ?? ''),
    queryFn: () => fetchOverPowerCalculatorImportedBase(username ?? ''),
    enabled: username !== null,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
