import { A, useLocation, useNavigate } from '@solidjs/router'
import { createQuery } from '@tanstack/solid-query'
import ArrowLeft from 'lucide-solid/icons/arrow-left'
import Lock from 'lucide-solid/icons/lock'
import { createSignal, createUniqueId, For, Match, Show, Switch } from 'solid-js'
import { LoadError, Loading } from '../../../components'
import { AppTabContent, UnderlineTabs } from '../../../components/common/AppTabs'
import AdminRankingLink from '../../../components/common/ranking/AdminRankingLink'
import {
  buildAdminPlayerRankingPath,
  PLAYER_RANK_METRIC_QUERY,
  type PlayerRankMetric,
  parsePlayerRankMetric,
} from '../../../constants/routes'
import { createAppMainScrollOffsetRestoreEffect } from '../../../hooks/useAppMainScrollRestoration'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { myRankNeighborsQueryOptions } from '../../../queries/users'
import { authSession } from '../../../stores/authSession'
import type { OverPowerNeighborDTO, RatingNeighborDTO } from '../../../types/api'
import { getAppMainScrollTop } from '../../../utils/appMainScrollRestoration'
import { buildCurrentPath } from '../../../utils/currentPath'
import { formatInteger } from '../../../utils/numberFormat'
import { getPlayerOverPowerDifference } from '../../../utils/overPowerFormat'
import { getRankingOrdinalSuffix } from '../../../utils/rankingPosition'
import { getPlayerRatingDifference } from '../../../utils/ratingFormat'
import { getScoreDifferenceClass } from '../../../utils/scoreDifference'
import { buildUserProfilePagePath } from '../../../utils/userProfileRoute'
import { PLAYER_RANK_COPY, PLAYER_RANK_TABS } from './constants'

type Props = { username: string }
type RankPanelProps = Props & {
  metric: PlayerRankMetric
  requestedOffset?: number
  clearRequestedOffset: () => void
}

type RankValueCellProps = {
  value: string | null
  ownValue: string | null
  emphasize?: boolean
  overPower?: boolean
}

/**
 * レートまたはOVER POWERの下に、フレンドランキングと同じ自分基準の差分を右寄せで表示する。
 * @param props - 表示値、比較に使う自分の値、指標と強調指定。
 * @returns 指標と比較可能な場合の差分を含む表セル。
 */
const RankValueCell = (props: RankValueCellProps) => {
  const difference = () =>
    props.overPower
      ? getPlayerOverPowerDifference(props.ownValue, props.value)
      : getPlayerRatingDifference(props.ownValue, props.value)

  return (
    <td class="px-1.5 py-2 font-jost tabular-nums sm:px-3">
      <span classList={{ 'font-semibold': props.emphasize }}>
        {props.value ?? PLAYER_RANK_COPY.missingAverage}
      </span>
      <Show when={difference()}>
        {(delta) => (
          <span class={`block text-right text-xs ${getScoreDifferenceClass(delta().value)}`}>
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
          <RankValueCell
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
            <RankValueCell
              value={row().calculated_rating}
              ownValue={ownRating()?.calculated_rating ?? null}
              emphasize
            />
            <RankValueCell
              value={row().best_average}
              ownValue={ownRating()?.best_average ?? null}
            />
            <RankValueCell value={row().new_average} ownValue={ownRating()?.new_average ?? null} />
          </>
        )}
      </Show>
    </>
  )
}

/**
 * 選択した指標で、本人と前後のプレイヤーの順位を表示する。
 * @param props - ログイン本人のユーザー名と表示する指標。
 * @returns 順位表、読み込み表示、または状態に応じた案内。
 */
const PlayerRankPanel = (props: RankPanelProps) => {
  const isOverPower = () => props.metric === 'overpower'
  const neighbors = createQuery(() => myRankNeighborsQueryOptions(props.username, props.metric))
  const location = useLocation()
  createAppMainScrollOffsetRestoreEffect(
    () => buildCurrentPath(location),
    () => !neighbors.isPending,
    () => props.requestedOffset,
    props.clearRequestedOffset
  )
  const title = () =>
    isOverPower() ? PLAYER_RANK_COPY.overPowerTitle : PLAYER_RANK_COPY.ratingTitle

  return (
    <Switch>
      <Match when={neighbors.isPending}>
        <Loading />
      </Match>
      <Match when={neighbors.isError}>
        <LoadError error={neighbors.error} />
      </Match>
      <Match when={neighbors.isSuccess && neighbors.data === null}>
        <p class="py-4 text-sm text-text-muted">{PLAYER_RANK_COPY.overPowerUnavailable}</p>
      </Match>
      <Match when={neighbors.data}>
        {(result) => (
          <Show
            when={result().self}
            fallback={
              <p class="py-4 text-sm text-text-muted">
                {isOverPower() ? PLAYER_RANK_COPY.overPowerEmpty : PLAYER_RANK_COPY.empty}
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
                        {PLAYER_RANK_COPY.rank}
                      </th>
                      <th scope="col" class="px-1.5 py-2 sm:px-2">
                        {PLAYER_RANK_COPY.player}
                      </th>
                      <th scope="col" class="w-px px-1.5 py-2 sm:px-3">
                        {isOverPower() ? PLAYER_RANK_COPY.overPower : PLAYER_RANK_COPY.rating}
                      </th>
                      <Show when={!isOverPower()}>
                        <th scope="col" class="w-px px-1.5 py-2 sm:px-3">
                          {PLAYER_RANK_COPY.bestAverage}
                        </th>
                        <th scope="col" class="w-px px-1.5 py-2 sm:px-3">
                          {PLAYER_RANK_COPY.newAverage}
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
                            classList={{ 'bg-action-primary-muted': isSelf() }}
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
                                    {PLAYER_RANK_COPY.privatePlayer}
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
  )
}

/**
 * タブの選択をURLに同期し、指標を再読み込みや履歴移動でも維持する。
 * @param props - ログイン本人のユーザー名。
 * @returns 両指標を切り替えられる本人用の順位ページ。
 */
const PlayerRank = (props: Props) => {
  const location = useLocation()
  const navigate = useNavigate()
  const headingId = createUniqueId()
  const queryParams = () => new URLSearchParams(location.search)
  const metric = (): PlayerRankMetric => parsePlayerRankMetric(location.search)
  const [scrollRequest, setScrollRequest] = createSignal<{
    metric: PlayerRankMetric
    offset: number
  }>()
  useDocumentTitle(() => `${props.username} | ${PLAYER_RANK_COPY.title}`)

  const selectMetric = (next: PlayerRankMetric): void => {
    if (next === metric()) return
    setScrollRequest({ metric: next, offset: scrollRequest()?.offset ?? getAppMainScrollTop() })
    const params = queryParams()
    if (next === 'overpower') params.set(PLAYER_RANK_METRIC_QUERY, next)
    else params.delete(PLAYER_RANK_METRIC_QUERY)
    const query = params.toString()
    const search = query ? `?${query}` : ''
    navigate(buildCurrentPath({ pathname: location.pathname, search, hash: location.hash }), {
      scroll: false,
    })
  }

  return (
    <div class="mx-auto w-full max-w-3xl space-y-4 p-4">
      <A
        href={buildUserProfilePagePath(props.username, 'rating_best')}
        class="inline-flex items-center gap-1 rounded text-sm text-action-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <ArrowLeft class="size-4" aria-hidden="true" />
        {PLAYER_RANK_COPY.backToProfile}
      </A>
      <h1 id={headingId} class="text-2xl font-semibold text-text">
        {PLAYER_RANK_COPY.title}
      </h1>
      <UnderlineTabs
        options={PLAYER_RANK_TABS}
        value={metric()}
        onChange={selectMetric}
        activationMode="manual"
        listLabelledBy={headingId}
      >
        <For each={PLAYER_RANK_TABS}>
          {(tab) => (
            <AppTabContent value={tab.value} class="mt-4">
              <Show when={metric() === tab.value}>
                <PlayerRankPanel
                  username={props.username}
                  metric={tab.value}
                  requestedOffset={
                    scrollRequest()?.metric === tab.value ? scrollRequest()?.offset : undefined
                  }
                  clearRequestedOffset={() => setScrollRequest(undefined)}
                />
              </Show>
            </AppTabContent>
          )}
        </For>
      </UnderlineTabs>
      <AdminRankingLink href={buildAdminPlayerRankingPath(metric())} />
    </div>
  )
}

/**
 * 順位取得の基準をログイン中の本人に固定する。
 * @returns 認証済みセッションの本人用順位一覧。
 */
const PlayerRankPage = () => (
  <Show when={authSession.status === 'authenticated' && authSession.user?.username} keyed>
    {(username) => <PlayerRank username={username} />}
  </Show>
)

export default PlayerRankPage
