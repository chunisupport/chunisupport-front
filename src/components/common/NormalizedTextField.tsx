import { TextField } from '@kobalte/core/text-field'
import type { JSX } from 'solid-js'
import { batch, createSignal } from 'solid-js'

type NormalizedTextFieldProps = {
  /** TextField ルートの ID。入力欄の ID はこれをもとに生成される */
  id?: string
  /** 入力欄の表示ラベル */
  label: string
  /** 入力中の文字列 */
  value: string
  /** 入力途中の文字列を検証・整形する。受け入れない入力は null を返す */
  normalizeInput: (value: string) => string | null
  /** 正規化済みの入力値を反映する処理 */
  onChange: (value: string) => void
  /** スマートフォンで表示するキーボードの種類 */
  inputMode?: 'numeric' | 'decimal'
  /** TextField ルートの追加クラス */
  class?: string
  /** ラベルのクラス */
  labelClass: string
  /** 入力欄のクラス */
  inputClass: string
  /** フォーカス時に入力値を全選択するか */
  selectOnFocus?: boolean
}

/**
 * 入力を正規化関数で検証し、受け入れない文字を画面に残さないテキスト入力欄を描画する。
 *
 * Kobalte TextField は入力のたびにルートが持つ値を input へ書き戻す。
 * ルートに値を渡さない非制御モードでは打った文字がそのまま書き戻されるため、
 * ルートを制御モードにして、拒否した入力は直前の値へ戻す。
 * IME 変換中に値を書き換えると変換が壊れるため、変換中は入力をそのまま表示し、確定時に正規化する。
 *
 * @param props - ID、ラベル、入力値、正規化関数、変更ハンドラ、スタイル、フォーカス時の全選択。
 * @returns 正規化付きの Kobalte TextField。
 */
export const NormalizedTextField = (props: NormalizedTextFieldProps): JSX.Element => {
  /** IME 変換中の未確定の入力。変換中でなければ null */
  const [composingValue, setComposingValue] = createSignal<string | null>(null)

  /**
   * 入力を正規化し、受け入れる場合だけ親へ伝える。
   *
   * @param value - 入力欄の文字列。
   */
  const commit = (value: string): void => {
    const next = props.normalizeInput(value)
    if (next !== null) props.onChange(next)
  }

  return (
    <TextField
      id={props.id}
      class={props.class}
      value={composingValue() ?? props.value}
      onChange={(value) => {
        if (composingValue() === null) commit(value)
        else setComposingValue(value)
      }}
    >
      <TextField.Label class={props.labelClass}>{props.label}</TextField.Label>
      <TextField.Input
        inputMode={props.inputMode}
        autocomplete="off"
        class={props.inputClass}
        onFocus={(event) => {
          if (props.selectOnFocus) event.currentTarget.select()
        }}
        onCompositionStart={(event) => setComposingValue(event.currentTarget.value)}
        onCompositionEnd={(event) => {
          const value = event.currentTarget.value
          batch(() => {
            setComposingValue(null)
            commit(value)
          })
        }}
      />
    </TextField>
  )
}
