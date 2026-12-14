import { toUserFriendlyErrorMessage } from '../../utils/errorMessage'
import { CHUNIREC_DATE_CORRECTION_COPY as COPY } from './ChunirecDateCorrectionSettings.constants.ts'

/** 1分あたりの秒数 */
const SECONDS_PER_MINUTE = 60

/**
 * chunirec日時補正APIのエラーを、操作欄に表示する文言へ変換する。
 * Retry-After付きの429はchunirec APIの共有上限なので再試行できる分数を示し、
 * 503は補正機能自体が使えない状態なので専用の文言にする。それ以外は共通の変換に任せる。
 *
 * @param error - プレビューまたは確定APIの呼び出しで捕捉したエラー。
 * @param fallbackMessage - エラー種別を特定できない場合の文言。
 * @returns 表示する文言。
 */
export const resolveChunirecDateCorrectionErrorMessage = (
  error: unknown,
  fallbackMessage: string
): string => {
  const { code, retryAfterSeconds } =
    (error as { code?: unknown; retryAfterSeconds?: unknown } | null) ?? {}
  if (code === 'too_many_requests' && typeof retryAfterSeconds === 'number') {
    return COPY.retryAfter(Math.ceil(retryAfterSeconds / SECONDS_PER_MINUTE))
  }
  if (code === 'service_unavailable') return COPY.unavailable
  return toUserFriendlyErrorMessage(error, fallbackMessage)
}

/**
 * 確定APIのエラーが、プレビュー後に対象が変わったことによる409かを判定する。
 * 同じ409でも chunirec_score_higher は同期やユーザー名の見直しが必要で、プレビューを作り直しても解消しないため含めない。
 *
 * @param error - 確定APIの呼び出しで捕捉したエラー。
 * @returns プレビューの作り直しで解消するエラーなら true。
 */
export const isStaleChunirecDatePreviewError = (error: unknown): boolean =>
  (error as { code?: unknown } | null)?.code === 'conflict'
