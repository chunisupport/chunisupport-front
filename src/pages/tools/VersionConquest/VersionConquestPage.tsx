import { Button } from '@kobalte/core/button'
import { useNavigate } from '@solidjs/router'
import { createQuery } from '@tanstack/solid-query'
import CircleCheck from 'lucide-solid/icons/circle-check'
import Flag from 'lucide-solid/icons/flag'
import type { Component, JSX } from 'solid-js'
import { createEffect, createMemo, createSignal, ErrorBoundary, For, on, Show } from 'solid-js'
import { unwrap } from 'solid-js/store'
import { LoadError, Loading, PlayerDataEmptyState } from '../../../components'
import { CheckboxField } from '../../../components/common/CheckboxField'
import { PROGRESS_BAR_CLASS } from '../../../components/common/progressBarStyles'
import { PAGE_SECTION_CLASS } from '../../../components/common/toolPageStyles'
import { VERSION_CONQUEST_PATH } from '../../../constants/routes'
import { getToolLink } from '../../../constants/tools'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { genresQueryOptions, versionsQueryOptions } from '../../../queries/masterData'
import { ownPlayerStatsQueryOptions } from '../../../queries/playerStats'
import { authSession } from '../../../stores/authSession'
import {
  openStandardRecordWithFilter,
  STANDARD_RECORD_SORT_QUERIES,
} from '../../../usecases/records/openStandardRecordWithFilter'
import { toUserFriendlyErrorMessage } from '../../../utils/errorMessage'
import { buildDefaultFilter } from '../../../utils/recordFilterDefaults'
import {
  buildVersionConquestProgress,
  buildVersionConquestRecordFilter,
  collectConqueredVersions,
  countConqueredVersions,
  isVersionConquered,
  VERSION_CONQUEST_TITLES,
  type VersionConquestCount,
  type VersionConquestProgress,
  type VersionConquestTitle,
} from '../../../utils/versionConquest'
import {
  VERSION_CONQUEST_COPY,
  VERSION_CONQUEST_TITLE_LABELS,
  VERSION_CONQUEST_TITLE_TONE_CLASS,
} from './constants'
import { CountText, PercentText, VersionConquestCard } from './VersionConquestCard'
import {
  readVersionConquestViewSettings,
  saveVersionConquestViewSettings,
} from './versionConquestViewSettingsStorage'

/** 称号セレクターカードの共通クラス */
const TITLE_SELECTOR_CARD_BASE_CLASS =
  'relative flex w-full flex-col overflow-hidden rounded-lg border text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring'

/** 選択中の称号セレクターカードのクラス */
const TITLE_SELECTOR_CARD_SELECTED_CLASS =
  'border-action-primary bg-surface shadow-sm ring-1 ring-action-primary'

/** 未選択の称号セレクターカードのクラス */
const TITLE_SELECTOR_CARD_DEFAULT_CLASS =
  'border-border bg-surface hover:border-border-strong hover:bg-surface-muted'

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
            <CircleCheck class="mt-0.5 h-4 w-4 shrink-0 text-action-primary" aria-hidden="true" />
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
 * 追加バージョンごとに BASIC〜MASTER の全譜面の達成状況を表示し、バージョン制覇称号の取得を支援する。
 *
 * @returns 4種の称号の制覇状況を一覧でき、選択中の称号で未達成の譜面をレコード画面で確認できる画面。
 */
const VersionConquestPage: Component = () => {
  const savedViewSettings = readVersionConquestViewSettings()
  const [selectedTitle, setSelectedTitle] = createSignal<VersionConquestTitle>(
    savedViewSettings.title
  )
  const [hideConquered, setHideConquered] = createSignal(savedViewSettings.hideConquered)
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
  const genresQuery = createQuery(genresQueryOptions)
  const versionsQuery = createQuery(versionsQueryOptions)
  const navigate = useNavigate()

  const [recordNavigationError, setRecordNavigationError] = createSignal('')

  /**
   * 選択中の称号でバージョン内の未達成譜面を絞り込んだフィルターを通常レコードへ引き継いで遷移する。
   * フィルターの保存に失敗した場合は遷移せず、カード一覧の上にエラーを表示する。
   *
   * @param version - 絞り込む追加バージョン名。
   * @returns 保存と遷移処理の完了時に解決されるPromise。
   */
  const handleSelectVersion = async (version: string): Promise<void> => {
    const username = authSession.status === 'authenticated' ? authSession.user?.username : undefined
    const genres = genresQuery.data
    const versions = versionsQuery.data?.versions
    if (!username || !genres || !versions) return

    setRecordNavigationError('')
    try {
      await openStandardRecordWithFilter({
        navigate,
        username,
        filter: buildVersionConquestRecordFilter(
          buildDefaultFilter(genres, versions),
          version,
          selectedTitle()
        ),
        sortQuery: STANDARD_RECORD_SORT_QUERIES.scoreDesc,
      })
    } catch (error) {
      setRecordNavigationError(
        toUserFriendlyErrorMessage(error, VERSION_CONQUEST_COPY.recordNavigationError)
      )
    }
  }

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
                  <div class="flex flex-col items-center justify-center gap-2 rounded-xl border border-action-primary-border bg-action-primary-muted px-4 py-8 text-center shadow-sm">
                    <CircleCheck class="h-8 w-8 text-action-primary" aria-hidden="true" />
                    <p class="font-sans text-sm font-semibold text-text">
                      {VERSION_CONQUEST_COPY.allConqueredLabel}
                    </p>
                  </div>
                }
              >
                <Show when={recordNavigationError()}>
                  {(message) => (
                    <p class="font-sans text-sm text-danger" role="alert">
                      {message()}
                    </p>
                  )}
                </Show>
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
                        onSelect={() => void handleSelectVersion(progress.version)}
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
