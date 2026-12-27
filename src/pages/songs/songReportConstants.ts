import type { SongReportField } from '../../types/api'

/** 楽曲・譜面データの報告UIで使用する表示文言 */
export const SONG_REPORT_COPY = {
  openButton: 'データの誤りを報告',
  dialogTitle: 'データを報告',
  closeButton: '閉じる',
  fieldLabel: '報告する項目',
  chartLabel: '対象譜面',
  currentValueLabel: '現在の値',
  proposedValueLabel: '正しい値',
  emptyValue: '未登録',
  placeholders: {
    title: '正しい楽曲名を入力',
    notes: '正しいノーツ数を入力',
    notes_designer: '正しい譜面製作者を入力',
  } as const satisfies Record<SongReportField, string>,
  cancelButton: 'キャンセル',
  submitButton: '送信',
  submittingButton: '送信中...',
  submitSuccess: '報告を受け付けました。採用されると反映されます。',
  submitError: '報告の送信に失敗しました。',
} as const

/** 報告ダイアログのセクション見出しに使う共通クラス */
export const SONG_REPORT_SECTION_LABEL_CLASS = 'mb-1.5 block text-xs font-semibold text-text-muted'

/** 報告ダイアログの入力欄に使う共通クラス（スクロール領域内のため ring-inset を指定） */
export const SONG_REPORT_INPUT_BASE_CLASS =
  'w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-sm text-text placeholder:text-text-placeholder hover:border-input-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:bg-surface-hover disabled:text-text-muted'
