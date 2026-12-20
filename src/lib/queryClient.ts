import { notifyManager, QueryClient } from '@tanstack/solid-query'

type HttpErrorLike = {
  status?: unknown
}

/**
 * queryエラーを再試行するか判定する。
 *
 * @param failureCount - 既に実行した再試行回数。
 * @param error - query functionが送出したエラー。
 * @returns 一時エラーの初回失敗時だけtrue。
 */
export const shouldRetryQuery = (failureCount: number, error: unknown): boolean => {
  const status =
    typeof error === 'object' && error !== null ? (error as HttpErrorLike).status : undefined

  if (typeof status === 'number' && ((status >= 400 && status < 500) || status === 503)) {
    return false
  }

  return failureCount < 1
}

/**
 * アプリケーション用のQueryClientを生成する。
 *
 * @returns 共通のretry方針を設定したQueryClient。
 */
export const createAppQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetryQuery,
      },
      mutations: {
        retry: false,
      },
    },
  })

/**
 * `setQueryData` などで予約済みのquery更新通知が、購読中の画面へ届くまで待つ。
 * 通知は次のタスクで届くため、保存中表示を先に解除すると古い値で操作できる瞬間ができる。
 *
 * @returns 予約済みの更新通知が届いた後に解決するPromise。
 */
export const waitForQueryNotifications = (): Promise<void> =>
  new Promise((resolve) => notifyManager.schedule(resolve))

/** アプリケーション全体で共有するQueryClient。 */
export const appQueryClient = createAppQueryClient()
