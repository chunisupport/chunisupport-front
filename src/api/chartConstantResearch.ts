import { API_BASE_URL } from '../config'
import type {
  ChartConstantResearchSettingDTO,
  UpdateChartConstantResearchSettingRequest,
} from '../types/api'
import { fetchWithAuth } from './fetchWithAuth'

const ADMIN_CHART_CONSTANT_RESEARCH_API_PATH = `${API_BASE_URL}/internal/admin/chart-constant-research`

/**
 * 譜面定数調査サイトへの送信設定を取得する。
 *
 * @param signal - 画面離脱時に取得を中断するシグナル。
 * @returns 現在の送信設定。
 */
export const fetchChartConstantResearchSetting = async (
  signal?: AbortSignal
): Promise<ChartConstantResearchSettingDTO> => {
  const response = await fetchWithAuth(ADMIN_CHART_CONSTANT_RESEARCH_API_PATH, {
    signal,
    requireAuthentication: true,
  })
  return response.json()
}

/**
 * 管理者権限で譜面定数調査サイトへの送信を有効化・無効化する。
 *
 * @param request - 送信の有効・無効。
 * @returns 更新後の送信設定。
 */
export const updateChartConstantResearchSetting = async (
  request: UpdateChartConstantResearchSettingRequest
): Promise<ChartConstantResearchSettingDTO> => {
  const response = await fetchWithAuth(ADMIN_CHART_CONSTANT_RESEARCH_API_PATH, {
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
