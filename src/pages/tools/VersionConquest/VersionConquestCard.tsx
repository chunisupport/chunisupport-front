import { Button } from '@kobalte/core/button'
import Check from 'lucide-solid/icons/check'
import ChevronRight from 'lucide-solid/icons/chevron-right'
import CircleCheck from 'lucide-solid/icons/circle-check'
import type { JSX } from 'solid-js'
import { For, Show } from 'solid-js'
import { PROGRESS_BAR_CLASS } from '../../../components/common/progressBarStyles'
import { DIFFICULTY_SHORT_NAME_MAP } from '../../../constants/difficulty'
import { difficultyBadgeClass } from '../../../utils/difficultyUtils'
import { formatInteger, formatTruncatedFixed } from '../../../utils/numberFormat'
import {
  isVersionConquered,
  VERSION_CONQUEST_DIFFICULTIES,
  VERSION_CONQUEST_TITLES,
  type VersionConquestProgress,
  type VersionConquestTitle,
} from '../../../utils/versionConquest'
import { GoalValueWithUnit } from '../../goals/GoalsList/components/GoalValueWithUnit'
import {
  VERSION_CONQUEST_COPY,
  VERSION_CONQUEST_PERCENT_DECIMAL_PLACES,
  VERSION_CONQUEST_TITLE_LABELS,
  VERSION_CONQUEST_TITLE_TONE_CLASS,
  VERSION_CONQUEST_VERSION_DISPLAY_NAMES,
} from './constants'

/** 称号バッジの共通クラス */
const TITLE_BADGE_BASE_CLASS =
  'inline-flex items-center justify-center rounded border px-1 py-0.5 text-[11px] leading-tight tracking-tight'

/** 難易度略称チップの共通クラス */
const DIFFICULTY_CHIP_CLASS =
  'inline-flex shrink-0 items-center justify-center rounded px-1.5 py-0.5 text-[11px] font-bold leading-none'

/** 達成率100%を表すパーセント値 */
const FULL_PERCENT = 100

/**
 * 達成件数と総数から切り捨て済みの達成率文字列を生成する。
 *
 * @param count - 達成件数。
 * @param total - 総数。
 * @returns 小数1桁切り捨てのパーセント文字列（例: "92.5%"）。総数0の場合は "0.0%"。
 */
const formatAchievementPercent = (count: number, total: number): string => {
  const percent = total > 0 ? (count / total) * FULL_PERCENT : 0
  return `${formatTruncatedFixed(percent, VERSION_CONQUEST_PERCENT_DECIMAL_PLACES)}%`
}

/**
 * 達成件数と総数を「件数 / 総数」で表示する。
 *
 * @param props.count - 達成件数。
 * @param props.total - 総数。
 * @param props.class - 件数部分に追加するクラス。
 * @param props.totalClass - 総数部分に追加するクラス。
 * @returns 目標カードと同じ Oswald で揃えた件数表示。
 */
export const CountText = (props: {
  count: number
  total: number
  class?: string
  totalClass?: string
}): JSX.Element => (
  <span class="whitespace-nowrap font-oswald tabular-nums leading-none">
    <span class={props.class}>{formatInteger(props.count)}</span>
    <span
      class={`goal-card-progress-secondary ${props.totalClass ?? ''}`}
    >{` / ${formatInteger(props.total)}`}</span>
  </span>
)

/**
 * 達成率を目標カードの達成率と同じ見た目（Oswald、小数部と「%」を縮小）で表示する。
 *
 * @param props.count - 達成件数。
 * @param props.total - 総数。
 * @param props.class - 文字サイズなどの追加クラス。
 * @returns 達成率の表示。
 */
export const PercentText = (props: {
  count: number
  total: number
  class: string
}): JSX.Element => (
  <span
    class={`goal-card-progress-secondary whitespace-nowrap font-oswald font-semibold tabular-nums leading-none ${props.class}`}
  >
    <GoalValueWithUnit text={formatAchievementPercent(props.count, props.total)} unit="%" />
  </span>
)

/**
 * 4種の称号それぞれの制覇状況を4等分グリッドのバッジで並べる。
 * 制覇済みは称号ランク色（銀・金・プラチナ・虹）で塗り、選択中はプライマリ枠で強調する。
 *
 * @param props.conqueredTitles - バージョンで制覇済みの称号。
 * @param props.selectedTitle - 進捗を表示中の称号。
 * @param props.cardConquered - 選択中の称号でカード自体が制覇済みか。
 * @returns 4種の称号バッジを1行に揃えたグリッド。
 */
const TitleBadges = (props: {
  conqueredTitles: ReadonlySet<VersionConquestTitle>
  selectedTitle: VersionConquestTitle
  cardConquered: boolean
}): JSX.Element => (
  <span class="grid grid-cols-4 gap-1.5">
    <For each={VERSION_CONQUEST_TITLES}>
      {(title) => {
        const isConquered = () => props.conqueredTitles.has(title)
        const isSelected = () => title === props.selectedTitle
        const toneClass = () =>
          isConquered()
            ? `version-conquest-title-badge--conquered font-bold ${VERSION_CONQUEST_TITLE_TONE_CLASS[title]}`
            : props.cardConquered
              ? 'border-border/60 bg-surface/50 font-medium text-text-muted'
              : 'border-border/80 bg-surface-muted/60 font-medium text-text-muted'
        const selectedRingClass = () =>
          isSelected()
            ? `ring-2 ring-action-primary ring-offset-1 ${
                props.cardConquered ? 'ring-offset-action-primary-muted' : 'ring-offset-surface'
              }`
            : ''

        return (
          <span class={`${TITLE_BADGE_BASE_CLASS} ${toneClass()} ${selectedRingClass()}`}>
            <span class="truncate">{VERSION_CONQUEST_TITLE_LABELS[title].name}</span>
            <span class="sr-only">
              {isConquered()
                ? VERSION_CONQUEST_COPY.conqueredLabel
                : VERSION_CONQUEST_COPY.notConqueredLabel}
            </span>
          </span>
        )
      }}
    </For>
  </span>
)

/** カード見出しに渡す、バージョン1件分の表示内容 */
type VersionConquestCardContentProps = {
  /** 選択中の称号でのバージョン1件分の制覇状況 */
  progress: VersionConquestProgress
  /** バージョンで制覇済みの称号 */
  conqueredTitles: ReadonlySet<VersionConquestTitle>
  /** 進捗を表示中の称号 */
  selectedTitle: VersionConquestTitle
  /** 稼働中の最新バージョンか。称号はバージョン終了後に追加されるため、薄く表示して制覇の演出を出さない */
  current: boolean
}

/**
 * バージョン名、4種の称号バッジ、進捗バー、難易度別達成グリッドを統一幅で表示する。
 * 制覇済み・未制覇で左右端の位置が揃うよう、遷移アイコンは右上端に配置する。
 *
 * @param props.progress - 選択中の称号でのバージョン1件分の制覇状況。
 * @param props.conqueredTitles - バージョンで制覇済みの称号。
 * @param props.selectedTitle - 進捗を表示中の称号。
 * @param props.current - 稼働中の最新バージョンか。制覇済みでも制覇の演出を出さない。
 * @param props.navigable - 未制覇でレコード画面へ遷移できるカードか。
 * @returns ボタン内にも置けるよう span と progress だけで組んだカード本体。
 */
const VersionConquestCardBody = (
  props: VersionConquestCardContentProps & { navigable: boolean }
): JSX.Element => {
  const celebrated = () => isVersionConquered(props.progress) && !props.current
  const remainingCharts = () => props.progress.total - props.progress.count
  const versionName = () =>
    VERSION_CONQUEST_VERSION_DISPLAY_NAMES[props.progress.version] ?? props.progress.version

  return (
    <span class="flex flex-col gap-3">
      {/* Row 1: バージョン名と右端のステータス・遷移アイコン */}
      <span class="flex items-center justify-between gap-2">
        <span class="flex min-w-0 items-center gap-2">
          <span class="truncate font-sans text-base font-bold text-text">{versionName()}</span>
          <Show when={celebrated()}>
            <CircleCheck class="h-4 w-4 shrink-0 text-action-primary" aria-hidden="true" />
          </Show>
        </span>
        <span class="flex shrink-0 items-center gap-2">
          <Show
            when={props.navigable}
            fallback={
              <Show when={celebrated()}>
                <span class="rounded-full border border-action-primary-border bg-surface px-2 py-0.5 text-xs font-semibold text-action-primary">
                  {VERSION_CONQUEST_COPY.conqueredLabel}
                </span>
              </Show>
            }
          >
            <span class="rounded-full bg-surface-muted px-2 py-0.5 font-oswald text-xs font-semibold tabular-nums text-text-muted">
              {VERSION_CONQUEST_COPY.remainingPrefix}
              {formatInteger(remainingCharts())}
            </span>
            <ChevronRight class="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
          </Show>
        </span>
      </span>

      {/* Row 2: 4種の称号バッジ */}
      <TitleBadges
        conqueredTitles={props.conqueredTitles}
        selectedTitle={props.selectedTitle}
        cardConquered={celebrated()}
      />

      {/* Row 3: 達成数・達成率とフル幅の進捗バー */}
      <span class="flex flex-col gap-1.5">
        <span class="flex items-baseline justify-between gap-2">
          <CountText
            count={props.progress.count}
            total={props.progress.total}
            class="text-2xl font-bold text-text"
            totalClass="text-sm font-bold"
          />
          <PercentText
            count={props.progress.count}
            total={props.progress.total}
            class="text-base"
          />
        </span>
        <progress
          class={`${PROGRESS_BAR_CLASS} block h-2 w-full`}
          value={props.progress.count}
          max={props.progress.total}
          aria-label={`${versionName()}${VERSION_CONQUEST_COPY.progressSuffix}`}
        />
      </span>

      {/* Row 4: 難易度別の達成状況グリッド */}
      <span class="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        <For each={VERSION_CONQUEST_DIFFICULTIES}>
          {(difficulty) => {
            const diffProgress = () => props.progress.byDifficulty[difficulty]
            const diffConquered = () => isVersionConquered(diffProgress())
            const fillPercent = () => (diffProgress().count / diffProgress().total) * FULL_PERCENT

            return (
              <Show when={diffProgress().total > 0}>
                <span
                  class={`relative flex items-center justify-between gap-1.5 overflow-hidden rounded-md border px-2 py-1 text-xs ${
                    diffConquered()
                      ? celebrated()
                        ? 'border-action-primary-border/40 bg-surface/50'
                        : 'border-transparent bg-surface-muted/60'
                      : 'border-border bg-surface'
                  }`}
                >
                  {/* セル自体を難易度色で達成率まで塗り、進捗バーにする */}
                  <span
                    class={`absolute inset-y-0 left-0 opacity-30 ${difficultyBadgeClass(difficulty)}`}
                    style={{ width: `${fillPercent()}%` }}
                    aria-hidden="true"
                  />
                  <span
                    class={`relative ${DIFFICULTY_CHIP_CLASS} ${difficultyBadgeClass(difficulty)}`}
                  >
                    {DIFFICULTY_SHORT_NAME_MAP[difficulty]}
                  </span>
                  <span class="relative flex items-center gap-1">
                    <Show when={diffConquered()}>
                      <Check class="h-3 w-3 shrink-0 text-action-primary" aria-hidden="true" />
                    </Show>
                    <CountText
                      count={diffProgress().count}
                      total={diffProgress().total}
                      class={diffConquered() ? 'text-text-muted' : 'font-semibold text-text'}
                    />
                  </span>
                </span>
              </Show>
            )
          }}
        </For>
      </span>
    </span>
  )
}

/**
 * バージョン1件分の制覇状況をカードとして表示する。
 * 未制覇は押すと未達成の譜面を絞り込んだレコード画面へ遷移するボタン、制覇済みは操作できない通常のカードにする。
 *
 * @param props.progress - 選択中の称号でのバージョン1件分の制覇状況。
 * @param props.conqueredTitles - バージョンで制覇済みの称号。
 * @param props.selectedTitle - 進捗を表示中の称号。
 * @param props.current - 稼働中の最新バージョンか。薄く表示し、制覇済みでも通常のカードにする。
 * @param props.onSelect - 未制覇のカードを押したときの遷移処理。
 * @returns 称号バッジ、進捗バーと難易度別の件数を持つカード。
 */
export const VersionConquestCard = (
  props: VersionConquestCardContentProps & { onSelect: () => void }
): JSX.Element => (
  <Show
    when={!isVersionConquered(props.progress)}
    fallback={
      <div
        class={`overflow-hidden rounded-xl border p-4 shadow-sm ${
          props.current
            ? 'border-border bg-surface opacity-60'
            : 'border-action-primary-border bg-action-primary-muted'
        }`}
      >
        <VersionConquestCardBody
          progress={props.progress}
          conqueredTitles={props.conqueredTitles}
          selectedTitle={props.selectedTitle}
          current={props.current}
          navigable={false}
        />
      </div>
    }
  >
    <Button
      type="button"
      onClick={props.onSelect}
      class={`block w-full rounded-xl border border-border bg-surface p-4 text-left shadow-sm transition-colors hover:border-border-strong hover:bg-surface-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${props.current ? 'opacity-60' : ''}`}
    >
      <VersionConquestCardBody
        progress={props.progress}
        conqueredTitles={props.conqueredTitles}
        selectedTitle={props.selectedTitle}
        current={props.current}
        navigable={true}
      />
    </Button>
  </Show>
)
