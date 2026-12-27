import { For, type JSX } from 'solid-js'
import { AppSelect } from '../../components/common/AppSelect'
import { CheckboxField } from '../../components/common/CheckboxField'
import { FILTER_DIALOG_FIELD_INPUT_CLASS } from '../../components/common/filterStyles'
import {
  RANGE_END_LABEL_SUFFIX,
  RANGE_START_LABEL_SUFFIX,
  TextRangeInput,
} from '../../components/common/RangeInput'
import type { FriendVsFilter } from '../../utils/friendVs'
import { normalizeScoreDifferenceInput, normalizeScoreRangeInput } from '../../utils/rangeInput'
import { FRIEND_VS_COPY, FRIEND_VS_RESULT_OPTIONS } from './friendVs.constants'

/** 範囲入力欄の表示順と設定。iOSの数字キーボードにはマイナスがないため、スコア差は通常のキーボードを使う。 */
const RANGE_FIELDS = [
  {
    key: 'scoreDifference',
    title: FRIEND_VS_COPY.difference,
    inputMode: 'text',
    normalizeInput: normalizeScoreDifferenceInput,
  },
  {
    key: 'selfScore',
    title: FRIEND_VS_COPY.filterSelfScore,
    inputMode: 'numeric',
    normalizeInput: normalizeScoreRangeInput,
  },
  {
    key: 'friendScore',
    title: FRIEND_VS_COPY.filterFriendScore,
    inputMode: 'numeric',
    normalizeInput: normalizeScoreRangeInput,
  },
] as const

/**
 * 勝敗、未プレイ除外、スコア差、双方のスコアの入力欄を表示する。
 *
 * @param props.filter - 編集中の絞り込み条件。
 * @param props.onChange - 変更した条件の通知先。
 * @returns フィルターダイアログへ差し込む対戦条件の入力欄。
 */
export const FriendVsFilterFields = (props: {
  filter: FriendVsFilter
  onChange: (changes: Partial<FriendVsFilter>) => void
}): JSX.Element => (
  <>
    <AppSelect
      options={[...FRIEND_VS_RESULT_OPTIONS]}
      optionValue="value"
      optionTextValue="label"
      value={FRIEND_VS_RESULT_OPTIONS.find((option) => option.value === props.filter.result)}
      onChange={(option) => option && props.onChange({ result: option.value })}
      label={FRIEND_VS_COPY.selectResult}
      formatLabel={(option) => option.label}
    />
    <CheckboxField
      id="friend-vs-exclude-unplayed"
      checked={props.filter.excludeUnplayed}
      onChange={(excludeUnplayed) => props.onChange({ excludeUnplayed })}
      textVariant="large"
      label={FRIEND_VS_COPY.excludeUnplayed}
    />
    <For each={RANGE_FIELDS}>
      {(field) => (
        <TextRangeInput
          title={field.title}
          inputClass={FILTER_DIALOG_FIELD_INPUT_CLASS}
          start={{
            id: `friend-vs-${field.key}-min`,
            label: `${field.title} ${RANGE_START_LABEL_SUFFIX}`,
            value: props.filter[field.key].min,
            inputMode: field.inputMode,
            normalizeInput: field.normalizeInput,
            onInput: (min) => props.onChange({ [field.key]: { ...props.filter[field.key], min } }),
          }}
          end={{
            id: `friend-vs-${field.key}-max`,
            label: `${field.title} ${RANGE_END_LABEL_SUFFIX}`,
            value: props.filter[field.key].max,
            inputMode: field.inputMode,
            normalizeInput: field.normalizeInput,
            onInput: (max) => props.onChange({ [field.key]: { ...props.filter[field.key], max } }),
          }}
        />
      )}
    </For>
  </>
)
