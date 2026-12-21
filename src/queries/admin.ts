import { keepPreviousData, queryOptions, skipToken } from '@tanstack/solid-query'
import { fetchAdminChartRanking } from '../api/adminChartRankings'
import { fetchAdminPlayerRanking } from '../api/adminPlayerRankings'
import { fetchAdminHonors, fetchHonorTypes } from '../api/honors'
import { fetchApiVersion } from '../api/root'
import { fetchAllSongs, fetchWorldsendSongs } from '../api/songs'
import { fetchAdminUserPermissions, fetchAdminUserStatistics, fetchAdminUsers } from '../api/users'
import { fetchAdminVersions } from '../api/versions'
import type { PlayerRankMetric } from '../constants/routes'
import { fetchRatingImagePreviewUser } from '../usecases/admin/fetchRatingImagePreviewUser'

/**
 * 管理画面queryのkey factory。
 * 表示中の画面を読み込み表示やエラー表示へ戻さないよう、各queryはフォーカス復帰時に再取得しない。
 */
export const adminQueryKeys = {
  all: ['admin'] as const,
  /** @returns APIのビルド情報のqueryキー。 */
  apiVersion: () => [...adminQueryKeys.all, 'api-version'] as const,
  /**
   * 譜面ランキングのqueryキーを生成する。
   * @param displayId - 楽曲表示ID。
   * @param difficulty - 難易度。WORLD'S END は undefined。
   * @returns 譜面ランキングのqueryキー。
   */
  chartRanking: (displayId: string, difficulty: string | undefined) =>
    [...adminQueryKeys.all, 'chart-ranking', displayId, difficulty ?? 'worldsend'] as const,
  /**
   * プレイヤー順位ランキングのqueryキーを生成する。
   * @param metric - 表示する指標。
   * @returns プレイヤー順位ランキングのqueryキー。
   */
  playerRanking: (metric: PlayerRankMetric) =>
    [...adminQueryKeys.all, 'player-ranking', metric] as const,
  /** @returns 譜面データ充足状況の集計元のqueryキー。 */
  dataCoverageSongs: () => [...adminQueryKeys.all, 'data-coverage-songs'] as const,
  /** @returns バージョン一覧のqueryキー。 */
  versions: () => [...adminQueryKeys.all, 'versions'] as const,
  /** @returns 称号一覧のqueryキー。 */
  honors: () => [...adminQueryKeys.all, 'honors'] as const,
  /** @returns 称号クラス一覧のqueryキー。 */
  honorTypes: () => [...adminQueryKeys.all, 'honor-types'] as const,
  /**
   * ユーザー一覧のqueryキーを生成する。
   * @param name - 検索語。
   * @param page - ページ番号。
   * @returns ユーザー一覧のqueryキー。
   */
  users: (name: string, page: number) => [...adminQueryKeys.userLists(), name, page] as const,
  /** @returns 検索語・ページごとのユーザー一覧queryをまとめるキー。 */
  userLists: () => [...adminQueryKeys.all, 'users'] as const,
  /** @returns ユーザー集計のqueryキー。 */
  userStatistics: () => [...adminQueryKeys.all, 'user-statistics'] as const,
  /** @returns 権限候補のqueryキー。 */
  userPermissions: () => [...adminQueryKeys.all, 'user-permissions'] as const,
  /**
   * レーティング画像の確認用ユーザーのqueryキーを生成する。
   * @param query - ユーザー名またはプレイヤー名。
   * @returns 確認用ユーザーのqueryキー。
   */
  ratingImagePreviewUser: (query: string) =>
    [...adminQueryKeys.all, 'rating-image-preview-user', query] as const,
}

/**
 * APIのビルド情報のquery optionsを生成する。
 *
 * @returns APIのビルド情報のquery options。
 */
export const adminApiVersionQueryOptions = () =>
  queryOptions({
    queryKey: adminQueryKeys.apiVersion(),
    queryFn: fetchApiVersion,
    refetchOnWindowFocus: false,
  })

/**
 * 管理者向け譜面ランキングのquery optionsを生成する。
 *
 * @param displayId - 楽曲表示ID。
 * @param difficulty - 大文字の難易度。WORLD'S END は undefined。
 * @returns 譜面ランキングのquery options。
 */
export const adminChartRankingQueryOptions = (displayId: string, difficulty: string | undefined) =>
  queryOptions({
    queryKey: adminQueryKeys.chartRanking(displayId, difficulty),
    queryFn: ({ signal }) => fetchAdminChartRanking({ displayId, difficulty, signal }),
    refetchOnWindowFocus: false,
  })

/**
 * 管理者向けプレイヤー順位ランキングのquery optionsを生成する。
 *
 * @param metric - 表示する指標。
 * @returns 計算レートまたは計算OVER POWERの上位ランキングのquery options。
 */
export const adminPlayerRankingQueryOptions = (metric: PlayerRankMetric) =>
  queryOptions({
    queryKey: adminQueryKeys.playerRanking(metric),
    queryFn: ({ signal }) => fetchAdminPlayerRanking(metric, signal),
    refetchOnWindowFocus: false,
  })

/**
 * 譜面データ充足状況の集計元とする全楽曲のquery optionsを生成する。
 * ブラウザキャッシュとは独立した最新の有効楽曲を集計するため、画面を開くたびにAPIから取得する。
 * 集計表示を作り直さないよう、フォーカス復帰時は再取得しない。
 *
 * @returns 通常楽曲とWORLD'S END楽曲の一覧のquery options。
 */
export const adminDataCoverageSongsQueryOptions = () =>
  queryOptions({
    queryKey: adminQueryKeys.dataCoverageSongs(),
    queryFn: async () => {
      const [standardResponse, worldsendResponse] = await Promise.all([
        fetchAllSongs({ cache: 'no-store' }),
        fetchWorldsendSongs({ cache: 'no-store' }),
      ])

      return {
        songs: standardResponse.songs,
        worldsendSongs: worldsendResponse.songs,
      }
    },
    gcTime: 0,
    refetchOnWindowFocus: false,
  })

/**
 * 管理者向けバージョン一覧のquery optionsを生成する。
 *
 * @returns 稼働日を含むバージョン一覧のquery options。
 */
export const adminVersionsQueryOptions = () =>
  queryOptions({
    queryKey: adminQueryKeys.versions(),
    queryFn: fetchAdminVersions,
    refetchOnWindowFocus: false,
  })

/**
 * 管理者向け称号一覧のquery optionsを生成する。
 *
 * @returns 称号一覧のquery options。
 */
export const adminHonorsQueryOptions = () =>
  queryOptions({
    queryKey: adminQueryKeys.honors(),
    queryFn: fetchAdminHonors,
    refetchOnWindowFocus: false,
  })

/**
 * 称号クラス一覧のquery optionsを生成する。
 *
 * @returns 称号クラス一覧のquery options。
 */
export const adminHonorTypesQueryOptions = () =>
  queryOptions({
    queryKey: adminQueryKeys.honorTypes(),
    queryFn: fetchHonorTypes,
    refetchOnWindowFocus: false,
  })

/**
 * 管理者向けユーザー一覧のquery optionsを生成する。
 * ページ・検索語の切替中は直前の一覧を表示し続ける。
 *
 * @param name - 検索語。空文字は全件。
 * @param page - 1始まりのページ番号。
 * @returns ユーザー一覧のquery options。
 */
export const adminUsersQueryOptions = (name: string, page: number) =>
  queryOptions({
    queryKey: adminQueryKeys.users(name, page),
    queryFn: () => fetchAdminUsers({ name, page }),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  })

/**
 * 管理者向けユーザー集計のquery optionsを生成する。
 *
 * @returns ユーザー集計のquery options。
 */
export const adminUserStatisticsQueryOptions = () =>
  queryOptions({
    queryKey: adminQueryKeys.userStatistics(),
    queryFn: fetchAdminUserStatistics,
    refetchOnWindowFocus: false,
  })

/**
 * 変更可能な権限候補のquery optionsを生成する。
 *
 * @returns 権限候補のquery options。
 */
export const adminUserPermissionsQueryOptions = () =>
  queryOptions({
    queryKey: adminQueryKeys.userPermissions(),
    queryFn: fetchAdminUserPermissions,
    refetchOnWindowFocus: false,
  })

/**
 * レーティング画像の確認に使うユーザーのquery optionsを生成する。
 * 画像化対象のDOMを作り直さないよう、フォーカス復帰時は再取得しない。
 *
 * @param query - ユーザー名またはプレイヤー名。サンプル表示中は undefined。
 * @returns 確認用データ、または非公開・未検出などの結果のquery options。
 */
export const adminRatingImagePreviewUserQueryOptions = (query: string | undefined) =>
  queryOptions({
    queryKey: adminQueryKeys.ratingImagePreviewUser(query ?? ''),
    queryFn: query === undefined ? skipToken : () => fetchRatingImagePreviewUser(query),
    refetchOnWindowFocus: false,
  })
