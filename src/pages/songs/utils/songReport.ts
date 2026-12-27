import type {
  PlayerDataDifficulty,
  SongReportField,
  SongReportRequestDTO,
} from '../../../types/api'
import { hasNotesDesigner } from './songMetaEdit'

/** 報告ダイアログで選べる譜面。WORLD'S END は `WORLDSEND` の1譜面だけを持つ。 */
export type SongReportChartTarget = {
  difficulty: PlayerDataDifficulty | 'WORLDSEND'
  notes: number | null
  notesDesigner: string | null
}

/** 譜面を対象にする報告項目 */
export type SongReportChartField = Exclude<SongReportField, 'title'>

/** 報告ダイアログを開いたときに選んでおく項目と譜面 */
export type SongReportTarget = {
  field: SongReportField
  difficulty: SongReportChartTarget['difficulty'] | ''
}

/**
 * 報告する項目で選べる譜面に絞り込む。
 * BASIC / ADVANCED は譜面製作者が存在しないため、譜面製作者の報告では選べない。
 *
 * @param field - 報告する項目。
 * @param charts - 楽曲の譜面。
 * @returns 選べる譜面。
 */
export const getSongReportCharts = (
  field: SongReportField,
  charts: SongReportChartTarget[]
): SongReportChartTarget[] =>
  field === 'notes_designer'
    ? charts.filter(
        (chart) => chart.difficulty === 'WORLDSEND' || hasNotesDesigner(chart.difficulty)
      )
    : charts

/**
 * 報告する項目の現在の登録値を返す。
 * APIと同じく、ノーツ数の0と空の譜面製作者は未登録として扱う。
 *
 * @param field - 報告する項目。
 * @param title - 現在の楽曲名。
 * @param chart - 譜面の項目で対象にする譜面。
 * @returns 現在の登録値。未登録の場合は null。
 */
export const getSongReportCurrentValue = (
  field: SongReportField,
  title: string,
  chart: SongReportChartTarget | undefined
): string | null => {
  switch (field) {
    case 'title':
      return title
    case 'notes':
      return chart?.notes ? String(chart.notes) : null
    case 'notes_designer':
      return chart?.notesDesigner?.trim() || null
  }
}

/**
 * 譜面の項目が未登録で、報告の対象にできるか判定する。
 *
 * @param field - 譜面の項目。
 * @param chart - 対象の譜面。譜面がない場合は undefined。
 * @returns 未登録で報告できる場合は true。
 */
export const canReportUnregisteredValue = (
  field: SongReportChartField,
  chart: SongReportChartTarget | undefined
): boolean =>
  chart !== undefined &&
  getSongReportCharts(field, [chart]).length > 0 &&
  getSongReportCurrentValue(field, '', chart) === null

/**
 * 入力された提案値が送信可能な内容か判定する。
 * 空文字のみ、または現在の登録値と同じ場合は送信不可とする。
 *
 * @param value - 入力された提案値。
 * @param currentValue - 現在の登録値。未登録の場合は null。
 * @returns 送信可能な場合は true。
 */
export const canSubmitSongReport = (value: string, currentValue: string | null): boolean => {
  const trimmed = value.trim()
  if (trimmed === '') return false
  return trimmed !== (currentValue ?? '')
}

/**
 * 報告リクエストを組み立てる。難易度は通常譜面の項目でだけ付ける。
 *
 * @param field - 報告する項目。
 * @param chart - 譜面の項目で対象にする譜面。
 * @param value - 入力された提案値。
 * @returns 送信する報告リクエスト。
 */
export const buildSongReportRequest = (
  field: SongReportField,
  chart: SongReportChartTarget | undefined,
  value: string
): SongReportRequestDTO => {
  const request: SongReportRequestDTO = { field, value: value.trim() }
  if (field !== 'title' && chart && chart.difficulty !== 'WORLDSEND') {
    request.difficulty = chart.difficulty
  }
  return request
}
