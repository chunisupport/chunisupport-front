import type { AvailabilityState } from '../../stores/availability'
import type { UpdateMaintenanceRequest } from '../../types/api'
import { parseJstDateTimeLocalInput } from '../../utils/jstDateTime'
import { normalizeMaintenanceComment } from '../../utils/maintenanceComment'

/** 管理画面から実行できるメンテナンス状態の変更操作 */
export type MaintenanceAction = 'start' | 'schedule' | 'cancelSchedule' | 'update' | 'end'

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
 *
 * @param action - 開始、開始予約、予約取り消し、コメント更新、終了のいずれか。
 * @param comment - 管理画面へ入力されたコメント。
 * @param scheduledStartAt - 開始予約時に送るRFC3339日時。開始予約以外では使わない。
 * @returns APIの正規化規則を適用したメンテナンス更新リクエスト。
 */
export const buildMaintenanceUpdateRequest = (
  action: MaintenanceAction,
  comment: string,
  scheduledStartAt: string | null = null
): UpdateMaintenanceRequest => {
  // 予約の取り消しは終了操作として送り、APIが予約とコメントを消去する。
  if (action === 'end' || action === 'cancelSchedule') {
    return { enabled: false, comment: '' }
  }

  const request: UpdateMaintenanceRequest = {
    enabled: true,
    comment: normalizeMaintenanceComment(comment),
  }
  return action === 'schedule' && scheduledStartAt !== null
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
  if (Date.parse(value) <= now) return { value: null, error: 'not_future' }
  return { value, error: null }
}

/**
 * 開始予約を取り消せる状態か判定する。
 * 取り消しは終了操作と同じリクエストのため、開始済みの状態で送るとメンテナンスを終了してしまう。
 *
 * @param state - 送信直前に確認したAPI可用性状態。
 * @param now - 判定に使う現在時刻（UNIXエポックからの経過ミリ秒）。
 * @returns 通常稼働中で、予約日時より前の場合はtrue。
 */
export const isMaintenanceScheduleCancellable = (state: AvailabilityState, now: number): boolean =>
  state.kind === 'operational' &&
  state.scheduledMaintenance !== null &&
  Date.parse(state.scheduledMaintenance.startAt) > now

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
