import { queryOptions } from '@tanstack/solid-query'
import { fetchMe } from '../api/users'
import type { PlayerDataDifficulty, PlayerRecordDTO } from '../types/api'
import { fetchTheoreticalTargetDifficultyBySongId } from '../usecases/overpower/fetchTheoreticalTargetDifficulties'
import { fetchOwnPlayerStatsData } from '../usecases/playerStats/fetchOwnPlayerStatsData'
import { fetchUserRecordQuery } from './users'

/** 本人の統計ツールqueryのkey factory。 */
export const playerStatsQueryKeys = {
  all: ['own-player-stats'] as const,
  /** @returns 統計ダッシュボード・UNI埋めマトリクスで共有するqueryキー。 */
  dashboard: () => [...playerStatsQueryKeys.all, 'dashboard'] as const,
  /** @returns 苦手譜面インスペクター（旧バージョン）のqueryキー。 */
  legacyWeakChart: () => [...playerStatsQueryKeys.all, 'legacy-weak-chart'] as const,
}

/** 苦手譜面インスペクター（旧バージョン）の表示と集計に必要な取得データ。 */
export type LegacyWeakChartInspectorData = {
  /** ログインユーザーの通常譜面レコード */
  records: PlayerRecordDTO[]
  /** 曲IDごとの理論値OVER POWER対象難易度 */
  targetDifficultyBySongId: Map<string, PlayerDataDifficulty>
}

/**
 * ログインユーザーのレコードと理論値OVER POWER対象難易度を取得する。
 *
 * @returns 苦手譜面インスペクター（旧バージョン）で使用するレコードと対象難易度。
 */
const fetchLegacyWeakChartInspectorData = async (): Promise<LegacyWeakChartInspectorData> => {
  const me = await fetchMe()
  const [records, targetDifficultyBySongId] = await Promise.all([
    fetchUserRecordQuery(me.username),
    fetchTheoreticalTargetDifficultyBySongId(),
  ])

  return {
    records: records.standard,
    targetDifficultyBySongId,
  }
}

/**
 * 本人の統計用レコードと譜面メタ情報のquery optionsを生成する。
 * ログイン中のアカウントに依存するため画面を離れたら保持せず、取得失敗は画面のErrorBoundaryへ渡す。
 * 集計の作り直しを避けるため、フォーカス復帰時は再取得しない。
 *
 * @returns 統計ダッシュボード・UNI埋めマトリクス用のquery options。
 */
export const ownPlayerStatsQueryOptions = () =>
  queryOptions({
    queryKey: playerStatsQueryKeys.dashboard(),
    queryFn: fetchOwnPlayerStatsData,
    gcTime: 0,
    refetchOnWindowFocus: false,
    throwOnError: true,
  })

/**
 * 苦手譜面インスペクター（旧バージョン）のquery optionsを生成する。
 * ログイン中のアカウントに依存するため画面を離れたら保持せず、取得失敗は画面のErrorBoundaryへ渡す。
 * 集計の作り直しを避けるため、フォーカス復帰時は再取得しない。
 *
 * @returns 苦手譜面インスペクター（旧バージョン）用のquery options。
 */
export const legacyWeakChartInspectorQueryOptions = () =>
  queryOptions({
    queryKey: playerStatsQueryKeys.legacyWeakChart(),
    queryFn: fetchLegacyWeakChartInspectorData,
    gcTime: 0,
    refetchOnWindowFocus: false,
    throwOnError: true,
  })
