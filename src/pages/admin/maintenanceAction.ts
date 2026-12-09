import type { UpdateMaintenanceRequest } from '../../types/api'
import { formatJstDateTimeLocalInput, parseJstDateTimeLocalInput } from '../../utils/jstDateTime'
import { normalizeMaintenanceComment } from '../../utils/maintenanceComment'

/** 管理画面から実行できるメンテナンス状態の変更操作 */
export type MaintenanceAction =
  | 'start'
  | 'schedule'
  | 'reschedule'
  | 'cancelSchedule'
  | 'update'
  | 'end'

/** 通常稼働中にメンテナンスを開始するタイミングの選択種別 */
export type MaintenanceStartMode = 'immediate' | 'scheduled'

/** メンテナンス開始予約日時の検証エラー */
export type MaintenanceScheduledStartAtValidationError = 'invalid' | 'not_future'

/** メンテナンス開始予約日時の検証結果 */
export type MaintenanceScheduledStartAtValidation =
  | {
      /** APIへ送るRFC3339日時 */
      value: string
      error: null
    }
  | {
      value: null
      /** 検証エラーの種類 */
      error: MaintenanceScheduledStartAtValidationError
    }

/**
 * 管理画面の操作内容からAPIへ送るメンテナンス更新リクエストを生成する。
 * 予約取り消しは開始済みのメンテナンスを終了しないよう専用APIで行うため、対象外とする。
 *
 * @param action - 開始、開始予約、予約変更、コメント更新、終了のいずれか。
 * @param comment - 管理画面へ入力されたコメント。
 * @param scheduledStartAt - 開始予約・予約変更時に送るRFC3339日時。それ以外では使わない。
 * @returns APIの正規化規則を適用したメンテナンス更新リクエスト。
 */
export const buildMaintenanceUpdateRequest = (
  action: Exclude<MaintenanceAction, 'cancelSchedule'>,
  comment: string,
  scheduledStartAt: string | null = null
): UpdateMaintenanceRequest => {
  if (action === 'end') {
    return { enabled: false, comment: '' }
  }

  const request: UpdateMaintenanceRequest = {
    enabled: true,
    comment: normalizeMaintenanceComment(comment),
  }
  return (action === 'schedule' || action === 'reschedule') && scheduledStartAt !== null
    ? { ...request, scheduled_start_at: scheduledStartAt }
    : request
}

/**
 * JSTの `datetime-local` 入力値を、APIへ送るメンテナンス開始予約日時として検証する。
 *
 * @param input - YYYY-MM-DDTHH:mm形式の入力値。
 * @param now - 判定に使う現在時刻（UNIXエポックからの経過ミリ秒）。
 * @returns 現在より後の日時であればRFC3339日時、そうでなければ検証エラー。
 */
export const validateMaintenanceScheduledStartAt = (
  input: string,
  now: number
): MaintenanceScheduledStartAtValidation => {
  const value = parseJstDateTimeLocalInput(input)
  if (value === null) return { value: null, error: 'invalid' }
  const parsed = Date.parse(value)
  if (Number.isNaN(parsed)) return { value: null, error: 'invalid' }
  if (parsed <= now) return { value: null, error: 'not_future' }
  return { value, error: null }
}

/**
 * 入力中と現在公開中のメンテナンスコメントが実質的に同じか判定する。
 *
 * @param draftComment - 入力中のコメント。
 * @param currentComment - 現在公開されているコメント。
 * @returns APIの正規化後に同じ内容となる場合はtrue。
 */
export const isMaintenanceCommentUnchanged = (
  draftComment: string,
  currentComment: string
): boolean =>
  normalizeMaintenanceComment(draftComment) === normalizeMaintenanceComment(currentComment)

/**
 * 入力中の予約日時・コメントが現在登録されている開始予約と実質的に同じか判定する。
 *
 * @param draftStartAtInput - `datetime-local` へ入力中の開始日時。
 * @param draftComment - 入力中のメンテナンスコメント。
 * @param currentStartAt - 現在予約されているRFC3339開始日時。
 * @param currentComment - 現在予約されているメンテナンスコメント。
 * @returns 開始日時と正規化済みコメントの双方が同じ場合はtrue。
 */
export const isMaintenanceScheduleUnchanged = (
  draftStartAtInput: string,
  draftComment: string,
  currentStartAt: string,
  currentComment: string
): boolean =>
  draftStartAtInput.trim() === formatJstDateTimeLocalInput(currentStartAt) &&
  isMaintenanceCommentUnchanged(draftComment, currentComment)
