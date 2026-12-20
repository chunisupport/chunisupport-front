import type { ScoreHistoryDifficulty } from '../api/songs'
import type { ScoreHistoryEntryDTO, VersionSummaryDTO } from '../types/api'
import { toChunithmDayStartTimestamp } from './chunithmDate'
import { formatJstShortDate } from './jstDateTime'

/** 楽曲・コース共通のスコア履歴の時系列データ。 */
export type ScoreHistoryPoint = Pick<ScoreHistoryEntryDTO, 'score' | 'updated_at'>

/** スコア履歴テーブルに表示するスコア行またはバージョン境界行 */
export type ScoreHistoryTableRow<Entry extends ScoreHistoryPoint> =
  | { type: 'score'; entry: Entry }
  | { type: 'version'; name: string }

/**
 * クエリ文字列の難易度をスコア履歴対象のドメイン値へ変換する。
 *
 * @param value - URLから取得した難易度。
 * @returns 有効な大文字難易度。対象外の場合は null。
 */
export const parseScoreHistoryDifficulty = (
  value: string | string[] | undefined
): ScoreHistoryDifficulty | null => {
  const normalized = Array.isArray(value) ? value[0]?.toUpperCase() : value?.toUpperCase()
  if (normalized === 'EXPERT' || normalized === 'MASTER' || normalized === 'ULTIMA') {
    return normalized
  }
  return null
}

/**
 * スコア履歴の更新日時を年月日の短縮表示へ整形する。
 * バージョン境界の07:00とは別に、表示上の日付は暦日のまま。
 *
 * @param value - ISO 8601形式の更新日時。
 * @returns JSTのyy/MM/dd形式の日付。不正値の場合はハイフン。
 */
export const formatScoreHistoryDateTime = (value: string): string =>
  formatJstShortDate(value) ?? '-'

/**
 * スコア履歴グラフの横軸値を年月日の短縮表示へ整形する。
 *
 * @param value - UNIXエポックからの経過ミリ秒。
 * @returns JSTのyy/MM/dd形式の日付。不正値の場合はハイフン。
 */
export const formatScoreHistoryTimestamp = (value: number): string =>
  formatJstShortDate(value) ?? '-'

/**
 * スコア履歴へ、バージョン稼働日のJST 07:00を表す境界行を時系列順に差し込む。
 *
 * @param entries - 新しい順に並んだスコア履歴。
 * @param versions - バージョン名と稼働日の一覧。
 * @returns スコア行とバージョン境界行を含む表示行。
 */
export const buildScoreHistoryTableRows = <Entry extends ScoreHistoryPoint>(
  entries: readonly Entry[],
  versions: readonly VersionSummaryDTO[]
): ScoreHistoryTableRow<Entry>[] => {
  const versionBoundaries = versions
    .map((version) => ({
      name: version.name,
      timestamp: toChunithmDayStartTimestamp(version.released_at),
    }))
    .filter((version) => !Number.isNaN(version.timestamp))
    .sort((left, right) => right.timestamp - left.timestamp)

  const rows: ScoreHistoryTableRow<Entry>[] = []
  const emittedVersionBoundaries = new Set<number>()
  const validTimestamps = entries
    .map((entry) => new Date(entry.updated_at).getTime())
    .filter((timestamp) => !Number.isNaN(timestamp))
  // 現在行を含めて処理した有効な更新日時の件数。validTimestamps 上では次の有効な更新日時の添字になる。
  let validIndex = 0

  for (const entry of entries) {
    rows.push({ type: 'score', entry })

    const entryTimestamp = new Date(entry.updated_at).getTime()
    if (Number.isNaN(entryTimestamp)) continue

    validIndex += 1
    const nextTimestamp = validTimestamps[validIndex]
    if (nextTimestamp === undefined) continue

    versionBoundaries.forEach((version, versionIndex) => {
      if (
        !emittedVersionBoundaries.has(versionIndex) &&
        version.timestamp <= entryTimestamp &&
        version.timestamp > nextTimestamp
      ) {
        rows.push({ type: 'version', name: version.name })
        emittedVersionBoundaries.add(versionIndex)
      }
    })
  }

  const oldestEntryTimestamp = validTimestamps[validTimestamps.length - 1]
  const oldestEntryVersionIndex = versionBoundaries.findIndex(
    (version, versionIndex) =>
      oldestEntryTimestamp !== undefined &&
      !emittedVersionBoundaries.has(versionIndex) &&
      version.timestamp <= oldestEntryTimestamp
  )
  const oldestEntryVersion = versionBoundaries[oldestEntryVersionIndex]
  if (oldestEntryVersion) {
    rows.push({ type: 'version', name: oldestEntryVersion.name })
  }

  return rows
}
