import { Collapsible } from '@kobalte/core/collapsible'
import { Popover } from '@kobalte/core/popover'
import Info from 'lucide-solid/icons/info'
import type { Accessor, Component } from 'solid-js'
import { Show } from 'solid-js'
import {
  formatLockedSongsOverPowerDelta,
  formatLockedSongsOverPowerPercentDelta,
  formatOfficialOverPowerDisplay,
  getLockedSongsOpComparisonDeltaDirection,
  type LockedSongsOpComparisonResult,
} from '../../usecases/overpower/lockedSongsOpComparison'
import { formatOverPowerPercent, formatOverPowerValue } from '../../utils/overPowerFormat'
import { AppDisclosureTrigger } from './AppDisclosureTrigger'
import { LOCKED_SONGS_OP_COMPARISON_COPY } from './LockedSongsOpComparison.constants'

type Props = {
  /** 未解禁設定の下書きに対する公式値と計算値の照合結果 */
  comparison: Accessor<LockedSongsOpComparisonResult>
  /** 差異の理由を説明する案内文を表示するか。既定は表示する。 */
  showGuidance?: boolean
}

/**
 * 数値セルの文字色を一致状態から決める。
 *
 * @param matched - 公式値と計算値が一致するか。比較対象が無い場合はnull。
 * @returns 一致・不一致・未比較に応じた文字色クラス。
 */
const valueToneClass = (matched: boolean | null): string => {
  if (matched === true) return 'text-success'
  if (matched === false) return 'text-warning'
  return 'text-text'
}

/**
 * 未解禁設定に対する公式OP/OP%・計算値・差分を共通の比較表で表示する。
 *
 * @param props - 公式値と計算値の照合結果、および案内文の表示可否。
 * @returns 初期状態で開いた公式値と計算値の比較表。
 */
export const LockedSongsOpComparison: Component<Props> = (props) => {
  const officialPercentText = (): string => {
    const officialPercent = props.comparison().officialOverPowerPercent
    return officialPercent === null
      ? LOCKED_SONGS_OP_COMPARISON_COPY.missingValue
      : `${formatOfficialOverPowerDisplay(officialPercent)}%`
  }
  const overPowerDeltaText = (): string =>
    formatLockedSongsOverPowerDelta(
      props.comparison().calculatedOverPower,
      props.comparison().officialOverPower
    )
  const percentDeltaText = (): string | null => {
    const officialPercent = props.comparison().officialOverPowerPercent
    if (officialPercent === null) return null
    return formatLockedSongsOverPowerPercentDelta(
      props.comparison().calculatedOverPowerPercent,
      officialPercent
    )
  }
  const overPowerGuidanceText = (): string | null => {
    const direction = getLockedSongsOpComparisonDeltaDirection(
      props.comparison().calculatedOverPower,
      props.comparison().officialOverPower
    )
    if (direction === 'higher') {
      return LOCKED_SONGS_OP_COMPARISON_COPY.guidance.overPowerHigher
    }
    if (direction === 'lower') {
      return LOCKED_SONGS_OP_COMPARISON_COPY.guidance.overPowerLower
    }
    return null
  }
  const percentGuidanceText = (): string | null => {
    const officialPercent = props.comparison().officialOverPowerPercent
    if (officialPercent === null) return null
    const direction = getLockedSongsOpComparisonDeltaDirection(
      props.comparison().calculatedOverPowerPercent,
      officialPercent
    )
    if (direction === 'higher') {
      return LOCKED_SONGS_OP_COMPARISON_COPY.guidance.overPowerPercentHigher
    }
    if (direction === 'lower') {
      return LOCKED_SONGS_OP_COMPARISON_COPY.guidance.overPowerPercentLower
    }
    return null
  }
  const statusLabel = (): string =>
    props.comparison().matched
      ? LOCKED_SONGS_OP_COMPARISON_COPY.matched
      : LOCKED_SONGS_OP_COMPARISON_COPY.mismatched
  const hasGuidance = (): boolean =>
    props.showGuidance !== false && Boolean(overPowerGuidanceText() || percentGuidanceText())
  const deltaBorderClass = (): string =>
    props.comparison().matched ? 'border-transparent' : 'border-border-strong'

  return (
    <Collapsible
      class="mt-3 w-full rounded-lg border border-border-strong bg-surface"
      defaultOpen={true}
      aria-live="polite"
    >
      <div class="flex items-center">
        <AppDisclosureTrigger
          class={hasGuidance() ? 'min-w-0 flex-1 gap-1.5 pr-1.5' : 'min-w-0 flex-1 gap-1.5'}
          label={LOCKED_SONGS_OP_COMPARISON_COPY.disclosureLabel}
          summary={statusLabel()}
          summaryClass={props.comparison().matched ? 'text-success' : 'text-warning'}
        />
        <Show when={hasGuidance()}>
          <Popover placement="bottom-end" gutter={6}>
            <Popover.Trigger
              type="button"
              aria-label={LOCKED_SONGS_OP_COMPARISON_COPY.guidanceTriggerLabel}
              title={LOCKED_SONGS_OP_COMPARISON_COPY.guidanceTriggerLabel}
              class="mr-1.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-info transition-colors hover:bg-info-bg focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Info class="h-4 w-4" aria-hidden="true" />
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content class="z-70 w-72 max-w-[calc(100vw-2rem)] rounded-md border border-border-strong bg-surface-raised p-3 font-sans text-sm text-text shadow-lg focus:outline-none">
                <Popover.Title class="sr-only">
                  {LOCKED_SONGS_OP_COMPARISON_COPY.guidanceTitle}
                </Popover.Title>
                <div class="space-y-2">
                  <Show when={overPowerGuidanceText()}>
                    {(message) => (
                      <div class="flex min-w-0 items-start gap-2 text-info">
                        <Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <p class="min-w-0 flex-1 wrap-break-word">
                          <span class="font-medium">
                            {LOCKED_SONGS_OP_COMPARISON_COPY.overPower}:
                          </span>{' '}
                          {message()}
                        </p>
                      </div>
                    )}
                  </Show>
                  <Show when={percentGuidanceText()}>
                    {(message) => (
                      <div class="flex min-w-0 items-start gap-2 text-info">
                        <Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <p class="min-w-0 flex-1 wrap-break-word">
                          <span class="font-medium">
                            {LOCKED_SONGS_OP_COMPARISON_COPY.overPowerPercent}:
                          </span>{' '}
                          {message()}
                        </p>
                      </div>
                    )}
                  </Show>
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover>
        </Show>
      </div>
      <Collapsible.Content>
        <div class="flex min-w-0 flex-col items-center border-t border-border p-2 sm:p-3">
          <div class="w-fit max-w-full rounded-md border border-border bg-surface-muted px-2 py-2 sm:px-3">
            <table class="w-auto max-w-full border-collapse text-sm">
              <caption class="sr-only">
                {`${LOCKED_SONGS_OP_COMPARISON_COPY.official} ${formatOfficialOverPowerDisplay(
                  props.comparison().officialOverPower
                )} ${officialPercentText()} ${LOCKED_SONGS_OP_COMPARISON_COPY.calculated} ${formatOverPowerValue(
                  props.comparison().calculatedOverPower
                )} ${formatOverPowerPercent(
                  props.comparison().calculatedOverPowerPercent
                )}% ${statusLabel()} ${overPowerDeltaText()} ${percentDeltaText() ?? ''}`}
              </caption>
              <thead>
                <tr class="font-sans text-xs text-text-muted">
                  <th class="py-0.5 pr-1.5 text-left font-medium sm:pr-3" scope="col">
                    <span class="sr-only">{LOCKED_SONGS_OP_COMPARISON_COPY.kind}</span>
                  </th>
                  <th class="py-0.5 px-1.5 sm:px-3 text-center font-medium" scope="col">
                    {LOCKED_SONGS_OP_COMPARISON_COPY.overPower}
                  </th>
                  <th class="py-0.5 px-1.5 sm:px-3 text-center font-medium" scope="col">
                    {LOCKED_SONGS_OP_COMPARISON_COPY.overPowerPercent}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th
                    class="whitespace-nowrap py-0.5 pr-1.5 text-left font-sans text-xs font-medium text-text-muted sm:pr-3"
                    scope="row"
                  >
                    {LOCKED_SONGS_OP_COMPARISON_COPY.official}
                  </th>
                  <td class="py-0.5 px-1.5 sm:px-3 text-left font-jost tabular-nums text-text">
                    {formatOfficialOverPowerDisplay(props.comparison().officialOverPower)}
                  </td>
                  <td class="py-0.5 px-1.5 sm:px-3 text-left font-jost tabular-nums text-text">
                    {officialPercentText()}
                  </td>
                </tr>
                <tr>
                  <th
                    class="whitespace-nowrap py-0.5 pr-1.5 text-left font-sans text-xs font-medium text-text-muted sm:pr-3"
                    scope="row"
                  >
                    {LOCKED_SONGS_OP_COMPARISON_COPY.calculated}
                  </th>
                  <td
                    class={`py-0.5 px-1.5 sm:px-3 text-left font-jost tabular-nums ${valueToneClass(
                      props.comparison().overPowerMatched
                    )}`}
                  >
                    {formatOverPowerValue(props.comparison().calculatedOverPower)}
                  </td>
                  <td
                    class={`py-0.5 px-1.5 sm:px-3 text-left font-jost tabular-nums ${valueToneClass(
                      props.comparison().percentMatched
                    )}`}
                  >
                    {formatOverPowerPercent(props.comparison().calculatedOverPowerPercent)}%
                  </td>
                </tr>
              </tbody>
              <tfoot aria-hidden={props.comparison().matched || undefined}>
                <tr class="text-warning">
                  <th class={`border-t py-0.5 pr-1.5 sm:pr-3 ${deltaBorderClass()}`} scope="row">
                    <Show when={!props.comparison().matched}>
                      <span class="sr-only">{LOCKED_SONGS_OP_COMPARISON_COPY.mismatched}</span>
                    </Show>
                  </th>
                  <td
                    class={`border-t py-0.5 px-1.5 sm:px-3 text-left font-jost tabular-nums ${deltaBorderClass()}`}
                  >
                    <Show
                      when={!props.comparison().overPowerMatched}
                      fallback={<span aria-hidden="true">{'\u00a0'}</span>}
                    >
                      {overPowerDeltaText()}
                    </Show>
                  </td>
                  <td
                    class={`border-t py-0.5 px-1.5 sm:px-3 text-left font-jost tabular-nums ${deltaBorderClass()}`}
                  >
                    <Show
                      when={props.comparison().percentMatched === false}
                      fallback={<span aria-hidden="true">{'\u00a0'}</span>}
                    >
                      {percentDeltaText()}
                    </Show>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </Collapsible.Content>
    </Collapsible>
  )
}
