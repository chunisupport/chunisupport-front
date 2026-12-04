import { queryOptions } from '@tanstack/solid-query'
import { fetchUserProfileSummary, fetchUserRatingOpHistory } from '../api/users'
import type { PlayerMetricHistoryEntryDTO, UserProfileDTO } from '../types/api'
import { isPlayerMetricHistoryNotFoundError } from '../utils/playerMetricHistory'

/** 公式指標履歴ページの表示データ。 */
export type UserStatsPageData = {
  /** 公開プロフィール。 */
  profile: UserProfileDTO
  /** 公式指標履歴。プレイヤーデータや履歴がない場合は空配列。 */
  entries: PlayerMetricHistoryEntryDTO[]
}

/** 公式指標履歴ページqueryのkey factory。 */
export const userStatsQueryKeys = {
  /**
   * ユーザー別の公式指標履歴ページキーを生成する。
   * @param username - 表示対象の公開ユーザー名。
   * @returns 公式指標履歴ページキー。
   */
  page: (username: string) => ['users', username, 'metric-history-page'] as const,
}

/**
 * 公式指標履歴APIを取得し、履歴未作成を空配列へ変換する。
 *
 * @param username - 履歴を取得する公開ユーザー名。
 * @returns 公式指標履歴。履歴がまだ存在しない場合は空配列。
 */
const fetchMetricHistoryEntries = async (
  username: string
): Promise<PlayerMetricHistoryEntryDTO[]> => {
  try {
    return (await fetchUserRatingOpHistory(username)).entries
  } catch (error) {
    if (isPlayerMetricHistoryNotFoundError(error)) return []
    throw error
  }
}

/**
 * 公開プロフィールの存在と公式指標履歴を順に取得する。
 *
 * @param username - 表示対象の公開ユーザー名。
 * @returns 公式指標履歴ページの表示データ。
 */
const fetchUserStatsPageData = async (username: string): Promise<UserStatsPageData> => {
  const profile = await fetchUserProfileSummary(username)
  return {
    profile,
    entries: profile.player ? await fetchMetricHistoryEntries(username) : [],
  }
}

/**
 * 公式指標履歴ページのquery optionsを生成する。
 * 公開設定と閲覧者の権限で内容が変わるため、画面を離れたら保持しない。
 *
 * @param username - 表示対象の公開ユーザー名。
 * @returns 公開プロフィールと公式指標履歴のquery options。
 */
export const userStatsPageQueryOptions = (username: string) =>
  queryOptions({
    queryKey: userStatsQueryKeys.page(username),
    queryFn: () => fetchUserStatsPageData(username),
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
