import { QueryClientProvider } from '@tanstack/solid-query'
import type { JSX } from 'solid-js'
import { createAuthenticatedUserQueryLifecycle } from '../hooks/createAuthenticatedUserQueryLifecycle'
import { appQueryClient } from '../lib/queryClient'

type AppQueryProviderProps = {
  /** QueryClientを共有するアプリケーション要素。 */
  children: JSX.Element
}

/**
 * QueryClient配下で認証状態の変化を監視し、旧ユーザーのキャッシュを破棄する。
 *
 * @param props - QueryClient配下のアプリケーション要素。
 * @returns 認証ライフサイクル監視を付与した要素。
 */
const AuthenticatedUserQueryLifecycle = (props: AppQueryProviderProps): JSX.Element => {
  createAuthenticatedUserQueryLifecycle()
  return props.children
}

/**
 * アプリケーション全体へ単一のQueryClientを提供する。
 *
 * @param props - QueryClient配下へ配置するアプリケーション要素。
 * @returns QueryClientProviderで包んだアプリケーション。
 */
export const AppQueryProvider = (props: AppQueryProviderProps): JSX.Element => (
  <QueryClientProvider client={appQueryClient}>
    <AuthenticatedUserQueryLifecycle>{props.children}</AuthenticatedUserQueryLifecycle>
  </QueryClientProvider>
)
