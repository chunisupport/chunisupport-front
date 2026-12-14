import assert from 'node:assert/strict'
import test from 'node:test'
import { createRoot, createSignal } from 'solid-js'
import { normalizeNonNegativeIntegerInput } from '../utils/rangeInput'
import { createNormalizedInput } from './createNormalizedInput'

type NormalizedInput = ReturnType<typeof createNormalizedInput>
type InputEvent<K extends keyof NormalizedInput['inputProps']> = Parameters<
  NormalizedInput['inputProps'][K]
>[0]

/**
 * 入力欄の値だけを持つイベントを作る。
 *
 * @param value - 入力欄の値。
 * @returns ハンドラーへ渡すイベント。
 */
const eventWithValue = <K extends keyof NormalizedInput['inputProps']>(value: string) =>
  ({ currentTarget: { value } }) as unknown as InputEvent<K>

/**
 * 値が 12 で、非負整数だけを受け付ける入力欄を作る。
 *
 * @returns 入力欄、親の値、親へ伝わった値の履歴。
 */
const setup = () => {
  const [stored, setStored] = createSignal('12')
  const changes: string[] = []
  const input = createNormalizedInput({
    value: stored,
    normalizeInput: normalizeNonNegativeIntegerInput,
    onChange: (value) => {
      changes.push(value)
      setStored(value)
    },
  })
  /**
   * IME 変換を開始し、未確定の入力をする。
   *
   * @param value - 変換中の入力欄の値。
   */
  const compose = (value: string): void => {
    input.inputProps.onCompositionStart(eventWithValue<'onCompositionStart'>(stored()))
    input.rootProps.onChange(value)
  }
  return { input, stored, setStored, changes, compose }
}

test('正規化を通った入力だけを親へ伝えること', () => {
  createRoot((dispose) => {
    // Given: 非負整数だけを受け付ける入力欄
    const { input, stored } = setup()

    // When: 数字以外を含む入力のあと、数字だけの入力をする
    input.rootProps.onChange('12a')
    const rejected = stored()
    input.rootProps.onChange('123')

    // Then: 拒否した入力では値が変わらず、受け入れた入力だけが反映される
    assert.equal(rejected, '12')
    assert.equal(stored(), '123')
    assert.equal(input.rootProps.value, '123')
    dispose()
  })
})

test('IME変換中は未確定の入力を表示に残し、確定時に正規化すること', () => {
  createRoot((dispose) => {
    // Given: 値が 12 の入力欄
    const { input, stored, compose } = setup()

    // When: 全角の３を変換中に入力する
    compose('12３')

    // Then: 表示には未確定の文字が残り、親の値はまだ変わらない
    assert.equal(input.rootProps.value, '12３')
    assert.equal(stored(), '12')

    // When: 変換を確定する
    input.inputProps.onCompositionEnd(eventWithValue<'onCompositionEnd'>('12３'))

    // Then: 半角へ揃えた値が親へ伝わる
    assert.equal(stored(), '123')
    assert.equal(input.rootProps.value, '123')
    dispose()
  })
})

test('IME変換で確定した入力を拒否した場合は変換前の値へ戻すこと', () => {
  createRoot((dispose) => {
    // Given: 値が 12 の入力欄
    const { input, stored, compose } = setup()

    // When: かなを変換して確定する
    compose('12あ')
    input.inputProps.onCompositionEnd(eventWithValue<'onCompositionEnd'>('12あ'))

    // Then: 親の値も表示も変換前のまま
    assert.equal(stored(), '12')
    assert.equal(input.rootProps.value, '12')
    dispose()
  })
})

test('変換確定後に同じ値の入力イベントが届いても値が変わらないこと', () => {
  createRoot((dispose) => {
    // Given: 値が 12 の入力欄
    const { input, stored, changes, compose } = setup()

    // When: Safari のように compositionend のあとに input イベントが届く
    compose('12３')
    input.inputProps.onCompositionEnd(eventWithValue<'onCompositionEnd'>('12３'))
    input.rootProps.onChange('123')

    // Then: 値は確定した入力のまま
    assert.equal(stored(), '123')
    assert.equal(input.rootProps.value, '123')
    assert.ok(changes.every((value) => value === '123'))
    dispose()
  })
})

test('変換中に親の値が変わっても、確定した入力で上書きすること', () => {
  createRoot((dispose) => {
    // Given: 値が 12 の入力欄
    const { input, stored, setStored, compose } = setup()

    // When: 変換中に親が値を変え、そのあと変換を確定する
    compose('12３')
    setStored('99')
    const displayedWhileComposing = input.rootProps.value
    input.inputProps.onCompositionEnd(eventWithValue<'onCompositionEnd'>('12３'))

    // Then: 変換中は未確定の入力を表示し、確定した入力で上書きする
    assert.equal(displayedWhileComposing, '12３')
    assert.equal(stored(), '123')
    dispose()
  })
})

test('変換を確定しないまま入力欄を離れた場合は、離れた時点で確定として扱うこと', () => {
  createRoot((dispose) => {
    // Given: 変換中の入力欄
    const { input, stored, compose } = setup()
    compose('12３')

    // When: compositionend が届かないままフォーカスが外れる
    input.inputProps.onBlur(eventWithValue<'onBlur'>('12３'))

    // Then: 確定した入力が反映され、以降の入力は通常どおり正規化される
    assert.equal(stored(), '123')
    input.rootProps.onChange('123a')
    assert.equal(stored(), '123')
    dispose()
  })
})

test('変換中でなければ、入力欄を離れても親へ通知しないこと', () => {
  createRoot((dispose) => {
    // Given: 変換していない入力欄
    const { input, changes } = setup()

    // When: フォーカスが外れる
    input.inputProps.onBlur(eventWithValue<'onBlur'>('12'))

    // Then: 親へは何も伝わらない
    assert.deepEqual(changes, [])
    dispose()
  })
})
