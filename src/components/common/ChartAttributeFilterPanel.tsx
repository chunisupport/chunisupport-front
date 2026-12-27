import { Dialog } from '@kobalte/core/dialog'
import Funnel from 'lucide-solid/icons/funnel'
import { type Accessor, createSignal, type JSX, Show } from 'solid-js'
import { createChartConstRangeDraft } from '../../hooks/createChartConstRangeDraft'
import type { NameFolderDTO } from '../../types/api'
import type { ChartStatsAttributeFilter, ChartStatsVersionMeta } from '../../utils/chartStats'
import { getShortVersionName, sortVersionsNewestFirst } from '../../utils/versionConverter'
import { AppButton, AppIconButton } from './AppButton'
import { AppDialog } from './AppDialog'
import { toMultiSelectOptions } from './AppMultiSelect'
import ChartConstRangeField from './ChartConstRangeField'
import {
  GenreMultiSelect,
  NameFolderFilterMultiSelect,
  VersionMultiSelect,
} from './DomainMultiSelect'
import FilterResetDialog from './FilterResetDialog'
import FilterResetHoldIndicator from './filterReset/FilterResetHoldIndicator'
import { useFilterResetLongPress } from './filterReset/useFilterResetLongPress'

/** フィルターボタンとダイアログの表示文言。 */
const CHART_ATTRIBUTE_FILTER_COPY = {
  title: 'フィルター',
  active: 'フィルター適用中',
  cancel: 'キャンセル',
  apply: '適用',
  unselected: '未選択',
  holdReset: 'フィルター リセット',
} as const

type ChartAttributeFilterPanelProps<T extends ChartStatsAttributeFilter> = {
  /** ダイアログと操作要素のID接頭辞 */
  idPrefix: string
  /** 現在適用中の条件。レベル・譜面定数・バージョン・ジャンル・楽曲名順のほか、画面固有の条件を含められる */
  filters: T
  /** フィルター確定時の通知先 */
  onChange: (filters: T) => void
  /** リセット時に使う初期条件を生成する */
  createDefault: () => T
  /** 適用中の条件が初期条件から変わっているか判定する */
  isActive: (filters: T) => boolean
  /** 楽曲条件の上に表示する画面固有の入力欄。編集中の条件と、その一部を更新する関数を受け取る */
  children?: (draft: Accessor<T>, update: (changes: Partial<T>) => void) => JSX.Element
  /** ジャンル選択肢 */
  genres: readonly string[]
  /** バージョン選択肢（フルネームと稼働開始日） */
  versions: readonly ChartStatsVersionMeta[]
  /** 楽曲名順フォルダ一覧（表示順） */
  nameFolders: readonly NameFolderDTO[]
  /** 楽曲マスタ取得前など操作を無効化する場合はtrue */
  disabled?: boolean
  /** レベル・譜面定数範囲を表示する場合はtrue */
  showConstFilter: boolean
}

/**
 * 曲名検索に隣接するフィルターボタンと条件編集ダイアログを表示する。
 *
 * @param props - 適用中条件、初期条件、画面固有の入力欄、選択肢、更新通知、無効状態を含む表示設定。
 * @returns 検索欄に隣接するボタンとフィルターダイアログ。
 */
export const ChartAttributeFilterPanel = <T extends ChartStatsAttributeFilter>(
  props: ChartAttributeFilterPanelProps<T>
): JSX.Element => {
  const [open, setOpen] = createSignal(false)
  const [draft, setDraft] = createSignal<T>(props.filters)
  const constRangeDraft = createChartConstRangeDraft({
    get: () => draft(),
    set: (next) => setDraft((current) => ({ ...current, ...next })),
  })
  let triggerButton: HTMLButtonElement | undefined

  /**
   * 開くたびに適用済み条件から編集を開始する。
   *
   * @param nextOpen - 次の開閉状態。
   * @returns なし。
   */
  const handleOpenChange = (nextOpen: boolean): void => {
    if (nextOpen) {
      setDraft(() => props.filters)
      constRangeDraft.sync(props.filters.constRange)
    }
    setOpen(nextOpen)
  }

  const active = () => props.isActive(props.filters)
  const filterResetLongPress = useFilterResetLongPress({
    isDisabled: () => Boolean(props.disabled),
    onReset: () => props.onChange(props.createDefault()),
    onClick: () => handleOpenChange(true),
  })

  /**
   * 下書きの指定条件だけを更新する。
   *
   * @param changes - 変更する条件。
   * @returns なし。
   */
  const update = (changes: Partial<T> | Partial<ChartStatsAttributeFilter>): void => {
    setDraft((current) => ({ ...current, ...changes }))
  }

  /** バージョン選択肢（稼働開始日の新しい順） */
  const versionNames = () => sortVersionsNewestFirst(props.versions).map((version) => version.name)

  return (
    <AppDialog
      open={open()}
      onOpenChange={handleOpenChange}
      size="md"
      height="tall"
      contentId={`${props.idPrefix}-filter-dialog`}
      onCloseAutoFocus={(event) => {
        event.preventDefault()
        triggerButton?.focus()
      }}
      title={CHART_ATTRIBUTE_FILTER_COPY.title}
      headerActions={
        <FilterResetDialog
          onReset={() => {
            const defaultFilter = props.createDefault()
            setDraft(() => defaultFilter)
            constRangeDraft.sync(defaultFilter.constRange)
          }}
          showShortcutHint={false}
        />
      }
      scroll="fill"
      trigger={
        <div class="-ml-px relative shrink-0">
          <Show when={filterResetLongPress.hintVisible()}>
            <FilterResetHoldIndicator
              progress={filterResetLongPress.progress()}
              ready={filterResetLongPress.ready()}
              holdingLabel={CHART_ATTRIBUTE_FILTER_COPY.holdReset}
            />
          </Show>
          <AppIconButton
            ref={(element: HTMLButtonElement) => {
              triggerButton = element
            }}
            tone={filterResetLongPress.hintVisible() ? 'danger' : active() ? 'primary' : 'surface'}
            class="h-9.5 w-9.5 touch-none rounded-l-none rounded-r focus-visible:z-10"
            onClick={filterResetLongPress.handleClick}
            onPointerDown={filterResetLongPress.handlePointerDown}
            onPointerUp={filterResetLongPress.handlePointerUp}
            onPointerCancel={filterResetLongPress.stopPress}
            aria-label={
              active() ? CHART_ATTRIBUTE_FILTER_COPY.active : CHART_ATTRIBUTE_FILTER_COPY.title
            }
            aria-pressed={active()}
            aria-haspopup="dialog"
            aria-expanded={open()}
            aria-controls={`${props.idPrefix}-filter-dialog`}
            title={
              active() ? CHART_ATTRIBUTE_FILTER_COPY.active : CHART_ATTRIBUTE_FILTER_COPY.title
            }
            disabled={props.disabled}
          >
            <Funnel size={24} aria-hidden="true" />
          </AppIconButton>
        </div>
      }
      footer={
        <div class="mt-6 flex justify-end gap-2">
          <Dialog.CloseButton as={AppButton}>
            {CHART_ATTRIBUTE_FILTER_COPY.cancel}
          </Dialog.CloseButton>
          <AppButton
            variant="primary"
            onClick={() => {
              props.onChange(draft())
              setOpen(false)
            }}
          >
            {CHART_ATTRIBUTE_FILTER_COPY.apply}
          </AppButton>
        </div>
      }
    >
      <div class="space-y-4">
        {props.children?.(draft, update)}
        <Show when={props.showConstFilter}>
          <ChartConstRangeField idPrefix={props.idPrefix} {...constRangeDraft.fieldProps} />
        </Show>
        <GenreMultiSelect
          options={toMultiSelectOptions(props.genres)}
          selected={draft().genres ?? [...props.genres]}
          onChange={(value) =>
            update({
              genres: value.length > 0 && value.length === props.genres.length ? null : [...value],
            })
          }
          placeholder={CHART_ATTRIBUTE_FILTER_COPY.unselected}
        />
        <VersionMultiSelect
          options={toMultiSelectOptions(versionNames(), getShortVersionName)}
          selected={draft().versions ?? versionNames()}
          onChange={(value) =>
            update({
              versions:
                value.length > 0 && value.length === versionNames().length ? null : [...value],
            })
          }
          placeholder={CHART_ATTRIBUTE_FILTER_COPY.unselected}
        />
        <NameFolderFilterMultiSelect
          nameFolders={props.nameFolders}
          selected={draft().nameFolders}
          onChange={(value) => update({ nameFolders: value })}
          placeholder={CHART_ATTRIBUTE_FILTER_COPY.unselected}
        />
      </div>
    </AppDialog>
  )
}
