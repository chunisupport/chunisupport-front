import type {
  CourseDTO,
  PlayerDataCourseRecordChange,
  PlayerDataRecordChange,
  PlayerDataRecordState,
  PlayerDataSongRecordChange,
  SongDTO,
  WorldsendSongDTO,
} from '../../types/api'
import { getChartLevelSortKey, toChartLevelLabel } from '../../utils/chartLevel'
import { calculateSingleOverPower } from '../../utils/singleOverPower'
import { calculateSingleRatingHundredths } from '../../utils/singleRating'
import { formatWorldsendChartLevel, REGISTER_SCORE_UNKNOWN_TITLE } from './registerScoreDisplay'
import type { RegisterScoreSongSortValues } from './registerScoreSorting'

/**
 * 更新差分から楽曲タイトルを解決する関数。
 *
 * @param change - APIが返した1件分の更新差分。
 * @returns 楽曲タイトル。
 */
export type RegisterScoreSongTitleResolver = (change: PlayerDataRecordChange) => string

/**
 * 更新差分から譜面レベルの表示文字列を解決する関数。
 *
 * @param change - APIが返した1件分の更新差分。
 * @returns 譜面レベル表記。解決できない場合はundefined。
 */
export type RegisterScoreChartLevelResolver = (change: PlayerDataRecordChange) => string | undefined

/**
 * 更新差分のソート用レベル・単曲レーティングを解決する関数。
 *
 * @param change - APIが返した1譜面分の楽曲差分。
 * @returns ソート用のレベルと単曲レーティング。
 */
export type RegisterScoreSongSortValuesResolver = (
  change: PlayerDataSongRecordChange
) => RegisterScoreSongSortValues

/**
 * 更新差分の前後の単曲メトリクスを解決する関数。
 *
 * @param change - 対象の楽曲差分。
 * @returns 前後の値。対象外または未取得の場合はnull。
 */
export type RegisterScoreSongMetricsResolver = (
  change: PlayerDataSongRecordChange
) => RegisterScoreSongMetricChange | null

/**
 * コース差分からコースタイトルを解決する関数。
 *
 * @param change - APIが返した1コース分の差分。
 * @returns コースタイトル。
 */
export type RegisterScoreCourseTitleResolver = (change: PlayerDataCourseRecordChange) => string

/**
 * 楽曲マスタを公式IDから引けるようにする。
 *
 * 更新差分カードごとに楽曲一覧を先頭から探さないよう、表示側で1回だけ作る。
 *
 * @param songs - 楽曲マスタ。
 * @returns 公式IDをキーにした楽曲。公式IDのない楽曲は含めず、同じ公式IDは先頭の楽曲を使う。
 */
export const indexSongsByOfficialIdx = <T extends { official_idx?: string }>(
  songs: readonly T[]
): ReadonlyMap<string, T> => {
  const songsByIdx = new Map<string, T>()
  for (const song of songs) {
    if (song.official_idx !== undefined && !songsByIdx.has(song.official_idx)) {
      songsByIdx.set(song.official_idx, song)
    }
  }
  return songsByIdx
}

/**
 * 更新差分に含まれる楽曲の表示名を解決する。
 *
 * @param change - APIが返した1譜面分の差分。
 * @param standardSongsByIdx - 公式IDで引ける通常楽曲マスタ。
 * @param worldsendSongsByIdx - 公式IDで引けるWORLD'S END楽曲マスタ。
 * @returns 楽曲名。マスタに存在しない場合はプレースホルダー。
 */
export const resolveRegisterScoreSongTitle = (
  change: PlayerDataRecordChange,
  standardSongsByIdx: ReadonlyMap<string, SongDTO>,
  worldsendSongsByIdx: ReadonlyMap<string, WorldsendSongDTO>
): string => {
  if (change.record_type === 'course') {
    return REGISTER_SCORE_UNKNOWN_TITLE
  }

  const songsByIdx = change.record_type === 'worldsend' ? worldsendSongsByIdx : standardSongsByIdx
  return songsByIdx.get(change.idx)?.title ?? REGISTER_SCORE_UNKNOWN_TITLE
}

/**
 * 更新差分に含まれる譜面のレベル表記を解決する。
 *
 * @param change - APIが返した1譜面分の差分。
 * @param standardSongsByIdx - 公式IDで引ける通常楽曲マスタ。
 * @param worldsendSongsByIdx - 公式IDで引けるWORLD'S END楽曲マスタ。
 * @returns 通常譜面レベルまたはWORLD'S ENDの星表記。解決できない場合はundefined。
 */
export const resolveRegisterScoreChartLevel = (
  change: PlayerDataRecordChange,
  standardSongsByIdx: ReadonlyMap<string, SongDTO>,
  worldsendSongsByIdx: ReadonlyMap<string, WorldsendSongDTO>
): string | undefined => {
  if (change.record_type === 'worldsend') {
    const song = worldsendSongsByIdx.get(change.idx)
    return formatWorldsendChartLevel(song?.charts.WORLDSEND?.level_star)
  }

  if (change.record_type !== 'standard' || change.diff === 'WE') {
    return undefined
  }

  const song = standardSongsByIdx.get(change.idx)
  const chart = song?.charts?.[change.diff]
  return chart ? toChartLevelLabel(chart.const) : undefined
}

/**
 * 更新差分のソートに使うレベルと単曲レーティングを解決する。
 *
 * @param change - APIが返した1譜面分の楽曲差分。
 * @param standardSongsByIdx - 公式IDで引ける通常楽曲マスタ。
 * @returns ソート用のレベルと単曲レーティング。対象外または未解決の場合はnull。
 */
export const resolveRegisterScoreSongSortValues = (
  change: PlayerDataSongRecordChange,
  standardSongsByIdx: ReadonlyMap<string, SongDTO>
): RegisterScoreSongSortValues => {
  if (change.record_type === 'worldsend' || change.diff === 'WE') {
    return { level: null, singleRating: null }
  }

  const song = standardSongsByIdx.get(change.idx)
  const chart = song?.charts?.[change.diff]
  if (!chart) {
    return { level: null, singleRating: null }
  }

  return {
    level: getChartLevelSortKey(toChartLevelLabel(chart.const)),
    singleRating: calculateSingleRatingHundredths(change.after.score, chart.const),
  }
}

/**
 * 更新差分に含まれるコースの表示名を解決する。
 *
 * @param change - APIが返した1コース分の差分。
 * @param courses - コースマスタ。
 * @returns コース名。マスタに存在しない場合はプレースホルダー。
 */
export const resolveRegisterScoreCourseTitle = (
  change: PlayerDataCourseRecordChange,
  courses: Pick<CourseDTO, 'idx' | 'name'>[]
): string =>
  courses.find((course) => course.idx === change.idx)?.name ?? REGISTER_SCORE_UNKNOWN_TITLE

/** 更新差分カードに表示する単曲レーティングとOVER POWER。 */
export interface RegisterScoreSongMetrics {
  singleRating: number
  overPower: number
  overPowerPercent: number
}

/** 前後の記録がない場合はnullとなる単曲メトリクス。 */
export interface RegisterScoreSongMetricChange {
  before: RegisterScoreSongMetrics | null
  after: RegisterScoreSongMetrics
}

/**
 * 記録のスコアとコンボランプからカード表示用の数値を算出する。
 *
 * @param state - 登録前または登録後の記録。
 * @param chartConstant - 閲覧時の譜面定数。
 * @returns 単曲レーティング、OP値、譜面別OP達成率。
 */
const calculateSongMetrics = (
  state: PlayerDataRecordState,
  chartConstant: number
): RegisterScoreSongMetrics => {
  const overPower = calculateSingleOverPower(state.score, chartConstant, state.combo_lamp)
  return {
    singleRating: calculateSingleRatingHundredths(state.score, chartConstant) / 100,
    overPower: overPower.value,
    overPowerPercent: overPower.percent,
  }
}

/**
 * 閲覧時の通常楽曲マスタで更新前後の単曲メトリクスを解決する。
 *
 * @param change - 通常譜面またはWORLD'S ENDの更新差分。
 * @param standardSongsByIdx - 公式IDで引ける、取得済みの通常楽曲マスタ。
 * @returns 更新前後の値。対象外または譜面未取得の場合はnull。
 */
export const resolveRegisterScoreSongMetrics = (
  change: PlayerDataSongRecordChange,
  standardSongsByIdx: ReadonlyMap<string, SongDTO>
): RegisterScoreSongMetricChange | null => {
  if (change.record_type !== 'standard' || change.diff === 'WE') return null
  const chart = standardSongsByIdx.get(change.idx)?.charts?.[change.diff]
  if (!chart) return null
  return {
    before: change.before ? calculateSongMetrics(change.before, chart.const) : null,
    after: calculateSongMetrics(change.after, chart.const),
  }
}
