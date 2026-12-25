import type { PlayerRecordDTO } from '../../../../types/api'
import { OVER_POWER_UNKNOWN_LABEL } from '../../../../usecases/overpower/constants'
import type { OverPowerChartEntry } from '../../../../usecases/overpower/types'
import { getScoreRank, MAX_SCORE } from '../../../../utils/scoreRank'
import { OVER_POWER_COMBO_BANDS, OVER_POWER_SCORE_BANDS } from '../constants'
import type {
  OverPowerComboBand,
  OverPowerGraphRow,
  OverPowerScoreBand,
  OverPowerSummaryTab,
} from '../types'

/** グラフの集計軸。全体カードは `all` を使う */
export type OverPowerGraphAxis = 'all' | OverPowerSummaryTab

/** 集計軸ごとに、譜面エントリが属するサマリー行のIDを返す */
const graphGroupKeyByAxis: Record<OverPowerGraphAxis, (entry: OverPowerChartEntry) => string> = {
  all: () => 'all',
  genres: (entry) => entry.song.genre || OVER_POWER_UNKNOWN_LABEL,
  levels: (entry) => entry.level,
  versions: (entry) => entry.versionName || OVER_POWER_UNKNOWN_LABEL,
}

/**
 * 未プレイを含む譜面エントリを指定した集計軸だけで分類し、欠損した分類は不明行へ含める。
 *
 * @param entries - フィルター適用済みの譜面エントリ。
 * @param axis - 表示する集計軸。
 * @returns サマリー行IDごとのレコード分類Map。未プレイ譜面はnullで保持する。
 */
export const groupChartRecordsByAxis = (
  entries: OverPowerChartEntry[],
  axis: OverPowerGraphAxis
): Map<string, (PlayerRecordDTO | null)[]> => {
  const getKey = graphGroupKeyByAxis[axis]
  const groups = new Map<string, (PlayerRecordDTO | null)[]>()
  for (const entry of entries) {
    const key = getKey(entry)
    const group = groups.get(key)
    if (group) group.push(entry.record)
    else groups.set(key, [entry.record])
  }
  return groups
}

/**
 * スコアからグラフ表示用のランク帯を取得する。
 *
 * @param record - 判定対象のプレイヤーレコード。
 * @returns グラフで利用するスコア帯。
 */
const getScoreBand = (record: PlayerRecordDTO | null): OverPowerScoreBand => {
  if (!record) return 'OTHER'
  if (!record.is_played) return 'OTHER'
  if (record.score >= MAX_SCORE) return 'MAX'

  const rank = getScoreRank(record.score)
  if (
    rank === 'SSS+' ||
    rank === 'SSS' ||
    rank === 'SS+' ||
    rank === 'SS' ||
    rank === 'S+' ||
    rank === 'S'
  ) {
    return rank
  }

  return 'OTHER'
}

/**
 * コンボランプからグラフ表示用のランプ帯を取得する。
 *
 * @param record - 判定対象のプレイヤーレコード。
 * @returns グラフで利用するコンボ帯。
 */
const getComboBand = (record: PlayerRecordDTO | null): OverPowerComboBand => {
  if (!record) return 'OTHER'
  if (record.combo_lamp === 'ALL JUSTICE') return 'ALL JUSTICE'
  if (record.combo_lamp === 'FULL COMBO') return 'FULL COMBO'
  return 'OTHER'
}

/**
 * グラフ表示に必要なランク・コンボ分布をサマリー行へ付与する。
 *
 * @param rows - グラフ表示対象のサマリー行。
 * @param recordsByLabel - サマリー行IDまたはラベルに紐づくレコード分類Map。
 * @returns ランク・コンボ分布を付与したグラフ行。
 */
export const buildGraphRows = (
  rows: OverPowerGraphRow['summary'][],
  recordsByLabel: Map<string, (PlayerRecordDTO | null)[]>
): OverPowerGraphRow[] =>
  rows.map((summary) => {
    const records = recordsByLabel.get(summary.id) ?? recordsByLabel.get(summary.label) ?? []
    return {
      summary,
      scoreBands: OVER_POWER_SCORE_BANDS.map((label) => ({
        label,
        count: records.filter((record) => getScoreBand(record) === label).length,
      })),
      comboBands: OVER_POWER_COMBO_BANDS.map((label) => ({
        label,
        count: records.filter((record) => getComboBand(record) === label).length,
      })),
    }
  })
