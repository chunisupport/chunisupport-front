/** API エラーとして status/code を参照できる最小限の構造 */
type ApiErrorLike = {
  code?: string
  status?: number
}

const NOT_FOUND_ERROR_CODES = [
  'user_not_found',
  'song_not_found',
  'resource_not_found',
  'not_found',
]

/** 未ログインまたはログイン切れを表す API エラーコード */
const AUTH_ERROR_CODES = ['unauthorized', 'invalid_token', 'token_expired', 'missing_token']

/**
 * unknown の値から API エラーとして参照できる形を取り出す。
 *
 * @param error - 判定対象のエラー値。
 * @returns API エラーの status/code を持つ可能性がある値。
 */
export const toApiErrorLike = (error: unknown): ApiErrorLike | null =>
  typeof error === 'object' && error !== null ? (error as ApiErrorLike) : null

/**
 * API エラーが 404 相当かを判定する。
 *
 * @param error - 判定対象のエラー値。
 * @returns 404 相当の場合は true。
 */
export const isNotFoundApiError = (error: unknown): boolean => {
  const apiError = toApiErrorLike(error)
  return apiError?.status === 404 || NOT_FOUND_ERROR_CODES.includes(apiError?.code ?? '')
}

/**
 * パスパラメータの表示ID取得が存在しないリソース相当かを判定する。
 * 形式不正の表示IDは存在しない曲を指定したものとみなし、404 相当として扱う。
 *
 * @param error - 判定対象のエラー値。
 * @returns 存在しないリソース相当の場合は true。
 */
export const isNotFoundOrInvalidDisplayIdApiError = (error: unknown): boolean => {
  if (isNotFoundApiError(error)) return true
  return toApiErrorLike(error)?.code === 'validation_failed'
}

/**
 * API エラーが未ログインまたはログイン切れによるものかを判定する。
 *
 * @param error - 判定対象のエラー値。`fetchWithAuth` が付与する status/code を参照する。
 * @returns 401 または認証エラーコードの場合は true。
 */
export const isAuthApiError = (error: unknown): boolean => {
  const apiError = toApiErrorLike(error)
  return apiError?.status === 401 || AUTH_ERROR_CODES.includes(apiError?.code ?? '')
}

/**
 * API エラーが 403 相当かを判定する。
 *
 * @param error - 判定対象のエラー値。
 * @returns 403 相当の場合は true。
 */
/**
 * APIエラーが現在の状態と競合したことを表すか判定する。
 *
 * @param error - 判定するエラー。
 * @returns エラーコードが `conflict` の場合はtrue。
 */
export const isConflictApiError = (error: unknown): boolean =>
  toApiErrorLike(error)?.code === 'conflict'

export const isForbiddenApiError = (error: unknown): boolean => {
  const apiError = toApiErrorLike(error)
  return apiError?.status === 403 || apiError?.code === 'forbidden'
}

/**
 * API エラーがプレイヤーデータ未連携によるものかを判定する。
 *
 * @param error - 判定対象のエラー値。
 * @returns プレイヤーデータ未連携の場合は true。
 */
export const isPlayerNotLinkedApiError = (error: unknown): boolean =>
  toApiErrorLike(error)?.code === 'player_not_linked'
