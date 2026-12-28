import { readLocalStorage, writeLocalStorage } from '../../../utils/localStorage'
import {
  normalizePlayerMetricHistoryRangeLimits,
  PLAYER_METRIC_HISTORY_AUTO_LIMITS,
  type PlayerMetricHistoryMetric,
  type PlayerMetricHistoryRangeLimits,
} from '../../../utils/playerMetricHistory'
import { PLAYER_METRIC_HISTORY_AXIS_LIMITS_STORAGE_KEY_PREFIX } from './constants'

/**
 * 縦軸の固定値を保存するキーを生成する。
 *
 * @param username - 履歴を表示しているユーザー名。
 * @param metric - グラフの指標。
 * @returns ユーザーと指標ごとのlocalStorageキー。
 */
const buildStorageKey = (username: string, metric: PlayerMetricHistoryMetric): string =>
  `${PLAYER_METRIC_HISTORY_AXIS_LIMITS_STORAGE_KEY_PREFIX}:${username}:${metric}`

/**
 * 縦軸の固定値を localStorage から読み取る。
 *
 * @param username - 履歴を表示しているユーザー名。
 * @param metric - グラフの指標。
 * @returns 保存済みの固定値。未設定・不正値・読み取り失敗時は両端とも自動。
 */
export const readPlayerMetricHistoryAxisLimits = (
  username: string,
  metric: PlayerMetricHistoryMetric
): PlayerMetricHistoryRangeLimits => {
  try {
    return normalizePlayerMetricHistoryRangeLimits(
      JSON.parse(readLocalStorage(buildStorageKey(username, metric)) ?? 'null')
    )
  } catch {
    return PLAYER_METRIC_HISTORY_AUTO_LIMITS
  }
}

/**
 * 縦軸の固定値を localStorage へ保存する。
 *
 * @param username - 履歴を表示しているユーザー名。
 * @param metric - グラフの指標。
 * @param limits - 保存する固定値。
 * @returns なし。
 */
export const savePlayerMetricHistoryAxisLimits = (
  username: string,
  metric: PlayerMetricHistoryMetric,
  limits: PlayerMetricHistoryRangeLimits
): void => writeLocalStorage(buildStorageKey(username, metric), JSON.stringify(limits))
