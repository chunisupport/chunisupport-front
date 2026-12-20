import { queryOptions } from '@tanstack/solid-query'
import { fetchApiTokens } from '../api/settings'
import type { ApiTokenListResponse } from '../types/api'

/** APIトークンqueryのkey factory。 */
export const apiTokenQueryKeys = {
  /**
   * 本人のAPIトークン一覧キーを生成する。
   * @param username - ログイン本人のユーザー名。
   * @returns APIトークン一覧キー。
   */
  list: (username: string) => ['users', username, 'api-tokens'] as const,
}

/**
 * 本人のAPIトークン一覧のquery optionsを生成する。
 * 操作結果は一覧を取り直さずに反映するため、フォーカス復帰時は再取得せず、画面を離れたら保持しない。
 *
 * @param username - ログイン本人のユーザー名。
 * @param fetchTokens - APIトークン一覧を取得する関数。
 * @returns APIトークン一覧のquery options。
 */
export const apiTokensQueryOptions = (
  username: string,
  fetchTokens: () => Promise<ApiTokenListResponse> = fetchApiTokens
) =>
  queryOptions({
    queryKey: apiTokenQueryKeys.list(username),
    queryFn: fetchTokens,
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  })
