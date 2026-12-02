import { A, useParams } from '@solidjs/router'
import { createQuery } from '@tanstack/solid-query'
import ArrowLeft from 'lucide-solid/icons/arrow-left'
import Lock from 'lucide-solid/icons/lock'
import { For, Match, Show, Switch } from 'solid-js'
import { LoadError, Loading } from '../../../components'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { myRatingNeighborsQueryOptions } from '../../../queries/users'
import { authSession } from '../../../stores/authSession'
import { formatInteger } from '../../../utils/numberFormat'
import { getRankingOrdinalSuffix } from '../../../utils/rankingPosition'
import { buildUserProfilePagePath } from '../../../utils/userProfileRoute'
import NotFoundPage from '../../NotFoundPage'
import { USER_RATING_RANK_COPY } from './constants'

type Props = { username: string }

/**
 * 認証済みの本人を中心に計算レートの近傍順位を表示する。
 * @param props - ログイン本人のユーザー名。
 * @returns 前後のプレイヤーと本人を同じ表に並べたページ。
 */
const RatingRank = (props: Props) => {
  const neighbors = createQuery(() => myRatingNeighborsQueryOptions(props.username))
  useDocumentTitle(() => `${props.username} | ${USER_RATING_RANK_COPY.title}`)

  return (
    <div class="mx-auto w-full max-w-3xl space-y-4 p-4">
      <A
        href={buildUserProfilePagePath(props.username, 'rating_best')}
        class="inline-flex items-center gap-1 rounded text-sm text-action-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <ArrowLeft class="size-4" aria-hidden="true" />
        {USER_RATING_RANK_COPY.backToProfile}
      </A>
      <h1 class="text-2xl font-semibold text-text">{USER_RATING_RANK_COPY.title}</h1>

      <Switch>
        <Match when={neighbors.isPending}>
          <Loading />
        </Match>
        <Match when={neighbors.isError}>
          <LoadError error={neighbors.error} />
        </Match>
        <Match when={neighbors.data}>
          {(result) => (
            <Show
              when={result().self}
              fallback={<p class="py-4 text-sm text-text-muted">{USER_RATING_RANK_COPY.empty}</p>}
            >
              {(self) => (
                <section
                  class="overflow-x-auto rounded-lg border border-border bg-surface shadow-sm focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-inset"
                  aria-label={USER_RATING_RANK_COPY.title}
                  // biome-ignore lint/a11y/noNoninteractiveTabindex: キーボードでも表を横にスクロールできるようにする。
                  tabIndex={0}
                >
                  <table class="w-full min-w-max border-collapse text-center whitespace-nowrap">
                    <caption class="sr-only">{USER_RATING_RANK_COPY.title}</caption>
                    <thead class="bg-surface-muted text-xs text-text-muted">
                      <tr>
                        <th scope="col" class="w-px px-1.5 py-2 sm:px-3">
                          {USER_RATING_RANK_COPY.rank}
                        </th>
                        <th scope="col" class="px-1.5 py-2 sm:px-2">
                          {USER_RATING_RANK_COPY.player}
                        </th>
                        <th scope="col" class="w-px px-1.5 py-2 sm:px-3">
                          {USER_RATING_RANK_COPY.rating}
                        </th>
                        <th scope="col" class="w-px px-1.5 py-2 sm:px-3">
                          {USER_RATING_RANK_COPY.bestAverage}
                        </th>
                        <th scope="col" class="w-px px-1.5 py-2 sm:px-3">
                          {USER_RATING_RANK_COPY.newAverage}
                        </th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-border">
                      <For each={[...result().above, self(), ...result().below]}>
                        {(row) => {
                          const isSelf = () => row === self()
                          return (
                            <tr
                              classList={{ 'bg-success-bg': isSelf() }}
                              aria-current={isSelf() ? 'true' : undefined}
                            >
                              <td class="px-1.5 py-2 sm:px-3 font-jost font-semibold tabular-nums">
                                {formatInteger(row.rank)}
                                <sup class="text-xs font-medium">
                                  {getRankingOrdinalSuffix(row.rank)}
                                </sup>
                              </td>
                              <th
                                scope="row"
                                class="px-1.5 py-2 font-sans text-sm font-medium sm:px-2"
                              >
                                <Show
                                  when={row.player_name ?? row.username}
                                  fallback={
                                    <span class="inline-flex items-center gap-1 align-middle font-jost font-normal text-text-muted">
                                      <Lock class="size-3.5 shrink-0" aria-hidden="true" />
                                      {USER_RATING_RANK_COPY.privatePlayer}
                                    </span>
                                  }
                                >
                                  {(name) => (
                                    <Show when={!isSelf() && row.username} fallback={name()}>
                                      {(username) => (
                                        <A
                                          href={buildUserProfilePagePath(username(), 'rating_best')}
                                          class="rounded text-link underline underline-offset-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-inset"
                                        >
                                          {name()}
                                        </A>
                                      )}
                                    </Show>
                                  )}
                                </Show>
                              </th>
                              <td class="px-1.5 py-2 sm:px-3 font-jost font-semibold tabular-nums">
                                {row.calculated_rating}
                              </td>
                              <td class="px-1.5 py-2 font-jost tabular-nums sm:px-3">
                                {row.best_average ?? USER_RATING_RANK_COPY.missingAverage}
                              </td>
                              <td class="px-1.5 py-2 font-jost tabular-nums sm:px-3">
                                {row.new_average ?? USER_RATING_RANK_COPY.missingAverage}
                              </td>
                            </tr>
                          )
                        }}
                      </For>
                    </tbody>
                  </table>
                </section>
              )}
            </Show>
          )}
        </Match>
      </Switch>
    </div>
  )
}

/**
 * 認証されたユーザー名がパスと一致する場合にだけ、順位一覧をマウントする。
 * @returns 本人用の順位一覧、または既存の404画面。
 */
const UserRatingRankPage = () => {
  const params = useParams<{ username: string }>()

  return (
    <Show
      when={
        authSession.status === 'authenticated' &&
        authSession.user?.username === params.username &&
        authSession.user.username
      }
      keyed
      fallback={<NotFoundPage />}
    >
      {(username) => <RatingRank username={username} />}
    </Show>
  )
}

export default UserRatingRankPage
