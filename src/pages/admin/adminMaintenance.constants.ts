import type {
  MaintenanceAction,
  MaintenanceScheduledStartAtValidationError,
} from './maintenanceAction'

/** メンテナンス管理画面に表示する文言 */
export const ADMIN_MAINTENANCE_COPY = {
  heading: 'メンテナンス管理',
  loadingStatus: 'メンテナンス状態を確認しています',
  statusLoadFailed: 'メンテナンス状態を確認できませんでした。',
  currentStatus: '現在の状態',
  updatedAt: '最終更新 (JST)',
  updatedAtUnknown: '未記録',
  scheduledStartAt: '開始予約 (JST)',
  startModeLabel: '開始タイミング',
  startModeImmediate: '今すぐ開始',
  startModeScheduled: '開始を予約',
  commentLabel: 'メンテナンスコメント',
  commentPlaceholder: '一般利用者へ表示する内容を入力してください',
  startAtLabel: '開始日時 (JST)',
  startButton: 'メンテナンスを開始',
  scheduleButton: '開始を予約',
  rescheduleButton: '予約を変更',
  cancelScheduleButton: '予約を取り消す',
  cancelScheduleUnavailable:
    '開始前の予約がないため、取り消しませんでした。予約日時を過ぎて開始した場合は「メンテナンスを終了」を使用してください。',
  updateButton: 'コメントを更新',
  endButton: 'メンテナンスを終了',
  cancelButton: 'キャンセル',
  commentPreview: '表示予定のコメント',
  scheduledStartAtPreview: '開始日時 (JST)',
  submitting: '処理中...',
} as const

/** メンテナンス変更操作ごとの確認・完了文言 */
export const ADMIN_MAINTENANCE_ACTION_COPY: Record<
  MaintenanceAction,
  {
    /** 確認ダイアログの見出し */
    title: string
    /** 確認ダイアログで操作の影響を示す文言 */
    description: string
    /** 確定ボタンの文言 */
    confirmButton: string
    /** 成功時にトーストへ表示する文言 */
    success: string
    /** 失敗理由を特定できない場合の文言 */
    failure: string
  }
> = {
  start: {
    title: 'メンテナンスを開始しますか？',
    description: '開始すると、一般利用者のAPI利用を停止します。',
    confirmButton: '開始する',
    success: 'メンテナンスを開始しました。',
    failure: 'メンテナンスの開始に失敗しました。',
  },
  schedule: {
    title: 'メンテナンスの開始を予約しますか？',
    description: '指定した日時になると、一般利用者のAPI利用を自動で停止します。',
    confirmButton: '予約する',
    success: 'メンテナンスの開始を予約しました。',
    failure: 'メンテナンスの開始予約に失敗しました。',
  },
  reschedule: {
    title: 'メンテナンスの開始予約を変更しますか？',
    description: '指定した日時とコメントで、現在の開始予約を上書きします。',
    confirmButton: '変更する',
    success: 'メンテナンスの開始予約を変更しました。',
    failure: 'メンテナンスの開始予約の変更に失敗しました。',
  },
  cancelSchedule: {
    title: 'メンテナンスの開始予約を取り消しますか？',
    description: '予約した日時になってもメンテナンスを開始しません。',
    confirmButton: '取り消す',
    success: 'メンテナンスの開始予約を取り消しました。',
    failure: 'メンテナンスの開始予約の取り消しに失敗しました。',
  },
  update: {
    title: 'メンテナンスコメントを更新しますか？',
    description: '変更したコメントを一般利用者の画面へ反映します。',
    confirmButton: '更新する',
    success: 'メンテナンスコメントを更新しました。',
    failure: 'メンテナンスコメントの更新に失敗しました。',
  },
  end: {
    title: 'メンテナンスを終了しますか？',
    description: '一般利用者のAPI利用を再開します。',
    confirmButton: '終了する',
    success: 'メンテナンスを終了しました。',
    failure: 'メンテナンスの終了に失敗しました。',
  },
}

/** メンテナンスコメント入力欄の表示行数 */
export const ADMIN_MAINTENANCE_COMMENT_ROWS = 8

/** メンテナンス開始予約日時の検証エラー文言 */
export const MAINTENANCE_SCHEDULED_START_AT_ERROR_MESSAGES: Record<
  MaintenanceScheduledStartAtValidationError,
  string
> = {
  invalid: '開始日時を正しく入力してください',
  not_future: '開始日時は現在より後の日時を指定してください',
}
