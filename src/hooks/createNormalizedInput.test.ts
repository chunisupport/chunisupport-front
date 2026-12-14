import assert from 'node:assert/strict'
import test from 'node:test'
import { createRoot, createSignal } from 'solid-js'
import { normalizeNonNegativeIntegerInput } from '../utils/rangeInput'
import { createNormalizedInput } from './createNormalizedInput'

test('正規化を通った入力だけを親へ伝えること', () => {
  createRoot((dispose) => {
    // Given: 非負整数だけを受け付ける入力欄
    const [stored, setStored] = createSignal('12')
    const input = createNormalizedInput({
      value: stored,
      normalizeInput: normalizeNonNegativeIntegerInput,
      onChange: setStored,
    })

    // When: 数字以外を含む入力のあと、数字だけの入力をする
    input.handleChange('12a')
    const rejected = stored()
    input.handleChange('123')

    // Then: 拒否した入力では値が変わらず、受け入れた入力だけが反映される
    assert.equal(rejected, '12')
    assert.equal(stored(), '123')
    assert.equal(input.displayedValue(), '123')
    dispose()
  })
})

test('IME変換中は未確定の入力を表示に残し、確定時に正規化すること', () => {
  createRoot((dispose) => {
    // Given: 値が 12 の入力欄
    const [stored, setStored] = createSignal('12')
    const input = createNormalizedInput({
      value: stored,
      normalizeInput: normalizeNonNegativeIntegerInput,
      onChange: setStored,
    })

    // When: 全角の３を変換中に入力する
    input.beginComposition('12')
    input.handleChange('12３')

    // Then: 表示には未確定の文字が残り、親の値はまだ変わらない
    assert.equal(input.displayedValue(), '12３')
    assert.equal(stored(), '12')

    // When: 変換を確定する
    input.endComposition('12３')

    // Then: 半角へ揃えた値が親へ伝わる
    assert.equal(stored(), '123')
    assert.equal(input.displayedValue(), '123')
    dispose()
  })
})

test('IME変換で確定した入力を拒否した場合は変換前の値へ戻すこと', () => {
  createRoot((dispose) => {
    // Given: 値が 12 の入力欄
    const [stored, setStored] = createSignal('12')
    const input = createNormalizedInput({
      value: stored,
      normalizeInput: normalizeNonNegativeIntegerInput,
      onChange: setStored,
    })

    // When: かなを変換して確定する
    input.beginComposition('12')
    input.handleChange('12あ')
    input.endComposition('12あ')

    // Then: 親の値も表示も変換前のまま
    assert.equal(stored(), '12')
    assert.equal(input.displayedValue(), '12')
    dispose()
  })
})

test('変換確定後に同じ値の入力イベントが届いても二重に反映しないこと', () => {
  createRoot((dispose) => {
    // Given: 変更回数を数える入力欄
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

    // When: Safari のように compositionend のあとに input イベントが届く
    input.beginComposition('12')
    input.handleChange('12３')
    input.endComposition('12３')
    input.handleChange('123')

    // Then: 値は確定した入力のまま
    assert.equal(stored(), '123')
    assert.equal(input.displayedValue(), '123')
    assert.deepEqual(changes, ['123', '123'])
    dispose()
  })
})

test('変換中に親の値が変わっても、確定した入力で上書きすること', () => {
  createRoot((dispose) => {
    // Given: 値が 12 の入力欄
    const [stored, setStored] = createSignal('12')
    const input = createNormalizedInput({
      value: stored,
      normalizeInput: normalizeNonNegativeIntegerInput,
      onChange: setStored,
    })

    // When: 変換中に親が値を変え、そのあと変換を確定する
    input.beginComposition('12')
    input.handleChange('12３')
    setStored('99')
    const displayedWhileComposing = input.displayedValue()
    input.endComposition('12３')

    // Then: 変換中は未確定の入力を表示し、確定した入力で上書きする
    assert.equal(displayedWhileComposing, '12３')
    assert.equal(stored(), '123')
    dispose()
  })
})

test('変換を確定しないまま入力欄を離れた場合は、離れた時点で確定として扱うこと', () => {
  createRoot((dispose) => {
    // Given: 変換中の入力欄
    const [stored, setStored] = createSignal('12')
    const input = createNormalizedInput({
      value: stored,
      normalizeInput: normalizeNonNegativeIntegerInput,
      onChange: setStored,
    })
    input.beginComposition('12')
    input.handleChange('12３')

    // When: compositionend が届かないままフォーカスが外れる
    input.inputProps.onBlur({ currentTarget: { value: '12３' } } as unknown as Parameters<
      typeof input.inputProps.onBlur
    >[0])

    // Then: 確定した入力が反映され、以降の入力は通常どおり正規化される
    assert.equal(stored(), '123')
    input.handleChange('123a')
    assert.equal(stored(), '123')
    dispose()
  })
})

test('ルートへ渡す value は表示値を返すこと', () => {
  createRoot((dispose) => {
    // Given: 値が 12 の入力欄
    const [stored, setStored] = createSignal('12')
    const input = createNormalizedInput({
      value: stored,
      normalizeInput: normalizeNonNegativeIntegerInput,
      onChange: setStored,
    })

    // When: 変換中に未確定の入力をする
    input.beginComposition('12')
    input.rootProps.onChange('12３')

    // Then: ルートの value は未確定の入力を返す
    assert.equal(input.rootProps.value, '12３')
    dispose()
  })
})
