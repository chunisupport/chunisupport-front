import { API_BASE_URL } from '../config'
import { SUPPORTED_LATEST_SCORE_UPDATE_SCHEMA_VERSIONS } from '../constants/playerLatestUpdate'
import type {
  PlayerDataConfirmationProfile,
  PlayerDataConfirmationRequiredResponse,
  PlayerDataResult,
  PlayerLatestUpdateResult,
} from '../types/api'
import { fetchWithAuth } from './fetchWithAuth'

type RegisterDataFormat = 'json' | 'text'

type RegisterDataPayload = {
  data: string
  format: RegisterDataFormat
}

export const postRegisterData = async (payload: RegisterDataPayload): Promise<void> => {
  const isJson = payload.format === 'json'
  await fetchWithAuth(`${API_BASE_URL}/internal/me/register-data${isJson ? '?format=json' : ''}`, {
    method: 'POST',
    headers: {
      'Content-Type': isJson ? 'application/json' : 'text/plain',
    },
    body: payload.data,
  })
}

/**
 * 一時保存時と送信元が異なるため、確定前に本人確認が必要なことを表すエラー。
 */
export class PlayerDataCommitConfirmationRequiredError extends Error {
  /** 本人が自分のデータか見分けるための、一時保存データ中の公式プロフィール */
  readonly profile: PlayerDataConfirmationProfile

  /**
   * @param message - APIエラーから作った表示用メッセージ。
   * @param profile - 確認画面に表示する公式プロフィール。
   */
  constructor(message: string, profile: PlayerDataConfirmationProfile) {
    super(message)
    this.name = 'PlayerDataCommitConfirmationRequiredError'
    this.profile = profile
  }
}

/**
 * APIエラーが、公式プロフィール付きの本人確認要求かを判定して取り出す。
 *
 * @param error - 確定APIで発生したエラー。
 * @returns 本人確認要求の場合は公式プロフィール。それ以外は null。
 */
const extractConfirmationProfile = (error: unknown): PlayerDataConfirmationProfile | null => {
  if (typeof error !== 'object' || error === null) return null
  const { code, body } = error as { code?: unknown; body?: unknown }
  if (code !== 'confirmation_required') return null
  const profile = (body as Partial<PlayerDataConfirmationRequiredResponse> | undefined)?.profile
  return typeof profile === 'object' && profile !== null ? profile : null
}

/**
 * 一時保存済みプレイヤーデータを認証済みユーザーへ確定保存する。
 * 一時保存時と送信元が異なる場合、本人確認前の送信は登録されず
 * PlayerDataCommitConfirmationRequiredError になる。
 *
 * @param uploadToken - 一時保存時に発行されたアップロードトークン。
 * @param confirmed - 本人が確認画面で、自分のデータとして登録すると確認したか。
 * @returns プレイヤーデータ登録結果。
 */
export const postPlayerDataCommit = async (
  uploadToken: string,
  confirmed = false
): Promise<PlayerDataResult> => {
  try {
    const response = await fetchWithAuth(`${API_BASE_URL}/internal/player-data/commit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(confirmed ? { uploadToken, confirmed } : { uploadToken }),
    })

    return await response.json()
  } catch (error) {
    const profile = extractConfirmationProfile(error)
    if (profile && error instanceof Error) {
      throw new PlayerDataCommitConfirmationRequiredError(error.message, profile)
    }
    throw error
  }
}

/**
 * 本人の保存済み更新差分を新しい順に取得する。
 *
 * @param signal - 画面を離れた場合の取得中止通知。
 * @returns 最新を含む最大5件の更新結果。
 */
export const fetchRecentPlayerDataUpdates = async (
  signal?: AbortSignal
): Promise<PlayerLatestUpdateResult[]> => {
  const response = await fetchWithAuth(`${API_BASE_URL}/internal/me/player-data/updates`, {
    requireAuthentication: true,
    signal,
  })
  const results: PlayerLatestUpdateResult[] = await response.json()
  if (
    results.some(
      (result) =>
        !SUPPORTED_LATEST_SCORE_UPDATE_SCHEMA_VERSIONS.some(
          (schemaVersion) => schemaVersion === result.schema_version
        )
    )
  ) {
    throw new Error('保存済み更新結果の形式に対応していません。')
  }
  return results
}
