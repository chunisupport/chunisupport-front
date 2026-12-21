import { A } from '@solidjs/router'
import WifiOff from 'lucide-solid/icons/wifi-off'
import Wrench from 'lucide-solid/icons/wrench'
import type { JSX } from 'solid-js'
import { Show } from 'solid-js'
import { API_INDEPENDENT_TOOL_LAYOUT_COPY, SYSTEM_STATUS_LABELS } from '../../constants/maintenance'
import { SITE_NAME } from '../../constants/site'
import { availability } from '../../stores/availability'
import { SiteLogoMark } from '../common/SiteLogoMark'

type ApiIndependentToolLayoutProps = {
  children?: JSX.Element
}

/**
 * メンテナンス中・API接続不能時に、APIに依存しないツールを表示する簡易レイアウト。
 * 認証やお知らせなどAPIを呼ぶ共通ナビゲーションは使わず、状態ラベルからトップページの状態表示へ戻れるようにする。
 *
 * @param props - 表示するツール画面。
 * @returns サイト名とサービス状態を示すヘッダー付きのツール画面。
 */
const ApiIndependentToolLayout = (props: ApiIndependentToolLayoutProps) => {
  const isMaintenance = (): boolean => availability.state.kind === 'maintenance'

  return (
    <div class="min-h-dvh bg-bg text-text">
      <header class="border-b border-border bg-surface">
        <div class="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <span class="flex items-center gap-2 font-semibold">
            <SiteLogoMark class="h-6 w-6 bg-text" />
            {SITE_NAME}
          </span>
          <A
            href="/"
            class="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1 text-sm font-semibold hover:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            title={API_INDEPENDENT_TOOL_LAYOUT_COPY.statusLinkLabel}
          >
            <Show
              when={isMaintenance()}
              fallback={
                <>
                  <WifiOff class="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                  <span>{API_INDEPENDENT_TOOL_LAYOUT_COPY.unavailableStatus}</span>
                </>
              }
            >
              <Wrench class="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              <span>{SYSTEM_STATUS_LABELS.maintenance}</span>
            </Show>
            <span class="sr-only">{API_INDEPENDENT_TOOL_LAYOUT_COPY.statusLinkLabel}</span>
          </A>
        </div>
      </header>
      {props.children}
    </div>
  )
}

export default ApiIndependentToolLayout
