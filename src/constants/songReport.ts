import type { SongReportField } from '../types/api'

/** 報告できる項目の表示名 */
export const SONG_REPORT_FIELD_LABELS: Record<SongReportField, string> = {
  title: '楽曲名',
  notes: 'ノーツ数',
  notes_designer: '譜面製作者',
}

/** 報告ダイアログで選べる項目の並び順 */
export const SONG_REPORT_FIELDS: readonly SongReportField[] = ['title', 'notes', 'notes_designer']
