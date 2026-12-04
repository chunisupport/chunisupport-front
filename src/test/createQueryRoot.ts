import { QueryClient, QueryClientProvider } from '@tanstack/solid-query'
import { createComponent, createRoot, untrack } from 'solid-js'

/**
 * テスト用のQueryClientを提供した状態でSolidのルートを作り、Primitiveを生成する。
 * `runSolidBrowserScript` の検証コードから、ブラウザ向けSolidの実行条件で読み込んで使う。
 *
 * @param fn - ルートの破棄関数を受け取り、検証対象を生成する関数。
 * @param client - 利用するQueryClient。省略時は検証ごとに新しく作る。
 * @returns `fn` の戻り値。
 */
export const createQueryRoot = <T>(
  fn: (dispose: () => void) => T,
  client: QueryClient = new QueryClient()
): T =>
  createRoot((dispose) => {
    let result!: T
    createComponent(QueryClientProvider, {
      client,
      get children() {
        // コンポーネントと同じく、子の生成中の読み取りをProviderに追跡させない。
        result = untrack(() => fn(dispose))
        return undefined
      },
    })
    return result
  })
