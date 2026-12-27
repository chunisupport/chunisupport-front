import { Button } from '@kobalte/core/button'
import ArrowUpDown from 'lucide-solid/icons/arrow-up-down'
import Columns3 from 'lucide-solid/icons/columns-3'
import Funnel from 'lucide-solid/icons/funnel'
import type { Component } from 'solid-js'
import { Show } from 'solid-js'
import { AppButton, AppIconButton } from '../../../components/common/AppButton'
import FilterResetHoldIndicator from '../../../components/common/filterReset/FilterResetHoldIndicator'
import { useFilterResetLongPress } from '../../../components/common/filterReset/useFilterResetLongPress'
import { SearchTextField } from '../../../components/common/SearchTextField'
import { isFeatureEnabled } from '../../../lib/featureFlags'
import { FILTER_TOOLBAR_TEXT } from './FilterToolbar.constants'

type FilterButtonTone = 'default' | 'active' | 'difficulty-only' | 'danger'

type FilterToolbarProps = {
  title: string
  onTitleChange: (value: string) => void
  onOpenFilter: () => void
  onResetFilter: () => void
  onOpenSortSettings: () => void
  onOpenColumnSettings: () => void
  titleActive?: boolean
  filterActive?: boolean
  filterButtonTone?: FilterButtonTone
  filterButtonDisabled?: boolean
}

/**
 * フィルター状態に応じたボタンクラスを返す。
 *
 * @param tone - フィルターボタンの強調状態。
 * @returns フィルターボタンへ適用する Tailwind クラス。
 */
const getFilterButtonToneClass = (tone: FilterButtonTone): string => {
  if (tone === 'active') {
    return 'border-action-primary bg-action-primary text-text-inverse hover:bg-action-primary-hover'
  }

  if (tone === 'difficulty-only') {
    return 'border-action-primary bg-action-primary-muted text-action-primary hover:bg-action-primary-muted'
  }

  if (tone === 'danger') {
    return 'border-danger bg-danger text-text-inverse hover:bg-danger-hover'
  }

  return 'border-border-strong bg-surface text-text-muted hover:bg-surface-hover'
}

/** ソート・列設定ボタンにラベルを表示するか。環境は実行中に変わらないため一度だけ判定する。 */
const showButtonLabels = isFeatureEnabled('record_toolbar_labels')

/**
 * レコード一覧の検索欄とフィルター操作ボタンを表示する。
 *
 * @param props - 検索文字列、変更ハンドラー、フィルター・ソート・列設定の操作状態。
 * @returns レコード一覧上部のフィルターツールバー。
 */
const FilterToolbar: Component<FilterToolbarProps> = (props) => {
  const filterButtonTone = () =>
    props.filterButtonTone ?? (props.filterActive ? 'active' : 'default')
  const filterResetLongPress = useFilterResetLongPress({
    isDisabled: () => Boolean(props.filterButtonDisabled),
    onReset: () => props.onResetFilter(),
    onClick: () => props.onOpenFilter(),
  })

  const filterButtonVisualTone = () =>
    filterResetLongPress.hintVisible() ? 'danger' : filterButtonTone()

  /**
   * フィルター状態に応じたボタン表示名を返す。
   *
   * @returns フィルターボタンに付与するアクセシブル名。
   */
  const filterButtonLabel = () =>
    filterButtonTone() === 'default' ? 'フィルター' : 'フィルター適用中'

  return (
    <div
      class={showButtonLabels ? 'mb-2 flex flex-wrap items-center gap-2' : 'mb-2 flex items-center'}
    >
      <div
        class={
          showButtonLabels
            ? 'flex w-full min-w-0 items-center sm:w-auto sm:flex-1'
            : 'flex min-w-0 flex-1 items-center'
        }
      >
        <SearchTextField
          class="min-w-0 flex-1"
          frameClass="rounded-l"
          value={props.title}
          onChange={props.onTitleChange}
          active={Boolean(props.titleActive)}
          ariaLabel="曲名・アーティスト名検索"
          placeholder="曲名・アーティスト名で検索"
        />
        <div class="-ml-px relative shrink-0">
          <Show when={filterResetLongPress.hintVisible()}>
            <FilterResetHoldIndicator
              progress={filterResetLongPress.progress()}
              ready={filterResetLongPress.ready()}
            />
          </Show>
          <Button
            class={`flex h-9.5 w-9.5 shrink-0 touch-none items-center justify-center rounded-r border transition-colors focus:outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:border-border-strong disabled:bg-surface disabled:text-disabled-text disabled:hover:bg-surface ${getFilterButtonToneClass(
              filterButtonVisualTone()
            )}`}
            onClick={filterResetLongPress.handleClick}
            onPointerDown={filterResetLongPress.handlePointerDown}
            onPointerUp={filterResetLongPress.handlePointerUp}
            onPointerCancel={filterResetLongPress.stopPress}
            type="button"
            aria-label={filterButtonLabel()}
            aria-pressed={filterButtonTone() !== 'default'}
            title={filterButtonLabel()}
            disabled={props.filterButtonDisabled}
          >
            <Funnel size={24} aria-hidden="true" />
          </Button>
        </div>
      </div>
      <Show
        when={showButtonLabels}
        fallback={
          <>
            <AppIconButton
              class="ml-2 h-9.5 w-9.5"
              onClick={props.onOpenSortSettings}
              aria-label={FILTER_TOOLBAR_TEXT.sort}
              title={FILTER_TOOLBAR_TEXT.sort}
            >
              <ArrowUpDown size={24} aria-hidden="true" />
            </AppIconButton>
            <AppIconButton
              class="ml-2 h-9.5 w-9.5"
              onClick={props.onOpenColumnSettings}
              aria-label={FILTER_TOOLBAR_TEXT.columnSettings}
              title={FILTER_TOOLBAR_TEXT.columnSettings}
            >
              <Columns3 size={24} aria-hidden="true" />
            </AppIconButton>
          </>
        }
      >
        <div class="flex w-full gap-2 sm:w-auto">
          <AppButton
            variant="surface"
            size="sm"
            class="h-9.5 flex-1 sm:flex-none"
            leftIcon={<ArrowUpDown size={20} aria-hidden="true" />}
            onClick={props.onOpenSortSettings}
          >
            {FILTER_TOOLBAR_TEXT.sort}
          </AppButton>
          <AppButton
            variant="surface"
            size="sm"
            class="h-9.5 flex-1 sm:flex-none"
            leftIcon={<Columns3 size={20} aria-hidden="true" />}
            onClick={props.onOpenColumnSettings}
          >
            {FILTER_TOOLBAR_TEXT.columnSettings}
          </AppButton>
        </div>
      </Show>
    </div>
  )
}

export default FilterToolbar
