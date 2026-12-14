import assert from 'node:assert/strict'
import test from 'node:test'
import { errorMessages } from '../../types/api'
import { CHUNIREC_DATE_CORRECTION_COPY as COPY } from './ChunirecDateCorrectionSettings.constants.ts'
import {
  isStaleChunirecDatePreviewError,
  resolveChunirecDateCorrectionErrorMessage,
} from './chunirecDateCorrectionError'

/**
 * fetchWithAuth が投げるAPIエラーと同じ形のエラーを作成する。
 *
 * @param status - HTTPステータス。
 * @param code - APIエラーコード。
 * @param retryAfterSeconds - Retry-Afterの秒数。ヘッダーがない場合は省略する。
 * @returns APIエラー。
 */
const apiError = (status: number, code: string, retryAfterSeconds?: number) =>
  Object.assign(new Error('raw message'), { status, code, retryAfterSeconds })

test('Retry-After付きの429は再試行できる分数を切り上げて示すこと', () => {
  // Given: chunirec APIの共有上限で61秒後に再試行できる429
  const error = apiError(429, 'too_many_requests', 61)

  // When: 表示文言へ変換する
  const message = resolveChunirecDateCorrectionErrorMessage(error, COPY.previewFailure)

  // Then: 2分後と案内する
  assert.equal(message, COPY.retryAfter(2))
})

test('Retry-Afterのない429は時間をおいた再試行を促すこと', () => {
  // Given: 利用者ごとの上限に達した429
  const error = apiError(429, 'too_many_requests')

  // When: 表示文言へ変換する
  const message = resolveChunirecDateCorrectionErrorMessage(error, COPY.previewFailure)

  // Then: 共通の429文言になる
  assert.equal(message, errorMessages.too_many_requests)
})

test('503は日時補正が現在利用できないと示すこと', () => {
  // Given: 運営者のトークンが未設定の503
  const error = apiError(503, 'service_unavailable')

  // When: 表示文言へ変換する
  const message = resolveChunirecDateCorrectionErrorMessage(error, COPY.previewFailure)

  // Then: 専用の文言になる
  assert.equal(message, COPY.unavailable)
})

test('chunirecのユーザーが非公開または存在しない場合はコードごとの文言を返すこと', () => {
  // Given: 非公開の403と存在しない404
  const protectedError = apiError(403, 'chunirec_user_protected')
  const notFoundError = apiError(404, 'chunirec_user_not_found')

  // When: 表示文言へ変換する
  const protectedMessage = resolveChunirecDateCorrectionErrorMessage(
    protectedError,
    COPY.previewFailure
  )
  const notFoundMessage = resolveChunirecDateCorrectionErrorMessage(
    notFoundError,
    COPY.previewFailure
  )

  // Then: 公開への変更とユーザー名の確認を促す
  assert.equal(protectedMessage, errorMessages.chunirec_user_protected)
  assert.equal(notFoundMessage, errorMessages.chunirec_user_not_found)
})

test('chunirecに自分の最高スコアを上回る記録がある場合は同期とユーザー名の確認を促すこと', () => {
  // Given: chunirecのスコアが自分の最高スコアを上回る409
  const error = apiError(409, 'chunirec_score_higher')

  // When: 表示文言へ変換する
  const message = resolveChunirecDateCorrectionErrorMessage(error, COPY.applyFailure)

  // Then: コード専用の文言になる
  assert.equal(message, errorMessages.chunirec_score_higher)
})

test('プレビューの作り直しを促すのはconflictの409だけであること', () => {
  // Given: プレビュー後に対象が変わった409と、chunirecのスコアが上回る409
  const staleError = apiError(409, 'conflict')
  const scoreHigherError = apiError(409, 'chunirec_score_higher')

  // When: プレビューが古いかを判定する
  const stale = isStaleChunirecDatePreviewError(staleError)
  const scoreHigher = isStaleChunirecDatePreviewError(scoreHigherError)

  // Then: conflictだけが作り直しの対象になる
  assert.equal(stale, true)
  assert.equal(scoreHigher, false)
})
