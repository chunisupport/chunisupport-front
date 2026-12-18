import { createQuery } from '@tanstack/solid-query'
import { createMemo } from 'solid-js'
import { ownGoalsQueryOptions } from '../queries/goals'
import { goalFilterOptionsQueryOptions } from '../queries/masterData'
import { userFavoriteSongsQueryOptions, userRatingQueryOptions } from '../queries/users'
import { isAuthApiError } from '../utils/apiError'
import { createPlayerDataStatus } from './createPlayerDataStatus'
import type {
  RandomSongSelectorGoalData,
  RandomSongSelectorRecordData,
} from './createRandomSongSelectorModel'
import { createUserRecordQuery } from './createUserRecordQuery'

/** 選曲中の条件を保つため、ブラウザに戻っただけでは本人データを取り直さない。 */
const SELECTOR_QUERY_REFRESH_OPTIONS = {
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const

/**
 * 認証切れ以外の取得エラーを画面へ表示するか判定する。
 * @param error - Query が返したエラー。
 * @returns 認証切れ以外の取得エラーなら true。
 */
const shouldShowLoadError = (error: unknown): boolean => error != null && !isAuthApiError(error)

/**
 * プレイヤーデータ登録済みの場合だけ、ランダム選曲で使う本人データを取得する。
 * @returns ログイン・登録状態と、レコード・お気に入り・目標のデータおよび取得状態。
 */
export const createRandomSongSelectorUserData = () => {
  const { status, noticeStatus, ownUsername } = createPlayerDataStatus()
  const username = () => ownUsername() ?? null
  const records = createUserRecordQuery(username, SELECTOR_QUERY_REFRESH_OPTIONS)
  const rating = createQuery(() => ({
    ...userRatingQueryOptions(username()),
    ...SELECTOR_QUERY_REFRESH_OPTIONS,
    networkMode: 'always',
    retry: false,
  }))
  const favorites = createQuery(() => {
    const user = username()
    return { ...userFavoriteSongsQueryOptions(user, user), ...SELECTOR_QUERY_REFRESH_OPTIONS }
  })
  const goals = createQuery(() => ({
    ...ownGoalsQueryOptions(username()),
    ...SELECTOR_QUERY_REFRESH_OPTIONS,
  }))
  const goalOptions = createQuery(() => goalFilterOptionsQueryOptions(username() !== null))

  const recordData = createMemo<RandomSongSelectorRecordData | undefined>(() => {
    const ownRecords = records.data
    if (!username() || !records.isSuccess || !ownRecords || !rating.isSuccess) return undefined
    return { records: ownRecords.standard, bestRecords: rating.data.best }
  })
  const favoriteSongIds = createMemo(() => {
    if (!username() || !favorites.isSuccess) return undefined
    return new Set(favorites.data.items.map((item) => item.id))
  })
  const goalData = createMemo<RandomSongSelectorGoalData | undefined>(() => {
    if (!username() || !goals.isSuccess || !goalOptions.isSuccess) return undefined
    return { goals: goals.data.goals, options: goalOptions.data }
  })
  const isUnavailable = () => {
    const status = noticeStatus()
    return status === 'unauthenticated' || status === 'unregistered'
  }
  const recordLoadFailed = () =>
    noticeStatus() === 'error' ||
    (username() !== null &&
      (shouldShowLoadError(records.error) || shouldShowLoadError(rating.error)))
  const favoriteLoadFailed = () =>
    noticeStatus() === 'error' || (username() !== null && shouldShowLoadError(favorites.error))
  const goalLoadFailed = () =>
    noticeStatus() === 'error' ||
    (username() !== null &&
      (shouldShowLoadError(goals.error) || shouldShowLoadError(goalOptions.error)))
  const isGoalLoading = () =>
    status.isPending ||
    (username() !== null &&
      (goals.isPending || goalOptions.isPending || records.isPending || rating.isPending))

  return {
    noticeStatus,
    recordData,
    favoriteSongIds,
    goalData,
    isUnavailable,
    recordLoadFailed,
    favoriteLoadFailed,
    goalLoadFailed,
    isGoalLoading,
  }
}
