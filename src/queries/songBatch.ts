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
    // 切り替え時の再取得で行を再生成すると、スイッチのフォーカスが失われる。
    reconcile: 'type',
    // 別タブで取得先を確認している間に、編集中の値の比較元が変わるのを防ぐ。
    refetchOnWindowFocus: false,
  })
