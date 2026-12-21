import { queryOptions } from '@tanstack/solid-query'
import {
  fetchSongReports,
  requestAcceptSongReport,
  requestRejectSongReport,
  requestSongReport,
  requestWorldsendSongReport,
} from '../api/songReports'
import { appQueryClient } from '../lib/queryClient'
import type { SongReportDTO, SongReportRequestDTO } from '../types/api'
import { songDetailQueryKeys } from './songDetail'
import { songListQueryKeys } from './songs'

/** 楽曲・譜面データの報告のqueryキー。 */
export const songReportsQueryKeys = {
  all: ['song-reports'] as const,
}

/**
 * 未処理の報告一覧を取得するquery optionsを生成する。
 *
 * @returns 審査画面向けの報告一覧のquery options。
 */
export const songReportsQueryOptions = () =>
  queryOptions({
    queryKey: songReportsQueryKeys.all,
    queryFn: ({ signal }) => fetchSongReports(signal),
  })

/**
 * 報告一覧のqueryを破棄する。
 *
 * @returns 無効化の完了を表すPromise。
 */
const invalidateSongReports = () =>
  appQueryClient.invalidateQueries({ queryKey: songReportsQueryKeys.all })

/**
 * 楽曲・譜面データを報告し、報告一覧のqueryを破棄する。
 *
 * @param songId - 対象楽曲のID。
 * @param isWorldsend - WORLD'S END楽曲かどうか。true の場合は `difficulty` を送らない。
 * @param request - 報告の内容。
 * @returns 送信と無効化の完了を表すPromise。
 */
export const submitSongReport = async (
  songId: string,
  isWorldsend: boolean,
  request: SongReportRequestDTO
): Promise<void> => {
  if (isWorldsend) {
    await requestWorldsendSongReport(songId, { field: request.field, value: request.value })
  } else {
    await requestSongReport(songId, request)
  }
  await invalidateSongReports()
}

/**
 * 報告を採用し、報告一覧と対象楽曲の詳細・楽曲一覧のqueryを破棄する。
 *
 * @param report - 採用する報告。
 * @returns 採用と無効化の完了を表すPromise。
 */
export const acceptSongReport = async (report: SongReportDTO): Promise<void> => {
  await requestAcceptSongReport(report.id)
  const songDetailKey = report.song.is_worldsend
    ? songDetailQueryKeys.worldsend(report.song.id)
    : songDetailQueryKeys.standard(report.song.id)
  await Promise.all([
    invalidateSongReports(),
    appQueryClient.invalidateQueries({ queryKey: songDetailKey }),
    appQueryClient.invalidateQueries({ queryKey: songListQueryKeys.all }),
  ])
}

/**
 * 報告を却下し、報告一覧のqueryを破棄する。
 *
 * @param id - 報告のID。
 * @returns 却下と無効化の完了を表すPromise。
 */
export const rejectSongReport = async (id: string): Promise<void> => {
  await requestRejectSongReport(id)
  await invalidateSongReports()
}
