import type { JSX } from 'solid-js'
import { batch, createSignal } from 'solid-js'

type CreateNormalizedInputOptions = {
  /** 親が保持している入力値 */
  value: () => string
  /** 入力途中の文字列を検証・整形する。受け入れない入力は null を返す */
  normalizeInput: (value: string) => string | null
  /** 正規化済みの入力値の反映先 */
  onChange: (value: string) => void
}

/**
 * 正規化関数を通した入力だけを親へ伝え、IME 変換中は未確定の入力を表示用に保持する。
 *
 * 戻り値の `rootProps` を Kobalte TextField のルートへ、`inputProps` を TextField.Input へ展開する。
 * ルートが制御モードになり、拒否した入力は Kobalte の書き戻しで直前の値へ戻る。
 * 変換中に値を書き戻すと変換が壊れるため、変換中は入力をそのまま表示し、確定時に正規化する。
 * 変換中に親の値が変わっても表示は未確定の入力のままで、確定した入力で上書きする。
 * compositionend が届かないまま入力欄を離れた場合は、フォーカスが外れた時点で確定として扱う。
 *
 * @param options 親の入力値、正規化関数、更新関数
 * @returns TextField ルートと TextField.Input へ渡す props、表示値と各ハンドラー
 */
export const createNormalizedInput = (options: CreateNormalizedInputOptions) => {
  /** IME 変換中の未確定の入力。変換中でなければ null */
  const [composingValue, setComposingValue] = createSignal<string | null>(null)

  /**
   * 入力を正規化し、受け入れる場合だけ親へ伝える。
   *
   * @param value 入力欄の文字列
   */
  const commit = (value: string): void => {
    const next = options.normalizeInput(value)
    if (next !== null) options.onChange(next)
  }

  /**
   * 入力欄に表示する値を返す。
   *
   * @returns 変換中は未確定の入力、それ以外は親の入力値
   */
  const displayedValue = (): string => composingValue() ?? options.value()

  /**
   * 入力値の変更を、変換中なら表示用に保持し、それ以外は正規化して親へ伝える。
   *
   * @param value 入力欄の現在値
   */
  const handleChange = (value: string): void => {
    if (composingValue() === null) commit(value)
    else setComposingValue(value)
  }

  /**
   * IME 変換の開始時に、変換前の入力を表示用に保持する。
   *
   * @param value 変換開始時点の入力欄の値
   */
  const beginComposition = (value: string): void => {
    setComposingValue(value)
  }

  /**
   * IME 変換の確定時に、確定した入力を正規化して親へ伝える。
   * 拒否した場合は変換前の値へ戻る。変換中でなければ何もしない。
   *
   * @param value 確定後の入力欄の値
   */
  const endComposition = (value: string): void => {
    if (composingValue() === null) return
    batch(() => {
      setComposingValue(null)
      commit(value)
    })
  }

  /** TextField ルートへ展開する props。value は表示値を読むゲッター */
  const rootProps = {
    get value() {
      return displayedValue()
    },
    onChange: handleChange,
  }

  /** TextField.Input へ展開する props */
  const inputProps: {
    onCompositionStart: JSX.EventHandler<HTMLInputElement, CompositionEvent>
    onCompositionEnd: JSX.EventHandler<HTMLInputElement, CompositionEvent>
    onBlur: JSX.EventHandler<HTMLInputElement, FocusEvent>
  } = {
    onCompositionStart: (event) => beginComposition(event.currentTarget.value),
    onCompositionEnd: (event) => endComposition(event.currentTarget.value),
    onBlur: (event) => endComposition(event.currentTarget.value),
  }

  return {
    displayedValue,
    handleChange,
    beginComposition,
    endComposition,
    rootProps,
    inputProps,
  }
}
