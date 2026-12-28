import { Button } from '@kobalte/core/button'
import ArrowUpDown from 'lucide-solid/icons/arrow-up-down'
import Columns3 from 'lucide-solid/icons/columns-3'
import Funnel from 'lucide-solid/icons/funnel'
import type { Component } from 'solid-js'
import { Show } from 'solid-js'
import { AppButton } from '../../../components/common/AppButton'
import FilterResetHoldIndicator from '../../../components/common/filterReset/FilterResetHoldIndicator'
import { useFilterResetLongPress } from '../../../components/common/filterReset/useFilterResetLongPress'
import { SearchTextField } from '../../../components/common/SearchTextField'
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
    <div class="mb-2 flex flex-wrap items-center gap-2">
      <div class="flex w-full min-w-0 items-center sm:w-auto sm:flex-1">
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
    </div>
  )
}

export default FilterToolbar
