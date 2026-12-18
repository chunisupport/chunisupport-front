import { PLAYER_DATA_DIFFICULTY_ORDER } from '../constants/difficulty'
import type { PlayerDataDifficulty, PlayerRecordDTO } from '../types/api'
import { hasPlayerStatsAchievement, type PlayerStatsAchievement } from './playerStatsDashboard'

/** バージョン制覇の対象難易度（ULTIMA・WORLD'S END は対象外） */
export const VERSION_CONQUEST_DIFFICULTIES = [
  'BASIC',
  'ADVANCED',
  'EXPERT',
  'MASTER',
] as const satisfies readonly PlayerDataDifficulty[]

/** バージョン制覇の対象難易度 */
export type VersionConquestDifficulty = (typeof VERSION_CONQUEST_DIFFICULTIES)[number]

/** 達成件数と総数 */
export type VersionConquestCount = {
  count: number
  total: number
}

/** 未達成の譜面が残る楽曲1曲分 */
export type VersionConquestRemainingSong = {
  /** 楽曲表示ID */
  id: string
  title: string
  /** 埋め条件を満たしていない譜面（難易度順） */
  charts: PlayerRecordDTO[]
}

/** バージョン1件分の制覇状況 */
export type VersionConquestProgress = VersionConquestCount & {
  /** 集計に使うバージョン名 */
  version: string
  /** 難易度ごとの達成件数と総数 */
  byDifficulty: Record<VersionConquestDifficulty, VersionConquestCount>
  /** 未達成の譜面が残る楽曲（レコードの並び順） */
  remainingSongs: VersionConquestRemainingSong[]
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
 * 追加バージョンごとに BASIC〜MASTER の全譜面が埋め条件を満たしているかを集計する。
 *
 * @param records - 未プレイを含む通常譜面レコード。
 * @param versionBySongId - 曲IDごとの追加バージョン名。
 * @param achievement - 埋め終わりとみなす到達条件。
 * @param versions - 稼働順に並べた公開済みバージョン名。ここに含まれないバージョンの譜面は集計しない。
 * @returns 稼働順のバージョンごとの制覇状況。対象譜面がないバージョンは含めない。
 */
export const buildVersionConquestProgress = (
  records: readonly PlayerRecordDTO[],
  versionBySongId: ReadonlyMap<string, { version?: string }>,
  achievement: PlayerStatsAchievement,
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
        remainingSongs: [],
      },
    ])
  )
  const remainingSongById = new Map<string, VersionConquestRemainingSong>()

  for (const record of records) {
    const difficulty = record.difficulty.toUpperCase() as PlayerDataDifficulty
    if (!isVersionConquestDifficulty(difficulty)) continue
    const version = versionBySongId.get(record.id)?.version
    const progress = version === undefined ? undefined : progressByVersion.get(version)
    if (!progress) continue

    const achieved = hasPlayerStatsAchievement(record, achievement)
    progress.total += 1
    progress.byDifficulty[difficulty].total += 1
    if (achieved) {
      progress.count += 1
      progress.byDifficulty[difficulty].count += 1
      continue
    }

    const remainingSong = remainingSongById.get(record.id)
    if (remainingSong) {
      remainingSong.charts.push(record)
      continue
    }
    const nextSong = { id: record.id, title: record.title, charts: [record] }
    remainingSongById.set(record.id, nextSong)
    progress.remainingSongs.push(nextSong)
  }

  for (const song of remainingSongById.values()) {
    song.charts.sort(
      (left, right) =>
        PLAYER_DATA_DIFFICULTY_ORDER[left.difficulty.toUpperCase() as PlayerDataDifficulty] -
        PLAYER_DATA_DIFFICULTY_ORDER[right.difficulty.toUpperCase() as PlayerDataDifficulty]
    )
  }

  return [...progressByVersion.values()].filter((progress) => progress.total > 0)
}

/**
 * バージョンを制覇済みか判定する。
 *
 * @param progress - バージョン1件分の制覇状況。
 * @returns 対象譜面すべてが埋め条件を満たしている場合は true。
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

/** バージョン制覇の保存対象となる表示設定 */
export type VersionConquestViewSettings = {
  /** 埋め条件 */
  achievement: PlayerStatsAchievement
  /** 制覇済みのバージョンを一覧から隠すか */
  hideConquered: boolean
}

/**
 * 保存済みの値をバージョン制覇の表示設定として正規化する。
 *
 * @param value - localStorage などから読み込んだ未検証の値。
 * @param achievements - 選択できる埋め条件。
 * @param fallback - 未設定・不正値のときに使う既定の表示設定。
 * @returns 項目ごとに不正値を既定値へ戻した表示設定。
 */
export const normalizeVersionConquestViewSettings = (
  value: unknown,
  achievements: readonly PlayerStatsAchievement[],
  fallback: VersionConquestViewSettings
): VersionConquestViewSettings => {
  const source: Partial<Record<keyof VersionConquestViewSettings, unknown>> =
    typeof value === 'object' && value !== null ? value : {}
  return {
    achievement:
      achievements.find((achievement) => achievement === source.achievement) ??
      fallback.achievement,
    hideConquered:
      typeof source.hideConquered === 'boolean' ? source.hideConquered : fallback.hideConquered,
  }
}
