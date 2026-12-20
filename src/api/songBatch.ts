import { API_BASE_URL } from '../config'
import type {
  SongBatchDatasourceDTO,
  SongBatchDatasourceListDTO,
  SongBatchDatasourceType,
  SongBatchJobDTO,
  SongBatchJobListDTO,
  SongBatchScheduleSettingDTO,
  StartSongBatchJobRequest,
  UpdateSongBatchDatasourceRequest,
  UpdateSongBatchScheduleSettingRequest,
} from '../types/api'
import { fetchWithAuth } from './fetchWithAuth'

const ADMIN_SONG_BATCH_JOBS_API_PATH = `${API_BASE_URL}/internal/admin/song-batch/jobs`
const ADMIN_SONG_BATCH_SCHEDULE_API_PATH = `${API_BASE_URL}/internal/admin/song-batch/schedule`
const ADMIN_SONG_BATCH_DATASOURCES_API_PATH = `${API_BASE_URL}/internal/admin/song-batch/datasources`

/**
 * 楽曲バッチの直近の実行履歴を取得する。
 *
 * @param signal - 画面離脱時に取得を中断するシグナル。
 * @returns 開始日時の新しい順に並んだジョブ一覧。
 */
export const fetchSongBatchJobs = async (signal?: AbortSignal): Promise<SongBatchJobListDTO> => {
  const response = await fetchWithAuth(ADMIN_SONG_BATCH_JOBS_API_PATH, {
    signal,
    requireAuthentication: true,
  })
  return response.json()
}

/**
 * 楽曲バッチの実行を要求する。処理はサーバー側でバックグラウンド実行される。
 *
 * @param request - 実行モードとリリース日補完の有無。
 * @returns 開始したジョブ。
 */
export const startSongBatchJob = async (
  request: StartSongBatchJobRequest
): Promise<SongBatchJobDTO> => {
  const response = await fetchWithAuth(ADMIN_SONG_BATCH_JOBS_API_PATH, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
    requireAuthentication: true,
  })
  return response.json()
}

/**
 * 楽曲バッチの定期実行設定を取得する。
 *
 * @param signal - 画面離脱時に取得を中断するシグナル。
 * @returns 現在の定期実行設定。
 */
export const fetchSongBatchScheduleSetting = async (
  signal?: AbortSignal
): Promise<SongBatchScheduleSettingDTO> => {
  const response = await fetchWithAuth(ADMIN_SONG_BATCH_SCHEDULE_API_PATH, {
    signal,
    requireAuthentication: true,
  })
  return response.json()
}

/**
 * 管理者権限で楽曲バッチの定期実行を停止・再開する。
 *
 * @param request - 定期実行を停止するかどうか。
 * @returns 更新後の定期実行設定。
 */
export const updateSongBatchScheduleSetting = async (
  request: UpdateSongBatchScheduleSettingRequest
): Promise<SongBatchScheduleSettingDTO> => {
  const response = await fetchWithAuth(ADMIN_SONG_BATCH_SCHEDULE_API_PATH, {
    method: 'PUT',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
    requireAuthentication: true,
  })
  return response.json()
}

/**
 * 楽曲バッチのデータソース設定を統合順に取得する。
 *
 * @param signal - 画面離脱時に取得を中断するシグナル。
 * @returns データソース設定の一覧。
 */
export const fetchSongBatchDatasources = async (
  signal?: AbortSignal
): Promise<SongBatchDatasourceListDTO> => {
  const response = await fetchWithAuth(ADMIN_SONG_BATCH_DATASOURCES_API_PATH, {
    signal,
    requireAuthentication: true,
  })
  return response.json()
}

/**
 * 管理者権限で楽曲バッチのデータソースの利用有無と取得先を変更する。
 *
 * @param type - 変更するデータソース。
 * @param request - 利用有無と取得先。
 * @returns 更新後のデータソース設定。
 */
export const updateSongBatchDatasource = async (
  type: SongBatchDatasourceType,
  request: UpdateSongBatchDatasourceRequest
): Promise<SongBatchDatasourceDTO> => {
  const response = await fetchWithAuth(`${ADMIN_SONG_BATCH_DATASOURCES_API_PATH}/${type}`, {
    method: 'PUT',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
    requireAuthentication: true,
  })
  return response.json()
}
