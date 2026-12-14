import { TextField } from '@kobalte/core/text-field'
import type { Component } from 'solid-js'
import { FormSelect } from '../../../components/common/AppSelect'
import { CheckboxField } from '../../../components/common/CheckboxField'
import { TextRangeInput } from '../../../components/common/RangeInput'
import { createNormalizedInput } from '../../../hooks/createNormalizedInput'
import { normalizeNonNegativeDecimalInput } from '../../../utils/rangeInput'
import { RANDOM_SONG_SELECTOR_COPY } from '../randomSongSelector.constants'

const FIELD_INPUT_CLASS =
  'w-full rounded border border-border-strong bg-input-bg px-3 py-2 text-sm text-text hover:border-input-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-50'

type RandomSongTextFieldProps = {
  id: string
  label: string
  value: string
  inputMode?: 'numeric' | 'decimal'
  placeholder?: string
  disabled?: boolean
  /** 入力途中の文字列を検証・整形する。受け入れない入力は null を返す */
  normalizeInput: (value: string) => string | null
  onChange: (value: string) => void
}

type RandomSongRangeFieldProps = {
  idPrefix: string
  label: string
  minLabel: string
  maxLabel: string
  minValue: string
  maxValue: string
  inputMode?: 'numeric' | 'decimal'
  disabled?: boolean
  error?: string | null
  normalizeInput?: (value: string) => string | null
  onMinChange: (value: string) => void
  onMaxChange: (value: string) => void
}

type RandomSongWeightFieldProps = {
  id: string
  label: string
  value: string
  percentLabel: string
  placeholder?: string
  disabled?: boolean
  onChange: (value: string) => void
}

type RandomSongSelectOption<T extends string> = {
  value: T
  label: string
}

/**
 * ランダム選曲ツールの数値入力種別に対応する pattern 属性を返す。
 *
 * @param inputMode - 入力モード。
 * @returns 入力モードに対応する pattern 属性。対応がない場合は undefined。
 */
const getRandomSongInputPattern = (
  inputMode?: RandomSongTextFieldProps['inputMode']
): string | undefined =>
  inputMode === 'numeric' ? '[0-9]*' : inputMode === 'decimal' ? '[0-9]*[.,]?[0-9]*' : undefined

/**
 * ランダム選曲ツールで使うテキスト入力欄を表示する。
 *
 * 正規化関数を通らない入力は受け付けない。
 *
 * @param props - 入力欄の識別子、ラベル、表示有無、値、入力種別、正規化関数、変更ハンドラ。
 * @returns Kobalte TextField の入力欄。
 */
export const RandomSongTextField: Component<RandomSongTextFieldProps> = (props) => {
  const input = createNormalizedInput({
    value: () => props.value,
    normalizeInput: (value) => props.normalizeInput(value),
    onChange: (value) => props.onChange(value),
  })

  return (
    <TextField class="block text-sm" value={input.displayedValue()} onChange={input.handleChange}>
      <TextField.Label class="mb-1 block font-medium text-text-muted" for={props.id}>
        {props.label}
      </TextField.Label>
      <TextField.Input
        id={props.id}
        name={props.id}
        type="text"
        class={FIELD_INPUT_CLASS}
        inputMode={props.inputMode}
        pattern={getRandomSongInputPattern(props.inputMode)}
        autocomplete="off"
        placeholder={props.placeholder}
        disabled={props.disabled}
        onCompositionStart={(event) => input.beginComposition(event.currentTarget.value)}
        onCompositionEnd={(event) => input.endComposition(event.currentTarget.value)}
      />
    </TextField>
  )
}

/**
 * ランダム選曲ツールで使う範囲入力欄を表示する。
 *
 * @param props - 入力欄の識別子、ラベル、下限/上限値、エラー、変更ハンドラ。
 * @returns 下限と上限を横並びにした範囲入力欄。
 */
export const RandomSongRangeField: Component<RandomSongRangeFieldProps> = (props) => (
  <TextRangeInput
    class="text-sm"
    title={props.label}
    titleClass="mb-1 font-medium text-text-muted"
    inputClass={FIELD_INPUT_CLASS}
    errorMessage={props.error ?? undefined}
    start={{
      id: `${props.idPrefix}-min`,
      name: `${props.idPrefix}-min`,
      label: props.minLabel,
      value: props.minValue,
      inputMode: props.inputMode,
      pattern: getRandomSongInputPattern(props.inputMode),
      disabled: props.disabled,
      invalid: Boolean(props.error),
      normalizeInput: props.normalizeInput,
      onChange: props.onMinChange,
    }}
    end={{
      id: `${props.idPrefix}-max`,
      name: `${props.idPrefix}-max`,
      label: props.maxLabel,
      value: props.maxValue,
      inputMode: props.inputMode,
      pattern: getRandomSongInputPattern(props.inputMode),
      disabled: props.disabled,
      invalid: Boolean(props.error),
      normalizeInput: props.normalizeInput,
      onChange: props.onMaxChange,
    }}
  />
)

/**
 * ランダム選曲ツールで使う出やすさ入力欄と通常比の補助表示を表示する。
 *
 * @param props - 入力欄の識別子、ラベル、値、無効状態、変更ハンドラ。
 * @returns 出やすさ入力欄とパーセント表示。
 */
export const RandomSongWeightField: Component<RandomSongWeightFieldProps> = (props) => (
  <div>
    <RandomSongTextField
      id={props.id}
      label={props.label}
      value={props.value}
      inputMode="decimal"
      placeholder={props.placeholder}
      disabled={props.disabled}
      normalizeInput={normalizeNonNegativeDecimalInput}
      onChange={props.onChange}
    />
    <p class="mt-1 text-xs text-text-muted">
      {RANDOM_SONG_SELECTOR_COPY.drawRatePercentLabel}:{' '}
      <span class="font-medium tabular-nums text-text">{props.percentLabel}</span>
    </p>
  </div>
)

/**
 * ランダム選曲ツールで使うチェックボックスを表示する。
 *
 * @param props - チェック状態、ラベル、変更ハンドラ。
 * @returns 共通 CheckboxField の JSX 要素。
 */
export const RandomSongCheckbox: Component<{
  id: string
  checked: boolean
  indeterminate?: boolean
  label: string
  disabled?: boolean
  onChange: (checked: boolean) => void
}> = (props) => (
  <CheckboxField
    id={props.id}
    class="relative grid min-h-5 grid-cols-[1.25rem_minmax(0,1fr)] items-center gap-2 text-sm text-text data-disabled:cursor-not-allowed data-disabled:opacity-60"
    checked={props.checked}
    indeterminate={props.indeterminate}
    disabled={props.disabled}
    onChange={props.onChange}
    indicatorClass="h-3.5 w-3.5"
    labelClass="min-w-0 leading-5"
    label={props.label}
  />
)

/**
 * ランダム選曲ツールで使う単一選択欄を表示する。
 *
 * @param props - 選択肢、選択値、ラベル、変更ハンドラ。
 * @returns Kobalte Select の単一選択欄。
 */
export const RandomSongSelect = <T extends string>(props: {
  id: string
  label: string
  value: T
  options: readonly RandomSongSelectOption<T>[]
  disabled?: boolean
  onChange: (value: T) => void
}) => (
  <FormSelect<T>
    rootClass="block text-sm"
    label={props.label}
    options={props.options.map((option) => option.value)}
    value={props.value}
    onChange={(value: T | null) => {
      if (value) props.onChange(value)
    }}
    disabled={props.disabled}
    contentZIndexClass="z-70"
    formatLabel={(value) => props.options.find((option) => option.value === value)?.label ?? value}
    triggerId={props.id}
    triggerClass="font-medium"
  />
)
