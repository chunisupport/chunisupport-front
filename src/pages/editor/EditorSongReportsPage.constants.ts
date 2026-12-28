import { SONG_REPORT_FIELD_LABELS } from '../../constants/songReport'
import type { SongReportDTO } from '../../types/api'

/** 楽曲データ報告の審査画面に表示する文言 */
export const EDITOR_SONG_REPORTS_COPY = {
  pageTitle: 'データ報告の審査',
  songHeading: '楽曲',
  difficultyHeading: '難易度',
  fieldHeading: '項目',
  reportedValueHeading: '報告時の値',
  currentValueHeading: '現在の値',
  proposedValueHeading: '提案値',
  reporterHeading: '報告者',
  systemReporter: 'システム',
  createdAtHeading: '報告日時',
  actionsHeading: '操作',
  emptyValue: '-',
  empty: '未処理の報告はありません。',
  staleTitle: '報告後に値が変わっています',
  acceptButton: '採用',
  rejectButton: '却下',
  rejectDialogTitle: '報告を却下しますか？',
  rejectDialogCancel: 'キャンセル',
  rejecting: '却下中...',
  acceptSuccess: '報告を採用しました。',
  rejectSuccess: '報告を却下しました。',
  actionError: '報告の処理に失敗しました。',
} as const

/**
 * 却下の確認ダイアログに表示する、対象の報告を特定できる説明文を作る。
 *
 * @param report - 却下する報告。
 * @returns 楽曲名、項目、提案値を含む説明文。
 */
export const formatRejectTargetMessage = (report: SongReportDTO): string =>
  `「${report.song.title}」の${SONG_REPORT_FIELD_LABELS[report.field]}の報告（提案値：${report.proposed_value}）を削除します。この操作は取り消せません。`
