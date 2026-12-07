import { queryOptions } from '@tanstack/solid-query'
import {
  fetchSongBatchDatasources,
  fetchSongBatchJobs,
  fetchSongBatchScheduleSetting,
} from '../api/songBatch'
import { BATCH_JOB_RUNNING_POLL_INTERVAL_MS } from '../constants/batchJob'
import { findRunningBatchJob } from '../utils/batchJob'

/** 楽曲バッチqueryのkey factory。 */
export const songBatchQueryKeys = {
  jobs: ['song-batch', 'jobs'] as const,
  schedule: ['song-batch', 'schedule'] as const,
  datasources: ['song-batch', 'datasources'] as const,
}

/**
 * 楽曲バッチの実行履歴query optionsを生成する。
 * cron からの実行も含めて状態を追えるよう、実行中のジョブがある間だけ定期的に再取得する。
 *
 * @returns 実行履歴用query options。
 */
export const songBatchJobsQueryOptions = () =>
  queryOptions({
    queryKey: songBatchQueryKeys.jobs,
    queryFn: async ({ signal }) => (await fetchSongBatchJobs(signal)).jobs,
    refetchInterval: (query) =>
      findRunningBatchJob(query.state.data ?? []) === null
        ? false
        : BATCH_JOB_RUNNING_POLL_INTERVAL_MS,
  })

/**
 * 楽曲バッチの定期実行設定のquery optionsを生成する。
 *
 * @returns 定期実行設定用query options。
 */
export const songBatchScheduleSettingQueryOptions = () =>
  queryOptions({
    queryKey: songBatchQueryKeys.schedule,
    queryFn: ({ signal }) => fetchSongBatchScheduleSetting(signal),
  })

/**
 * 楽曲バッチのデータソース設定のquery optionsを生成する。
 *
 * @returns データソース設定一覧用query options。
 */
export const songBatchDatasourcesQueryOptions = () =>
  queryOptions({
    queryKey: songBatchQueryKeys.datasources,
    queryFn: async ({ signal }) => (await fetchSongBatchDatasources(signal)).datasources,
    // 再取得で各行の編集フォームが作り直され、別タブで取得先をコピーしている間に入力が消えるのを防ぐ
    refetchOnWindowFocus: false,
  })
