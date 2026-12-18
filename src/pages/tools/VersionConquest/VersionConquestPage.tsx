import { Collapsible } from '@kobalte/core/collapsible'
import { A } from '@solidjs/router'
import { createQuery } from '@tanstack/solid-query'
import CircleCheck from 'lucide-solid/icons/circle-check'
import Flag from 'lucide-solid/icons/flag'
import type { Component, JSX } from 'solid-js'
import { createEffect, createMemo, createSignal, ErrorBoundary, For, on, Show } from 'solid-js'
import { unwrap } from 'solid-js/store'
import { LoadError, Loading, PlayerDataEmptyState } from '../../../components'
import { AppDisclosureTrigger } from '../../../components/common/AppDisclosureTrigger'
import { AppSelect } from '../../../components/common/AppSelect'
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
import { formatInteger } from '../../../utils/numberFormat'
import {
  buildVersionConquestProgress,
  countConqueredVersions,
  isVersionConquered,
  VERSION_CONQUEST_DIFFICULTIES,
  type VersionConquestProgress,
  type VersionConquestRemainingSong,
} from '../../../utils/versionConquest'
import {
  VERSION_CONQUEST_ACHIEVEMENT_OPTIONS,
  VERSION_CONQUEST_COPY,
  VERSION_CONQUEST_DEFAULT_VIEW_SETTINGS,
  type VersionConquestAchievementOption,
} from './constants'
import {
  readVersionConquestViewSettings,
  saveVersionConquestViewSettings,
} from './versionConquestViewSettingsStorage'

/** バージョンカードの外枠クラス。背景色は制覇状況に応じて付ける */
const VERSION_CARD_CLASS = 'rounded-xl border border-border shadow-sm'

/** 難易度略称バッジの共通クラス */
const DIFFICULTY_CHIP_CLASS = 'inline-flex items-center rounded px-1.5 font-semibold'

/**
 * 達成件数と総数を「件数 / 総数」で表示する。
 *
 * @param props.count - 達成件数。
 * @param props.total - 総数。
 * @param props.class - 件数部分に追加するクラス。
 * @returns スコア用フォントで揃えた件数表示。
 */
const CountText = (props: { count: number; total: number; class?: string }): JSX.Element => (
  <span class="whitespace-nowrap font-jost tabular-nums">
    <span class={props.class}>{formatInteger(props.count)}</span>
    <span class="text-text-muted">{` / ${formatInteger(props.total)}`}</span>
  </span>
)

/**
 * 未達成譜面1件を、難易度色の略称と現在スコアのリンクとして表示する。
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
      class={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-xs hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${difficultyBadgeClass(difficulty())}`}
      aria-label={`${props.title} ${difficulty()} ${scoreText()}`}
    >
      <span class="font-semibold">{DIFFICULTY_SHORT_NAME_MAP[difficulty()]}</span>
      <span class="font-jost tabular-nums">{scoreText()}</span>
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
  <li class="flex flex-col gap-1.5 py-2 sm:flex-row sm:items-center sm:gap-3">
    <A
      href={buildSongDetailPath(props.song.id)}
      class="min-w-0 flex-1 truncate font-sans text-sm text-text hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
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
 * バージョン名、進捗バー、難易度別の達成数をまとめたカード見出しを表示する。
 *
 * @param props.progress - バージョン1件分の制覇状況。
 * @returns ボタン内にも置けるよう span だけで組んだ見出し。
 */
const VersionConquestHeading = (props: { progress: VersionConquestProgress }): JSX.Element => (
  <span class="flex flex-col gap-2">
    <span class="flex items-center gap-2">
      <span class="font-sans text-base font-semibold text-text">{props.progress.version}</span>
      <Show when={isVersionConquered(props.progress)}>
        <CircleCheck class="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
        <span class="sr-only">{VERSION_CONQUEST_COPY.conqueredLabel}</span>
      </Show>
    </span>
    <progress
      class={`${PROGRESS_BAR_CLASS} h-2 w-full`}
      value={props.progress.count}
      max={props.progress.total}
      aria-label={`${props.progress.version}${VERSION_CONQUEST_COPY.progressSuffix}`}
    />
    <span class="flex flex-wrap gap-x-3 gap-y-1 text-xs">
      <For each={VERSION_CONQUEST_DIFFICULTIES}>
        {(difficulty) => (
          <Show when={props.progress.byDifficulty[difficulty].total > 0}>
            <span class="inline-flex items-center gap-1">
              <span class={`${DIFFICULTY_CHIP_CLASS} ${difficultyBadgeClass(difficulty)}`}>
                {DIFFICULTY_SHORT_NAME_MAP[difficulty]}
              </span>
              <CountText
                count={props.progress.byDifficulty[difficulty].count}
                total={props.progress.byDifficulty[difficulty].total}
              />
            </span>
          </Show>
        )}
      </For>
    </span>
  </span>
)

/**
 * バージョン全体の達成件数を表示する。
 *
 * @param props.progress - バージョン1件分の制覇状況。
 * @returns 見出し右端に置く件数表示。
 */
const VersionConquestTotal = (props: { progress: VersionConquestProgress }): JSX.Element => (
  <CountText
    count={props.progress.count}
    total={props.progress.total}
    class="text-lg font-semibold"
  />
)

/**
 * バージョン1件分の制覇状況をカードとして表示する。
 * 未制覇は開くと未達成の楽曲一覧が出る開閉カード、制覇済みは操作できない通常のカードにする。
 *
 * @param props.progress - バージョン1件分の制覇状況。
 * @param props.open - 未達成の楽曲一覧を開いているか。
 * @param props.onOpenChange - 開閉操作時の処理。
 * @returns 進捗バーと難易度別の件数を持つカード。
 */
const VersionConquestCard = (props: {
  progress: VersionConquestProgress
  open: boolean
  onOpenChange: (open: boolean) => void
}): JSX.Element => (
  <Show
    when={!isVersionConquered(props.progress)}
    fallback={
      <div class={`${VERSION_CARD_CLASS} flex items-center gap-2 bg-success-bg px-4 py-3`}>
        <span class="min-w-0 flex-1">
          <VersionConquestHeading progress={props.progress} />
        </span>
        <span class="shrink-0 text-sm text-text">
          <VersionConquestTotal progress={props.progress} />
        </span>
      </div>
    }
  >
    <Collapsible
      open={props.open}
      onOpenChange={props.onOpenChange}
      class={`${VERSION_CARD_CLASS} bg-surface`}
    >
      <AppDisclosureTrigger
        class="rounded-xl px-4 py-3"
        summaryClass="text-sm text-text"
        label={<VersionConquestHeading progress={props.progress} />}
        summary={<VersionConquestTotal progress={props.progress} />}
      />
      <Collapsible.Content class="border-t border-border px-4">
        <ul class="divide-y divide-border">
          <For each={props.progress.remainingSongs}>
            {(song) => <RemainingSongRow song={song} />}
          </For>
        </ul>
      </Collapsible.Content>
    </Collapsible>
  </Show>
)

/**
 * 追加バージョンごとに BASIC〜MASTER の全譜面の達成状況を表示し、バージョン制覇称号の取得を支援する。
 *
 * @returns 埋め条件を切り替えられ、バージョンごとに未達成の譜面をその場で確認できる画面。
 */
const VersionConquestPage: Component = () => {
  const savedViewSettings = readVersionConquestViewSettings()
  const [achievement, setAchievement] = createSignal<VersionConquestAchievementOption>(
    VERSION_CONQUEST_ACHIEVEMENT_OPTIONS.find(
      ({ value }) => value === savedViewSettings.achievement
    ) ??
      VERSION_CONQUEST_ACHIEVEMENT_OPTIONS.find(
        ({ value }) => value === VERSION_CONQUEST_DEFAULT_VIEW_SETTINGS.achievement
      ) ??
      VERSION_CONQUEST_ACHIEVEMENT_OPTIONS[0]
  )
  const [hideConquered, setHideConquered] = createSignal(savedViewSettings.hideConquered)
  // 埋め条件を切り替えても開いているバージョンを保つため、開閉状態はバージョン名で持つ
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
      [achievement, hideConquered],
      ([nextAchievement, nextHideConquered]) =>
        saveVersionConquestViewSettings({
          achievement: nextAchievement.value,
          hideConquered: nextHideConquered,
        }),
      { defer: true }
    )
  )

  const pageDataQuery = createQuery(ownPlayerStatsQueryOptions)
  // queryのデータはstoreのプロキシになるため、大量のレコードは追跡しない素のオブジェクトで読む。
  const pageData = () => unwrap(pageDataQuery.data)

  const progresses = createMemo(() => {
    const data = pageData()
    if (!data) return []
    return buildVersionConquestProgress(
      data.records,
      data.attributesBySongId,
      achievement().value,
      data.versions
    )
  })
  const conqueredVersions = createMemo(() => countConqueredVersions(progresses()))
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

              <section
                class={`${PAGE_SECTION_CLASS} flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end`}
              >
                <AppSelect<VersionConquestAchievementOption>
                  options={VERSION_CONQUEST_ACHIEVEMENT_OPTIONS}
                  optionValue="value"
                  optionTextValue="label"
                  value={achievement()}
                  onChange={(option) => option && setAchievement(option)}
                  label={VERSION_CONQUEST_COPY.achievementLabel}
                  formatLabel={(option) => option.label}
                  rootClass="sm:w-60"
                />
                <CheckboxField
                  checked={hideConquered()}
                  onChange={setHideConquered}
                  label={VERSION_CONQUEST_COPY.hideConqueredLabel}
                  class="min-h-10"
                />
                <p class="flex items-center gap-2 sm:ml-auto">
                  <Flag class="h-5 w-5 text-action-primary" aria-hidden="true" />
                  <span class="sr-only">{VERSION_CONQUEST_COPY.conqueredSummaryLabel}</span>
                  <CountText
                    count={conqueredVersions().count}
                    total={conqueredVersions().total}
                    class="text-3xl font-semibold"
                  />
                </p>
              </section>

              <Show
                when={visibleProgresses().length > 0}
                fallback={
                  <p
                    class={`${PAGE_SECTION_CLASS} flex items-center justify-center gap-2 font-sans text-sm text-text-muted`}
                  >
                    <CircleCheck class="h-5 w-5 text-success" aria-hidden="true" />
                    {VERSION_CONQUEST_COPY.allConqueredLabel}
                  </p>
                }
              >
                <div class="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
                  <For each={visibleProgresses()}>
                    {(progress) => (
                      <VersionConquestCard
                        progress={progress}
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
