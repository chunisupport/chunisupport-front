import { createQuery } from '@tanstack/solid-query'
import Dices from 'lucide-solid/icons/dices'
import { createMemo, ErrorBoundary, type JSX, Match, onMount, Show, Switch } from 'solid-js'
import { LoadError, Loading } from '../../components'
import { OwnDataNotice } from '../../components/LoginRequiredState'
import { RANDOM_SONG_SELECTOR_PATH } from '../../constants/routes'
import { getToolLink } from '../../constants/tools'
import { createRandomSongSelectorModel } from '../../hooks/createRandomSongSelectorModel'
import { createRandomSongSelectorUserData } from '../../hooks/createRandomSongSelectorUserData'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { versionsQueryOptions } from '../../queries/masterData'
import { nameFoldersQueryOptions } from '../../queries/nameFolders'
import { sortSongsByReleaseDescAndIdxDesc, useSongsData } from '../../stores/songsData'
import { RandomSongGoalDialog } from './RandomSongGoalDialog'
import { RandomSongActions } from './RandomSongSelector/RandomSongActions'
import { RandomSongBasicFilters } from './RandomSongSelector/RandomSongBasicFilters'
import { RandomSongRecordFilterDialog } from './RandomSongSelector/RandomSongRecordFilterDialog'
import { RandomSongResults } from './RandomSongSelector/RandomSongResults'
import { RandomSongWeightDialog } from './RandomSongSelector/RandomSongWeightDialog'
import { RANDOM_SONG_SELECTOR_COPY } from './randomSongSelector.constants'

/**
 * ランダム選曲のルートに楽曲・本人データと条件設定・結果表示を組み合わせる。
 * 本人データが使えなくなっても、適用中の目標やレコード条件は各ダイアログから解除できる。
 * 楽曲一覧の再取得中や鮮度の確認に失敗した間は、条件の編集を続けられるまま選曲だけを止める。
 * @returns 条件フォームとランダム選曲結果。
 */
const RandomSongSelectorPage = (): JSX.Element => {
  const { songsResponse, ensureSongsLoaded, isCalculationSongsLoading, calculationSongsError } =
    useSongsData()
  const versionsQuery = createQuery(versionsQueryOptions)
  const nameFoldersQuery = createQuery(nameFoldersQueryOptions)
  const userData = createRandomSongSelectorUserData()
  const sortedSongs = createMemo(() =>
    sortSongsByReleaseDescAndIdxDesc(songsResponse()?.songs ?? [])
  )
  /** @returns 再検証済みの楽曲一覧で選曲できる場合は true。 */
  const isSongsReady = (): boolean => !isCalculationSongsLoading() && !calculationSongsError()
  /** @returns 条件フォームの表示に必要な楽曲一覧とバージョンが揃っている場合は true。 */
  const isFormReady = (): boolean => songsResponse.latest !== undefined && !versionsQuery.isPending
  const model = createRandomSongSelectorModel({
    songs: sortedSongs,
    songsReady: isSongsReady,
    versions: () => versionsQuery.data?.versions,
    recordData: userData.recordData,
    favoriteSongIds: userData.favoriteSongIds,
    goalData: userData.goalData,
  })
  const tool = getToolLink(RANDOM_SONG_SELECTOR_PATH)
  useDocumentTitle(tool.title)

  onMount(ensureSongsLoaded)

  let resetButton: HTMLButtonElement | undefined

  /** @returns レコード条件を設定・解除するダイアログを開けない場合は true。 */
  const isRecordFilterDisabled = (): boolean =>
    model.goal.isGoalFilterActive() ||
    (userData.isUnavailable() && !model.record.isRecordFilterActive())

  /** @returns 目標を適用・解除するダイアログを開けない場合は true。 */
  const isGoalFilterDisabled = (): boolean =>
    userData.isUnavailable() && !model.goal.isGoalFilterActive()

  /**
   * ダイアログのトリガーが無効な場合は、操作欄のクリアボタンへフォーカスを移す。
   * @param event - ダイアログを閉じた後のフォーカス復帰イベント。
   * @param triggerDisabled - 復帰時点でトリガーが無効かどうか。
   * @returns なし。
   */
  const restoreActionFocus = (event: Event, triggerDisabled: boolean): void => {
    if (!triggerDisabled || !resetButton?.isConnected) return
    event.preventDefault()
    resetButton.focus()
  }

  /** @returns 目標の選択に必要なデータの取得エラー。 */
  const goalError = (): string | undefined => {
    if (userData.goalLoadFailed()) return RANDOM_SONG_SELECTOR_COPY.goalFilterFetchErrorMessage
    if (userData.recordLoadFailed()) {
      return RANDOM_SONG_SELECTOR_COPY.goalFilterRecordFetchErrorMessage
    }
    return undefined
  }

  return (
    <main class="mx-auto flex w-full max-w-4xl flex-col gap-4 p-4">
      <header class="flex items-start gap-3">
        <span class="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-muted">
          <Dices class="h-5 w-5 text-action-primary" aria-hidden="true" />
        </span>
        <div>
          <h1 class="text-2xl font-semibold">{tool.title}</h1>
          <p class="mt-1 text-sm text-text-muted">{tool.description}</p>
        </div>
      </header>

      <OwnDataNotice status={userData.noticeStatus()} />

      <ErrorBoundary fallback={(err) => <LoadError error={err} />}>
        <Show
          when={
            (songsResponse.latest !== undefined || !calculationSongsError()) &&
            !versionsQuery.isError
          }
          fallback={<LoadError error={calculationSongsError() ?? versionsQuery.error} />}
        >
          <section class="rounded-lg border border-border bg-surface p-4 sm:p-6">
            {/* 背景の再取得で、ダイアログの開閉状態や未適用の選択を破棄しない。 */}
            <Show when={isFormReady()} fallback={<Loading />}>
              <form class="space-y-4" onSubmit={(event) => event.preventDefault()}>
                <RandomSongBasicFilters
                  model={model.basic}
                  goalFilterActive={model.goal.isGoalFilterActive()}
                  favoriteLoadFailed={userData.favoriteLoadFailed()}
                  nameFolders={nameFoldersQuery.data ?? []}
                />

                <div class="flex flex-col gap-5 lg:flex-row lg:justify-between lg:gap-2 lg:items-end">
                  <div class="flex flex-wrap gap-2 shrink-0 justify-end lg:justify-start">
                    <RandomSongRecordFilterDialog
                      model={model.record}
                      disabled={isRecordFilterDisabled()}
                      loadFailed={userData.recordLoadFailed()}
                      onCloseAutoFocus={(event) =>
                        restoreActionFocus(event, isRecordFilterDisabled())
                      }
                    />
                    <RandomSongGoalDialog
                      goals={model.goal.selectableGoals()}
                      selectedGoalId={model.goal.selectedGoalId()}
                      loading={userData.isGoalLoading()}
                      disabled={isGoalFilterDisabled()}
                      error={goalError()}
                      onCloseAutoFocus={(event) =>
                        restoreActionFocus(event, isGoalFilterDisabled())
                      }
                      onApply={model.goal.setSelectedGoalId}
                    />
                    <RandomSongWeightDialog
                      model={model.weights}
                      disabled={model.goal.isGoalFilterActive()}
                    />
                  </div>
                  <RandomSongActions
                    validationMessage={model.validationMessage()}
                    candidateCount={model.filteredCandidates().length}
                    drawDisabled={!isSongsReady()}
                    onReset={model.handleReset}
                    onDraw={model.handleDraw}
                    resetButtonRef={(element) => {
                      resetButton = element
                    }}
                  />
                </div>
              </form>
            </Show>
          </section>

          <Show when={isFormReady()}>
            <Switch
              fallback={
                <RandomSongResults
                  model={model.results}
                  hasCandidates={model.filteredCandidates().length > 0}
                />
              }
            >
              <Match when={calculationSongsError()}>
                <LoadError error={calculationSongsError()} />
              </Match>
              <Match when={isCalculationSongsLoading()}>
                <Loading />
              </Match>
            </Switch>
          </Show>
        </Show>
      </ErrorBoundary>
    </main>
  )
}

export default RandomSongSelectorPage
