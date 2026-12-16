import assert from 'node:assert/strict'
import test from 'node:test'
import { errorMessages } from '../../types/api'
import { toUserFriendlyErrorMessage } from '../../utils/errorMessage'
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
  // Given: 全利用者共通の上限で61秒後に再試行できる429
  const error = apiError(429, 'too_many_requests', 61)

  // When: 表示文言へ変換する
  const message = resolveChunirecDateCorrectionErrorMessage(error, COPY.previewFailure)

  // Then: 2分後と案内する
  assert.equal(message, COPY.retryAfter(2))
})

test('Retry-Afterが1分未満の429は1分後と案内すること', () => {
  // Given: 1秒後に再試行できる429
  const error = apiError(429, 'too_many_requests', 1)

  // When: 表示文言へ変換する
  const message = resolveChunirecDateCorrectionErrorMessage(error, COPY.previewFailure)

  // Then: 0分ではなく1分後と案内する
  assert.equal(message, COPY.retryAfter(1))
})

test('Retry-Afterのない429は時間をおいた再試行を促すこと', () => {
  // Given: 利用者ごとの上限に達した429
  const error = apiError(429, 'too_many_requests')

  // When: 表示文言へ変換する
  const message = resolveChunirecDateCorrectionErrorMessage(error, COPY.previewFailure)

  // Then: 共通の429文言になる
  assert.equal(message, errorMessages.too_many_requests)
})

test('400はトークンが無効だと示すこと', () => {
  // Given: chunirecがトークンを受け付けなかった400
  const error = apiError(400, 'bad_request')

  // When: プレビューと確定のそれぞれで表示文言へ変換する
  const previewMessage = resolveChunirecDateCorrectionErrorMessage(error, COPY.previewFailure)
  const applyMessage = resolveChunirecDateCorrectionErrorMessage(error, COPY.applyFailure)

  // Then: どちらもトークンの確認を促す
  assert.equal(previewMessage, COPY.invalidToken)
  assert.equal(applyMessage, COPY.invalidToken)
})

test('種別を特定できないエラーは呼び出し元の文言を返すこと', () => {
  // Given: chunirecとの通信に失敗した502
  const error = apiError(502, 'internal_error')

  // When: 表示文言へ変換する
  const message = resolveChunirecDateCorrectionErrorMessage(error, COPY.previewFailure)

  // Then: 共通の変換結果になる
  assert.equal(message, toUserFriendlyErrorMessage(error, COPY.previewFailure))
})

test('chunirecに自分の最高スコアを上回る記録がある場合は同期とトークンの確認を促すこと', () => {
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
