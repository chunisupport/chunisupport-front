import type { JSX } from 'solid-js'
import { normalizeScoreRangeInput } from '../../utils/rangeInput'
import { NormalizedTextField } from './NormalizedTextField'

/** 表示する場合のスコア入力欄ラベルのクラス */
const SCORE_FIELD_LABEL_CLASS = 'mb-1 block text-sm font-medium text-text-muted'

/** 整数スコア入力の表示と変更通知。 */
type ScoreFieldProps = {
  /** 入力欄の ID */
  id: string
  /** 入力欄のラベル */
  label: string
  /** ラベルを表示するか、スクリーンリーダー専用にするか */
  labelVariant?: 'visible' | 'srOnly'
  /** 入力中のスコア文字列 */
  value: string
  /** 入力欄のクラス */
  inputClass: string
  /** 正規化済みのスコア文字列を反映する処理 */
  onChange: (value: string) => void
}

/**
 * 既存のスコア正規化処理で0〜1,010,000の整数を入力する共通欄。
 *
 * @param props - 入力欄ID、ラベル、入力値、スタイル、変更通知先。
 * @returns 小数を受け付けず、有効なスコア範囲へ制限する入力欄。
 */
export const ScoreField = (props: ScoreFieldProps): JSX.Element => (
  <NormalizedTextField
    id={props.id}
    class="min-w-0 flex-1"
    label={props.label}
    labelClass={props.labelVariant === 'srOnly' ? 'sr-only' : SCORE_FIELD_LABEL_CLASS}
    value={props.value}
    inputMode="numeric"
    inputClass={props.inputClass}
    normalizeInput={normalizeScoreRangeInput}
    onChange={props.onChange}
    selectOnFocus
  />
)
