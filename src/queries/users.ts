import { type QueryClient, queryOptions } from '@tanstack/solid-query'
import { fetchRecentPlayerDataUpdates } from '../api/register-data'
import { fetchUserComment } from '../api/userComment'
import {
  fetchMyOverPowerNeighbors,
  fetchMyRatingNeighbors,
  fetchUserFavoriteSongs,
  fetchUserLockedSongs,
  fetchUserProfileSummary,
  fetchUserRecord,
  requestUserUpdatedAt,
} from '../api/users'
import type { PlayerRankMetric } from '../constants/routes'
import { appQueryClient } from '../lib/queryClient'
import type { MyOverPowerNeighborsDTO, MyRatingNeighborsDTO, UserRecordDTO } from '../types/api'
import { fetchLandingProfile } from '../usecases/auth/fetchLandingProfile'
import { fetchUserCourseRecordsWithCache } from '../usecases/cache/fetchUserCourseRecordsWithCache'
import { fetchUserRatingWithCache } from '../usecases/cache/fetchUserRatingWithCache'
import { fetchUserRecordWithCache } from '../usecases/cache/fetchUserRecordWithCache'
import { isAuthenticatedOwnUser } from '../usecases/cache/userApiCache'
import { fetchQueryWithRestartOnRemoval } from './fetchQueryWithRestartOnRemoval'
import { fetchSongsUpdatedAt } from './masterData'

/** 全楽曲レコードを画面間で再利用する期間。 */
const USER_RECORD_STALE_TIME_MS = 5 * 60 * 1_000

/** 本人のお気に入りを画面間で再利用する期間。 */
const FAVORITE_SONGS_STALE_TIME_MS = 60 * 1_000

/** ユーザーqueryのkey factory。 */
export const userQueryKeys = {
  /**
   * 閲覧者の権限ごとにお気に入りの取得結果を分離する。
   * @param viewer - 閲覧者。未ログイン時は null。
   * @returns 閲覧者のお気に入りqueryをまとめるキー。
   */
  favoriteSongsByViewer: (viewer: string | null) => ['user-favorite-songs', viewer] as const,
  /**
   * ユーザー別の更新日時キーを生成する。
   * @param username - 対象ユーザー名。
   * @returns ユーザー別の更新日時キー。
   */
  updatedAt: (username: string) => ['users', username, 'updated-at'] as const,
  /**
   * ユーザー別のプロフィールコメントキーを生成する。
   * @param username - 対象ユーザー名。
   * @returns ユーザー別のプロフィールコメントキー。
   */
  comment: (username: string) => ['users', username, 'comment'] as const,
  /**
   * ユーザー別のレーティング情報キーを生成する。
   * @param username - 対象ユーザー名。
   * @returns ユーザー別のレーティング情報キー。
   */
  rating: (username: string) => ['users', username, 'rating'] as const,
  /**
   * ユーザー別の全楽曲レコード（自己ベスト）queryをまとめるキーを生成する。
   * 楽曲マスタの変更世代を問わず、対象ユーザーのレコードを一括で破棄するときに使う。
   * @param username - 対象ユーザー名。
   * @returns ユーザー別の全楽曲レコードキーの共通部分。
   */
  recordRoot: (username: string) => ['users', username, 'record'] as const,
  /**
   * ユーザー別・楽曲マスタの変更世代別の全楽曲レコード（自己ベスト）キーを生成する。
   * 楽曲マスタが更新されたら別キーになり、更新前に取得したレコードを再利用しない。
   * @param username - 対象ユーザー名。
   * @param songsRevision - 楽曲マスタの変更世代。取得できなかった場合は null。
   * @returns ユーザー別の全楽曲レコードキー。
   */
  record: (username: string, songsRevision: number | null) =>
    [...userQueryKeys.recordRoot(username), songsRevision] as const,
  /**
   * 対象ユーザーの未解禁楽曲queryをまとめるキーを生成する。
   * @param username - 未解禁設定の所有者。
   * @returns 未解禁楽曲キーの共通部分。
   */
  lockedSongs: (username: string) => ['users', username, 'locked-songs'] as const,
  /**
   * 楽曲詳細のお気に入りボタンが参照する、本人の楽曲ごとの登録状態キーを生成する。
   * 閲覧者のお気に入りqueryと同じ接頭辞にし、ログアウト時にまとめて破棄する。
   * @param username - ログイン本人のユーザー名。
   * @param songId - 対象楽曲ID。
   * @returns 楽曲ごとのお気に入り登録状態キー。
   */
  songFavoriteSetting: (username: string, songId: string) =>
    [...userQueryKeys.favoriteSongsByViewer(username), 'song-detail', songId] as const,
  /**
   * 楽曲詳細の未解禁ボタンが参照する、本人の楽曲ごとの未解禁状態キーを生成する。
   * @param username - ログイン本人のユーザー名。
   * @param songId - 対象楽曲ID。
   * @returns 楽曲ごとの未解禁状態キー。
   */
  songLockedSetting: (username: string, songId: string) =>
    [...userQueryKeys.lockedSongs(username), 'song-detail', songId] as const,
  /** 本人の近傍順位をアカウントごとに分けるキー。 */
  ratingNeighbors: (username: string) => ['users', username, 'rating-rank-neighbors'] as const,
  /** 本人の計算OVER POWER近傍順位をアカウントごとに分けるキー。 */
  overPowerNeighbors: (username: string) =>
    ['users', username, 'overpower-rank-neighbors'] as const,
  /**
   * ユーザー別のプロフィール概要キーを生成する。
   * @param username - 対象ユーザー名。
   * @returns ユーザー別のプロフィール概要キー。
   */
  profileSummary: (username: string) => ['users', username, 'profile-summary'] as const,
  /**
   * トップページの名札表示用キーを生成する。
   * @param username - ログイン中のユーザー名。
   * @returns 名札表示用のプロフィールキー。
   */
  landingProfile: (username: string) => ['users', username, 'landing-profile'] as const,
  /**
   * プロフィールページのレコードタブ用キーを生成する。
   * @param username - プロフィールの所有者。
   * @returns プロフィールページの全楽曲レコードキー。
   */
  profileRecord: (username: string) => ['users', username, 'profile-record'] as const,
  /**
   * プロフィールページのコースタブ用キーを生成する。
   * @param username - プロフィールの所有者。
   * @returns プロフィールページのコースレコードキー。
   */
  profileCourseRecords: (username: string) =>
    ['users', username, 'profile-course-records'] as const,
  /** 本人のスコア更新履歴。 */
  recentUpdates: (username?: string) => ['users', username ?? '', 'recent-score-updates'] as const,
}

/**
 * 本人のページ内でだけ近傍順位を取得し、画面を離れたら破棄する。
 * @param username - ログイン本人のユーザー名。
 * @param metric - 順位を取得する指標。
 * @returns 近傍順位を取得するquery options。
 */
export const myRankNeighborsQueryOptions = (username: string, metric: PlayerRankMetric) =>
  queryOptions({
    queryKey:
      metric === 'overpower'
        ? userQueryKeys.overPowerNeighbors(username)
        : userQueryKeys.ratingNeighbors(username),
    queryFn: ({ signal }): Promise<MyOverPowerNeighborsDTO | MyRatingNeighborsDTO | null> =>
      metric === 'overpower'
        ? fetchMyOverPowerNeighbors(username, signal)
        : fetchMyRatingNeighbors(signal),
    gcTime: 0,
    retry: false,
  })

/**
 * ユーザーのプロフィール概要のquery optionsを生成する。
 * 公開設定と閲覧者の権限で内容が変わるため、画面を離れたら保持しない。
 * 表示中の画面をエラー表示へ戻さないよう、フォーカス復帰時は再取得しない。
 *
 * @param username - 対象ユーザー名。取得不要なら null。
 * @returns プロフィール概要のquery options。
 */
export const userProfileSummaryQueryOptions = (username: string | null) =>
  queryOptions({
    queryKey: userQueryKeys.profileSummary(username ?? ''),
    queryFn: () => fetchUserProfileSummary(username ?? ''),
    enabled: username !== null,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })

/**
 * トップページの名札に表示するプロフィールのquery optionsを生成する。
 * 取得失敗は結果の種類で表し、画面を離れたら保持しない。
 * 名札を読み込み表示へ戻さないよう、フォーカス復帰時は再取得しない。
 *
 * @param username - ログイン中のユーザー名。
 * @returns 未登録・名札表示用データ・取得失敗のいずれかを返すquery options。
 */
export const landingProfileQueryOptions = (username: string) =>
  queryOptions({
    queryKey: userQueryKeys.landingProfile(username),
    queryFn: () =>
      fetchLandingProfile(username, {
        fetchProfile: fetchUserProfileSummary,
        fetchRating: fetchUserRatingWithCache,
      }),
    gcTime: 0,
    refetchOnWindowFocus: false,
  })

/**
 * 試作ホーム画面用に、名札プロフィールのquery optionsを未ログイン時も扱える形で生成する。
 * キャッシュ設定はトップページの `landingProfileQueryOptions` と揃える。
 *
 * @param username - 対象ユーザー名。未ログイン時は null。
 * @returns ホーム表示用プロフィール取得用のquery options。
 */
export const userLandingProfileQueryOptions = (username: string | null) =>
  queryOptions({
    ...landingProfileQueryOptions(username ?? ''),
    enabled: Boolean(username),
  })

/**
 * 同じプロフィール内のタブで未解禁楽曲の取得結果を共有する。
 * 非公開プロフィールの閲覧権限が異なるため、閲覧者ごとに分ける。
 * タブは初めて選択したときに購読を始めるため、先に開いたタブの取得結果があれば再取得しない。
 * 設定の保存で無効化された結果と、取得に失敗した結果は購読開始時に取得し直す。
 *
 * @param username - 未解禁設定の所有者。
 * @param viewer - 閲覧者のユーザー名。未ログイン時は null。
 * @returns 対象ユーザーの未解禁楽曲query options。
 */
export const userLockedSongsQueryOptions = (username: string, viewer: string | null) =>
  queryOptions({
    queryKey: [...userQueryKeys.lockedSongs(username), viewer] as const,
    queryFn: ({ signal }) => fetchUserLockedSongs(username, signal),
    refetchOnMount: (query) => query.state.isInvalidated,
    gcTime: 0,
    networkMode: 'always',
    retry: false,
  })

/**
 * 保存前の応答を破棄し、本人の未解禁楽曲一覧を次回の取得で更新する。
 * @param username - 未解禁設定を変更した本人のユーザー名。
 * @returns 無効化と、購読中の場合は再取得の完了を表すPromise。
 */
export const invalidateOwnLockedSongsQuery = async (username: string): Promise<void> => {
  // 楽曲詳細のボタンは保存結果を自分で反映するため、一覧のキーだけを対象にする。
  const queryFilter = {
    queryKey: userLockedSongsQueryOptions(username, username).queryKey,
    exact: true,
  }
  await appQueryClient.cancelQueries(queryFilter)
  await appQueryClient.invalidateQueries(queryFilter)
}

/**
 * ユーザーのお気に入り楽曲を取得するquery optionsを生成する。
 * @param username - お気に入りの所有者。取得不要なら null。
 * @param viewer - 閲覧者。未ログイン時は null。
 * @returns 本人の一覧を画面間で再利用するquery options。
 */
export const userFavoriteSongsQueryOptions = (username: string | null, viewer: string | null) => {
  const isOwn = username !== null && username === viewer
  return queryOptions({
    queryKey: [...userQueryKeys.favoriteSongsByViewer(viewer), username] as const,
    queryFn: ({ signal }) => fetchUserFavoriteSongs(username ?? '', signal),
    enabled: username !== null,
    staleTime: isOwn ? FAVORITE_SONGS_STALE_TIME_MS : 0,
    gcTime: isOwn ? undefined : 0,
    networkMode: 'always',
    retry: false,
  })
}

/**
 * 本人のお気に入りを別画面と共有する。
 * @param username - ログイン本人のユーザー名。
 * @returns お気に入り楽曲一覧。
 */
export const fetchOwnFavoriteSongsQuery = (username: string) =>
  appQueryClient.query(userFavoriteSongsQueryOptions(username, username))

/**
 * 保存前の応答を破棄し、本人のお気に入りを次回の取得で更新する。
 * @param username - お気に入りを変更した本人のユーザー名。
 * @returns 無効化と、購読中の場合は再取得の完了を表すPromise。
 */
export const invalidateOwnFavoriteSongsQuery = async (username: string): Promise<void> => {
  const queryFilter = {
    queryKey: userFavoriteSongsQueryOptions(username, username).queryKey,
    exact: true,
  }
  await appQueryClient.cancelQueries(queryFilter)
  await appQueryClient.invalidateQueries(queryFilter)
}

/**
 * ビューアーの権限で取得したお気に入りqueryをまとめて破棄する。
 * @param queryClient - 対象のQueryClient。
 * @param viewer - 破棄する閲覧者のユーザー名。
 * @returns なし。
 */
export const removeFavoriteSongsQueriesForViewer = (queryClient: QueryClient, viewer: string) => {
  queryClient.removeQueries({ queryKey: userQueryKeys.favoriteSongsByViewer(viewer) })
}

/** 閲覧中の本人だけが使う更新履歴を取得し、画面を離れたら保持しない。 */
export const recentScoreUpdatesQueryOptions = (username?: string) =>
  queryOptions({
    queryKey: userQueryKeys.recentUpdates(username),
    queryFn: ({ signal }) => fetchRecentPlayerDataUpdates(signal),
    enabled: Boolean(username),
    staleTime: Infinity,
    gcTime: 0,
  })

/**
 * プロフィールコメントのquery optionsを生成する。
 * `enabled` が false のときは query を無効にし、取得関数を呼ばない。
 * @param username - 対象ユーザー名。
 * @param enabled - コメント取得を行うか。feature-flag が無効な画面では false を渡す。
 * @returns コメントを取得するquery options。未設定の場合のデータは null。
 */
export const userCommentQueryOptions = (username: string, enabled: boolean) =>
  queryOptions({
    queryKey: userQueryKeys.comment(username),
    queryFn: ({ signal }) => fetchUserComment(username, signal),
    enabled,
  })

/**
 * ユーザー更新日時のquery optionsを生成する。
 * @param username - 対象ユーザー名。
 * @returns 同時取得だけを共有し、オフライン時も一時停止・自動再試行しないquery options。
 */
export const userUpdatedAtQueryOptions = (username: string) =>
  queryOptions({
    queryKey: userQueryKeys.updatedAt(username),
    queryFn: () => requestUserUpdatedAt(username),
    staleTime: 0,
    retry: false,
    networkMode: 'always',
  })

/**
 * ユーザー更新日時を共通QueryClient経由で取得する。
 * @param username - 対象ユーザー名。
 * @returns APIから取得した更新日時。
 */
export const fetchUserUpdatedAt = (username: string) =>
  appQueryClient.query(userUpdatedAtQueryOptions(username))

/**
 * ユーザーのレーティング情報をキャッシュ付きで取得するquery optionsを生成する。
 *
 * @param username - 対象ユーザー名。未ログイン時は null。
 * @returns ユーザーレーティング取得用のquery options。
 */
export const userRatingQueryOptions = (username: string | null) =>
  queryOptions({
    queryKey: userQueryKeys.rating(username ?? ''),
    queryFn: () => fetchUserRatingWithCache(username ?? ''),
    enabled: Boolean(username),
  })

/**
 * ユーザーの全楽曲レコード（通常譜面とWORLD'S ENDの自己ベスト）をキャッシュ付きで取得するquery optionsを生成する。
 * IndexedDBから返せる場合もあるためオフラインでも取得し、失敗時は画面ごとに差が出ないよう再試行しない。
 * 楽曲マスタの変更世代をキーに含め、楽曲マスタの更新前に取得したレコードを更新後のマスタと組み合わせない。
 *
 * @param username - 対象ユーザー名。取得不要ならnull。
 * @param songsRevision - 楽曲マスタの変更世代。取得できなかった場合はnull、確認中はundefined。
 * @returns 全楽曲レコードを5分間再利用するquery options。確認中は取得しない。
 */
export const userRecordQueryOptions = (
  username: string | null,
  songsRevision: number | null | undefined
) =>
  queryOptions({
    queryKey: userQueryKeys.record(username ?? '', songsRevision ?? null),
    queryFn: ({ signal }): Promise<UserRecordDTO> =>
      fetchUserRecordWithCache(username ?? '', signal),
    enabled: Boolean(username) && songsRevision !== undefined,
    staleTime: USER_RECORD_STALE_TIME_MS,
    networkMode: 'always',
    retry: false,
  })

/**
 * 全楽曲レコードのキーに含める楽曲マスタの変更世代を取得する。
 * 変更世代を確認できなくてもレコードは表示できるため、失敗時は null を返す。
 *
 * @returns 楽曲マスタの変更世代。取得できなかった場合は null。
 */
const fetchSongsRevisionForRecord = async (): Promise<number | null> => {
  try {
    return (await fetchSongsUpdatedAt()).revision
  } catch {
    return null
  }
}

/**
 * ログイン本人の全楽曲レコードを共通QueryClient経由で取得する。
 * 画面間で5分間キャッシュを共有し、一括破棄の対象にもなる。
 * 楽曲マスタの変更世代を確認してからキーを決め、楽曲一覧と同じ世代のレコードを返す。
 * 他人のレコードは公開設定の変更を即時反映するため、キャッシュせず `fetchUserRecord` で取得すること。
 *
 * @param username - ログイン本人のユーザー名。
 * @returns 全楽曲レコード。
 */
export const fetchUserRecordQuery = async (username: string): Promise<UserRecordDTO> =>
  fetchQueryWithRestartOnRemoval(
    userRecordQueryOptions(username, await fetchSongsRevisionForRecord())
  )

/**
 * プロフィールページのレコードタブ用query optionsを生成する。
 * 本人のレコードは他画面と共有し、他のユーザーのレコードは閲覧権限をAPIで確認する。
 * 公開設定と閲覧者の権限で内容が変わるため、画面を離れたら保持しない。
 *
 * @param username - プロフィールの所有者。
 * @returns 全楽曲レコードのquery options。
 */
export const userProfileRecordQueryOptions = (username: string) =>
  queryOptions({
    queryKey: userQueryKeys.profileRecord(username),
    queryFn: async (): Promise<UserRecordDTO> =>
      (await isAuthenticatedOwnUser(username))
        ? fetchUserRecordQuery(username)
        : fetchUserRecord(username),
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  })

/**
 * プロフィールページのコースタブ用query optionsを生成する。
 * 公開設定と閲覧者の権限で内容が変わるため、画面を離れたら保持しない。
 *
 * @param username - プロフィールの所有者。コースタブを開くまでは null。
 * @returns 未プレイを含むコースレコードのquery options。
 */
export const userProfileCourseRecordsQueryOptions = (username: string | null) =>
  queryOptions({
    queryKey: userQueryKeys.profileCourseRecords(username ?? ''),
    queryFn: () => fetchUserCourseRecordsWithCache(username ?? ''),
    enabled: username !== null,
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  })

/**
 * ユーザーの全楽曲レコードqueryを進行中の取得ごと破棄する。
 * 破棄前に始まった取得の応答は以後のキャッシュに採用しない。
 *
 * @param queryClient - 対象のQueryClient。
 * @param username - レコードを破棄するユーザー名。
 * @returns なし。
 */
export const removeUserRecordQuery = (queryClient: QueryClient, username: string): void => {
  queryClient.removeQueries({ queryKey: userQueryKeys.recordRoot(username) })
}
