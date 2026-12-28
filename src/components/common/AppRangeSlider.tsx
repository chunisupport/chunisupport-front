import { Slider } from '@kobalte/core/slider'
import type { Component } from 'solid-js'
import { For } from 'solid-js'

type AppRangeSliderProps = {
  /** 範囲の開始値と終了値 */
  value: readonly [start: number, end: number]
  /** 選択できる最小値 */
  minValue: number
  /** 選択できる最大値 */
  maxValue: number
  /** 刻み */
  step: number
  /** スライダーの向き */
  orientation: 'horizontal' | 'vertical'
  /** 開始側と終了側のつまみのアクセシブル名 */
  thumbLabels: readonly [start: string, end: string]
  /** 値をスクリーンリーダー向けの文字列へ整形する処理 */
  formatValue: (value: number) => string
  /** 選択範囲とつまみの色に使うCSS変数名 */
  colorVariable: string
  /** 配置と長さを決めるクラス */
  class?: string
  /** 範囲が変わったときの通知先 */
  onChange: (start: number, end: number) => void
}

/**
 * 両端のつまみで範囲を選ぶスライダーを表示する。
 *
 * @param props - 範囲、選択できる値、向き、つまみの名前、色、変更時の通知先。
 * @returns 横向きまたは縦向きの範囲スライダー。縦向きは下端が最小値になる。
 */
export const AppRangeSlider: Component<AppRangeSliderProps> = (props) => {
  const isVertical = () => props.orientation === 'vertical'
  const color = () => `var(${props.colorVariable})`
  /** 両方のつまみが終端側で重なっても開始側を戻せるよう、開始側を前面に出す。 */
  const isStartInFront = () => props.value[0] > (props.minValue + props.maxValue) / 2

  return (
    <Slider
      class={props.class}
      orientation={props.orientation}
      minValue={props.minValue}
      maxValue={props.maxValue}
      step={props.step}
      minStepsBetweenThumbs={1}
      value={[...props.value]}
      onChange={([start, end]) => props.onChange(start, end)}
    >
      <Slider.Track
        class={`relative cursor-pointer touch-none ${isVertical() ? 'h-full w-6' : 'h-6 w-full'}`}
      >
        <div
          class={`absolute rounded-full bg-surface-hover ${
            isVertical() ? 'inset-y-0 left-2 w-2' : 'inset-x-0 top-2 h-2'
          }`}
        />
        <Slider.Fill
          class={`absolute rounded-full ${isVertical() ? 'left-2 w-2' : 'top-2 h-2'}`}
          style={{ 'background-color': color() }}
        />
        <For each={props.thumbLabels}>
          {(label, index) => (
            <Slider.Thumb
              class={`h-5 w-5 cursor-grab rounded-full border-2 border-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:cursor-grabbing ${
                isVertical() ? 'left-0.5' : 'top-0.5'
              }`}
              style={{
                'background-color': color(),
                'z-index': index() === 0 && isStartInFront() ? 2 : 1,
              }}
              aria-label={label}
              aria-valuetext={props.formatValue(props.value[index()])}
            />
          )}
        </For>
      </Slider.Track>
    </Slider>
  )
}
