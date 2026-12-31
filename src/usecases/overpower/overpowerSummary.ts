import type {
  MasterItemDTO,
  NameFolderDTO,
  PlayerRecordDTO,
  SongDTO,
  VersionSummaryDTO,
} from '../../types/api'
import { type ChartLevelLabel, getChartLevelSortKey, isLowChartLevel } from '../../utils/chartLevel'
import { compareMasterItemNames, createMasterItemOrderMap } from '../../utils/masterData'
import { roundOverPowerTotal } from '../../utils/overPowerFormat'
import { getShortVersionName } from '../../utils/versionConverter'
import {
  buildOverPowerChartEntries,
  selectOverPowerChartEntries,
  selectOverPowerSongEntries,
} from './aggregation'
import { OVER_POWER_UNKNOWN_LABEL } from './constants'
import type {
  OverPowerAggregationTarget,
  OverPowerChartEntry,
  OverPowerLevelSummaryRow,
  OverPowerLockedSong,
  OverPowerSongEntry,
  OverPowerSummary,
  OverPowerSummaryRow,
} from './types'

type OverPowerSummaryEntry = OverPowerChartEntry | OverPowerSongEntry
type OverPowerSummaryEntries = OverPowerChartEntry[] | OverPowerSongEntry[]

/**
 * 楽曲・ジャンルなどの集計軸に必要な共通の値を取得する。
 * @param entry - 譜面単位または楽曲単位のエントリ。
 * @returns 集計に使用するデータと単位に応じた最大OP。
 */
const getSummaryValues = (entry: OverPowerSummaryEntry) =>
  'currentChart' in entry
    ? { chart: entry.currentChart, max: entry.maxSongOverPower }
    : { chart: entry, max: entry.maxChartOverPower }

type MutableSummary = {
  current: number
  max: number
  count: number
}

const emptyMutableSummary = (): MutableSummary => ({
  current: 0,
  max: 0,
  count: 0,
})

const calcPercent = (current: number, max: number): number => (max > 0 ? (current / max) * 100 : 0)

/**
 * 集計途中の合計から、小数の加算誤差を丸めた集計行を作る。達成率は丸めた合計から算出する。
 *
 * @param id - 集計行のID。
 * @param label - 集計行の表示名。
 * @param summary - 現在OPと理論値の合計、および対象数。
 * @returns 丸めた現在OPと理論値、達成率、対象数を持つ集計行。
 */
const toSummaryRow = (id: string, label: string, summary: MutableSummary): OverPowerSummaryRow => {
  const current = roundOverPowerTotal(summary.current)
  const max = roundOverPowerTotal(summary.max)
  return { id, label, current, max, percent: calcPercent(current, max), count: summary.count }
}

const addToGroup = (
  groups: Map<string, MutableSummary>,
  key: string,
  current: number,
  max: number
) => {
  const summary = groups.get(key) ?? emptyMutableSummary()
  summary.current += current
  summary.max += max
  summary.count += 1
  groups.set(key, summary)
}

const buildAllSummary = (entries: OverPowerSummaryEntries): OverPowerSummaryRow => {
  const summary = entries.reduce((acc, entry) => {
    const { chart, max } = getSummaryValues(entry)
    return {
      current: acc.current + (chart.record?.overpower ?? 0),
      max: acc.max + max,
      count: acc.count + 1,
    }
  }, emptyMutableSummary())

  return toSummaryRow('all', 'ALL', summary)
}

const buildGenreSummaries = (
  entries: OverPowerSummaryEntries,
  genres?: MasterItemDTO[]
): OverPowerSummaryRow[] => {
  const groups = new Map<string, MutableSummary>()
  const genreOrderMap = createMasterItemOrderMap(genres)
  for (const entry of entries) {
    const { chart, max } = getSummaryValues(entry)
    addToGroup(
      groups,
      chart.song.genre || OVER_POWER_UNKNOWN_LABEL,
      chart.record?.overpower ?? 0,
      max
    )
  }

  return [...groups.entries()]
    .map(([label, summary]) => toSummaryRow(label, label, summary))
    .filter((row) => row.max > 0)
    .sort((a, b) => compareMasterItemNames(a.label, b.label, genreOrderMap))
}

/**
 * 指定された譜面をレベルごとに集計する。
 *
 * @param entries - 集計対象の譜面エントリ。
 * @returns レベル順のOP、理論値、OP%、譜面数。
 */
export const buildLevelSummaries = (entries: OverPowerChartEntry[]): OverPowerLevelSummaryRow[] => {
  const groups = new Map<ChartLevelLabel, MutableSummary>()
  for (const entry of entries) {
    addToGroup(groups, entry.level, entry.record?.overpower ?? 0, entry.maxChartOverPower)
  }

  return [...groups.entries()]
    .map(([level, summary]) => ({
      ...toSummaryRow(level, level, summary),
      level,
      isLowLevel: isLowChartLevel(level),
    }))
    .filter((row) => row.max > 0)
    .sort((a, b) => getChartLevelSortKey(a.level) - getChartLevelSortKey(b.level))
}

const buildVersionSummaries = (
  entries: OverPowerSummaryEntries,
  versions: VersionSummaryDTO[]
): OverPowerSummaryRow[] => {
  const groups = new Map<string, MutableSummary>()
  const versionOrder = new Map(
    [...versions]
      .sort((a, b) => a.released_at.localeCompare(b.released_at, 'ja'))
      .map((version, index) => [getShortVersionName(version.name), index])
  )
  for (const entry of entries) {
    const { chart, max } = getSummaryValues(entry)
    addToGroup(
      groups,
      chart.versionName || OVER_POWER_UNKNOWN_LABEL,
      chart.record?.overpower ?? 0,
      max
    )
  }

  return [...groups.entries()]
    .map(([label, summary]) => toSummaryRow(label, label, summary))
    .filter((row) => row.max > 0)
    .sort((a, b) => {
      const leftOrder = versionOrder.get(a.label) ?? Number.MAX_SAFE_INTEGER
      const rightOrder = versionOrder.get(b.label) ?? Number.MAX_SAFE_INTEGER
      if (leftOrder !== rightOrder) return leftOrder - rightOrder
      return a.label.localeCompare(b.label, 'ja')
    })
}

/**
 * 譜面エントリを楽曲名順フォルダごとに集計する。
 *
 * @param entries - 集計対象の譜面エントリ。
 * @param nameFolders - 表示名と表示順に使う楽曲名順フォルダマスタ。
 * @returns フォルダコードをID、フォルダ名をラベルにした集計行（マスタの表示順）。
 * マスタにないコードはコードをラベルにして末尾へ並べる。
 */
export const buildNameFolderSummaries = (
  entries: OverPowerSummaryEntries,
  nameFolders: readonly NameFolderDTO[]
): OverPowerSummaryRow[] => {
  const groups = new Map<string, MutableSummary>()
  for (const entry of entries) {
    const { chart, max } = getSummaryValues(entry)
    addToGroup(groups, chart.song.name_folder_code, chart.record?.overpower ?? 0, max)
  }
  const folderByCode = new Map(nameFolders.map((folder) => [folder.code, folder]))

  return [...groups.entries()]
    .map(([code, summary]) => toSummaryRow(code, folderByCode.get(code)?.name ?? code, summary))
    .filter((row) => row.max > 0)
    .sort(
      (a, b) =>
        (folderByCode.get(a.id)?.sort_order ?? Number.MAX_SAFE_INTEGER) -
        (folderByCode.get(b.id)?.sort_order ?? Number.MAX_SAFE_INTEGER)
    )
}

/**
 * 指定した対象と未解禁設定を反映したOVER POWERサマリーを構築する。
 *
 * @param songs - 楽曲マスタ一覧。
 * @param records - ユーザーの全譜面レコード。
 * @param versions - バージョン一覧。
 * @param lockedSongs - 集計から除外する未解禁曲・譜面。
 * @param genres - ジャンルの表示順に使うマスタ。
 * @param target - 集計対象。
 * @returns 全体・ジャンル・レベル・バージョン別の集計結果。
 */
export const buildOverPowerSummary = (
  songs: SongDTO[],
  records: PlayerRecordDTO[],
  versions: VersionSummaryDTO[],
  lockedSongs: OverPowerLockedSong[] = [],
  genres?: MasterItemDTO[],
  target: OverPowerAggregationTarget = 'OP_TARGET'
): OverPowerSummary => {
  const allChartEntries = buildOverPowerChartEntries(songs, records, versions, lockedSongs)
  if (target === 'OP_TARGET') {
    const songEntries = selectOverPowerSongEntries(allChartEntries)
    return buildOverPowerSummaryFromSongEntries(
      songEntries,
      songEntries.map((entry) => entry.currentChart),
      versions,
      genres
    )
  }
  return buildOverPowerSummaryFromChartEntries(
    selectOverPowerChartEntries(allChartEntries, target),
    versions,
    genres
  )
}

/**
 * 集計対象を選択済みの譜面エントリからOVER POWERサマリーを構築する。
 * 画面側で作成済みのエントリを使い回し、全譜面エントリの再生成を避ける。
 *
 * @param chartEntries - 集計対象を選択済みの譜面エントリ。
 * @param versions - バージョン一覧。
 * @param genres - ジャンルの表示順に使うマスタ。
 * @returns 全体・ジャンル・レベル・バージョン別の集計結果。
 */
export const buildOverPowerSummaryFromChartEntries = (
  chartEntries: OverPowerChartEntry[],
  versions: VersionSummaryDTO[],
  genres?: MasterItemDTO[]
): OverPowerSummary => ({
  all: buildAllSummary(chartEntries),
  genres: buildGenreSummaries(chartEntries, genres),
  levels: buildLevelSummaries(chartEntries),
  versions: buildVersionSummaries(chartEntries, versions),
})

/**
 * 楽曲単位の集計と、明示的に指定した譜面単位のレベル別集計を構築する。
 *
 * @param songEntries - 楽曲単位のOP集計エントリ。
 * @param levelEntries - レベル別集計の対象譜面。
 * @param versions - バージョン一覧。
 * @param genres - ジャンルの表示順に使うマスタ。
 * @returns 全体・ジャンル・レベル・バージョン別の集計結果。
 */
export const buildOverPowerSummaryFromSongEntries = (
  songEntries: OverPowerSongEntry[],
  levelEntries: OverPowerChartEntry[],
  versions: VersionSummaryDTO[],
  genres?: MasterItemDTO[]
): OverPowerSummary => ({
  all: buildAllSummary(songEntries),
  genres: buildGenreSummaries(songEntries, genres),
  levels: buildLevelSummaries(levelEntries),
  versions: buildVersionSummaries(songEntries, versions),
})
