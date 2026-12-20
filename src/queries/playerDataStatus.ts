import { queryOptions } from '@tanstack/solid-query'
import { fetchMe, fetchUserProfileSummary } from '../api/users'
import { authSession } from '../stores/authSession'
import { resolveAuthSession } from '../usecases/auth/resolveAuthSession'
import { resolvePlayerDataStatus } from '../usecases/auth/resolvePlayerDataStatus'

/** プレイヤーデータ登録状態queryのkey factory。 */
export const playerDataStatusQueryKeys = {
  /** @returns ログイン中の本人のプレイヤーデータ登録状態のqueryキー。 */
  own: () => ['player-data-status'] as const,
}

/**
 * ログイン状態とプレイヤーデータ登録状態のquery optionsを生成する。
 * 画面のguardと画面本体で判定を共有し、画面を離れたら保持しない。
 * 認証確認を伴うため、オフライン時も一時停止・自動再試行しない。
 *
 * @returns 本人のプレイヤーデータ利用可否のquery options。
 */
export const playerDataStatusQueryOptions = () =>
  queryOptions({
    queryKey: playerDataStatusQueryKeys.own(),
    queryFn: () =>
      resolvePlayerDataStatus({
        resolveAuth: () => resolveAuthSession(() => fetchMe({ redirectOnUnauthorized: false })),
        getUsername: () => authSession.user?.username ?? null,
        fetchProfile: fetchUserProfileSummary,
      }),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    networkMode: 'always',
  })
