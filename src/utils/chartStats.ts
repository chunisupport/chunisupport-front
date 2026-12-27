import type {
  ChartStats,
  ChartStatsClear,
  ChartStatsCombo,
  ChartStatsRank,
  WorldsendChartStats,
} from '../types/chartStats'
import type { NumericRangeFilter } from '../types/record'
import { createFullChartConstRange, isChartConstRangeModified } from './chartLevel'
import { isNullableSelectionMatched } from './filterSelection'
import { normalizeForSearch } from './searchUtils'
import { compareSongsByReading } from './songTitleSorting'
import type { SortDirection } from './sortingQuery'
import { resolveVersionNameByReleaseDate } from './versionConverter'

/** レコード統計で切り替える集計カテゴリ */
export type ChartStatsCategory = 'rank' | 'combo' | 'clear'

/** グラフまたは表へ表示する統計値 */
export type ChartStatsMetricValue = {
  key: string
  label: string
  count: number
}

/** スコアランク分布の表示順とJSONキー */
const RANK_DISTRIBUTION_DEFINITIONS = [
  ['max', 'MAX'],
  ['sssp', 'SSS+'],
  ['sss', 'SSS'],
  ['ssp', 'SS+'],
  ['ss', 'SS'],
  ['sp', 'S+'],
  ['s', 'S'],
  ['aaal', '～AAA'],
] as const satisfies readonly (readonly [keyof ChartStatsRank, string])[]

/** コンボランプ分布の表示順とJSONキー */
const COMBO_DISTRIBUTION_DEFINITIONS = [
  ['ajc', 'AJC'],
  ['aj', 'AJ'],
  ['fc', 'FC'],
  ['none', 'なし'],
] as const satisfies readonly (readonly [keyof ChartStatsCombo, string])[]

/** クリアランプ分布の表示順とJSONキー */
const CLEAR_DISTRIBUTION_DEFINITIONS = [
  ['catastrophy', 'CATASTROPHY'],
  ['absolute', 'ABSOLUTE'],
  ['brave', 'BRAVE'],
  ['hard', 'HARD'],
  ['clear', 'CLEAR'],
  ['failed', 'FAILED'],
] as const satisfies readonly (readonly [keyof ChartStatsClear, string])[]

/** WORLD'S ENDの属性比較に使う日本語照合 */
const CHART_STATS_ATTRIBUTE_COLLATOR = new Intl.Collator('ja')

/**
 * WORLD'S END譜面統計か判定する。
 *
 * @param chart - 判定する譜面統計。
 * @returns WORLD'S END固有フィールドを持つ場合はtrue。
 */
export const isWorldsendChartStats = (chart: ChartStats): chart is WorldsendChartStats =>
  'level_star' in chart

/**
 * 定数またはWORLD'S ENDの星数と属性を比較する。
 * 星数と属性の欠損値はソート方向に関わらず末尾へ回す。
 *
 * @param left - 左側の譜面統計。
 * @param right - 右側の譜面統計。
 * @param direction - 昇順は1、降順は-1。
 * @returns 左が先なら負、右が先なら正、同順なら0。
 */
const compareChartStatsLevel = (left: ChartStats, right: ChartStats, direction: 1 | -1): number => {
  const leftWorldsend = isWorldsendChartStats(left)
  const rightWorldsend = isWorldsendChartStats(right)
  if (!leftWorldsend && !rightWorldsend) {
    return (left.const - right.const) * direction
  }
  if (leftWorldsend && rightWorldsend) {
    const leftStar = left.level_star
    const rightStar = right.level_star
    if (leftStar === null && rightStar === null) {
      // 属性の比較へ進む
    } else if (leftStar === null) {
      return 1
    } else if (rightStar === null) {
      return -1
    } else if (leftStar !== rightStar) {
      return (leftStar - rightStar) * direction
    }
    const leftAttribute = left.attribute ?? ''
    const rightAttribute = right.attribute ?? ''
    if (leftAttribute === '' && rightAttribute === '') return 0
    if (leftAttribute === '') return 1
    if (rightAttribute === '') return -1
    return CHART_STATS_ATTRIBUTE_COLLATOR.compare(leftAttribute, rightAttribute) * direction
  }
  return leftWorldsend ? 1 : -1
}

/**
 * 排他的なJSON件数を積み上げグラフ用の表示順へ変換する。
 *
 * @param chart - 変換する譜面統計。
 * @param category - 表示する集計カテゴリ。
 * @returns 高い達成段階から未達成段階までの排他的件数。
 */
export const buildChartStatsDistribution = (
  chart: ChartStats,
  category: ChartStatsCategory
): ChartStatsMetricValue[] => {
  if (category === 'rank') {
    return RANK_DISTRIBUTION_DEFINITIONS.map(([key, label]) => ({
      key,
      label,
      count: chart.rank[key],
    }))
  }
  if (category === 'combo') {
    return COMBO_DISTRIBUTION_DEFINITIONS.map(([key, label]) => ({
      key,
      label,
      count: chart.combo[key],
    }))
  }
  return CLEAR_DISTRIBUTION_DEFINITIONS.map(([key, label]) => ({
    key,
    label,
    count: chart.clear[key],
  }))
}

/**
 * 排他的なJSON件数から表へ表示する累積達成人数を算出する。
 *
 * @param chart - 変換する譜面統計。
 * @param category - 表示する集計カテゴリ。
 * @returns 各到達条件以上の累積人数。
 */
export const buildChartStatsCumulativeValues = (
  chart: ChartStats,
  category: ChartStatsCategory
): ChartStatsMetricValue[] => {
  if (category === 'rank') {
    const { max, sssp, sss, ssp, ss, sp, s } = chart.rank
    return [
      { key: 'max', label: 'MAX', count: max },
      { key: 'sssp', label: 'SSS+', count: max + sssp },
      { key: 'sss', label: 'SSS', count: max + sssp + sss },
      { key: 'ssp', label: 'SS+', count: max + sssp + sss + ssp },
      { key: 'ss', label: 'SS', count: max + sssp + sss + ssp + ss },
      { key: 'sp', label: 'S+', count: max + sssp + sss + ssp + ss + sp },
      { key: 's', label: 'S', count: max + sssp + sss + ssp + ss + sp + s },
    ]
  }
  if (category === 'combo') {
    const { ajc, aj, fc } = chart.combo
    return [
      { key: 'ajc', label: 'AJC', count: ajc },
      { key: 'aj', label: 'AJ', count: ajc + aj },
      { key: 'fc', label: 'FC', count: ajc + aj + fc },
    ]
  }

  const { catastrophy, absolute, brave, hard, clear } = chart.clear
  return [
    { key: 'catastrophy', label: 'CATASTROPHY', count: catastrophy },
    { key: 'absolute', label: 'ABSOLUTE', count: catastrophy + absolute },
    { key: 'brave', label: 'BRAVE', count: catastrophy + absolute + brave },
    { key: 'hard', label: 'HARD', count: catastrophy + absolute + brave + hard },
    {
      key: 'clear',
      label: 'CLEAR',
      count: catastrophy + absolute + brave + hard + clear,
    },
  ]
}

/**
 * 表へ表示する集計値を累積または排他の指定に応じて取得する。
 * 累積の場合は各到達条件以上の人数、排他の場合は区分ごとの人数を返す。
 *
 * @param chart - 変換する譜面統計。
 * @param category - 表示する集計カテゴリ。
 * @param cumulative - 累積人数で表示する場合はtrue、排他人数で表示する場合はfalse。
 * @returns 表の列順に並んだ統計値。
 */
export const buildChartStatsTableValues = (
  chart: ChartStats,
  category: ChartStatsCategory,
  cumulative: boolean
): ChartStatsMetricValue[] =>
  cumulative
    ? buildChartStatsCumulativeValues(chart, category)
    : buildChartStatsDistribution(chart, category)

/**
 * プレイヤー数を分母として達成率を算出する。
 *
 * @param count - 達成人数。
 * @param playerCount - 集計対象プレイヤー数。
 * @returns 百分率。プレイヤーが0人の場合はnull。
 */
export const calculateChartStatsPercent = (count: number, playerCount: number): number | null =>
  playerCount > 0 ? (count / playerCount) * 100 : null

/**
 * グラフの基準幅となる最大プレイ人数を取得する。
 *
 * @param charts - 幅の基準を求める譜面統計。
 * @returns 最大の `player_count`。空配列の場合は0。
 */
export const getMaxChartStatsPlayerCount = (charts: readonly ChartStats[]): number =>
  charts.reduce((max, chart) => Math.max(max, chart.player_count), 0)

/**
 * 最大プレイ人数に対するグラフバーの表示幅を算出する。
 * 最もプレイ人数が多い譜面を100%として人数比で伸縮させる。
 *
 * @param playerCount - 対象譜面のプレイ人数。
 * @param maxPlayerCount - 表示中の最大プレイ人数。
 * @returns バー幅の百分率。基準が0以下の場合は0。
 */
export const calculateChartStatsBarWidthPercent = (
  playerCount: number,
  maxPlayerCount: number
): number =>
  maxPlayerCount > 0 ? Math.min(100, Math.max(0, (playerCount / maxPlayerCount) * 100)) : 0

/**
 * 曲名が検索文字列に一致する譜面統計だけを取得する。
 *
 * @param charts - 検索対象の譜面統計。
 * @param query - 曲名検索文字列。
 * @returns 元の順序を保った絞り込み結果。
 */
export const filterChartStatsByTitle = (
  charts: readonly ChartStats[],
  query: string
): ChartStats[] => {
  const normalizedQuery = normalizeForSearch(query)
  if (!normalizedQuery) return [...charts]
  return charts.filter((chart) => normalizeForSearch(chart.title).includes(normalizedQuery))
}

/** レコード統計の範囲・バージョン・ジャンル・楽曲名順絞り込み条件。nullは未指定（全件対象）を表す */
export type ChartStatsAttributeFilter = {
  genres: string[] | null
  versions: string[] | null
  /** 楽曲名順フォルダのコード */
  nameFolders: string[] | null
  constFilterMode: 'level' | 'number'
  constRange: NumericRangeFilter
}

/** 譜面統計の絞り込みに使う楽曲属性。バージョンはフルネームで保持する */
export type ChartStatsSongAttributes = {
  genre: string | null
  version: string
  /** 楽曲名順フォルダのコード。不明な場合は null */
  nameFolder: string | null
}

/** 楽曲属性マップ生成に必要な最小の楽曲情報 */
export type ChartStatsSongMeta = {
  id: string
  genre: string | null
  release: string | null
  name_folder_code: string
}

/** バージョン解決に必要な最小のバージョン情報 */
export type ChartStatsVersionMeta = {
  name: string
  released_at: string
}

/**
 * 未指定の属性フィルターを生成する。
 *
 * @returns 独立した初期フィルター。
 */
export const createDefaultChartStatsAttributeFilter = (): ChartStatsAttributeFilter => ({
  genres: null,
  versions: null,
  nameFolders: null,
  constFilterMode: 'level',
  constRange: createFullChartConstRange(),
})

/**
 * レベル・譜面定数・バージョン・ジャンル・楽曲名順の絞り込みが指定されているか判定する。
 *
 * @param filter - 判定する属性フィルター。
 * @returns いずれかが指定されている場合はtrue。
 */
export const isChartStatsAttributeFilterActive = (filter: ChartStatsAttributeFilter): boolean =>
  filter.genres !== null ||
  filter.versions !== null ||
  filter.nameFolders !== null ||
  isChartConstRangeModified(filter.constRange)

/**
 * 楽曲マスタからsong_idをキーとする属性マップを生成する。
 *
 * @param songs - 通常楽曲またはWORLD'S END楽曲の一覧。
 * @param versions - リリース日からバージョン名を解決するためのバージョン一覧。
 * @returns song_idごとのジャンル、バージョン（フルネーム）、楽曲名順フォルダのマップ。
 */
export const buildChartStatsAttributesBySongId = (
  songs: readonly ChartStatsSongMeta[],
  versions: readonly ChartStatsVersionMeta[]
): Map<string, ChartStatsSongAttributes> =>
  new Map(
    songs.map((song) => [
      song.id,
      {
        genre: song.genre,
        version: resolveVersionNameByReleaseDate(song.release, versions),
        nameFolder: song.name_folder_code,
      },
    ])
  )

/**
 * 楽曲がジャンル・バージョン・楽曲名順の条件に一致するか判定する。
 *
 * @param songId - 判定する楽曲の表示ID。
 * @param attributesBySongId - song_idごとの楽曲属性。未取得の場合は判定を保留して一致とみなす。
 * @param filter - ジャンル・バージョン・楽曲名順の条件。
 * @returns すべての条件に一致する場合はtrue。属性マップにない楽曲は不明扱いとする。
 */
export const matchesChartStatsSongAttributes = (
  songId: string,
  attributesBySongId: ReadonlyMap<string, ChartStatsSongAttributes> | undefined,
  filter: Pick<ChartStatsAttributeFilter, 'genres' | 'versions' | 'nameFolders'>
): boolean => {
  if (!attributesBySongId) return true
  const attributes = attributesBySongId.get(songId)
  return (
    isNullableSelectionMatched(attributes?.genre, filter.genres) &&
    isNullableSelectionMatched(attributes?.version ?? '不明', filter.versions) &&
    isNullableSelectionMatched(attributes?.nameFolder, filter.nameFolders)
  )
}

/**
 * 曲名検索に加えてレベル・譜面定数・バージョン・ジャンル・楽曲名順で譜面統計を絞り込む。
 * 属性マップが未取得の場合も範囲条件を適用し、バージョン・ジャンル・楽曲名順条件のみ保留する。
 * 属性マップにない譜面は不明扱いとする。
 *
 * @param charts - 絞り込み対象の譜面統計。
 * @param query - 曲名検索文字列。
 * @param attributesBySongId - song_idごとの楽曲属性。未指定時は属性絞り込みを行わない。
 * @param filter - 範囲・バージョン・ジャンル・楽曲名順の絞り込み条件。未指定時は追加の絞り込みを行わない。
 * @returns 元の順序を保った絞り込み結果。
 */
export const filterChartStats = (
  charts: readonly ChartStats[],
  query: string,
  attributesBySongId?: ReadonlyMap<string, ChartStatsSongAttributes>,
  filter?: ChartStatsAttributeFilter
): ChartStats[] => {
  const titleFiltered = filterChartStatsByTitle(charts, query)
  if (!filter) return titleFiltered
  return titleFiltered.filter((chart) => {
    if (
      !isWorldsendChartStats(chart) &&
      (chart.const < filter.constRange.min || chart.const > filter.constRange.max)
    ) {
      return false
    }
    return matchesChartStatsSongAttributes(chart.song_id, attributesBySongId, filter)
  })
}

/**
 * 譜面統計を指定列で安定ソートする。
 *
 * ソートキーには `title`（曲名）、`level`（定数または星数と属性）、`player_count`（人数）、
 * または集計カテゴリに対応する指標キー（`buildChartStatsTableValues` のキー）を指定する。
 * 同順の譜面は曲名の読み順、元の順序の順で確定する。
 *
 * @param charts - ソート対象の譜面統計。
 * @param sortKey - ソート対象列。未指定なら元の順序を保った複製を返す。
 * @param sortDirection - 昇順または降順。未指定なら元の順序を保った複製を返す。
 * @param category - 指標キーを解決する集計カテゴリ。
 * @param cumulative - 指標値を累積人数で評価する場合はtrue、排他人数で評価する場合はfalse。
 * @param valueMode - 人数または丸める前の割合で評価する。
 * @returns ソート済みの新しい譜面統計配列。
 */
export const sortChartStats = (
  charts: readonly ChartStats[],
  sortKey: string | null,
  sortDirection: SortDirection | null,
  category: ChartStatsCategory,
  cumulative = true,
  valueMode: 'count' | 'percent' = 'count'
): ChartStats[] => {
  if (!sortKey || !sortDirection) return [...charts]
  const direction = sortDirection === 'asc' ? 1 : -1
  const metricValues =
    sortKey === 'title' || sortKey === 'level' || sortKey === 'player_count'
      ? null
      : new Map(
          charts.map(
            (chart) =>
              [
                chart,
                new Map(
                  buildChartStatsTableValues(chart, category, cumulative).map(
                    (metric) =>
                      [
                        metric.key,
                        valueMode === 'percent'
                          ? calculateChartStatsPercent(metric.count, chart.player_count)
                          : metric.count,
                      ] as const
                  )
                ),
              ] as const
          )
        )

  return charts
    .map((chart, index) => ({ chart, index }))
    .sort((left, right) => {
      let comparison = 0
      if (sortKey === 'title') {
        comparison = compareSongsByReading(left.chart, right.chart) * direction
      } else if (sortKey === 'level') {
        comparison = compareChartStatsLevel(left.chart, right.chart, direction)
      } else if (sortKey === 'player_count') {
        comparison = (left.chart.player_count - right.chart.player_count) * direction
      } else {
        const leftValue = metricValues?.get(left.chart)?.get(sortKey) ?? null
        const rightValue = metricValues?.get(right.chart)?.get(sortKey) ?? null
        if (leftValue === null && rightValue !== null) return 1
        if (rightValue === null && leftValue !== null) return -1
        comparison = ((leftValue ?? 0) - (rightValue ?? 0)) * direction
      }
      if (comparison !== 0) return comparison
      if (sortKey !== 'title') {
        const titleComparison = compareSongsByReading(left.chart, right.chart)
        if (titleComparison !== 0) return titleComparison
      }
      return left.index - right.index
    })
    .map(({ chart }) => chart)
}
