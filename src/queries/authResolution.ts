import { queryOptions } from '@tanstack/solid-query'
import { fetchMe } from '../api/users'
import { resolveAuthSession } from '../usecases/auth/resolveAuthSession'

/** 画面表示用の認証判定queryのkey factory。 */
export const authResolutionQueryKeys = {
  /** @returns 現在のセッションの認証判定のqueryキー。 */
  current: () => ['auth-resolution', 'current'] as const,
}

/**
 * 現在のセッションの認証判定を画面表示用に取得するquery optionsを生成する。
 * 判定結果の共有とセッション世代の管理は `resolveAuthSession` が担うため、画面を離れたら保持しない。
 * 未認証時にログイン画面へ遷移させず、オフライン時も一時停止・自動再試行しない。
 *
 * @returns 認証済み・未認証・判定失敗のいずれかを返すquery options。
 */
export const currentAuthResolutionQueryOptions = () =>
  queryOptions({
    queryKey: authResolutionQueryKeys.current(),
    queryFn: () => resolveAuthSession(() => fetchMe({ redirectOnUnauthorized: false })),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    networkMode: 'always',
  })
