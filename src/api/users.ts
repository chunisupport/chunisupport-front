import { API_BASE_URL } from '../config'
import type {
  AccountType,
  AdminUserListResponse,
  AdminUserPermissionsResponse,
  AdminUserStatisticsResponse,
  MyOverPowerNeighborsDTO,
  MyRatingNeighborsDTO,
  PlayerFavoriteSongRequest,
  PlayerFavoriteSongsResponse,
  PlayerLockedSongRequest,
  PlayerLockedSongsBatchRequest,
  PlayerLockedSongsResponse,
  PlayerMetricHistoryResponseDTO,
  PlayerPlayHistoryResponseDTO,
  UserCourseRecordsDTO,
  UserDTO,
  UserProfileDTO,
  UserRatingDTO,
  UserRatingRankDTO,
  UserRecordDTO,
  UserStandardSongRecordDTO,
  UserUpdatedAtResponseDTO,
  UserWorldsendSongRecordDTO,
} from '../types/api'
import { isNotFoundApiError } from '../utils/apiError'
import { fetchWithAuth } from './fetchWithAuth'

type FetchMeOptions = {
  redirectOnUnauthorized?: boolean
  /** ログイン中のセッションとは別のアカウントについて取得する場合のIDトークン */
  idToken?: string
}

export const fetchUserProfileSummary = async (username: string): Promise<UserProfileDTO> => {
  const response = await fetchWithAuth(
    `${API_BASE_URL}/internal/users/${encodeURIComponent(username)}/profile`
  )

  return response.json()
}

/**
 * 閲覧可能なプロフィールの計算レート順位と計算OVER POWER順位を取得する。
 *
 * @param username - 対象ユーザーの公開ユーザー名。
 * @param signal - リクエストの中断シグナル。
 * @returns 計算値の順位。未計算の場合は null を含む。
 */
export const fetchUserRatingRank = async (
  username: string,
  signal: AbortSignal
): Promise<UserRatingRankDTO> => {
  const response = await fetchWithAuth(
    `${API_BASE_URL}/internal/users/${encodeURIComponent(username)}/profile/rating-rank`,
    { signal, redirectOnUnauthorized: false }
  )
  return response.json()
}

/**
 * ログイン本人の計算レート順位と、その前後の行を取得する。
 * @param signal - ページを離れた場合などに要求を中断するシグナル。
 * @returns 本人と前後のプレイヤー。未計算時は本人の行が null。
 */
export const fetchMyRatingNeighbors = async (
  signal: AbortSignal
): Promise<MyRatingNeighborsDTO> => {
  const response = await fetchWithAuth(`${API_BASE_URL}/internal/me/rating-rank/neighbors`, {
    requireAuthentication: true,
    signal,
  })
  return response.json()
}

/**
 * ログイン本人の計算OVER POWER順位と、その前後の行を取得する。
 * @param username - 本人の公開ユーザー名。既存の順位APIで対応状況を確認する。
 * @param signal - リクエストの中断シグナル。
 * @returns 本人と前後のプレイヤー。旧APIでは null。
 */
export const fetchMyOverPowerNeighbors = async (
  username: string,
  signal: AbortSignal
): Promise<MyOverPowerNeighborsDTO | null> => {
  const profileRanks = await fetchUserRatingRank(username, signal)
  // 値が null なら未計算。フィールド自体がない旧APIのときだけ新しいルートの呼び出しを省く。
  if (profileRanks.overpower_rank === undefined) return null

  const response = await fetchWithAuth(`${API_BASE_URL}/internal/me/overpower-rank/neighbors`, {
    requireAuthentication: true,
    signal,
  }).catch((error: unknown) => {
    if (isNotFoundApiError(error)) return null
    throw error
  })

  // 旧APIへの配信経路がSPAのHTMLにフォールバックする場合も、準備中として扱う。
  if (response === null || response.headers.get('content-type')?.includes('text/html')) {
    return null
  }
  return response.json()
}

export const fetchUserRating = async (username: string): Promise<UserRatingDTO> => {
  const response = await fetchWithAuth(
    `${API_BASE_URL}/internal/users/${encodeURIComponent(username)}/rating`
  )

  return response.json()
}

/**
 * 指定したユーザーの公式RATING・公式OVER POWER・公式OP%履歴を取得する。
 *
 * @param username - 履歴取得対象のユーザー名。
 * @returns 現在値を先頭に新しい順で並んだ公式指標履歴。
 */
export const fetchUserRatingOpHistory = async (
  username: string
): Promise<PlayerMetricHistoryResponseDTO> => {
  const response = await fetchWithAuth(
    `${API_BASE_URL}/internal/users/${encodeURIComponent(username)}/rating-op-history`
  )

  return response.json()
}

/**
 * 指定したユーザーの直近のプレイ履歴を管理者・編集者として取得する。
 *
 * @param username - 履歴取得対象のユーザー名。
 * @param signal - リクエストの中断シグナル。
 * @returns 保存済みのプレイ履歴。未保存の場合は空配列を含む。
 */
export const fetchUserPlayHistory = async (
  username: string,
  signal?: AbortSignal
): Promise<PlayerPlayHistoryResponseDTO> => {
  const response = await fetchWithAuth(
    `${API_BASE_URL}/internal/users/${encodeURIComponent(username)}/record/play-history`,
    { requireAuthentication: true, signal }
  )

  return response.json()
}

/**
 * ユーザー系キャッシュの更新判定に使う最新更新日時と統計世代を取得する。
 *
 * @param username - 更新日時を取得するユーザー名。
 * @returns ユーザー更新日時と統計世代のレスポンス。
 */
export const requestUserUpdatedAt = async (username: string): Promise<UserUpdatedAtResponseDTO> => {
  const response = await fetchWithAuth(
    `${API_BASE_URL}/internal/users/${encodeURIComponent(username)}/updated-at`
  )
  const data: unknown = await response.json()
  if (
    typeof data !== 'object' ||
    data === null ||
    !('updated_at' in data) ||
    (data.updated_at !== null && typeof data.updated_at !== 'string')
  ) {
    throw new TypeError('ユーザー更新日時レスポンスの updated_at が不正です')
  }
  if (
    !('stats_revision' in data) ||
    typeof data.stats_revision !== 'number' ||
    !Number.isSafeInteger(data.stats_revision) ||
    data.stats_revision < 0
  ) {
    throw new TypeError('ユーザー更新日時レスポンスの stats_revision が不正です')
  }

  return { updated_at: data.updated_at, stats_revision: data.stats_revision }
}

/**
 * 通常曲と WORLD'S END の全レコードを取得する。
 * @param username - レコード取得対象のユーザー名。
 * @param signal - 更新前の取得を中止するシグナル。
 * @returns 楽曲レコード。
 */
export const fetchUserRecord = async (
  username: string,
  signal?: AbortSignal
): Promise<UserRecordDTO> => {
  const response = await fetchWithAuth(
    `${API_BASE_URL}/internal/users/${encodeURIComponent(username)}/record`,
    { signal }
  )

  return response.json()
}

/**
 * 指定したユーザーのコースレコード一覧を取得する。
 *
 * @param username - レコード取得対象のユーザー名。
 * @returns コースレコード一覧レスポンス。
 */
export const fetchUserCourseRecords = async (username: string): Promise<UserCourseRecordsDTO> => {
  const response = await fetchWithAuth(
    `${API_BASE_URL}/internal/users/${encodeURIComponent(username)}/record/courses`
  )
  return response.json()
}

/**
 * 指定した通常楽曲1曲分のユーザーレコードを取得する。
 *
 * @param username - レコード取得対象のユーザー名。
 * @param displayId - 取得対象の楽曲表示ID。
 * @returns 通常楽曲1曲分のレコードレスポンス。
 */
export const fetchUserStandardSongRecord = async (
  username: string,
  displayId: string
): Promise<UserStandardSongRecordDTO> => {
  const response = await fetchWithAuth(
    `${API_BASE_URL}/internal/users/${encodeURIComponent(username)}/record/songs/${encodeURIComponent(displayId)}`
  )
  return response.json()
}

/**
 * 指定したWORLD'S END楽曲1曲分のユーザーレコードを取得する。
 *
 * @param username - レコード取得対象のユーザー名。
 * @param displayId - 取得対象の楽曲表示ID。
 * @returns WORLD'S END楽曲1曲分のレコードレスポンス。
 */
export const fetchUserWorldsendSongRecord = async (
  username: string,
  displayId: string
): Promise<UserWorldsendSongRecordDTO> => {
  const response = await fetchWithAuth(
    `${API_BASE_URL}/internal/users/${encodeURIComponent(username)}/record/worldsend-songs/${encodeURIComponent(displayId)}`
  )
  return response.json()
}

/**
 * Firebase にログインしている現在のユーザー情報を取得する。
 *
 * @param options - 未認証時のリダイレクト設定と、別アカウントで取得する場合のIDトークン。
 * @returns 現在のユーザー情報。
 */
export const fetchMe = async (options: FetchMeOptions = {}): Promise<UserDTO> => {
  const response = await fetchWithAuth(`${API_BASE_URL}/internal/me`, {
    requireAuthentication: true,
    redirectOnUnauthorized: options.redirectOnUnauthorized,
    idToken: options.idToken,
  })

  return response.json()
}

/**
 * 閲覧可能なユーザーの未解禁楽曲一覧を取得する。
 *
 * @param username - 未解禁楽曲の取得対象ユーザー名。
 * @param signal - 取得の取り消しに使うシグナル。
 * @returns 通常・ULTIMAの区分を持つ未解禁楽曲一覧。
 */
export const fetchUserLockedSongs = async (
  username: string,
  signal?: AbortSignal
): Promise<PlayerLockedSongsResponse> => {
  const response = await fetchWithAuth(
    `${API_BASE_URL}/internal/users/${encodeURIComponent(username)}/locked-songs`,
    { signal }
  )

  return response.json()
}

export const addMyLockedSong = async (request: PlayerLockedSongRequest): Promise<void> => {
  await fetchWithAuth(`${API_BASE_URL}/internal/me/locked-songs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  })
}

export const updateMyLockedSongsBatch = async (
  request: PlayerLockedSongsBatchRequest
): Promise<void> => {
  await fetchWithAuth(`${API_BASE_URL}/internal/me/locked-songs/batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  })
}

export const deleteMyLockedSong = async (request: PlayerLockedSongRequest): Promise<void> => {
  const url = new URL(`${API_BASE_URL}/internal/me/locked-songs/${encodeURIComponent(request.id)}`)
  url.searchParams.set('is_ultima', String(request.is_ultima ?? false))

  await fetchWithAuth(url, {
    method: 'DELETE',
  })
}

/**
 * 対象ユーザーのお気に入り楽曲一覧を取得する。
 *
 * @param username - 取得対象のユーザー名。
 * @param signal - 呼び出し元から取得を中断するシグナル。
 * @returns お気に入り楽曲一覧。
 */
export const fetchUserFavoriteSongs = async (
  username: string,
  signal?: AbortSignal
): Promise<PlayerFavoriteSongsResponse> => {
  const response = await fetchWithAuth(
    `${API_BASE_URL}/internal/users/${encodeURIComponent(username)}/favorite-songs`,
    { signal }
  )

  return response.json()
}

/**
 * 現在のユーザーのお気に入りへ楽曲を追加する。
 *
 * @param request - 追加する楽曲ID。
 * @returns 登録完了時に解決されるPromise。
 */
export const addMyFavoriteSong = async (request: PlayerFavoriteSongRequest): Promise<void> => {
  await fetchWithAuth(`${API_BASE_URL}/internal/me/favorite-songs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  })
}

/**
 * 現在のユーザーのお気に入りから楽曲を解除する。
 *
 * @param displayId - 解除する楽曲ID。
 * @returns 解除完了時に解決されるPromise。
 */
export const deleteMyFavoriteSong = async (displayId: string): Promise<void> => {
  await fetchWithAuth(
    `${API_BASE_URL}/internal/me/favorite-songs/${encodeURIComponent(displayId)}`,
    { method: 'DELETE' }
  )
}

/** 管理者向けユーザー一覧APIの1ページあたり件数 */
export const ADMIN_USER_LIST_PAGE_SIZE = 100

/** 管理者向けユーザー一覧の取得条件 */
type FetchAdminUsersOptions = {
  /** ページ番号（1始まり）。省略時は1 */
  page?: number
  /** ユーザー名またはプレイヤー名の前方一致。空なら指定しない */
  name?: string
}

/**
 * 管理者向けユーザー一覧をページ単位で取得する。
 *
 * @param options - ページ番号と名前検索。
 * @returns 指定ページのユーザー一覧。
 */
export const fetchAdminUsers = async (
  options: FetchAdminUsersOptions = {}
): Promise<AdminUserListResponse[]> => {
  const url = new URL(`${API_BASE_URL}/internal/users/`)
  url.searchParams.set('page', String(options.page ?? 1))
  if (options.name) {
    url.searchParams.set('name', options.name)
  }

  const response = await fetchWithAuth(url)

  return response.json()
}

/**
 * 管理者向けユーザー集計を取得する。
 *
 * @returns 全ユーザー数、プレイヤーデータ連携済み数、直近30日の更新数。
 */
export const fetchAdminUserStatistics = async (): Promise<AdminUserStatisticsResponse> => {
  const response = await fetchWithAuth(`${API_BASE_URL}/internal/admin/user-stats`)

  return response.json()
}

/**
 * 権限変更時に選択できるアカウント種別を取得する。
 *
 * @returns 権限名の一覧。
 */
export const fetchAdminUserPermissions = async (): Promise<AdminUserPermissionsResponse> => {
  const response = await fetchWithAuth(`${API_BASE_URL}/internal/master/permissions`)

  return response.json()
}

/**
 * 指定したユーザーの権限を変更する。
 *
 * @param username - 権限を変更するユーザー名。
 * @param permission - 設定するアカウント種別。
 * @returns 変更完了時に解決されるPromise。
 */
export const updateUserPermission = async (
  username: string,
  permission: AccountType
): Promise<void> => {
  await fetchWithAuth(`${API_BASE_URL}/internal/users/${encodeURIComponent(username)}/permission`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ permission }),
  })
}

/**
 * 指定したユーザーの不審アカウントフラグを変更する。
 *
 * @param username - フラグを変更するユーザー名。
 * @param isSuspicious - 設定する不審アカウントフラグ。
 * @returns 変更完了時に解決されるPromise。
 */
export const updateUserSuspicious = async (
  username: string,
  isSuspicious: boolean
): Promise<void> => {
  await fetchWithAuth(`${API_BASE_URL}/internal/users/${encodeURIComponent(username)}/suspicious`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_suspicious: isSuspicious }),
  })
}

/**
 * 指定したユーザーを物理削除する。
 *
 * @param username - 削除対象のユーザー名。
 * @returns 削除完了時に解決されるPromise。
 */
export const deleteUserByUsername = async (username: string): Promise<void> => {
  await fetchWithAuth(`${API_BASE_URL}/internal/users/${encodeURIComponent(username)}`, {
    method: 'DELETE',
  })
}
