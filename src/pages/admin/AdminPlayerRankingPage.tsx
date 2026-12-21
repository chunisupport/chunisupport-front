import { useLocation } from '@solidjs/router'
import { createQuery } from '@tanstack/solid-query'
import { For, Show } from 'solid-js'
import { LoadError, Loading } from '../../components'
import { parsePlayerRankMetric } from '../../constants/routes'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { adminPlayerRankingQueryOptions } from '../../queries/admin'
import type { OverPowerNeighborDTO, RatingNeighborDTO } from '../../types/api'
import { ADMIN_RANKING_HEADER_CELL_CLASS, AdminRankingTableFrame } from './AdminRankingTable'
import { ADMIN_RANKING_COPY } from './adminRanking.constants'

/** 計算レートの値の列見出し */
const RATING_COLUMNS = [
  ADMIN_RANKING_COPY.calculatedRatingColumn,
  ADMIN_RANKING_COPY.bestAverageColumn,
  ADMIN_RANKING_COPY.newAverageColumn,
] as const

/** 計算OVER POWERの値の列見出し */
const OVER_POWER_COLUMNS = [ADMIN_RANKING_COPY.overpowerColumn] as const

/**
 * 順位の1行から、指標に応じた値の列を取り出す。
 *
 * @param row - 計算レートまたは計算OVER POWERの順位の行。
 * @returns 列見出しと同じ順の表示値。
 */
const getRankingValues = (row: RatingNeighborDTO | OverPowerNeighborDTO): string[] =>
  'calculated_rating' in row
    ? [
        row.calculated_rating,
        row.best_average ?? ADMIN_RANKING_COPY.emptyValue,
        row.new_average ?? ADMIN_RANKING_COPY.emptyValue,
      ]
    : [row.calculated_overpower]

/**
 * 管理者向けに、計算レートまたは計算OVER POWERの全体ランキング上位を表示する。
 * 指標はプレイヤー順位ページと同じクエリで選ぶ。
 *
 * @returns 指標の上位ランキング表。
 */
const AdminPlayerRankingPage = () => {
  const location = useLocation()
  const metric = () => parsePlayerRankMetric(location.search)
  const ranking = createQuery(() => adminPlayerRankingQueryOptions(metric()))
  const title = () =>
    metric() === 'overpower' ? ADMIN_RANKING_COPY.overPowerTitle : ADMIN_RANKING_COPY.ratingTitle
  const columns = () => (metric() === 'overpower' ? OVER_POWER_COLUMNS : RATING_COLUMNS)

  useDocumentTitle(title)

  return (
    <main class="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4">
      <h1 class="text-2xl font-semibold">{title()}</h1>

      <Show
        when={!ranking.isPending}
        fallback={
          <div class="h-40">
            <Loading />
          </div>
        }
      >
        <Show when={!ranking.isError} fallback={<LoadError error={ranking.error} />}>
          <AdminRankingTableFrame
            caption={title()}
            entries={ranking.data?.ranking ?? []}
            headerCells={
              <For each={columns()}>
                {(column) => (
                  <th scope="col" class={ADMIN_RANKING_HEADER_CELL_CLASS}>
                    {column}
                  </th>
                )}
              </For>
            }
            renderCells={(entry) => (
              <For each={getRankingValues(entry)}>
                {(value) => (
                  <td class="px-3 py-2 text-center font-jost whitespace-nowrap tabular-nums">
                    {value}
                  </td>
                )}
              </For>
            )}
          />
        </Show>
      </Show>
    </main>
  )
}

export default AdminPlayerRankingPage
