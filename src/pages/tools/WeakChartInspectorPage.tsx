import ScanSearch from 'lucide-solid/icons/scan-search'
import {
  type Component,
  createSignal,
  ErrorBoundary,
  type JSX,
  lazy,
  Show,
  Suspense,
} from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { LoadError, Loading } from '../../components'
import { SegmentedToggleGroup } from '../../components/common/AppTabs'
import { WEAK_CHART_INSPECTOR_PATH } from '../../constants/routes'
import { getToolLink } from '../../constants/tools'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { loadChunkWithFrontendReload } from '../../utils/frontendVersion'
import {
  WEAK_CHART_INSPECTOR_VERSION_LABEL,
  WEAK_CHART_INSPECTOR_VERSION_OPTIONS,
  type WeakChartInspectorVersion,
} from './weakChartInspector.constants'
import {
  readWeakChartInspectorVersion,
  saveWeakChartInspectorVersion,
} from './weakChartInspectorVersionStorage'

/** バージョンごとの表示内容。選んだバージョンだけを読み込むよう遅延 import にする。 */
const VERSION_VIEWS: Record<WeakChartInspectorVersion, Component> = {
  unified: lazy(() => loadChunkWithFrontendReload(() => import('./UnifiedWeakChartInspector'))),
  legacy: lazy(() => loadChunkWithFrontendReload(() => import('./LegacyWeakChartInspector'))),
}

/**
 * 苦手譜面インスペクターの見出しとバージョンの切り替えを表示する。
 * 片方のバージョンが読み込みに失敗しても切り替えられるよう、エラー境界はバージョンごとに作り直す。
 *
 * @returns 選択中のバージョンの分析結果を含むツール画面。
 */
const WeakChartInspectorPage = (): JSX.Element => {
  const tool = getToolLink(WEAK_CHART_INSPECTOR_PATH)
  useDocumentTitle(tool.title)
  const [version, setVersion] = createSignal(readWeakChartInspectorVersion())

  /**
   * 選択したバージョンへ切り替え、次回の表示でも使えるよう保存する。
   *
   * @param next - 選択したバージョン。
   * @returns なし。
   */
  const changeVersion = (next: WeakChartInspectorVersion): void => {
    setVersion(next)
    saveWeakChartInspectorVersion(next)
  }

  return (
    <main class="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4">
      <header class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <ScanSearch class="h-8 w-8 shrink-0 text-action-primary" aria-hidden="true" />
          <h1 class="text-2xl font-semibold">{tool.title}</h1>
        </div>
        <SegmentedToggleGroup
          options={WEAK_CHART_INSPECTOR_VERSION_OPTIONS}
          value={version()}
          onChange={changeVersion}
          ariaLabel={WEAK_CHART_INSPECTOR_VERSION_LABEL}
          itemClass="min-h-10 whitespace-nowrap px-3"
        />
      </header>
      <Show when={version()} keyed>
        {(current) => (
          <ErrorBoundary fallback={(error) => <LoadError error={error} />}>
            <Suspense fallback={<Loading />}>
              <Dynamic component={VERSION_VIEWS[current]} />
            </Suspense>
          </ErrorBoundary>
        )}
      </Show>
    </main>
  )
}

export default WeakChartInspectorPage
