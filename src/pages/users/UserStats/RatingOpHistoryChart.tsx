import {
  Chart,
  type ChartData,
  type ChartOptions,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js'
import RotateCcw from 'lucide-solid/icons/rotate-ccw'
import type { Component } from 'solid-js'
import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show } from 'solid-js'
import { AppButton } from '../../../components/common/AppButton'
import { AppRangeSlider } from '../../../components/common/AppRangeSlider'
import { ChartCanvasFrame } from '../../../components/common/ChartCanvasFrame'
import { accentPreference, themePreference } from '../../../stores/themePreferences'
import type { PlayerMetricHistoryEntryDTO } from '../../../types/api'
import { CHART_COLOR_FALLBACK, resolveChartColor } from '../../../utils/chartTheme'
import { formatTruncatedFixed } from '../../../utils/numberFormat'
import {
  buildPlayerMetricHistoryAxisRange,
  buildPlayerMetricHistoryChartPoints,
  buildPlayerMetricHistoryDayRange,
  buildPlayerMetricHistoryDayTicks,
  buildPlayerMetricHistorySliderScale,
  expandPlayerMetricHistoryRangeToStep,
  formatPlayerMetricHistoryAxisTimestamp,
  formatPlayerMetricHistoryTooltipTimestamp,
  hasPlayerMetricHistoryValues,
  PLAYER_METRIC_HISTORY_AUTO_LIMITS,
  type PlayerMetricHistoryAxisRange,
  type PlayerMetricHistoryChartPoint,
  type PlayerMetricHistoryRangeLimits,
  resolvePlayerMetricHistoryRange,
  toPlayerMetricHistoryDayStart,
  toPlayerMetricHistoryTimestampRange,
  updatePlayerMetricHistoryRangeLimits,
} from '../../../utils/playerMetricHistory'
import {
  PLAYER_METRIC_HISTORY_AXIS_PADDING_RATIO,
  PLAYER_METRIC_HISTORY_BORDER_WIDTH,
  PLAYER_METRIC_HISTORY_CHART_DEFINITIONS,
  PLAYER_METRIC_HISTORY_CHART_HEIGHT_CLASS,
  PLAYER_METRIC_HISTORY_COPY,
  PLAYER_METRIC_HISTORY_FONT_FAMILY_FALLBACK,
  PLAYER_METRIC_HISTORY_FONT_FAMILY_VARIABLE,
  PLAYER_METRIC_HISTORY_GRID_COLOR_VARIABLE,
  PLAYER_METRIC_HISTORY_LINE_TENSION,
  PLAYER_METRIC_HISTORY_PERIOD_COLOR_VARIABLE,
  PLAYER_METRIC_HISTORY_PERIOD_STEP,
  PLAYER_METRIC_HISTORY_POINT_HIT_RADIUS,
  PLAYER_METRIC_HISTORY_POINT_HOVER_RADIUS,
  PLAYER_METRIC_HISTORY_POINT_RADIUS,
  PLAYER_METRIC_HISTORY_TEXT_COLOR_VARIABLE,
  PLAYER_METRIC_HISTORY_X_TICK_COUNT,
  type PlayerMetricHistoryChartDefinition,
} from './constants'
import {
  readPlayerMetricHistoryAxisLimits,
  savePlayerMetricHistoryAxisLimits,
} from './playerMetricHistoryAxisLimitsStorage'

Chart.register(LineController, LineElement, LinearScale, PointElement, Tooltip)

type Props = {
  /** 縦軸の固定値を保存する単位となるユーザー名。マウント中は変わらない前提 */
  username: string
  /** APIが返した公式指標履歴 */
  entries: readonly PlayerMetricHistoryEntryDTO[]
}

type MetricChartProps = Props & {
  /** 1枚分の指標、表示名、アクセシブル名、テーマ色 */
  definition: PlayerMetricHistoryChartDefinition
  /** 横軸に表示する通算日の範囲。有効な日時がなければundefined */
  period: PlayerMetricHistoryAxisRange | undefined
}

type RangeResetButtonProps = {
  /** ボタンの表示名 */
  label: string
  /** 表示名だけでは対象が分からない場合のアクセシブル名 */
  ariaLabel?: string
  /** 押したときの処理 */
  onClick: () => void
}

/**
 * 範囲を自動へ戻すボタンを表示する。
 *
 * @param props - 表示名、アクセシブル名、押したときの処理。
 * @returns 戻すアイコン付きの小さなボタン。
 */
const RangeResetButton: Component<RangeResetButtonProps> = (props) => (
  <AppButton
    variant="surface"
    size="xs"
    class="shrink-0"
    leftIcon={<RotateCcw class="h-3.5 w-3.5" aria-hidden="true" />}
    aria-label={props.ariaLabel}
    onClick={props.onClick}
  >
    {props.label}
  </AppButton>
)

/**
 * 日本時間の通算日を日付表示へ整形する。
 *
 * @param day - 日本時間の通算日。
 * @returns yy/MM/dd形式の日付。
 */
const formatDay = (day: number): string =>
  formatPlayerMetricHistoryAxisTimestamp(toPlayerMetricHistoryDayStart(day))

/**
 * CSSの数値フォントをCanvasへ渡せるフォントファミリー文字列として解決する。
 *
 * @returns 解決済みフォントファミリー。CSS変数が空の場合は代替フォント。
 */
const resolveChartFontFamily = (): string =>
  getComputedStyle(document.documentElement)
    .getPropertyValue(PLAYER_METRIC_HISTORY_FONT_FAMILY_VARIABLE)
    .trim() || PLAYER_METRIC_HISTORY_FONT_FAMILY_FALLBACK

/**
 * 公式指標履歴の折れ線グラフ設定を生成する。
 *
 * @param definition - 表示対象指標の定義。
 * @param axisRange - 表示する縦軸範囲。
 * @param period - 横軸に表示する通算日の範囲。
 * @returns テーマ色、指標ごとの小数桁・単位・縦軸範囲を反映したChart.js設定。
 */
const createMetricChartOptions = (
  definition: PlayerMetricHistoryChartDefinition,
  axisRange: PlayerMetricHistoryAxisRange | undefined,
  period: PlayerMetricHistoryAxisRange | undefined
): ChartOptions<'line'> => {
  const textColor = resolveChartColor(
    PLAYER_METRIC_HISTORY_TEXT_COLOR_VARIABLE,
    CHART_COLOR_FALLBACK
  )
  const gridColor = resolveChartColor(
    PLAYER_METRIC_HISTORY_GRID_COLOR_VARIABLE,
    CHART_COLOR_FALLBACK
  )
  const fontFamily = resolveChartFontFamily()

  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    parsing: false,
    normalized: true,
    interaction: {
      intersect: false,
      mode: 'index',
    },
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        titleFont: { family: fontFamily },
        bodyFont: { family: fontFamily },
        callbacks: {
          title: (items) => {
            const timestamp = items[0]?.parsed.x
            return typeof timestamp === 'number'
              ? formatPlayerMetricHistoryTooltipTimestamp(timestamp)
              : ''
          },
          label: (context) => {
            const value = context.parsed.y
            return value === null
              ? definition.title
              : `${definition.title}: ${formatTruncatedFixed(value, definition.decimalPlaces)}${definition.suffix}`
          },
        },
      },
    },
    scales: {
      x: {
        type: 'linear',
        ...(period === undefined
          ? {}
          : {
              ...toPlayerMetricHistoryTimestampRange(period),
              // 自動の目盛りは0時からずれ、期間を狭めると同じ日付が並ぶため、日単位で作り直す。
              afterBuildTicks: (scale) => {
                scale.ticks = buildPlayerMetricHistoryDayTicks(
                  period,
                  PLAYER_METRIC_HISTORY_X_TICK_COUNT
                ).map((value) => ({ value }))
              },
            }),
        ticks: {
          autoSkip: true,
          color: textColor,
          font: { family: fontFamily },
          maxRotation: 0,
          callback: (value) => formatPlayerMetricHistoryAxisTimestamp(Number(value)),
        },
        grid: {
          display: false,
        },
      },
      y: {
        ...axisRange,
        ticks: {
          color: textColor,
          font: { family: fontFamily },
          callback: (value) =>
            `${formatTruncatedFixed(Number(value), definition.decimalPlaces)}${definition.suffix}`,
        },
        grid: {
          color: gridColor,
        },
      },
    },
  }
}

/**
 * 公式RATING、公式OVER POWER、公式OP%のうち1系列を折れ線グラフで表示する。
 *
 * @param props - 公式指標履歴、1枚分の表示定義、表示する期間。
 * @returns テーマと表示幅へ追従するChart.js折れ線グラフと、縦軸の範囲スライダー。
 */
const MetricHistoryLineChart: Component<MetricChartProps> = (props) => {
  let canvasRef!: HTMLCanvasElement
  let chart: Chart<'line', PlayerMetricHistoryChartPoint[], number> | undefined
  const [mounted, setMounted] = createSignal(false)
  const [axisLimits, setAxisLimits] = createSignal(
    readPlayerMetricHistoryAxisLimits(props.username, props.definition.metric)
  )

  const points = createMemo(() =>
    buildPlayerMetricHistoryChartPoints(props.entries, props.definition.metric)
  )

  /**
   * 指定した点が収まる縦軸範囲を算出する。
   *
   * @param targetPoints - 縦軸に収める点。
   * @returns 余白を含む縦軸範囲。有効な値がなければundefined。
   */
  const buildAxisRange = (targetPoints: readonly PlayerMetricHistoryChartPoint[]) =>
    buildPlayerMetricHistoryAxisRange(
      targetPoints.map((point) => point.y),
      {
        floor: props.definition.axisFloor,
        ceiling: props.definition.axisCeiling,
        minPadding: props.definition.axisMinPadding,
        paddingRatio: PLAYER_METRIC_HISTORY_AXIS_PADDING_RATIO,
      }
    )

  /** 縦軸の表示範囲と、スライダーの目盛り・つまみの位置。有効な値がなければundefined。 */
  const axis = createMemo(() => {
    const fullRange = buildAxisRange(points())
    if (fullRange === undefined) return undefined

    const scale = buildPlayerMetricHistorySliderScale(fullRange)
    const visible = props.period && toPlayerMetricHistoryTimestampRange(props.period)
    const autoRange =
      (visible &&
        buildAxisRange(points().filter(({ x }) => x >= visible.min && x <= visible.max))) ??
      fullRange
    const range = resolvePlayerMetricHistoryRange(autoRange, axisLimits(), scale)
    return { range, scale, thumbs: expandPlayerMetricHistoryRangeToStep(range, scale.step) }
  })

  const isAxisFixed = () => axisLimits().min !== null || axisLimits().max !== null

  /**
   * 縦軸の固定値を画面へ反映し、ユーザーと指標ごとに保存する。
   *
   * @param limits - 新しい固定値。
   * @returns なし。
   */
  const changeAxisLimits = (limits: PlayerMetricHistoryRangeLimits): void => {
    setAxisLimits(limits)
    savePlayerMetricHistoryAxisLimits(props.username, props.definition.metric, limits)
  }

  /**
   * 指標の値を画面表示用に整形する。
   *
   * @param value - 整形する値。
   * @returns 小数桁と単位を付けた文字列。
   */
  const formatValue = (value: number): string =>
    `${formatTruncatedFixed(value, props.definition.decimalPlaces)}${props.definition.suffix}`

  onMount(() => {
    setMounted(true)
  })

  createEffect(() => {
    if (!mounted()) return

    themePreference()
    accentPreference()

    const definition = props.definition
    const options = createMetricChartOptions(definition, axis()?.range, props.period)
    const color = resolveChartColor(definition.colorVariable, CHART_COLOR_FALLBACK)
    const chartData: ChartData<'line', PlayerMetricHistoryChartPoint[], number> = {
      datasets: [
        {
          label: definition.title,
          data: points(),
          borderColor: color,
          backgroundColor: color,
          pointBackgroundColor: color,
          pointBorderColor: color,
          pointHoverBackgroundColor: color,
          pointHoverBorderColor: color,
          pointRadius: PLAYER_METRIC_HISTORY_POINT_RADIUS,
          pointHoverRadius: PLAYER_METRIC_HISTORY_POINT_HOVER_RADIUS,
          pointHitRadius: PLAYER_METRIC_HISTORY_POINT_HIT_RADIUS,
          borderWidth: PLAYER_METRIC_HISTORY_BORDER_WIDTH,
          tension: PLAYER_METRIC_HISTORY_LINE_TENSION,
          spanGaps: false,
        },
      ],
    }

    if (!chart) {
      chart = new Chart(canvasRef, {
        type: 'line',
        data: chartData,
        options,
      })
      return
    }

    chart.data = chartData
    chart.options = options
    chart.update('none')
  })

  onCleanup(() => {
    chart?.destroy()
  })

  return (
    <section class="rounded-lg border border-border bg-surface p-4 shadow-sm">
      <div class="mb-3 flex min-h-7 items-center justify-between gap-3">
        <div class="flex flex-wrap items-baseline gap-x-3">
          <h2 class="text-lg font-semibold text-text">{props.definition.title}</h2>
          <Show when={axis()}>
            {(currentAxis) => (
              <span class="font-jost text-sm text-text-muted tabular-nums">
                {PLAYER_METRIC_HISTORY_COPY.range(
                  formatValue(currentAxis().range.min),
                  formatValue(currentAxis().range.max)
                )}
              </span>
            )}
          </Show>
        </div>
        <Show when={isAxisFixed()}>
          <RangeResetButton
            label={PLAYER_METRIC_HISTORY_COPY.resetAxis}
            ariaLabel={PLAYER_METRIC_HISTORY_COPY.resetAxisAriaLabel(props.definition.title)}
            onClick={() => changeAxisLimits(PLAYER_METRIC_HISTORY_AUTO_LIMITS)}
          />
        </Show>
      </div>
      <div class={`flex gap-1 ${PLAYER_METRIC_HISTORY_CHART_HEIGHT_CLASS}`}>
        <Show when={axis()}>
          {(currentAxis) => (
            <AppRangeSlider
              class="shrink-0 pt-2 pb-8"
              orientation="vertical"
              value={[currentAxis().thumbs.min, currentAxis().thumbs.max]}
              minValue={currentAxis().scale.min}
              maxValue={currentAxis().scale.max}
              step={currentAxis().scale.step}
              thumbLabels={PLAYER_METRIC_HISTORY_COPY.axisThumbLabels(props.definition.title)}
              formatValue={formatValue}
              colorVariable={props.definition.colorVariable}
              onChange={(min, max) =>
                changeAxisLimits(
                  updatePlayerMetricHistoryRangeLimits(axisLimits(), currentAxis().thumbs, {
                    min,
                    max,
                  })
                )
              }
            />
          )}
        </Show>
        <ChartCanvasFrame class="h-full min-w-0 flex-1">
          <canvas ref={canvasRef} aria-label={props.definition.ariaLabel} role="img" />
        </ChartCanvasFrame>
      </div>
    </section>
  )
}

/**
 * 公式RATING・公式OVER POWER・記録済みの公式OP%を縦積みグラフで表示する。
 *
 * @param props - ユーザー名と、APIが返した公式指標履歴。
 * @returns 全グラフ共通の期間スライダーと、単位の異なる指標を分離し全件未記録のOP%を除外した折れ線グラフ。
 */
export const RatingOpHistoryChart: Component<Props> = (props) => {
  const [periodLimits, setPeriodLimits] = createSignal(PLAYER_METRIC_HISTORY_AUTO_LIMITS)
  const dayRange = createMemo(() => buildPlayerMetricHistoryDayRange(props.entries))
  const period = createMemo(() => {
    const days = dayRange()
    return (
      days &&
      resolvePlayerMetricHistoryRange(days, periodLimits(), {
        ...days,
        step: PLAYER_METRIC_HISTORY_PERIOD_STEP,
      })
    )
  })
  /** @returns つまみを動かせる日数があるときの全期間。足りない場合は undefined。 */
  const selectableDays = () => {
    const days = dayRange()
    return days && days.max - days.min > PLAYER_METRIC_HISTORY_PERIOD_STEP ? days : undefined
  }
  const isPeriodFixed = () => periodLimits().min !== null || periodLimits().max !== null

  return (
    <div class="space-y-4">
      <Show when={selectableDays()}>
        {(days) => (
          <Show when={period()}>
            {(currentPeriod) => (
              <section class="rounded-lg border border-border bg-surface p-4 shadow-sm">
                <div class="mb-2 flex min-h-7 items-center justify-between gap-3">
                  <div class="flex flex-wrap items-baseline gap-x-3">
                    <h2 class="text-sm font-semibold text-text">
                      {PLAYER_METRIC_HISTORY_COPY.period}
                    </h2>
                    <span class="font-jost text-sm text-text-muted tabular-nums">
                      {PLAYER_METRIC_HISTORY_COPY.range(
                        formatDay(currentPeriod().min),
                        formatDay(currentPeriod().max)
                      )}
                    </span>
                  </div>
                  <Show when={isPeriodFixed()}>
                    <RangeResetButton
                      label={PLAYER_METRIC_HISTORY_COPY.resetPeriod}
                      onClick={() => setPeriodLimits(PLAYER_METRIC_HISTORY_AUTO_LIMITS)}
                    />
                  </Show>
                </div>
                <AppRangeSlider
                  class="px-2.5"
                  orientation="horizontal"
                  value={[currentPeriod().min, currentPeriod().max]}
                  minValue={days().min}
                  maxValue={days().max}
                  step={PLAYER_METRIC_HISTORY_PERIOD_STEP}
                  thumbLabels={PLAYER_METRIC_HISTORY_COPY.periodThumbLabels}
                  formatValue={formatDay}
                  colorVariable={PLAYER_METRIC_HISTORY_PERIOD_COLOR_VARIABLE}
                  onChange={(min, max) =>
                    setPeriodLimits(
                      updatePlayerMetricHistoryRangeLimits(periodLimits(), currentPeriod(), {
                        min,
                        max,
                      })
                    )
                  }
                />
              </section>
            )}
          </Show>
        )}
      </Show>
      <For each={PLAYER_METRIC_HISTORY_CHART_DEFINITIONS}>
        {(definition) => (
          <Show
            when={
              definition.metric !== 'overpower_percent' ||
              hasPlayerMetricHistoryValues(props.entries, definition.metric)
            }
          >
            <MetricHistoryLineChart
              username={props.username}
              entries={props.entries}
              definition={definition}
              period={period()}
            />
          </Show>
        )}
      </For>
    </div>
  )
}
