import { type QueryClient, queryOptions } from '@tanstack/solid-query'
import { fetchGoals } from '../api/goals'
import { appQueryClient } from '../lib/queryClient'
import { getAuthenticatedUser } from '../stores/authSession'
import { fetchQueryWithRestartOnRemoval } from './fetchQueryWithRestartOnRemoval'

/** 本人の目標を画面間で再利用する期間。 */
const OWN_GOALS_STALE_TIME_MS = 60 * 1_000

/** 目標queryのkey factory。 */
export const goalQueryKeys = {
  /**
   * 本人の目標一覧キーを生成する。
   * @param username - ログイン本人のユーザー名。未ログイン時は null。
   * @returns ユーザー別の目標一覧キー。
   */
  own: (username: string | null) => ['own-goals', username] as const,
}

/**
 * 取得対象が現在の本人と異なる場合に処理を中断する。
 * @param username - 目標一覧キーのユーザー名。
 * @returns なし。
 */
const assertOwnGoalsUser = (username: string | null): void => {
  if (username === null || getAuthenticatedUser()?.username !== username) {
    throw new DOMException('認証アカウントが変更されました', 'AbortError')
  }
}

/**
 * 本人の目標一覧を取得するquery optionsを生成する。
 * @param username - ログイン本人のユーザー名。取得不要なら null。
 * @returns 目標一覧画面とランダム選曲で共有するquery options。
 */
export const ownGoalsQueryOptions = (username: string | null) =>
  queryOptions({
    queryKey: goalQueryKeys.own(username),
    queryFn: async ({ signal }) => {
      assertOwnGoalsUser(username)
      const goals = await fetchGoals(signal)
      assertOwnGoalsUser(username)
      return goals
    },
    enabled: username !== null,
    staleTime: OWN_GOALS_STALE_TIME_MS,
    networkMode: 'always',
    retry: false,
  })

/**
 * 本人の目標一覧を共通QueryClient経由で取得する。
 * キャッシュ削除で中断された場合は、取得対象が引き続き本人である場合に限り再取得する。
 * @param username - ログイン本人のユーザー名。
 * @returns 保存済みの目標一覧。
 */
export const fetchOwnGoalsQuery = (username: string) =>
  fetchQueryWithRestartOnRemoval(ownGoalsQueryOptions(username))

/**
 * 保存前の応答を破棄し、本人の目標一覧を次回の取得で更新する。
 * @param username - 目標を変更した本人のユーザー名。
 * @returns 無効化と、購読中の場合は再取得の完了を表すPromise。
 */
export const invalidateOwnGoalsQuery = async (username: string): Promise<void> => {
  const queryFilter = { queryKey: goalQueryKeys.own(username), exact: true }
  await appQueryClient.cancelQueries(queryFilter)
  await appQueryClient.invalidateQueries(queryFilter)
}

/**
 * 本人の目標一覧queryを取得中の応答ごと破棄する。
 * @param queryClient - 対象のQueryClient。
 * @param username - 破棄するユーザー名。
 * @returns なし。
 */
export const removeOwnGoalsQuery = (queryClient: QueryClient, username: string) => {
  queryClient.removeQueries({ queryKey: goalQueryKeys.own(username), exact: true })
}
