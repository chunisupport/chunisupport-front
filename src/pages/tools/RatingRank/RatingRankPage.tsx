import { A, useLocation } from '@solidjs/router'
import { createQuery } from '@tanstack/solid-query'
import ArrowLeft from 'lucide-solid/icons/arrow-left'
import Lock from 'lucide-solid/icons/lock'
import { For, Match, Show, Switch } from 'solid-js'
import { LoadError, Loading } from '../../../components'
import { OVER_POWER_RANK_PATH } from '../../../constants/routes'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { myRankNeighborsQueryOptions } from '../../../queries/users'
import { authSession } from '../../../stores/authSession'
import type { OverPowerNeighborDTO, RatingNeighborDTO } from '../../../types/api'
import { formatInteger } from '../../../utils/numberFormat'
import { getPlayerOverPowerDifference } from '../../../utils/overPowerFormat'
import { getRankingOrdinalSuffix } from '../../../utils/rankingPosition'
import { getPlayerRatingDifference } from '../../../utils/ratingFormat'
import { normalizeRoutePathname } from '../../../utils/routePathname'
import { getScoreDifferenceClass } from '../../../utils/scoreDifference'
import { buildUserProfilePagePath } from '../../../utils/userProfileRoute'
import { USER_RATING_RANK_COPY } from './constants'

type Props = { username: string }

type RatingRankValueCellProps = {
  value: string | null
  ownValue: string | null
  emphasize?: boolean
  overPower?: boolean
}

/**
 * レートまたはOVER POWERの下に、フレンドランキングと同じ自分基準の差分を表示する。
 * @param props - 表示値、比較に使う自分の値、指標と強調指定。
 * @returns 指標と比較可能な場合の差分を含む表セル。
 */
const RatingRankValueCell = (props: RatingRankValueCellProps) => {
  const difference = () =>
    props.overPower
      ? getPlayerOverPowerDifference(props.ownValue, props.value)
      : getPlayerRatingDifference(props.ownValue, props.value)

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

type RankMetricCellsProps = {
  row: RatingNeighborDTO | OverPowerNeighborDTO
  own: RatingNeighborDTO | OverPowerNeighborDTO | null
}

/**
 * レート順位の枠平均とOVER POWER順位の計算値を、指標に沿った列で表示する。
 * @param props - 表示する行と比較基準になる本人の行。本人の行の差分は省略する。
 * @returns 指標に対応する表セル。
 */
const RankMetricCells = (props: RankMetricCellsProps) => {
  const overPower = () => ('calculated_overpower' in props.row ? props.row : null)
  const rating = () => ('calculated_rating' in props.row ? props.row : null)
  const ownOverPower = () =>
    props.own && 'calculated_overpower' in props.own ? props.own.calculated_overpower : null
  const ownRating = () => (props.own && 'calculated_rating' in props.own ? props.own : null)

  return (
    <>
      <Show when={overPower()}>
        {(row) => (
          <RatingRankValueCell
            value={row().calculated_overpower}
            ownValue={ownOverPower()}
            emphasize
            overPower
          />
        )}
      </Show>
      <Show when={rating()}>
        {(row) => (
          <>
            <RatingRankValueCell
              value={row().calculated_rating}
              ownValue={ownRating()?.calculated_rating ?? null}
              emphasize
            />
            <RatingRankValueCell
              value={row().best_average}
              ownValue={ownRating()?.best_average ?? null}
            />
            <RatingRankValueCell
              value={row().new_average}
              ownValue={ownRating()?.new_average ?? null}
            />
          </>
        )}
      </Show>
    </>
  )
}

/**
 * 認証済みの本人を中心に、URLに対応した計算指標の近傍順位を表示する。
 * @param props - ログイン本人のユーザー名。
 * @returns 前後のプレイヤーと本人を同じ表に並べたページ。
 */
const RatingRank = (props: Props) => {
  const location = useLocation()
  const isOverPower = () => normalizeRoutePathname(location.pathname) === OVER_POWER_RANK_PATH
  const neighbors = createQuery(() =>
    myRankNeighborsQueryOptions(props.username, isOverPower() ? 'overpower' : 'rating')
  )
  const title = () =>
    isOverPower() ? USER_RATING_RANK_COPY.overPowerTitle : USER_RATING_RANK_COPY.title
  useDocumentTitle(() => `${props.username} | ${title()}`)

  return (
    <div class="mx-auto w-full max-w-3xl space-y-4 p-4">
      <A
        href={buildUserProfilePagePath(props.username, 'rating_best')}
        class="inline-flex items-center gap-1 rounded text-sm text-action-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <ArrowLeft class="size-4" aria-hidden="true" />
        {USER_RATING_RANK_COPY.backToProfile}
      </A>
      <h1 class="text-2xl font-semibold text-text">{title()}</h1>

      <Switch>
        <Match when={neighbors.isPending}>
          <Loading />
        </Match>
        <Match when={neighbors.isError}>
          <LoadError error={neighbors.error} />
        </Match>
        <Match when={neighbors.isSuccess && neighbors.data === null}>
          <p class="py-4 text-sm text-text-muted">{USER_RATING_RANK_COPY.overPowerUnavailable}</p>
        </Match>
        <Match when={neighbors.data}>
          {(result) => (
            <Show
              when={result().self}
              fallback={
                <p class="py-4 text-sm text-text-muted">
                  {isOverPower()
                    ? USER_RATING_RANK_COPY.overPowerEmpty
                    : USER_RATING_RANK_COPY.empty}
                </p>
              }
            >
              {(self) => (
                <section
                  class="overflow-x-auto rounded-lg border border-border bg-surface shadow-sm focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-inset"
                  aria-label={title()}
                  // biome-ignore lint/a11y/noNoninteractiveTabindex: キーボードでも表を横にスクロールできるようにする。
                  tabIndex={0}
                >
                  <table class="w-full min-w-max border-collapse text-center whitespace-nowrap">
                    <caption class="sr-only">{title()}</caption>
                    <thead class="bg-surface-muted text-xs text-text-muted">
                      <tr>
                        <th scope="col" class="w-px px-1.5 py-2 sm:px-3">
                          {USER_RATING_RANK_COPY.rank}
                        </th>
                        <th scope="col" class="px-1.5 py-2 sm:px-2">
                          {USER_RATING_RANK_COPY.player}
                        </th>
                        <th scope="col" class="w-px px-1.5 py-2 sm:px-3">
                          {isOverPower()
                            ? USER_RATING_RANK_COPY.overPower
                            : USER_RATING_RANK_COPY.rating}
                        </th>
                        <Show when={!isOverPower()}>
                          <th scope="col" class="w-px px-1.5 py-2 sm:px-3">
                            {USER_RATING_RANK_COPY.bestAverage}
                          </th>
                          <th scope="col" class="w-px px-1.5 py-2 sm:px-3">
                            {USER_RATING_RANK_COPY.newAverage}
                          </th>
                        </Show>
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
                              <RankMetricCells row={row} own={isSelf() ? null : self()} />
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
