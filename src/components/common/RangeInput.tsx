import { TextField } from '@kobalte/core/text-field'
import type { JSX } from 'solid-js'
import { createUniqueId, Show } from 'solid-js'
import { createNormalizedInput } from '../../hooks/createNormalizedInput'
import { AppSelect, type AppSelectProps } from './AppSelect'

/** 範囲の開始側フィールドに使うスクリーンリーダー向け接尾辞 */
export const RANGE_START_LABEL_SUFFIX = 'ここから'

/** 範囲の終了側フィールドに使うスクリーンリーダー向け接尾辞 */
export const RANGE_END_LABEL_SUFFIX = 'ここまで'

/** 範囲区切りアイコンのアクセシビリティ用ラベル */
const RANGE_SEPARATOR_LABEL = '範囲'

/** 範囲区切りとして画面に表示する文字 */
const RANGE_SEPARATOR_SYMBOL = '～'

/** 範囲入力の左右フィールド配置に使う共通グリッドクラス */
const RANGE_CONTROL_ROW_CLASS = 'grid grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)] items-end gap-2'

/** 狭い画面では縦積みし、sm 以上で横並びにする範囲入力用グリッドクラス */
const STACKED_RANGE_CONTROL_ROW_CLASS =
  'grid grid-cols-1 gap-1 sm:grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)] sm:items-end sm:gap-2'

type RangeControlRowProps = {
  /** 左側に表示する範囲開始フィールド */
  start: JSX.Element
  /** 右側に表示する範囲終了フィールド */
  end: JSX.Element
  /** 狭い画面で開始・終了フィールドを縦積みするか（日付入力など固有幅が広い要素向け） */
  stackOnMobile?: boolean
  /** 追加で適用する Tailwind クラス */
  class?: string
}

type RangeTextFieldProps = {
  /** 入力欄の id */
  id: string
  /** name 属性。未指定の場合は id を使う */
  name?: string
  /** スクリーンリーダー向けラベル */
  label: JSX.Element
  /** 現在の入力値 */
  value: string
  /** 空欄に表示する入力の目安 */
  placeholder?: string
  /** 入力モード */
  inputMode?: JSX.InputHTMLAttributes<HTMLInputElement>['inputMode']
  /** pattern 属性 */
  pattern?: string
  /** 入力欄を無効化するか */
  disabled?: boolean
  /** エラー状態として扱うか */
  invalid?: boolean
  /** 正規化済みの入力値の通知。onInput がある場合は呼ばれない */
  onChange?: (value: string) => void
  /** 正規化済みの入力値の通知。指定すると onChange の代わりに呼ばれる */
  onInput?: (value: string) => void
  /** 入力値を通知前に正規化する処理。null を返すと入力を無視する */
  normalizeInput?: (value: string) => string | null
  /** 入力確定時の値を通知する処理 */
  onCommit?: (value: string) => void
}

type TextRangeInputProps = {
  /** 入力欄の見出し */
  title?: JSX.Element
  /** 見出しに適用する Tailwind クラス */
  titleClass?: string
  /** 開始側のテキスト入力設定 */
  start: RangeTextFieldProps
  /** 終了側のテキスト入力設定 */
  end: RangeTextFieldProps
  /** 入力欄に適用する Tailwind クラス */
  inputClass: string
  /** エラーメッセージ */
  errorMessage?: JSX.Element
  /** 追加で適用する Tailwind クラス */
  class?: string
}

type SelectRangeEndpointProps<T> = {
  /** 現在選択されている値 */
  value: T
  /** スクリーンリーダー向けラベル */
  label: JSX.Element
  /** 選択値が変更されたときの通知先 */
  onChange: (value: T) => void
}

export type SelectRangeInputProps<T> = Pick<
  AppSelectProps<T>,
  | 'contentClass'
  | 'contentZIndexClass'
  | 'disabled'
  | 'formatLabel'
  | 'itemClass'
  | 'listboxClass'
  | 'options'
  | 'placeholder'
  | 'triggerClass'
  | 'valueClass'
> & {
  /** 入力欄の見出し */
  title?: JSX.Element
  /** 開始側の Select 設定 */
  start: SelectRangeEndpointProps<T>
  /** 終了側の Select 設定 */
  end: SelectRangeEndpointProps<T>
  /** エラーメッセージ */
  errorMessage?: JSX.Element
  /** 追加で適用する Tailwind クラス */
  class?: string
}

/**
 * 範囲入力の左右フィールドをつなぐ区切り記号を表示する。
 *
 * @param props - 狭い画面で縦積みする際の高さ調整フラグ。
 * @returns 範囲を表す装飾記号。
 */
export const RangeSeparator = (props?: { compactOnMobile?: boolean }): JSX.Element => (
  <div
    class={`flex shrink-0 items-center justify-center self-end text-lg font-medium leading-none text-text-muted ${
      props?.compactOnMobile ? 'h-5 sm:h-10' : 'h-10'
    }`}
  >
    <span aria-hidden="true">{RANGE_SEPARATOR_SYMBOL}</span>
    <span class="sr-only">{RANGE_SEPARATOR_LABEL}</span>
  </div>
)

/**
 * 範囲入力の左右フィールドと区切り記号を同じレイアウトで表示する。
 *
 * @param props - 左右フィールド、狭い画面での縦積み指定、追加クラス。
 * @returns 範囲入力用のレイアウト。
 */
export const RangeControlRow = (props: RangeControlRowProps): JSX.Element => (
  <div
    class={`${props.stackOnMobile ? STACKED_RANGE_CONTROL_ROW_CLASS : RANGE_CONTROL_ROW_CLASS} ${props.class ?? ''}`}
  >
    <div class="min-w-0">{props.start}</div>
    <RangeSeparator compactOnMobile={props.stackOnMobile} />
    <div class="min-w-0">{props.end}</div>
  </div>
)

/**
 * 範囲入力の片側に表示する Kobalte TextField を組み立てる。
 *
 * 入力は createNormalizedInput で正規化し、拒否した入力や IME 変換中の書き戻しを防ぐ。
 * フォーカスが外れたときは、変換中の入力を確定させてから onCommit へ通知する。
 *
 * @param props - テキスト入力欄の設定と入力欄のクラス。
 * @returns 範囲入力用のテキストフィールド。
 */
const RangeTextField = (props: { field: RangeTextFieldProps; inputClass: string }): JSX.Element => {
  const input = createNormalizedInput({
    value: () => props.field.value,
    normalizeInput: (value) => normalizeRangeTextFieldValue(props.field, value),
    onChange: (value) => (props.field.onInput ?? props.field.onChange)?.(value),
  })

  return (
    <TextField {...input.rootProps} class="w-full">
      <TextField.Label class="sr-only" for={props.field.id}>
        {props.field.label}
      </TextField.Label>
      <TextField.Input
        id={props.field.id}
        name={props.field.name ?? props.field.id}
        type="text"
        class={props.inputClass}
        placeholder={props.field.placeholder}
        inputMode={props.field.inputMode}
        pattern={props.field.pattern}
        autocomplete="off"
        disabled={props.field.disabled}
        aria-invalid={props.field.invalid ? 'true' : 'false'}
        onCompositionStart={input.inputProps.onCompositionStart}
        onCompositionEnd={input.inputProps.onCompositionEnd}
        onFocus={(event) => event.currentTarget.select()}
        onBlur={(event) => {
          input.inputProps.onBlur(event)
          const normalizedValue = normalizeRangeTextFieldValue(
            props.field,
            event.currentTarget.value
          )
          if (normalizedValue !== null) props.field.onCommit?.(normalizedValue)
        }}
      />
    </TextField>
  )
}

/**
 * 範囲テキスト入力値をフィールド設定に応じて正規化する。
 *
 * @param field - 入力欄の設定。
 * @param value - 入力欄から受け取った文字列。
 * @returns 正規化後の入力値。正規化関数がない場合は入力値そのまま。不正な入力で更新しない場合は null。
 */
const normalizeRangeTextFieldValue = (field: RangeTextFieldProps, value: string): string | null =>
  field.normalizeInput ? field.normalizeInput(value) : value

/**
 * テキストの範囲入力欄を共通レイアウトで表示する。
 *
 * @param props - 見出し、左右のテキスト入力欄、エラー表示、クラス設定。
 * @returns テキスト範囲入力欄。
 */
export const TextRangeInput = (props: TextRangeInputProps): JSX.Element => (
  <div class={props.class}>
    <Show when={props.title}>
      {(title) => <div class={props.titleClass ?? 'mb-1 text-sm font-medium'}>{title()}</div>}
    </Show>
    <RangeControlRow
      start={<RangeTextField field={props.start} inputClass={props.inputClass} />}
      end={<RangeTextField field={props.end} inputClass={props.inputClass} />}
    />
    <Show when={props.errorMessage}>
      {(errorMessage) => <p class="mt-1 text-xs text-danger">{errorMessage()}</p>}
    </Show>
  </div>
)

/**
 * Select の範囲入力欄を共通レイアウトで表示し、エラーを両端の入力欄へ関連付ける。
 *
 * @param props - 選択肢、左右の選択値、表示変換、クラス設定。
 * @returns Select 範囲入力欄。
 */
export const SelectRangeInput = <T,>(props: SelectRangeInputProps<T>): JSX.Element => {
  const errorId = createUniqueId()
  return (
    <div class={props.class}>
      <Show when={props.title}>
        {(title) => <div class="mb-1 text-sm font-medium">{title()}</div>}
      </Show>
      <RangeControlRow
        start={
          <AppSelect<T>
            options={props.options}
            value={props.start.value}
            disabled={props.disabled}
            validationState={props.errorMessage ? 'invalid' : 'valid'}
            triggerDescriptionId={props.errorMessage ? errorId : undefined}
            onChange={(value) => {
              if (value !== null) props.start.onChange(value)
            }}
            rootClass="w-full"
            label={props.start.label}
            labelVariant="srOnly"
            placeholder={props.placeholder}
            formatLabel={props.formatLabel}
            triggerClass={props.triggerClass}
            valueClass={props.valueClass}
            itemClass={props.itemClass}
            contentClass={props.contentClass}
            contentZIndexClass={props.contentZIndexClass}
            listboxClass={props.listboxClass}
          />
        }
        end={
          <AppSelect<T>
            options={props.options}
            value={props.end.value}
            disabled={props.disabled}
            validationState={props.errorMessage ? 'invalid' : 'valid'}
            triggerDescriptionId={props.errorMessage ? errorId : undefined}
            onChange={(value) => {
              if (value !== null) props.end.onChange(value)
            }}
            rootClass="w-full"
            label={props.end.label}
            labelVariant="srOnly"
            placeholder={props.placeholder}
            formatLabel={props.formatLabel}
            triggerClass={props.triggerClass}
            valueClass={props.valueClass}
            itemClass={props.itemClass}
            contentClass={props.contentClass}
            contentZIndexClass={props.contentZIndexClass}
            listboxClass={props.listboxClass}
          />
        }
      />
      <Show when={props.errorMessage}>
        {(errorMessage) => (
          <p id={errorId} class="mt-1 text-xs text-danger" aria-live="polite">
            {errorMessage()}
          </p>
        )}
      </Show>
    </div>
  )
}
