import { toUserFriendlyErrorMessage } from '../../utils/errorMessage'
import { CHUNIREC_DATE_CORRECTION_COPY as COPY } from './ChunirecDateCorrectionSettings.constants.ts'

/** 1分あたりの秒数 */
const SECONDS_PER_MINUTE = 60

/**
 * chunirec日時補正APIのエラーを、操作欄に表示する文言へ変換する。
 * Retry-After付きの429は全利用者共通の上限（ChuniSupport全体の自主上限またはchunirec APIの上限）なので再試行できる分数を示す。
 * 400は入力欄で空と文字数超過を防いでいるため、chunirecがトークンを受け付けなかったものとして専用の文言にする。
 * それ以外（Retry-Afterのない利用者ごとの429を含む）は共通の変換に任せる。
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
  if (code === 'bad_request') return COPY.invalidToken
  return toUserFriendlyErrorMessage(error, fallbackMessage)
}

/**
 * 確定APIのエラーが、プレビュー後に対象が変わったことによる409かを判定する。
 * 同じ409でも chunirec_score_higher は同期やトークンの見直しが必要で、プレビューを作り直しても解消しないため含めない。
 *
 * @param error - 確定APIの呼び出しで捕捉したエラー。
 * @returns プレビューの作り直しで解消するエラーなら true。
 */
export const isStaleChunirecDatePreviewError = (error: unknown): boolean =>
  (error as { code?: unknown } | null)?.code === 'conflict'
