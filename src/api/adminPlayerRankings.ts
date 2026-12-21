import { API_BASE_URL } from '../config'
import type { PlayerRankMetric } from '../constants/routes'
import type { AdminPlayerRankingResponseDTO } from '../types/api'
import { fetchWithAuth } from './fetchWithAuth'

/** 指標ごとの管理者向けプレイヤー順位ランキングAPIのパス */
const ADMIN_PLAYER_RANKING_API_PATHS = {
  rating: '/internal/admin/rating-rankings',
  overpower: '/internal/admin/overpower-rankings',
} as const satisfies Record<PlayerRankMetric, string>

/**
 * 管理者向けに計算レートまたは計算OVER POWERの上位ランキングを取得する。
 *
 * @param metric - 取得する指標。
 * @param signal - キャンセルシグナル。
 * @returns 指標の上位ランキング。
 */
export const fetchAdminPlayerRanking = async (
  metric: PlayerRankMetric,
  signal?: AbortSignal
): Promise<AdminPlayerRankingResponseDTO> => {
  const response = await fetchWithAuth(`${API_BASE_URL}${ADMIN_PLAYER_RANKING_API_PATHS[metric]}`, {
    signal,
  })

  return response.json()
}
