import type { SongBatchDatasourceDTO } from '../../types/api'

/**
 * データソースの利用有無を取得先の入力なしで変更できるか判定する。
 *
 * @param datasource - 変更対象のデータソース。
 * @param enabled - 変更後の利用状態。
 * @returns 停止可能で、変更後に必要な取得先がそろっていれば true。
 */
export const canSetDatasourceEnabled = (
  datasource: SongBatchDatasourceDTO,
  enabled: boolean
): boolean => datasource.can_disable && (datasource.location !== null || !enabled)
