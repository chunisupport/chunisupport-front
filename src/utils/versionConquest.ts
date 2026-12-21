import type { PlayerDataDifficulty, PlayerRecordDTO } from '../types/api'
import type { FilterState } from '../types/recordFilter'
import { FULL_CHAIN_UNACHIEVED_FILTERS } from './goalLamp'
import { hasPlayerStatsAchievement } from './playerStatsDashboard'
import { resolveUnachievedFilter } from './unachievedRecordFilter'

/** バージョン制覇の対象難易度（ULTIMA・WORLD'S END は対象外） */
export const VERSION_CONQUEST_DIFFICULTIES = [
  'BASIC',
  'ADVANCED',
  'EXPERT',
  'MASTER',
] as const satisfies readonly PlayerDataDifficulty[]

/** バージョン制覇の対象難易度 */
export type VersionConquestDifficulty = (typeof VERSION_CONQUEST_DIFFICULTIES)[number]

/** バージョン制覇称号（表示順）。SPIRIT は S、TRIBUTE は SSS、LEGEND は AJ、FOREVER は FULL CHAIN GOLD 以上 */
export const VERSION_CONQUEST_TITLES = ['spirit', 'tribute', 'legend', 'forever'] as const

/** バージョン制覇称号 */
export type VersionConquestTitle = (typeof VERSION_CONQUEST_TITLES)[number]

/**
 * 譜面が称号の取得条件を満たしているか判定する。
 *
 * @param record - 通常譜面レコード。
 * @param title - 判定する称号。
 * @returns SPIRIT は S 以上、TRIBUTE は SSS 以上、LEGEND は ALL JUSTICE、FOREVER は FULL CHAIN GOLD 以上（GOLD・PLATINUM・RAINBOW）の場合に true。
 */
export const isVersionConquestTitleAchieved = (
  record: PlayerRecordDTO,
  title: VersionConquestTitle
): boolean => {
  switch (title) {
    case 'spirit':
      return hasPlayerStatsAchievement(record, 's')
    case 'tribute':
      return hasPlayerStatsAchievement(record, 'sss')
    case 'legend':
      return hasPlayerStatsAchievement(record, 'aj')
    case 'forever':
      return record.is_played && record.full_chain !== null
  }
}

/**
 * 称号の取得条件を満たしていない譜面を絞り込む部分フィルターを作る。
 * isVersionConquestTitleAchieved の否定と同じ譜面（未プレイを含む）に一致させる。
 *
 * @param title - 絞り込む称号。
 * @returns スコア上限、コンボランプまたはチェインランプを指定した部分フィルター。
 */
const resolveVersionConquestUnachievedFilter = (
  title: VersionConquestTitle
): Partial<FilterState> => {
  switch (title) {
    case 'spirit':
      return resolveUnachievedFilter('s')
    case 'tribute':
      return resolveUnachievedFilter('sss')
    case 'legend':
      return resolveUnachievedFilter('aj')
    case 'forever':
      return { chain_lamp: [...FULL_CHAIN_UNACHIEVED_FILTERS.GOLD] }
  }
}

/**
 * バージョン内で称号の取得条件を満たしていない BASIC〜MASTER の譜面を表示する通常レコード用フィルターを作る。
 *
 * @param defaultFilter - マスタデータを反映した通常レコードの既定フィルター。
 * @param version - 絞り込む追加バージョン名。
 * @param title - 未達成を判定する称号。
 * @returns バージョン・難易度・未達成条件を反映した通常レコードフィルター。
 */
export const buildVersionConquestRecordFilter = (
  defaultFilter: FilterState,
  version: string,
  title: VersionConquestTitle
): FilterState => ({
  ...defaultFilter,
  difficulties: [...VERSION_CONQUEST_DIFFICULTIES],
  versions: [version],
  ...resolveVersionConquestUnachievedFilter(title),
})

/** 達成件数と総数 */
export type VersionConquestCount = {
  count: number
  total: number
}

/** バージョン1件分の制覇状況 */
export type VersionConquestProgress = VersionConquestCount & {
  /** 集計に使うバージョン名 */
  version: string
  /** 難易度ごとの達成件数と総数 */
  byDifficulty: Record<VersionConquestDifficulty, VersionConquestCount>
}

/** 対象難易度か判定するための Set */
const VERSION_CONQUEST_DIFFICULTY_SET: ReadonlySet<string> = new Set(VERSION_CONQUEST_DIFFICULTIES)

/**
 * 対象難易度のレコードか判定する。
 *
 * @param difficulty - 大文字に正規化したレコードの難易度。
 * @returns BASIC〜MASTER の場合は true。
 */
const isVersionConquestDifficulty = (
  difficulty: PlayerDataDifficulty
): difficulty is VersionConquestDifficulty => VERSION_CONQUEST_DIFFICULTY_SET.has(difficulty)

/**
 * 難易度ごとの件数を0で初期化する。
 *
 * @returns 対象難易度すべての件数が0の集計。
 */
const createEmptyDifficultyCounts = (): Record<VersionConquestDifficulty, VersionConquestCount> =>
  Object.fromEntries(
    VERSION_CONQUEST_DIFFICULTIES.map((difficulty) => [difficulty, { count: 0, total: 0 }])
  ) as Record<VersionConquestDifficulty, VersionConquestCount>

/**
 * 追加バージョンごとに BASIC〜MASTER の全譜面が称号の取得条件を満たしているかを集計する。
 *
 * @param records - 未プレイを含む通常譜面レコード。
 * @param versionBySongId - 曲IDごとの追加バージョン名。
 * @param title - 集計する称号。
 * @param versions - 稼働順に並べた公開済みバージョン名。ここに含まれないバージョンの譜面は集計しない。
 * @returns 稼働順のバージョンごとの制覇状況。対象譜面がないバージョンは含めない。
 */
export const buildVersionConquestProgress = (
  records: readonly PlayerRecordDTO[],
  versionBySongId: ReadonlyMap<string, { version?: string }>,
  title: VersionConquestTitle,
  versions: readonly string[]
): VersionConquestProgress[] => {
  const progressByVersion = new Map<string, VersionConquestProgress>(
    versions.map((version) => [
      version,
      {
        version,
        count: 0,
        total: 0,
        byDifficulty: createEmptyDifficultyCounts(),
      },
    ])
  )

  for (const record of records) {
    const difficulty = record.difficulty.toUpperCase() as PlayerDataDifficulty
    if (!isVersionConquestDifficulty(difficulty)) continue
    const version = versionBySongId.get(record.id)?.version
    const progress = version === undefined ? undefined : progressByVersion.get(version)
    if (!progress) continue

    progress.total += 1
    progress.byDifficulty[difficulty].total += 1
    if (!isVersionConquestTitleAchieved(record, title)) continue
    progress.count += 1
    progress.byDifficulty[difficulty].count += 1
  }

  return [...progressByVersion.values()].filter((progress) => progress.total > 0)
}

/**
 * バージョンを制覇済みか判定する。
 *
 * @param progress - バージョン1件分の制覇状況。
 * @returns 対象譜面すべてが称号の取得条件を満たしている場合は true。
 */
export const isVersionConquered = (progress: VersionConquestCount): boolean =>
  progress.count === progress.total

/**
 * 制覇済みのバージョン数を数える。
 *
 * @param progresses - バージョンごとの制覇状況。
 * @returns 制覇済みのバージョン数を count、全バージョン数を total とした集計。
 */
export const countConqueredVersions = (
  progresses: readonly VersionConquestProgress[]
): VersionConquestCount => ({
  count: progresses.filter(isVersionConquered).length,
  total: progresses.length,
})

/**
 * 制覇済みのバージョン名を集める。
 *
 * @param progresses - バージョンごとの制覇状況。
 * @returns 制覇済みのバージョン名の集合。
 */
export const collectConqueredVersions = (
  progresses: readonly VersionConquestProgress[]
): ReadonlySet<string> =>
  new Set(progresses.filter(isVersionConquered).map((progress) => progress.version))

/** バージョン制覇の保存対象となる表示設定 */
export type VersionConquestViewSettings = {
  /** 進捗と未達成譜面を表示する称号 */
  title: VersionConquestTitle
  /** 選択中の称号で制覇済みのバージョンを一覧から隠すか */
  hideConquered: boolean
}

/**
 * 保存済みの値をバージョン制覇の表示設定として正規化する。
 *
 * @param value - localStorage などから読み込んだ未検証の値。
 * @param fallback - 未設定・不正値のときに使う既定の表示設定。
 * @returns 項目ごとに不正値を既定値へ戻した表示設定。
 */
export const normalizeVersionConquestViewSettings = (
  value: unknown,
  fallback: VersionConquestViewSettings
): VersionConquestViewSettings => {
  const source: Partial<Record<keyof VersionConquestViewSettings, unknown>> =
    typeof value === 'object' && value !== null ? value : {}
  return {
    title: VERSION_CONQUEST_TITLES.find((title) => title === source.title) ?? fallback.title,
    hideConquered:
      typeof source.hideConquered === 'boolean' ? source.hideConquered : fallback.hideConquered,
  }
}
