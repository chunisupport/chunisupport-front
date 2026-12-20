import { queryOptions } from '@tanstack/solid-query'
import { fetchMe, fetchUserProfileSummary } from '../api/users'
import type { UserDTO, UserProfileDTO } from '../types/api'

/** 設定画面の表示データ。 */
export type SettingsSummary = {
  /** ログイン中ユーザーのアカウント情報。 */
  me: UserDTO
  /** ログイン中ユーザーのプロフィール概要。 */
  profile: UserProfileDTO
}

/** 設定画面queryのkey factory。 */
export const settingsQueryKeys = {
  /**
   * 設定画面の表示データキーを生成する。
   * @param username - ログイン中のユーザー名。
   * @returns 設定画面の表示データキー。
   */
  summary: (username: string) => ['users', username, 'settings-summary'] as const,
}

/**
 * 設定画面のアカウント情報とプロフィール概要を取得する。
 *
 * @param username - ログイン中のユーザー名。
 * @returns 設定画面の表示データ。
 */
const fetchSettingsSummary = async (username: string): Promise<SettingsSummary> => {
  const [me, profile] = await Promise.all([
    fetchMe({ redirectOnUnauthorized: false }),
    fetchUserProfileSummary(username),
  ])
  return { me, profile }
}

/**
 * 設定画面の表示データのquery optionsを生成する。
 * 入力中のフォームを読み込み表示へ戻さないよう、フォーカス復帰時は再取得せず、画面を離れたら保持しない。
 *
 * @param username - ログイン中のユーザー名。未ログインの場合は null。
 * @returns 設定画面の表示データのquery options。
 */
export const settingsSummaryQueryOptions = (username: string | null) =>
  queryOptions({
    queryKey: settingsQueryKeys.summary(username ?? ''),
    queryFn: () => fetchSettingsSummary(username ?? ''),
    enabled: username !== null,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
