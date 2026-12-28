import { A, useParams } from '@solidjs/router'
import { createQuery } from '@tanstack/solid-query'
import ArrowLeft from 'lucide-solid/icons/arrow-left'
import type { Component } from 'solid-js'
import { ErrorBoundary, Show } from 'solid-js'
import { LoadError, Loading, PlayerDataEmptyState } from '../../../components'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { userStatsPageQueryOptions } from '../../../queries/userStats'
import { isNotFoundApiError } from '../../../utils/apiError'
import { buildUserProfilePagePath } from '../../../utils/userProfileRoute'
import NotFoundPage from '../../NotFoundPage'
import { PLAYER_METRIC_HISTORY_COPY } from './constants'
import { RatingOpHistoryChart } from './RatingOpHistoryChart'
import { RatingOpHistoryTable } from './RatingOpHistoryTable'

/**
 * 公開ユーザーの公式RATING・公式OVER POWER・公式OP%履歴を表示する。
 *
 * @returns 公式指標ごとの履歴グラフと同データの履歴表を含むページ。
 */
const UserStatsPage: Component = () => {
  const params = useParams<{ username: string }>()
  const pageQuery = createQuery(() => userStatsPageQueryOptions(params.username))
  /** @returns 対象ユーザーが存在しない場合は true。 */
  const isNotFound = () => isNotFoundApiError(pageQuery.error)
  /** @returns 未検出以外の取得失敗。失敗していない場合は undefined。 */
  const loadError = () => (pageQuery.isError && !isNotFound() ? pageQuery.error : undefined)

  useDocumentTitle(() => `${params.username}さんの${PLAYER_METRIC_HISTORY_COPY.documentTitle}`)

  return (
    <ErrorBoundary
      fallback={(error) => (
        <div class="mx-auto w-full max-w-5xl p-4">
          <LoadError error={error} />
        </div>
      )}
    >
      <Show when={!isNotFound()} fallback={<NotFoundPage />}>
        <Show
          when={!loadError()}
          fallback={
            <div class="mx-auto w-full max-w-5xl p-4">
              <LoadError error={loadError()} />
            </div>
          }
        >
          <Show when={pageQuery.isSuccess && pageQuery.data} fallback={<Loading />}>
            {(state) => (
              <Show when={state().profile.player} fallback={<PlayerDataEmptyState />}>
                {(player) => (
                  <div class="mx-auto w-full max-w-5xl space-y-6 p-4">
                    <A
                      href={buildUserProfilePagePath(params.username, 'rating_best')}
                      class="inline-flex items-center gap-1 rounded text-sm text-action-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                    >
                      <ArrowLeft class="h-4 w-4" aria-hidden="true" />
                      <span>{PLAYER_METRIC_HISTORY_COPY.backToProfile}</span>
                    </A>

                    <header class="space-y-2">
                      <h1 class="text-2xl font-semibold text-text">
                        {PLAYER_METRIC_HISTORY_COPY.pageTitle}
                      </h1>
                      <p class="font-sans text-sm text-text-muted">{player().name}</p>
                    </header>

                    <Show
                      when={state().entries.length > 0 ? state().entries : undefined}
                      fallback={
                        <section class="rounded-lg border border-border bg-surface px-4 py-10 text-center text-sm text-text-muted shadow-sm">
                          {PLAYER_METRIC_HISTORY_COPY.emptyHistory}
                        </section>
                      }
                    >
                      {(entries) => (
                        <>
                          <Show when={state().profile.username} keyed>
                            {(username) => (
                              <RatingOpHistoryChart username={username} entries={entries()} />
                            )}
                          </Show>
                          <RatingOpHistoryTable entries={entries()} />
                        </>
                      )}
                    </Show>
                  </div>
                )}
              </Show>
            )}
          </Show>
        </Show>
      </Show>
    </ErrorBoundary>
  )
}

export default UserStatsPage
