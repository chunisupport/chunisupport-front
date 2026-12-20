import { Button } from '@kobalte/core/button'
import { Collapsible } from '@kobalte/core/collapsible'
import { A } from '@solidjs/router'
import { createQuery } from '@tanstack/solid-query'
import Check from 'lucide-solid/icons/check'
import ChevronDown from 'lucide-solid/icons/chevron-down'
import CircleCheck from 'lucide-solid/icons/circle-check'
import Flag from 'lucide-solid/icons/flag'
import type { Component, JSX } from 'solid-js'
import { createEffect, createMemo, createSignal, ErrorBoundary, For, on, Show } from 'solid-js'
import { unwrap } from 'solid-js/store'
import { LoadError, Loading, PlayerDataEmptyState } from '../../../components'
import { CheckboxField } from '../../../components/common/CheckboxField'
import { PROGRESS_BAR_CLASS } from '../../../components/common/progressBarStyles'
import { PAGE_SECTION_CLASS } from '../../../components/common/toolPageStyles'
import { DIFFICULTY_SHORT_NAME_MAP } from '../../../constants/difficulty'
import { buildSongDetailPath, VERSION_CONQUEST_PATH } from '../../../constants/routes'
import { getToolLink } from '../../../constants/tools'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { ownPlayerStatsQueryOptions } from '../../../queries/playerStats'
import type { PlayerDataDifficulty, PlayerRecordDTO } from '../../../types/api'
import { difficultyBadgeClass } from '../../../utils/difficultyUtils'
import { formatInteger, formatTruncatedFixed } from '../../../utils/numberFormat'
import {
  buildVersionConquestProgress,
  collectConqueredVersions,
  countConqueredVersions,
  isVersionConquered,
  VERSION_CONQUEST_DIFFICULTIES,
  VERSION_CONQUEST_TITLES,
  type VersionConquestCount,
  type VersionConquestProgress,
  type VersionConquestRemainingSong,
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
import {
  readVersionConquestViewSettings,
  saveVersionConquestViewSettings,
} from './versionConquestViewSettingsStorage'

/** 称号セレクターカードの共通クラス */
const TITLE_SELECTOR_CARD_BASE_CLASS =
  'relative flex w-full flex-col overflow-hidden rounded-lg border text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring'

/** 選択中の称号セレクターカードのクラス */
const TITLE_SELECTOR_CARD_SELECTED_CLASS =
  'border-action-primary bg-action-primary-muted shadow-sm ring-1 ring-action-primary'

/** 未選択の称号セレクターカードのクラス */
const TITLE_SELECTOR_CARD_DEFAULT_CLASS =
  'border-border bg-surface hover:border-border-strong hover:bg-surface-muted'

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
const CountText = (props: {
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
const PercentText = (props: { count: number; total: number; class: string }): JSX.Element => (
  <span
    class={`goal-card-progress-secondary whitespace-nowrap font-oswald font-semibold tabular-nums leading-none ${props.class}`}
  >
    <GoalValueWithUnit text={formatAchievementPercent(props.count, props.total)} unit="%" />
  </span>
)

/**
 * 上部の称号選択カード1枚を表示する。
 * カード全体に称号ランク（銀・金・虹・プラチナ）の薄いグラデーションを敷き、制覇バージョン数とミニ進捗バーを並べる。
 *
 * @param props.title - 表示する称号。
 * @param props.selected - 選択中の称号か。
 * @param props.conqueredCount - 制覇済みバージョン数と全バージョン数。
 * @param props.onSelect - クリック時の選択処理。
 * @returns 称号ランク色・取得条件・制覇数・進捗バーを持つ選択カードボタン。
 */
const TitleSelectorCard = (props: {
  title: VersionConquestTitle
  selected: boolean
  conqueredCount: VersionConquestCount
  onSelect: () => void
}): JSX.Element => {
  const label = () => VERSION_CONQUEST_TITLE_LABELS[props.title]
  const allConquered = () =>
    props.conqueredCount.total > 0 && isVersionConquered(props.conqueredCount)

  return (
    <Button
      type="button"
      aria-pressed={props.selected}
      onClick={props.onSelect}
      class={`${TITLE_SELECTOR_CARD_BASE_CLASS} ${
        props.selected ? TITLE_SELECTOR_CARD_SELECTED_CLASS : TITLE_SELECTOR_CARD_DEFAULT_CLASS
      }`}
    >
      <span
        class={`version-conquest-title-accent pointer-events-none absolute inset-0 opacity-30 ${VERSION_CONQUEST_TITLE_TONE_CLASS[props.title]}`}
        aria-hidden="true"
      />
      <span class="relative flex flex-1 flex-col gap-2 px-3 py-2.5">
        <span class="flex items-start justify-between gap-1.5">
          <span class="min-w-0">
            <span class="block truncate text-sm font-bold tracking-wide text-text">
              {label().name}
            </span>
            <span class="block truncate text-[11px] font-medium text-text-muted">
              {label().requirement}
            </span>
          </span>
          <Show when={allConquered()}>
            <CircleCheck class="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          </Show>
        </span>

        <span class="mt-auto flex flex-col gap-1.5">
          <span class="flex items-baseline justify-between gap-1">
            <span class="sr-only">{VERSION_CONQUEST_COPY.conqueredVersionsLabel}</span>
            <CountText
              count={props.conqueredCount.count}
              total={props.conqueredCount.total}
              class="text-3xl font-bold text-text"
              totalClass="text-base font-bold"
            />
            <PercentText
              count={props.conqueredCount.count}
              total={props.conqueredCount.total}
              class="text-lg"
            />
          </span>
          <progress
            class={`${PROGRESS_BAR_CLASS} block h-1.5 w-full`}
            value={props.conqueredCount.count}
            max={Math.max(props.conqueredCount.total, 1)}
            aria-hidden="true"
          />
        </span>
      </span>
    </Button>
  )
}

/**
 * 未達成譜面1件を、難易度色の略称と現在スコアの2トーンリンクとして表示する。
 *
 * @param props.songId - 楽曲表示ID。
 * @param props.title - 曲名。リンクの読み上げに使う。
 * @param props.chart - 未達成の譜面レコード。
 * @returns 楽曲詳細の該当難易度へ遷移するリンク。
 */
const RemainingChartLink = (props: {
  songId: string
  title: string
  chart: PlayerRecordDTO
}): JSX.Element => {
  const difficulty = () => props.chart.difficulty.toUpperCase() as PlayerDataDifficulty
  const scoreText = () =>
    props.chart.is_played ? formatInteger(props.chart.score) : VERSION_CONQUEST_COPY.unplayedScore

  return (
    <A
      href={buildSongDetailPath(props.songId, difficulty())}
      class="inline-flex items-stretch overflow-hidden rounded-md border border-border bg-surface text-xs transition-colors hover:border-border-strong hover:bg-surface-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      aria-label={`${props.title} ${difficulty()} ${scoreText()}`}
    >
      <span
        class={`inline-flex items-center px-1.5 py-1 text-[11px] font-bold leading-none ${difficultyBadgeClass(difficulty())}`}
      >
        {DIFFICULTY_SHORT_NAME_MAP[difficulty()]}
      </span>
      <span
        class={`inline-flex items-center px-2 py-1 font-oswald tabular-nums leading-none ${
          props.chart.is_played ? 'font-medium text-text' : 'text-text-subtle'
        }`}
      >
        {scoreText()}
      </span>
    </A>
  )
}

/**
 * 未達成譜面が残る楽曲1曲分の行を表示する。
 *
 * @param props.song - 未達成の譜面をまとめた楽曲。
 * @returns 曲名と未達成譜面のリンクを並べた行。
 */
const RemainingSongRow = (props: { song: VersionConquestRemainingSong }): JSX.Element => (
  <li class="flex flex-col gap-1.5 px-4 py-2.5 transition-colors hover:bg-surface-hover/40 sm:flex-row sm:items-center sm:gap-3">
    <A
      href={buildSongDetailPath(props.song.id)}
      class="min-w-0 flex-1 truncate font-sans text-sm font-medium text-text hover:text-link hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      title={props.song.title}
    >
      {props.song.title}
    </A>
    <div class="flex shrink-0 flex-wrap gap-1.5">
      <For each={props.song.charts}>
        {(chart) => (
          <RemainingChartLink songId={props.song.id} title={props.song.title} chart={chart} />
        )}
      </For>
    </div>
  </li>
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
                props.cardConquered ? 'ring-offset-success-bg' : 'ring-offset-surface'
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
 * 制覇済み・未制覇で左右端の位置が揃うよう、開閉アイコンは右上端に配置する。
 *
 * @param props.progress - 選択中の称号でのバージョン1件分の制覇状況。
 * @param props.conqueredTitles - バージョンで制覇済みの称号。
 * @param props.selectedTitle - 進捗を表示中の称号。
 * @param props.current - 稼働中の最新バージョンか。制覇済みでも制覇の演出を出さない。
 * @param props.expandable - 未制覇で開閉操作ができるカードか。
 * @returns ボタン内にも置けるよう span と progress だけで組んだカード本体。
 */
const VersionConquestCardBody = (
  props: VersionConquestCardContentProps & { expandable: boolean }
): JSX.Element => {
  const celebrated = () => isVersionConquered(props.progress) && !props.current
  const remainingCharts = () => props.progress.total - props.progress.count
  const versionName = () =>
    VERSION_CONQUEST_VERSION_DISPLAY_NAMES[props.progress.version] ?? props.progress.version

  return (
    <span class="flex flex-col gap-3">
      {/* Row 1: バージョン名と右端のステータス・開閉アイコン */}
      <span class="flex items-center justify-between gap-2">
        <span class="flex min-w-0 items-center gap-2">
          <span class="truncate font-sans text-base font-bold text-text">{versionName()}</span>
          <Show when={celebrated()}>
            <CircleCheck class="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          </Show>
        </span>
        <span class="flex shrink-0 items-center gap-2">
          <Show
            when={props.expandable}
            fallback={
              <Show when={celebrated()}>
                <span class="rounded-full border border-success-border bg-surface/70 px-2 py-0.5 text-xs font-semibold text-success">
                  {VERSION_CONQUEST_COPY.conqueredLabel}
                </span>
              </Show>
            }
          >
            <span class="rounded-full bg-surface-muted px-2 py-0.5 font-oswald text-xs font-semibold tabular-nums text-text-muted">
              {VERSION_CONQUEST_COPY.remainingPrefix}
              {formatInteger(remainingCharts())}
            </span>
            <ChevronDown
              class="h-4 w-4 shrink-0 text-text-muted transition-transform group-data-[expanded]:rotate-180"
              aria-hidden="true"
            />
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

            return (
              <Show when={diffProgress().total > 0}>
                <span
                  class={`flex items-center justify-between gap-1.5 rounded-md border px-2 py-1 text-xs ${
                    diffConquered()
                      ? celebrated()
                        ? 'border-success-border/40 bg-surface/50'
                        : 'border-transparent bg-surface-muted/60'
                      : 'border-border bg-surface'
                  }`}
                >
                  <span class={`${DIFFICULTY_CHIP_CLASS} ${difficultyBadgeClass(difficulty)}`}>
                    {DIFFICULTY_SHORT_NAME_MAP[difficulty]}
                  </span>
                  <span class="flex items-center gap-1">
                    <Show when={diffConquered()}>
                      <Check class="h-3 w-3 shrink-0 text-success" aria-hidden="true" />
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
 * 未制覇は開くと未達成の楽曲一覧が出る開閉カード、制覇済みは操作できない通常のカードにする。
 *
 * @param props.progress - 選択中の称号でのバージョン1件分の制覇状況。
 * @param props.conqueredTitles - バージョンで制覇済みの称号。
 * @param props.selectedTitle - 進捗を表示中の称号。
 * @param props.current - 稼働中の最新バージョンか。薄く表示し、制覇済みでも通常のカードにする。
 * @param props.open - 未達成の楽曲一覧を開いているか。
 * @param props.onOpenChange - 開閉操作時の処理。
 * @returns 称号バッジ、進捗バーと難易度別の件数を持つカード。
 */
const VersionConquestCard = (
  props: VersionConquestCardContentProps & {
    open: boolean
    onOpenChange: (open: boolean) => void
  }
): JSX.Element => {
  const remainingCharts = () => props.progress.total - props.progress.count

  return (
    <Show
      when={!isVersionConquered(props.progress)}
      fallback={
        <div
          class={`overflow-hidden rounded-xl border p-4 shadow-sm ${
            props.current
              ? 'border-border bg-surface opacity-60'
              : 'border-success-border bg-success-bg'
          }`}
        >
          <VersionConquestCardBody
            progress={props.progress}
            conqueredTitles={props.conqueredTitles}
            selectedTitle={props.selectedTitle}
            current={props.current}
            expandable={false}
          />
        </div>
      }
    >
      <Collapsible
        open={props.open}
        onOpenChange={props.onOpenChange}
        class={`overflow-hidden rounded-xl border border-border bg-surface shadow-sm transition-colors hover:border-border-strong data-[expanded]:border-border-strong ${props.current ? 'opacity-60' : ''}`}
      >
        <Collapsible.Trigger class="group block w-full rounded-xl p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring data-[expanded]:rounded-b-none">
          <VersionConquestCardBody
            progress={props.progress}
            conqueredTitles={props.conqueredTitles}
            selectedTitle={props.selectedTitle}
            current={props.current}
            expandable={true}
          />
        </Collapsible.Trigger>
        <Collapsible.Content class="border-t border-border bg-surface-muted/40">
          <div class="flex items-center justify-between border-b border-border/60 px-4 py-2 text-xs text-text-muted">
            <span class="font-semibold">{VERSION_CONQUEST_COPY.remainingHeading}</span>
            <span class="font-oswald tabular-nums">
              {`${formatInteger(props.progress.remainingSongs.length)}${VERSION_CONQUEST_COPY.songUnit} / ${formatInteger(remainingCharts())}${VERSION_CONQUEST_COPY.chartUnit}`}
            </span>
          </div>
          <ul class="divide-y divide-border/70">
            <For each={props.progress.remainingSongs}>
              {(song) => <RemainingSongRow song={song} />}
            </For>
          </ul>
        </Collapsible.Content>
      </Collapsible>
    </Show>
  )
}

/**
 * 追加バージョンごとに BASIC〜MASTER の全譜面の達成状況を表示し、バージョン制覇称号の取得を支援する。
 *
 * @returns 4種の称号の制覇状況を一覧でき、選択中の称号で未達成の譜面をその場で確認できる画面。
 */
const VersionConquestPage: Component = () => {
  const savedViewSettings = readVersionConquestViewSettings()
  const [selectedTitle, setSelectedTitle] = createSignal<VersionConquestTitle>(
    savedViewSettings.title
  )
  const [hideConquered, setHideConquered] = createSignal(savedViewSettings.hideConquered)
  // 称号を切り替えても開いているバージョンを保つため、開閉状態はバージョン名で持つ
  const [openVersions, setOpenVersions] = createSignal<ReadonlySet<string>>(new Set())
  /**
   * バージョンの開閉状態を更新する。
   *
   * @param version - 開閉するバージョン名。
   * @param open - 開く場合は true。
   */
  const setVersionOpen = (version: string, open: boolean): void => {
    setOpenVersions((current) => {
      const next = new Set(current)
      if (open) next.add(version)
      else next.delete(version)
      return next
    })
  }
  createEffect(
    on(
      [selectedTitle, hideConquered],
      ([nextTitle, nextHideConquered]) =>
        saveVersionConquestViewSettings({
          title: nextTitle,
          hideConquered: nextHideConquered,
        }),
      { defer: true }
    )
  )

  const pageDataQuery = createQuery(ownPlayerStatsQueryOptions)
  // queryのデータはstoreのプロキシになるため、大量のレコードは追跡しない素のオブジェクトで読む。
  const pageData = () => unwrap(pageDataQuery.data)

  // 4種の称号をまとめて見せるため、称号の切り替えとは関係なく全称号を集計しておく
  const progressesByTitle = createMemo(() => {
    const data = pageData()
    return Object.fromEntries(
      VERSION_CONQUEST_TITLES.map((title) => [
        title,
        data
          ? buildVersionConquestProgress(
              data.records,
              data.attributesBySongId,
              title,
              data.versions
            )
          : [],
      ])
    ) as Record<VersionConquestTitle, VersionConquestProgress[]>
  })
  const conqueredTitlesByVersion = createMemo(() => {
    const conqueredVersions = VERSION_CONQUEST_TITLES.map(
      (title) => [title, collectConqueredVersions(progressesByTitle()[title])] as const
    )
    const result = new Map<string, Set<VersionConquestTitle>>()
    for (const [title, versions] of conqueredVersions) {
      for (const version of versions) {
        result.set(version, (result.get(version) ?? new Set()).add(title))
      }
    }
    return result
  })
  /**
   * バージョンで制覇済みの称号を返す。
   *
   * @param version - バージョン名。
   * @returns 制覇済みの称号。1つもない場合は空集合。
   */
  const conqueredTitlesOf = (version: string): ReadonlySet<VersionConquestTitle> =>
    conqueredTitlesByVersion().get(version) ?? new Set()
  /**
   * 稼働中の最新バージョン名を返す。
   *
   * @returns 稼働開始日の古い順に並んだ公開済みバージョンの末尾。データ未取得時は undefined。
   */
  const currentVersion = (): string | undefined => {
    const versions = pageData()?.versions ?? []
    return versions[versions.length - 1]
  }
  /**
   * 称号ごとに、制覇したバージョン数を数える。
   * 称号はバージョン終了後に追加されるため、稼働中の最新バージョンは数えない。
   *
   * @param title - 集計する称号。
   * @returns 稼働中のバージョンを除いた制覇済みバージョン数と全バージョン数。
   */
  const conqueredCountOf = (title: VersionConquestTitle): VersionConquestCount =>
    countConqueredVersions(
      progressesByTitle()[title].filter((progress) => progress.version !== currentVersion())
    )
  const progresses = () => progressesByTitle()[selectedTitle()]
  const selectedTotalCharts = createMemo<VersionConquestCount>(() =>
    progresses().reduce(
      (acc, progress) => ({
        count: acc.count + progress.count,
        total: acc.total + progress.total,
      }),
      { count: 0, total: 0 }
    )
  )
  const visibleProgresses = createMemo(() =>
    hideConquered()
      ? progresses().filter((progress) => !isVersionConquered(progress))
      : progresses()
  )

  const tool = getToolLink(VERSION_CONQUEST_PATH)
  useDocumentTitle(tool.title)

  return (
    <ErrorBoundary
      fallback={(error) => (
        <div class="mx-auto w-full max-w-7xl p-4">
          <LoadError error={error} />
        </div>
      )}
    >
      <Show when={pageData()} fallback={<Loading />}>
        {(data) => (
          <Show when={data().records.length > 0} fallback={<PlayerDataEmptyState />}>
            <main class="mx-auto w-full max-w-7xl space-y-4 p-4 sm:space-y-6">
              <header class="flex items-start gap-3">
                <span class="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-muted">
                  <Flag class="h-5 w-5 text-action-primary" aria-hidden={true} />
                </span>
                <div>
                  <h1 class="text-2xl font-semibold text-text">{tool.title}</h1>
                  <p class="mt-1 font-sans text-sm text-text-muted">{tool.description}</p>
                </div>
              </header>

              <section class={`${PAGE_SECTION_CLASS} space-y-4`}>
                <fieldset>
                  <legend class="sr-only">{VERSION_CONQUEST_COPY.titleSelectLabel}</legend>
                  <div class="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                    <For each={VERSION_CONQUEST_TITLES}>
                      {(title) => (
                        <TitleSelectorCard
                          title={title}
                          selected={title === selectedTitle()}
                          conqueredCount={conqueredCountOf(title)}
                          onSelect={() => setSelectedTitle(title)}
                        />
                      )}
                    </For>
                  </div>
                </fieldset>

                <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border pt-3">
                  <div class="flex flex-wrap items-center gap-2 text-sm">
                    <span
                      class={`version-conquest-title-badge--conquered inline-flex items-center rounded border px-2 py-0.5 text-xs font-bold ${VERSION_CONQUEST_TITLE_TONE_CLASS[selectedTitle()]}`}
                    >
                      {VERSION_CONQUEST_TITLE_LABELS[selectedTitle()].name}
                    </span>
                    <CountText
                      count={selectedTotalCharts().count}
                      total={selectedTotalCharts().total}
                      class="font-semibold text-text"
                      totalClass="text-xs"
                    />
                    <PercentText
                      count={selectedTotalCharts().count}
                      total={selectedTotalCharts().total}
                      class="text-sm"
                    />
                  </div>
                  <CheckboxField
                    checked={hideConquered()}
                    onChange={setHideConquered}
                    label={VERSION_CONQUEST_COPY.hideConqueredLabel}
                    class="min-h-8"
                  />
                </div>
              </section>

              <Show
                when={visibleProgresses().length > 0}
                fallback={
                  <div class="flex flex-col items-center justify-center gap-2 rounded-xl border border-success-border bg-success-bg/60 px-4 py-8 text-center shadow-sm">
                    <CircleCheck class="h-8 w-8 text-success" aria-hidden="true" />
                    <p class="font-sans text-sm font-semibold text-text">
                      {VERSION_CONQUEST_COPY.allConqueredLabel}
                    </p>
                  </div>
                }
              >
                <div class="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
                  <For each={visibleProgresses()}>
                    {(progress) => (
                      <VersionConquestCard
                        progress={progress}
                        conqueredTitles={
                          // 稼働中のバージョンは称号が未追加のため、称号バッジを塗らない
                          progress.version === currentVersion()
                            ? new Set()
                            : conqueredTitlesOf(progress.version)
                        }
                        selectedTitle={selectedTitle()}
                        current={progress.version === currentVersion()}
                        open={openVersions().has(progress.version)}
                        onOpenChange={(open) => setVersionOpen(progress.version, open)}
                      />
                    )}
                  </For>
                </div>
              </Show>
            </main>
          </Show>
        )}
      </Show>
    </ErrorBoundary>
  )
}

export default VersionConquestPage
