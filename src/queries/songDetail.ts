import { keepPreviousData, queryOptions, skipToken } from '@tanstack/solid-query'
import {
  fetchOwnSongScoreHistory,
  fetchOwnWorldsendScoreHistory,
  fetchSongByDisplayId,
  fetchSongStats,
  fetchWorldsendSongByDisplayId,
  type ScoreHistoryDifficulty,
} from '../api/songs'
import {
  fetchUserStandardSongRecordWithCache,
  fetchUserWorldsendSongRecordWithCache,
} from '../usecases/cache/fetchUserSongRecordWithCache'

/**
 * 楽曲詳細・譜面詳細queryのkey factory。
 * 表示中の画面を読み込み表示やエラー表示へ戻さないよう、各queryはフォーカス復帰時に再取得しない。
 * 本人のレコード・スコア履歴はアカウントに依存するため、画面を離れたら保持しない。
 */
export const songDetailQueryKeys = {
  /**
   * 通常楽曲の詳細キーを生成する。
   * @param displayId - 楽曲表示ID。
   * @returns 通常楽曲の詳細キー。
   */
  standard: (displayId: string) => ['song-detail', 'standard', displayId] as const,
  /**
   * WORLD'S END楽曲の詳細キーを生成する。
   * @param displayId - 楽曲表示ID。
   * @returns WORLD'S END楽曲の詳細キー。
   */
  worldsend: (displayId: string) => ['song-detail', 'worldsend', displayId] as const,
  /**
   * 譜面ごとのスコア統計キーを生成する。
   * @param displayId - 楽曲表示ID。
   * @param difficulty - 難易度。WORLD'S END は `worldsend`。
   * @returns 譜面ごとのスコア統計キー。
   */
  stats: (displayId: string, difficulty: string) =>
    ['song-detail', 'stats', displayId, difficulty] as const,
  /**
   * 本人の楽曲ごとのレコードキーを生成する。
   * @param username - ログイン本人のユーザー名。
   * @param kind - 通常譜面かWORLD'S ENDか。
   * @param displayId - 楽曲表示ID。
   * @returns 本人の楽曲ごとのレコードキー。
   */
  ownRecord: (username: string, kind: 'standard' | 'worldsend', displayId: string) =>
    ['users', username, 'song-record', kind, displayId] as const,
  /**
   * 本人の譜面ごとのスコア履歴キーを生成する。
   * @param username - ログイン本人のユーザー名。
   * @param displayId - 楽曲表示ID。
   * @param difficulty - 難易度。WORLD'S END は `worldsend`。
   * @returns 本人の譜面ごとのスコア履歴キー。
   */
  ownScoreHistory: (username: string, displayId: string, difficulty: string) =>
    ['users', username, 'score-history', displayId, difficulty] as const,
}

/**
 * 通常楽曲の詳細のquery optionsを生成する。
 *
 * @param displayId - 楽曲表示ID。
 * @returns 楽曲詳細とスコア履歴で共有する通常楽曲のquery options。
 */
export const standardSongDetailQueryOptions = (displayId: string) =>
  queryOptions({
    queryKey: songDetailQueryKeys.standard(displayId),
    queryFn: () => fetchSongByDisplayId(displayId),
    refetchOnWindowFocus: false,
  })

/**
 * WORLD'S END楽曲の詳細のquery optionsを生成する。
 *
 * @param displayId - 楽曲表示ID。不正な表示IDで取得しない場合は null。
 * @returns 楽曲詳細とスコア履歴で共有するWORLD'S END楽曲のquery options。
 */
export const worldsendSongDetailQueryOptions = (displayId: string | null) =>
  queryOptions({
    queryKey: songDetailQueryKeys.worldsend(displayId ?? ''),
    queryFn: displayId === null ? skipToken : () => fetchWorldsendSongByDisplayId(displayId),
    refetchOnWindowFocus: false,
  })

/**
 * 譜面ごとのスコア統計のquery optionsを生成する。
 * 難易度の切替中は直前の統計を表示し続け、画面の高さが急に変わらないようにする。
 *
 * @param displayId - 楽曲表示ID。取得しない場合は null。
 * @param difficulty - 難易度。未選択の場合は null。
 * @returns スコア統計のquery options。
 */
export const songStatsQueryOptions = (displayId: string | null, difficulty: string | null) =>
  queryOptions({
    queryKey: songDetailQueryKeys.stats(displayId ?? '', difficulty ?? ''),
    queryFn:
      displayId === null || difficulty === null
        ? skipToken
        : () => fetchSongStats(displayId, difficulty),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  })

/**
 * 本人の通常譜面の楽曲ごとのレコードのquery optionsを生成する。
 *
 * @param username - ログイン本人のユーザー名。未ログインの場合は null。
 * @param displayId - 楽曲表示ID。
 * @returns 対象曲の通常譜面レコードのquery options。
 */
export const ownStandardSongRecordQueryOptions = (username: string | null, displayId: string) =>
  queryOptions({
    queryKey: songDetailQueryKeys.ownRecord(username ?? '', 'standard', displayId),
    gcTime: 0,
    queryFn:
      username === null
        ? skipToken
        : () => fetchUserStandardSongRecordWithCache(username, displayId),
    refetchOnWindowFocus: false,
  })

/**
 * 本人のWORLD'S ENDの楽曲ごとのレコードのquery optionsを生成する。
 *
 * @param username - ログイン本人のユーザー名。未ログインの場合は null。
 * @param displayId - 楽曲表示ID。不正な表示IDの場合は null。
 * @returns 対象曲のWORLD'S ENDレコードのquery options。未プレイの場合のデータは null。
 */
export const ownWorldsendSongRecordQueryOptions = (
  username: string | null,
  displayId: string | null
) =>
  queryOptions({
    queryKey: songDetailQueryKeys.ownRecord(username ?? '', 'worldsend', displayId ?? ''),
    gcTime: 0,
    queryFn:
      username === null || displayId === null
        ? skipToken
        : () => fetchUserWorldsendSongRecordWithCache(username, displayId),
    refetchOnWindowFocus: false,
  })

/**
 * 本人の通常譜面のスコア履歴のquery optionsを生成する。
 *
 * @param username - ログイン本人のユーザー名。未ログインの場合は null。
 * @param displayId - 楽曲表示ID。
 * @param difficulty - 履歴を表示する難易度。不正な指定の場合は null。
 * @returns 譜面ごとのスコア履歴のquery options。
 */
export const ownSongScoreHistoryQueryOptions = (
  username: string | null,
  displayId: string,
  difficulty: ScoreHistoryDifficulty | null
) =>
  queryOptions({
    queryKey: songDetailQueryKeys.ownScoreHistory(username ?? '', displayId, difficulty ?? ''),
    gcTime: 0,
    queryFn:
      username === null || difficulty === null
        ? skipToken
        : () => fetchOwnSongScoreHistory(displayId, difficulty, username),
    refetchOnWindowFocus: false,
  })

/**
 * 本人のWORLD'S ENDのスコア履歴のquery optionsを生成する。
 *
 * @param username - ログイン本人のユーザー名。未ログインの場合は null。
 * @param displayId - 楽曲表示ID。
 * @returns WORLD'S END譜面のスコア履歴のquery options。
 */
export const ownWorldsendScoreHistoryQueryOptions = (username: string | null, displayId: string) =>
  queryOptions({
    queryKey: songDetailQueryKeys.ownScoreHistory(username ?? '', displayId, 'worldsend'),
    gcTime: 0,
    queryFn:
      username === null ? skipToken : () => fetchOwnWorldsendScoreHistory(displayId, username),
    refetchOnWindowFocus: false,
  })
