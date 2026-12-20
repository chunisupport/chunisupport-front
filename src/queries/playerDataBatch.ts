import { queryOptions } from '@tanstack/solid-query'
import { fetchPlayerDataBatchJobs } from '../api/playerDataBatch'
import { BATCH_JOB_RUNNING_POLL_INTERVAL_MS } from '../constants/batchJob'
import { findRunningBatchJob } from '../utils/batchJob'

/** プレイヤーデータ再計算バッチqueryのkey factory。 */
export const playerDataBatchQueryKeys = {
  jobs: ['player-data-batch', 'jobs'] as const,
}

/**
 * プレイヤーデータ再計算バッチの実行履歴query optionsを生成する。
 * cron からの実行も含めて状態を追えるよう、実行中のジョブがある間だけ定期的に再取得する。
 *
 * @returns 実行履歴用query options。
 */
export const playerDataBatchJobsQueryOptions = () =>
  queryOptions({
    queryKey: playerDataBatchQueryKeys.jobs,
    queryFn: async ({ signal }) => (await fetchPlayerDataBatchJobs(signal)).jobs,
    refetchInterval: (query) =>
      findRunningBatchJob(query.state.data ?? []) === null
        ? false
        : BATCH_JOB_RUNNING_POLL_INTERVAL_MS,
  })
