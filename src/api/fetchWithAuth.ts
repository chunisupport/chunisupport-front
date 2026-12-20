import { LOGIN_PATH } from '../constants/routes'
import { auth, tabIdentity } from '../lib/firebase'
import { clearAuthenticatedUser } from '../stores/authSession'
import { markMaintenanceDetected } from '../stores/availability'
import { type ErrorCode, type ErrorResponse, getErrorMessage } from '../types/api'
import { buildLoginRedirectPath } from '../usecases/auth/redirectPath'
import { isAuthApiError } from '../utils/apiError'
import { buildCurrentPath } from '../utils/currentPath'
import { isMaintenanceModeError, parseRetryAfterSeconds } from '../utils/maintenanceError'
import { fetchApi } from './fetchApi'

type FetchWithAuthOptions = RequestInit & {
  requireAuthentication?: boolean
  redirectOnUnauthorized?: boolean
  suppressUnauthorizedRedirectForCodes?: readonly ErrorCode[]
  /** ログイン中のセッションとは別のアカウントで呼び出す場合のIDトークン */
  idToken?: string
}

export const shouldClearSessionOnUnauthorized = (
  status: number,
  error?: ErrorResponse,
  options: Pick<
    FetchWithAuthOptions,
    'redirectOnUnauthorized' | 'suppressUnauthorizedRedirectForCodes'
  > = {}
): boolean => {
  const { redirectOnUnauthorized = true, suppressUnauthorizedRedirectForCodes = [] } = options
  const errorCode = error?.error?.code as ErrorCode | undefined
  const shouldSuppressUnauthorizedRedirect =
    typeof errorCode !== 'undefined' && suppressUnauthorizedRedirectForCodes.includes(errorCode)

  return (
    redirectOnUnauthorized &&
    !shouldSuppressUnauthorizedRedirect &&
    isAuthApiError({ status, code: errorCode })
  )
}

const redirectToLogin = () => {
  if (typeof window === 'undefined' || window.location.pathname === LOGIN_PATH) {
    return
  }

  const currentPath = buildCurrentPath(window.location)
  window.location.replace(buildLoginRedirectPath(currentPath))
}

/** 送信または応答処理の直前に、その要求がまだ現セッションのものか検証する。 */
const assertRequestIdentity = (requestUid: string | null): void => {
  const currentUid = auth.currentUser?.uid ?? null
  if (!tabIdentity.matches(currentUid) || currentUid !== requestUid) {
    throw new DOMException('認証アカウントが変更されました', 'AbortError')
  }
}

/**
 * Firebase 認証トークンを付与して API を呼び出す。
 *
 * @param input - リクエスト先。
 * @param init - fetch オプションと認証エラー時の挙動。
 * @returns API レスポンス。
 */
export const fetchWithAuth = async (
  input: string | URL,
  init: FetchWithAuthOptions = {}
): Promise<Response> => {
  const {
    requireAuthentication = false,
    redirectOnUnauthorized = true,
    suppressUnauthorizedRedirectForCodes = [],
    idToken,
    ...requestInit
  } = init

  if (idToken === undefined) await auth.authStateReady()
  const user = auth.currentUser
  const requestUid = user?.uid ?? null
  /** トークン取得・通信失敗でも、別アカウントの要求を呼び出し元の失敗処理に渡さない。 */
  const rethrowCurrentError = (error: unknown): never => {
    assertRequestIdentity(requestUid)
    throw error
  }
  const token = idToken ?? (await user?.getIdToken().catch(rethrowCurrentError))
  assertRequestIdentity(requestUid)
  if (requireAuthentication && !token) {
    if (redirectOnUnauthorized) {
      clearAuthenticatedUser()
      redirectToLogin()
    }

    const error = new Error(
      getErrorMessage({ error: { status: 401, code: 'missing_token' } })
    ) as Error & {
      status?: number
      code?: string
    }
    error.status = 401
    error.code = 'missing_token'
    throw error
  }

  const headers = new Headers(requestInit.headers)
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetchApi(input, {
    ...requestInit,
    headers,
  }).catch(rethrowCurrentError)

  if (!response.ok) {
    let error: ErrorResponse | undefined

    try {
      error = (await response.json()) as ErrorResponse
    } catch {
      // ignore
    }

    assertRequestIdentity(requestUid)
    if (isMaintenanceModeError(response.status, error)) {
      markMaintenanceDetected(parseRetryAfterSeconds(response.headers.get('Retry-After')))
    }

    if (
      shouldClearSessionOnUnauthorized(response.status, error, {
        redirectOnUnauthorized,
        suppressUnauthorizedRedirectForCodes,
      })
    ) {
      clearAuthenticatedUser()
      redirectToLogin()
    }

    const apiError = new Error(
      error ? getErrorMessage(error) : 'リクエストに失敗しました'
    ) as Error & {
      status?: number
      code?: string
      body?: unknown
      retryAfterSeconds?: number
    }
    apiError.status = response.status
    apiError.code = error?.error?.code
    // 再試行できる時刻を案内できるよう、Retry-Afterがある場合だけ秒数を渡す。
    const retryAfter = response.headers.get('Retry-After')
    if (retryAfter !== null) apiError.retryAfterSeconds = parseRetryAfterSeconds(retryAfter)
    // エラーコードごとの追加情報を呼び出し元で読めるよう、解釈済みの本文も渡す。
    apiError.body = error
    throw apiError
  }

  assertRequestIdentity(requestUid)
  return response
}
