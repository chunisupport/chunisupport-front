import { API_BASE_URL } from '../config'
import type {
  SongReportCreatedResponseDTO,
  SongReportDTO,
  SongReportRequestDTO,
  SongReportsResponseDTO,
  WorldsendSongReportRequestDTO,
} from '../types/api'
import { fetchWithAuth } from './fetchWithAuth'

/** EDITOR向け楽曲データ報告APIのベースURL */
const EDITOR_SONG_REPORTS_API_PATH = `${API_BASE_URL}/internal/editor/song-reports`

/**
 * 報告リクエストをJSONで送る。
 *
 * @param url - 送信先のURL。
 * @param request - 報告の内容。
 * @returns 受け付けた報告のID。
 */
const postSongReport = async (
  url: string,
  request: SongReportRequestDTO | WorldsendSongReportRequestDTO
): Promise<SongReportCreatedResponseDTO> => {
  const response = await fetchWithAuth(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    requireAuthentication: true,
  })
  return response.json()
}

/**
 * 通常楽曲の楽曲・譜面データを報告する。
 *
 * @param songId - 対象楽曲のID。
 * @param request - 報告の内容。
 * @returns 受け付けた報告のID。
 */
export const requestSongReport = (songId: string, request: SongReportRequestDTO) =>
  postSongReport(`${API_BASE_URL}/internal/songs/${encodeURIComponent(songId)}/reports`, request)

/**
 * WORLD'S END楽曲の楽曲・譜面データを報告する。
 *
 * @param songId - 対象楽曲のID。
 * @param request - 報告の内容。
 * @returns 受け付けた報告のID。
 */
export const requestWorldsendSongReport = (
  songId: string,
  request: WorldsendSongReportRequestDTO
) =>
  postSongReport(
    `${API_BASE_URL}/internal/worldsend-songs/${encodeURIComponent(songId)}/reports`,
    request
  )

/**
 * 未処理の報告をすべて取得する。EDITOR以上。
 *
 * @param signal - リクエストの中断シグナル。
 * @returns 報告日時の古い順の報告一覧。
 */
export const fetchSongReports = async (signal?: AbortSignal): Promise<SongReportDTO[]> => {
  const response = await fetchWithAuth(EDITOR_SONG_REPORTS_API_PATH, {
    requireAuthentication: true,
    signal,
  })
  const data: SongReportsResponseDTO = await response.json()
  return data.reports
}

/**
 * 報告を採用し、提案値を楽曲・譜面に反映する。EDITOR以上。
 *
 * @param id - 報告のID。
 * @returns 採用の完了を表すPromise。
 */
export const requestAcceptSongReport = async (id: string): Promise<void> => {
  await fetchWithAuth(`${EDITOR_SONG_REPORTS_API_PATH}/${encodeURIComponent(id)}/accept`, {
    method: 'POST',
    requireAuthentication: true,
  })
}

/**
 * 報告を却下する。楽曲・譜面は変更しない。EDITOR以上。
 *
 * @param id - 報告のID。
 * @returns 却下の完了を表すPromise。
 */
export const requestRejectSongReport = async (id: string): Promise<void> => {
  await fetchWithAuth(`${EDITOR_SONG_REPORTS_API_PATH}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    requireAuthentication: true,
  })
}
