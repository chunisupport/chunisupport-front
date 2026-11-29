import { queryOptions } from '@tanstack/solid-query'
import { fetchChartScores } from '../api/chartScores'
import { appQueryClient } from '../lib/queryClient'
import type { ChartScoresDifficulty, ChartScoresResponse } from '../types/chartScores'

/** 静的配信のレート帯別スコア統計を再取得せず使い回す時間。集計は定期バッチで更新されるため短時間の再取得は不要 */
const CHART_SCORES_STALE_TIME_MS = 10 * 60 * 1000

/** レート帯別スコア統計queryのkey factory。 */
export const chartScoresQueryKeys = {
  all: ['chart-scores'] as const,
  difficulty: (difficulty: ChartScoresDifficulty) =>
    [...chartScoresQueryKeys.all, difficulty] as const,
  list: (difficulties: readonly ChartScoresDifficulty[]) =>
    [...chartScoresQueryKeys.all, 'list', ...difficulties] as const,
}

/**
 * 指定難易度のレート帯別スコア統計query optionsを生成する。
 *
 * @param difficulty - 取得する難易度。
 * @returns 静的統計JSON用query options。
 */
export const chartScoresQueryOptions = (difficulty: ChartScoresDifficulty) =>
  queryOptions({
    queryKey: chartScoresQueryKeys.difficulty(difficulty),
    queryFn: () => fetchChartScores(difficulty),
    staleTime: CHART_SCORES_STALE_TIME_MS,
    // オフラインでも取得を試み、停止せずに失敗として表示する。
    networkMode: 'always',
  })

/**
 * 複数難易度のレート帯別スコア統計をまとめて取得するquery optionsを生成する。
 * 難易度ごとの取得は個別のqueryとしてキャッシュし、組み合わせが変わっても使い回す。
 *
 * @param difficulties - 取得する難易度。
 * @returns 指定順に並べた静的統計JSONを返すquery options。
 */
export const chartScoresListQueryOptions = (difficulties: readonly ChartScoresDifficulty[]) =>
  queryOptions({
    queryKey: chartScoresQueryKeys.list(difficulties),
    queryFn: (): Promise<ChartScoresResponse[]> =>
      Promise.all(
        difficulties.map((difficulty) =>
          appQueryClient.fetchQuery(chartScoresQueryOptions(difficulty))
        )
      ),
    staleTime: CHART_SCORES_STALE_TIME_MS,
    // オフラインでも取得を試み、停止せずに失敗として表示する。
    networkMode: 'always',
  })
