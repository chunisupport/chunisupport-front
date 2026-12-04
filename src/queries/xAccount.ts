import { queryOptions } from '@tanstack/solid-query'
import { fetchXAccount } from '../api/xAccount'

/** 連携中の X アカウントqueryのkey factory。 */
export const xAccountQueryKeys = {
  /** @returns ログイン中ユーザーの X アカウントキー。 */
  current: () => ['x-account', 'current'] as const,
}

/**
 * ログイン中ユーザーに連携された X アカウントのquery optionsを生成する。
 * @ID は表示を補うだけなので、取得に失敗した場合は未取得（null）として扱う。
 * 連携・更新のポップアップから戻った際に取り直さないよう、フォーカス復帰時は再取得しない。
 *
 * @param enabled - X でのログインが有効な環境の場合は true。
 * @returns X アカウントのquery options。
 */
export const xAccountQueryOptions = (enabled: boolean) =>
  queryOptions({
    queryKey: xAccountQueryKeys.current(),
    queryFn: () => fetchXAccount().catch(() => null),
    enabled,
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  })
