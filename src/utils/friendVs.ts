import { buildSongDetailPath, buildWorldsendSongDetailPath } from '../constants/routes'
import type {
  FriendComparisonDifficulty,
  FriendScoreComparisonItemDTO,
  FriendScoreComparisonResult,
  WorldsendFriendScoreComparisonItemDTO,
} from '../types/api'
import {
  type ChartStatsAttributeFilter,
  type ChartStatsSongAttributes,
  createDefaultChartStatsAttributeFilter,
  isChartStatsAttributeFilterActive,
  matchesChartStatsSongAttributes,
} from './chartStats'
import { getConstDisplay } from './constDisplay'
import { parseNumberInput } from './rangeInput'
import { createSearchTextMatcher, normalizeSearchText } from './searchHelpers'
import { compareSongsByReading } from './songTitleSorting'
import type { SortDirection } from './sortingQuery'

/** 通常譜面またはWORLD'S END譜面の比較行。 */
export type FriendVsItem = FriendScoreComparisonItemDTO | WorldsendFriendScoreComparisonItemDTO

/**
 * 譜面の種類に合わせて比較行の詳細画面パスを返す。
 *
 * @param item - 比較対象の譜面。
 * @param difficulty - 選択中の難易度。
 * @returns 譜面に対応する楽曲詳細パス。
 */
export const getFriendVsSongPath = (
  item: FriendVsItem,
  difficulty: FriendComparisonDifficulty
): string =>
  difficulty === "WORLD'S END"
    ? buildWorldsendSongDetailPath(item.song.id)
    : buildSongDetailPath(item.song.id, difficulty)

/**
 * 通常譜面の定数またはWORLD'S ENDの星数と属性を表示用に整形する。
 *
 * @param item - 表示する比較行。
 * @returns 譜面レベルの文字列、補助マーカーとスタイル。
 */
export const getFriendVsChartDisplay = (item: FriendVsItem) => {
  if ('const' in item.chart) {
    return getConstDisplay(item.chart.const, item.chart.is_const_unknown)
  }
  return {
    valueText: `${item.chart.level_star === null ? '★-' : `★${item.chart.level_star}`}${item.chart.attribute ? ` ${item.chart.attribute}` : ''}`,
    markerText: null,
    className: 'text-text',
  }
}

/** 比較表で使用できる表示条件。 */
export type FriendVsResultFilter = 'ALL' | FriendScoreComparisonResult

/** 入力欄の文字列で保持する範囲条件。空文字の端は制限しない。 */
export type FriendVsRangeInput = { min: string; max: string }

/** フレンドVSの絞り込み条件。 */
export type FriendVsFilter = ChartStatsAttributeFilter & {
  result: FriendVsResultFilter
  /** どちらかが未プレイの譜面を除外するか */
  excludeUnplayed: boolean
  /** 自分のスコアから相手のスコアを引いた値の範囲 */
  scoreDifference: FriendVsRangeInput
  selfScore: FriendVsRangeInput
  friendScore: FriendVsRangeInput
}

/**
 * 未指定の絞り込み条件を生成する。
 *
 * @returns 独立した初期条件。
 */
export const createDefaultFriendVsFilter = (): FriendVsFilter => ({
  ...createDefaultChartStatsAttributeFilter(),
  result: 'ALL',
  excludeUnplayed: false,
  scoreDifference: { min: '', max: '' },
  selfScore: { min: '', max: '' },
  friendScore: { min: '', max: '' },
})

/**
 * 範囲の少なくとも片側に数値が指定されているか判定する。
 *
 * @param range - 判定する範囲条件。
 * @returns 有効な数値がある場合はtrue。「-」だけの入力は未指定とみなす。
 */
const isRangeSpecified = (range: FriendVsRangeInput): boolean =>
  parseNumberInput(range.min) !== undefined || parseNumberInput(range.max) !== undefined

/**
 * 絞り込み条件が指定されているか判定する。
 *
 * @param filter - 判定する条件。
 * @returns いずれかが指定されている場合はtrue。
 */
export const isFriendVsFilterActive = (filter: FriendVsFilter): boolean =>
  filter.result !== 'ALL' ||
  filter.excludeUnplayed ||
  isRangeSpecified(filter.scoreDifference) ||
  isRangeSpecified(filter.selfScore) ||
  isRangeSpecified(filter.friendScore) ||
  isChartStatsAttributeFilterActive(filter)

/** 比較表で並び替えられる列。 */
export type FriendVsSortKey = 'title' | 'const' | 'selfScore' | 'friendScore' | 'difference'

/**
 * 双方が挑戦した譜面だけの勝敗を集計する。
 *
 * @param items - APIから受け取った比較行。
 * @returns 対戦譜面数と双方の勝ち数、同点数。
 */
export const summarizeFriendVsMatches = (items: readonly FriendVsItem[]) => {
  const matches = items.filter((item) => item.self.is_played && item.friend.is_played)
  return {
    total: matches.length,
    selfWins: matches.filter((item) => item.result === 'SELF_WIN').length,
    draws: matches.filter((item) => item.result === 'DRAW').length,
    friendWins: matches.filter((item) => item.result === 'FRIEND_WIN').length,
  }
}

/**
 * 範囲条件から値の判定関数を作る。
 *
 * @param range - 範囲条件。空欄の端は制限しない。
 * @returns 値が範囲内ならtrueを返す関数。
 */
const createRangeMatcher = (range: FriendVsRangeInput): ((value: number) => boolean) => {
  const min = parseNumberInput(range.min) ?? Number.NEGATIVE_INFINITY
  const max = parseNumberInput(range.max) ?? Number.POSITIVE_INFINITY
  return (value) => value >= min && value <= max
}

/**
 * 曲名検索と絞り込み条件で比較行を絞り込む。
 * 勝敗またはスコア差を指定した場合は双方が挑戦した譜面だけを対象にし、
 * 双方のスコア範囲では未プレイを0点として扱う。
 *
 * @param items - APIから受け取った比較行。
 * @param filter - 絞り込み条件。
 * @param query - 曲名・アーティスト・読みの検索文字列。
 * @param attributesBySongId - 楽曲IDごとの属性。未取得の間は属性条件を保留する。
 * @returns 元の順序を保った、条件に一致する比較行。
 */
export const filterFriendVsItems = (
  items: readonly FriendVsItem[],
  filter: FriendVsFilter,
  query = '',
  attributesBySongId?: ReadonlyMap<string, ChartStatsSongAttributes>
): FriendVsItem[] => {
  const requiresMatch =
    filter.excludeUnplayed || filter.result !== 'ALL' || isRangeSpecified(filter.scoreDifference)
  const matchesDifference = createRangeMatcher(filter.scoreDifference)
  const matchesSelfScore = createRangeMatcher(filter.selfScore)
  const matchesFriendScore = createRangeMatcher(filter.friendScore)
  const matchesQuery = createSearchTextMatcher(query)

  return items.filter(
    (item) =>
      (!requiresMatch || (item.self.is_played && item.friend.is_played)) &&
      (filter.result === 'ALL' || item.result === filter.result) &&
      matchesDifference(item.score_difference) &&
      matchesSelfScore(item.self.score) &&
      matchesFriendScore(item.friend.score) &&
      (!('const' in item.chart) ||
        (item.chart.const >= filter.constRange.min && item.chart.const <= filter.constRange.max)) &&
      matchesChartStatsSongAttributes(item.song.id, attributesBySongId, filter) &&
      (!query || matchesQuery(normalizeSearchText(item.song)))
  )
}

/**
 * APIのマスタ順または選択した列の値で比較行を並べ、楽曲名には読み順を使う。
 *
 * @param items - 表示対象の比較行。
 * @param sortKey - 選択された列。null はAPIの楽曲順。
 * @param direction - 並び替え方向。
 * @returns 並び替え済みの新しい配列。
 */
export const sortFriendVsItems = (
  items: readonly FriendVsItem[],
  sortKey: FriendVsSortKey | null,
  direction: SortDirection | null
): FriendVsItem[] => {
  if (!sortKey || !direction) return [...items]

  const multiplier = direction === 'asc' ? 1 : -1
  return [...items].sort((a, b) => {
    if (sortKey === 'title') return multiplier * compareSongsByReading(a.song, b.song)
    if (sortKey === 'const') {
      const aLevel = 'const' in a.chart ? a.chart.const : (a.chart.level_star ?? -1)
      const bLevel = 'const' in b.chart ? b.chart.const : (b.chart.level_star ?? -1)
      return multiplier * (aLevel - bLevel)
    }
    if (sortKey === 'selfScore') return multiplier * (a.self.score - b.self.score)
    if (sortKey === 'friendScore') return multiplier * (a.friend.score - b.friend.score)
    return multiplier * (a.score_difference - b.score_difference)
  })
}
