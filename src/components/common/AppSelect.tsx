import type { SelectRootItemComponentProps, SelectRootProps } from '@kobalte/core/select'
import { Select } from '@kobalte/core/select'
import Check from 'lucide-solid/icons/check'
import ChevronDown from 'lucide-solid/icons/chevron-down'
import type { JSX } from 'solid-js'
import { createSignal, Show, splitProps } from 'solid-js'

type KobalteSingleSelectProps<T> = Omit<
  SelectRootProps<T>,
  | 'children'
  | 'class'
  | 'defaultValue'
  | 'fitViewport'
  | 'gutter'
  | 'itemComponent'
  | 'multiple'
  | 'onChange'
  | 'sameWidth'
  | 'value'
> & {
  /** 現在選択されている値 */
  value?: T | null
  /** 非制御時に初期選択する値 */
  defaultValue?: T
  /** 選択値が変更されたときの通知先 */
  onChange?: (value: T | null) => void
}

export type AppSelectLabelVariant = 'visible' | 'srOnly'

export type AppSelectProps<T> = KobalteSingleSelectProps<T> & {
  /** Select のルートに適用する Tailwind クラス */
  rootClass?: string
  /** 入力欄のラベル */
  label?: JSX.Element
  /** ラベルを表示するかスクリーンリーダー専用にするか */
  labelVariant?: AppSelectLabelVariant
  /** 補足説明として表示する内容 */
  description?: JSX.Element
  /** エラーとして表示する内容 */
  errorMessage?: JSX.Element
  /** 選択肢と選択中の値を表示用ラベルへ変換する処理 */
  formatLabel?: (option: T) => JSX.Element
  /** 選択肢のラベル下に小さく表示する補足へ変換する処理。空値を返した選択肢には表示しない */
  formatItemDescription?: (option: T) => JSX.Element
  /** Trigger に追加で適用する Tailwind クラス */
  triggerClass?: string
  /** Trigger に付与する id */
  triggerId?: string
  /** Trigger の補足説明として関連付ける外部要素の id */
  triggerDescriptionId?: string
  /** Value に追加で適用する Tailwind クラス */
  valueClass?: string
  /** Item に追加で適用する Tailwind クラス */
  itemClass?: string
  /** Content に追加で適用する Tailwind クラス */
  contentClass?: string
  /** Content の z-index を調整する Tailwind クラス */
  contentZIndexClass?: string
  /** ダイアログ内から選択肢を開く場合のポータル配置先。 */
  portalMount?: HTMLElement
  /** Listbox に追加で適用する Tailwind クラス */
  listboxClass?: string
}

export type FormSelectProps<T> = Omit<AppSelectProps<T>, 'labelVariant'> & {
  /** フォーム項目として表示するラベル */
  label: JSX.Element
}

const APP_SELECT_TRIGGER_CLASS =
  'flex w-full items-center rounded border border-border-strong bg-surface px-3 py-2 text-left text-sm hover:border-input-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60'

const APP_SELECT_VALUE_CLASS =
  'min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap data-placeholder-shown:text-text-subtle'

/** AppSelect の選択肢に適用する状態別スタイル */
const APP_SELECT_ITEM_CLASS =
  'cursor-pointer px-3 py-2 text-sm text-text outline-none transition-colors [&:not([data-selected]):hover]:bg-surface-muted [&:not([data-selected])[data-highlighted]]:bg-surface-muted data-disabled:pointer-events-none data-disabled:opacity-50 data-[selected]:bg-action-primary-muted data-[selected]:font-medium data-[selected]:text-action-primary [&[data-selected]:hover]:bg-select-selected-hover-bg [&[data-selected][data-highlighted]]:bg-select-selected-hover-bg'

const APP_SELECT_CONTENT_BASE_CLASS =
  'max-h-90 w-[--kb-select-content-width] overflow-auto rounded border border-border bg-surface shadow-md'

const DEFAULT_APP_SELECT_CONTENT_Z_INDEX_CLASS = 'z-60'

/**
 * 選択肢を既定の表示ラベルへ変換する。
 *
 * @param option - 表示対象の選択肢。
 * @returns Select 内に表示する文字列。
 */
const formatDefaultSelectLabel = <T,>(option: T): string => String(option)

/**
 * 単一選択 Select の選択肢表示を組み立てる。
 *
 * @param props - 選択肢と表示ラベル・補足の生成に使う設定。
 * @returns Kobalte Select.Item の JSX 要素。
 */
const renderAppSelectItem = <T,>(props: {
  item: SelectRootItemComponentProps<T>['item']
  formatLabel: (option: T) => JSX.Element
  formatDescription?: (option: T) => JSX.Element
  itemClass?: string
}): JSX.Element => (
  <Select.Item item={props.item} class={`${APP_SELECT_ITEM_CLASS} ${props.itemClass ?? ''}`}>
    <div class="flex items-center gap-2">
      <span class="inline-flex w-4 justify-center text-action-primary">
        <Select.ItemIndicator>
          <Check class="h-3.5 w-3.5" aria-hidden="true" />
        </Select.ItemIndicator>
      </span>
      <div>
        <Select.ItemLabel>{props.formatLabel(props.item.rawValue)}</Select.ItemLabel>
        <Show when={props.formatDescription?.(props.item.rawValue)}>
          {(description) => (
            <Select.ItemDescription class="text-xs font-normal text-text-muted">
              {description()}
            </Select.ItemDescription>
          )}
        </Show>
      </div>
    </div>
  </Select.Item>
)

/**
 * アプリ全体で使う単一選択 Select を表示する。
 * 非表示ラベルの配置基準をルート内に保ち、祖先のスクロール範囲への溢れを防ぐ。
 * Kobalte は選択肢の配列が差し替わると選択中のキーを再設定し、既定では値が同じでも onChange を呼ぶ。
 * 再取得で選択肢が更新されるたびに保存処理が走らないよう、選択が変わった時だけ onChange を呼ぶ。
 *
 * @param props - 選択肢、選択値、ラベル、表示変換、Kobalte Select の属性。
 * @returns 共通スタイルを適用した Kobalte Select。
 */
export const AppSelect = <T,>(props: AppSelectProps<T>): JSX.Element => {
  const [contentRef, setContentRef] = createSignal<HTMLElement>()
  const [local, selectProps] = splitProps(props, [
    'rootClass',
    'label',
    'labelVariant',
    'description',
    'errorMessage',
    'formatLabel',
    'formatItemDescription',
    'triggerClass',
    'triggerId',
    'triggerDescriptionId',
    'valueClass',
    'itemClass',
    'contentClass',
    'contentZIndexClass',
    'portalMount',
    'listboxClass',
  ])
  const formatLabel = (option: T): JSX.Element =>
    local.formatLabel?.(option) ?? formatDefaultSelectLabel(option)

  return (
    <Select<T>
      allowDuplicateSelectionEvents={false}
      {...selectProps}
      class={`relative ${local.rootClass ?? ''}`}
      gutter={0}
      multiple={false}
      sameWidth
      fitViewport
      itemComponent={(itemProps) =>
        renderAppSelectItem({
          item: itemProps.item,
          formatLabel,
          formatDescription: local.formatItemDescription,
          itemClass: local.itemClass,
        })
      }
    >
      <Show when={local.label}>
        {(label) => (
          <Select.Label
            class={
              local.labelVariant === 'srOnly' ? 'sr-only' : 'mb-1 block text-sm text-text-muted'
            }
          >
            {label()}
          </Select.Label>
        )}
      </Show>
      <Select.Trigger
        id={local.triggerId}
        aria-describedby={local.triggerDescriptionId}
        aria-invalid={selectProps.validationState === 'invalid' ? true : undefined}
        class={`${APP_SELECT_TRIGGER_CLASS} ${local.triggerClass ?? ''}`}
      >
        <Select.Value<T> class={`${APP_SELECT_VALUE_CLASS} ${local.valueClass ?? ''}`}>
          {(state) => {
            const selectedOption = state.selectedOption()
            return selectedOption === null || selectedOption === undefined
              ? undefined
              : formatLabel(selectedOption)
          }}
        </Select.Value>
        <Select.Icon class="text-text-subtle">
          <ChevronDown class="h-4 w-4" aria-hidden="true" />
        </Select.Icon>
      </Select.Trigger>
      <Show when={local.description}>
        {(description) => (
          <Select.Description class="mt-1 text-xs text-text-muted">
            {description()}
          </Select.Description>
        )}
      </Show>
      <Show when={local.errorMessage}>
        {(errorMessage) => (
          <Select.ErrorMessage class="mt-1 text-xs text-danger">
            {errorMessage()}
          </Select.ErrorMessage>
        )}
      </Show>
      <Select.Portal mount={local.portalMount}>
        <Select.Content
          ref={setContentRef}
          class={`${local.contentZIndexClass ?? DEFAULT_APP_SELECT_CONTENT_Z_INDEX_CLASS} ${
            APP_SELECT_CONTENT_BASE_CLASS
          } ${local.contentClass ?? ''}`}
        >
          <Select.Listbox class={local.listboxClass} scrollRef={contentRef} />
        </Select.Content>
      </Select.Portal>
    </Select>
  )
}

/**
 * フォーム項目として使う単一選択 Select を表示する。
 *
 * @param props - 表示ラベルを必須にした AppSelect の設定。
 * @returns ラベルを画面表示する AppSelect。
 */
export const FormSelect = <T,>(props: FormSelectProps<T>): JSX.Element => (
  <AppSelect<T> {...props} labelVariant="visible" />
)
