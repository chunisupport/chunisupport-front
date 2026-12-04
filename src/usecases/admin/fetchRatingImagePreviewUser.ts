import { fetchAdminUsers, fetchUserProfileSummary, fetchUserRating } from '../../api/users'
import type { PlayerDTO, UserRatingDTO } from '../../types/api'
import { resolveExactAdminUsername } from '../../utils/adminUsername'
import { isForbiddenApiError, isNotFoundApiError } from '../../utils/apiError'

/** 画像化前DOM確認で検索したユーザーの取得結果。 */
export type RatingImagePreviewUserResult =
  | { type: 'ready'; player: PlayerDTO; rating: UserRatingDTO; username: string }
  | { type: 'noPlayer' }
  | { type: 'private' }
  | { type: 'notFound' }
  | { type: 'multiple' }

/**
 * 公開プロフィールとレーティング枠を取得する。
 *
 * @param username - 公開ユーザー名。
 * @returns 確認用データ。プレイヤー未登録の場合はその旨。
 */
const loadPublicPreview = async (username: string): Promise<RatingImagePreviewUserResult> => {
  const [profile, rating] = await Promise.all([
    fetchUserProfileSummary(username),
    fetchUserRating(username),
  ])
  if (!profile.player) return { type: 'noPlayer' }

  return { type: 'ready', player: profile.player, rating, username }
}

/**
 * ユーザー名またはプレイヤー名から画像化前DOM確認用データを取得する。
 *
 * 非公開プレイヤーは管理者でも公開APIから取得できない。
 *
 * @param query - ユーザー名またはプレイヤー名。
 * @returns 確認用データ、または非公開・未検出などの結果。
 */
export const fetchRatingImagePreviewUser = async (
  query: string
): Promise<RatingImagePreviewUserResult> => {
  try {
    return await loadPublicPreview(query)
  } catch (error) {
    if (isForbiddenApiError(error)) return { type: 'private' }
    if (!isNotFoundApiError(error)) throw error
  }

  const users = await fetchAdminUsers({ name: query, page: 1 })
  const resolved = resolveExactAdminUsername(users, query)
  if (resolved === 'none') return { type: 'notFound' }
  if (resolved === 'multiple') return { type: 'multiple' }

  try {
    return await loadPublicPreview(resolved)
  } catch (error) {
    if (isForbiddenApiError(error)) return { type: 'private' }
    if (isNotFoundApiError(error)) return { type: 'notFound' }
    throw error
  }
}
