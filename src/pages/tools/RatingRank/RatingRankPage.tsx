import { A } from '@solidjs/router'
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
import { getPlayerRatingDifference } from '../../../utils/ratingFormat'
import { getScoreDifferenceClass } from '../../../utils/scoreDifference'
import { buildUserProfilePagePath } from '../../../utils/userProfileRoute'
import { USER_RATING_RANK_COPY } from './constants'

type Props = { username: string }

type RatingRankValueCellProps = {
  value: string | null
  ownValue: string | null
  emphasize?: boolean
}

/**
 * レートの下に、フレンドランキングと同じ自分基準の差分を表示する。
 * @param props - 表示値、比較に使う自分の値、合計レートの強調指定。
 * @returns レートと比較可能な場合の差分を含む表セル。
 */
const RatingRankValueCell = (props: RatingRankValueCellProps) => {
  const difference = () => getPlayerRatingDifference(props.ownValue, props.value)

  return (
    <td class="px-1.5 py-2 font-jost tabular-nums sm:px-3">
      <span classList={{ 'font-semibold': props.emphasize }}>
        {props.value ?? USER_RATING_RANK_COPY.missingAverage}
      </span>
      <Show when={difference()}>
        {(delta) => (
          <span class={`block text-xs ${getScoreDifferenceClass(delta().value)}`}>
            ({delta().text})
          </span>
        )}
      </Show>
    </td>
  )
}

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
                                          class="rounded text-action-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-inset"
                                        >
                                          {name()}
                                        </A>
                                      )}
                                    </Show>
                                  )}
                                </Show>
                              </th>
                              <RatingRankValueCell
                                value={row.calculated_rating}
                                ownValue={isSelf() ? null : self().calculated_rating}
                                emphasize
                              />
                              <RatingRankValueCell
                                value={row.best_average}
                                ownValue={isSelf() ? null : self().best_average}
                              />
                              <RatingRankValueCell
                                value={row.new_average}
                                ownValue={isSelf() ? null : self().new_average}
                              />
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
 * 順位取得の基準をログイン中の本人に固定する。
 * @returns 認証済みセッションの本人用順位一覧。
 */
const RatingRankPage = () => (
  <Show when={authSession.status === 'authenticated' && authSession.user?.username} keyed>
    {(username) => <RatingRank username={username} />}
  </Show>
)

export default RatingRankPage
