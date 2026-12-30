import { normalizePlayerDataDifficulty } from '../../../constants/difficulty'
import type {
  GoalAttributes,
  GoalDTO,
  MasterDataDTO,
  PlayerRecordDTO,
  SongDTO,
  VersionDTO,
} from '../../../types/api'
import type { OverPowerChartEntry, OverPowerLockedSong } from '../../../usecases/overpower/types'
import {
  isGoalNameFolderMatched,
  normalizeGoalAttributeIds,
  normalizeGoalNameFolderCodes,
} from '../../../utils/goalAttributes'
import {
  COMBO_LAMP_ORDER,
  FULL_CHAIN_ORDER,
  HARD_LAMP_ORDER,
  isComboLampGoalValue,
  isFullChainGoalValue,
  isHardLampGoalValue,
  resolveFullChainRecordName,
  resolveHardLampRecordName,
} from '../../../utils/goalLamp'
import { filterRatingReachableRecords } from '../../../utils/goalRatingCount'
import { resolveGoalVersionValueByReleaseDate } from '../../../utils/goalVersion'
import { isAtLeast } from '../../../utils/numberFormat'
import { roundOverPowerTotal } from '../../../utils/overPowerFormat'
import { MAX_SCORE } from '../../../utils/scoreRank'
import { isTheoreticalOverPowerTargetDifficulty } from '../../../utils/theoreticalOverPowerTarget'
import { getNumberGoalTargetParam, resolveGoalDynamicTarget } from './goalCountTarget'
import { calculateGoalOverPowerTotals } from './goalOverPower'

/** 目標の進捗と、実際の集計対象に基づく表示情報。 */
export interface GoalProgressResult {
  /** 通常・OP目標では譜面数、虹枠目標では楽曲数。 */
  targetCount: number
  /** 平均スコア目標の達成に必要な合計スコアの上積み。 */
  remainingScore?: number
  current: number
  target: number
  percent: number
  achieved: boolean
  hasUnknownMaxOp: boolean
}

interface FilterRecordsByAttributesOptions {
  /** OP対象指定時に、対象曲の全譜面レコードを残すか。OVER POWER集計で曲内最大値を取るために使う */
  includeAllChartsForOpTarget?: boolean
  /** 楽曲IDから楽曲マスタを引くMap。複数目標を続けて抽出する場合に再生成を避けるために渡す */
  songMap?: ReadonlyMap<string, SongDTO>
}

/** OVER POWER目標の進捗計算に渡す未解禁曲・マスタ情報 */
export interface GoalOverPowerProgressContext {
  /** 属性抽出前の全プレイヤーレコード */
  records: PlayerRecordDTO[]
  /** バージョン一覧 */
  versions: VersionDTO[]
  /** 難易度・ジャンルなどのマスタデータ */
  masterData: MasterDataDTO
  /** 未解禁楽曲設定 */
  lockedSongs: OverPowerLockedSong[]
  /** 作成済みの全譜面エントリ。複数目標で使い回す場合に渡す */
  entries?: OverPowerChartEntry[]
}

const EMPTY_MASTER_DATA: MasterDataDTO = {
  genres: [],
  difficulties: [],
  versions: [],
  name_folders: [],
  account_types: [],
  rating_bands: [],
  achievement_types: [],
  possessions: [],
}

/**
 * API由来の成果パラメータからランプ指定値を安全に取り出す。
 *
 * @param params - 目標種別ごとの成果パラメータ。
 * @returns ランプ指定値。オブジェクト形式でない場合は undefined。
 */
const getGoalLampParam = (params: GoalDTO['achievement_params']): unknown => {
  const rawParams: unknown = params
  return rawParams && typeof rawParams === 'object' && 'lamp' in rawParams
    ? (rawParams as { lamp?: unknown }).lamp
    : undefined
}

/**
 * 件数系目標の対象件数を解決する。
 *
 * @param params - 目標種別ごとの成果パラメータ。
 * @param recordCount - 目標条件に一致した譜面数。
 * @returns 件数系目標の目標値。
 */
const resolveCountTarget = (params: GoalDTO['achievement_params'], recordCount: number): number =>
  resolveGoalDynamicTarget(
    params && typeof params === 'object' ? params : {},
    recordCount,
    'count',
    {
      rounding: 'ceil',
    }
  )

/**
 * 楽曲マスタからOP対象譜面の定数を取得する。
 *
 * @param song - 判定対象の楽曲マスタ。
 * @returns OP対象譜面の定数。対象譜面が解決できない場合はundefined。
 */
const getOverPowerTargetChartConst = (song: SongDTO): number | undefined => {
  const targetDifficulty = song.op_target_difficulty
  if (!targetDifficulty) return undefined
  return song.charts[targetDifficulty]?.const
}

/**
 * OP対象曲が目標属性に一致するか判定する。
 *
 * @param song - 判定対象の楽曲マスタ。
 * @param attributes - 目標に設定された対象条件。
 * @param genreNames - ジャンルIDから解決した対象ジャンル名。
 * @param versionIds - 対象バージョン番号。
 * @param nameFolderCodes - 対象楽曲名順フォルダのコード。
 * @param versions - version API から返されたバージョン一覧。
 * @returns OP対象譜面の定数、曲ジャンル、曲バージョン、楽曲名順が条件に一致する場合はtrue。
 */
const isOverPowerTargetSongMatched = (
  song: SongDTO | undefined,
  attributes: GoalAttributes,
  genreNames: Set<string> | undefined,
  versionIds: number[] | undefined,
  nameFolderCodes: string[] | undefined,
  versions: VersionDTO[]
): song is SongDTO => {
  if (!song?.op_target_difficulty) return false

  const targetConst = getOverPowerTargetChartConst(song)
  const constMin = attributes.const?.min
  const constMax = attributes.const?.max
  if (typeof targetConst !== 'number') return false
  if (typeof constMin === 'number' && targetConst < constMin) return false
  if (typeof constMax === 'number' && targetConst > constMax) return false

  if (genreNames && (!song.genre || !genreNames.has(song.genre))) return false
  if (!isGoalNameFolderMatched(song.name_folder_code, nameFolderCodes)) return false

  if (versionIds && versionIds.length > 0) {
    const songVersionValue = resolveGoalVersionValueByReleaseDate(song.release, versions)
    if (!songVersionValue || !versionIds.includes(songVersionValue)) return false
  }

  return true
}

/**
 * 目標条件に一致するプレイヤーレコードだけを抽出する。
 *
 * @param records - 判定対象のプレイヤーレコード一覧。
 * @param attributes - 目標に設定された対象条件。
 * @param masterData - 難易度・ジャンルなどのマスタデータ。
 * @param songs - 楽曲マスタ一覧。
 * @param versions - version API から返されたバージョン一覧。
 * @param options - OP対象のレコード粒度と、共有する楽曲Mapを指定する追加オプション。
 * @returns 目標条件に一致したレコード一覧。
 */
export const filterRecordsByAttributes = (
  records: PlayerRecordDTO[],
  attributes: GoalAttributes,
  masterData: MasterDataDTO,
  songs: SongDTO[],
  versions: VersionDTO[],
  options: FilterRecordsByAttributesOptions = {}
): PlayerRecordDTO[] => {
  const songMap = options.songMap ?? new Map(songs.map((song) => [song.id, song]))
  const diffIds = normalizeGoalAttributeIds(attributes.diff)
  const genreIds = normalizeGoalAttributeIds(attributes.genre)
  const versionIds = normalizeGoalAttributeIds(attributes.ver)
  const nameFolderCodes = normalizeGoalNameFolderCodes(attributes.name_folder)
  const opTargetOnly = attributes.chart_target === 'OP_TARGET'

  if (
    diffIds?.length === 0 ||
    genreIds?.length === 0 ||
    versionIds?.length === 0 ||
    nameFolderCodes?.length === 0
  ) {
    return []
  }

  const diffNames =
    diffIds && diffIds.length > 0
      ? new Set(
          masterData.difficulties
            .filter((difficulty) => diffIds.includes(difficulty.id))
            .flatMap((difficulty) => {
              const normalized = normalizePlayerDataDifficulty(difficulty.name)
              return normalized ? [normalized] : []
            })
        )
      : undefined
  const genreNames =
    genreIds && genreIds.length > 0
      ? new Set(
          masterData.genres
            .filter((genre) => genreIds.includes(genre.id))
            .map((genre) => genre.name)
        )
      : undefined

  return records.filter((record) => {
    const song = songMap.get(record.id)

    if (opTargetOnly) {
      if (
        !isOverPowerTargetSongMatched(
          song,
          attributes,
          genreNames,
          versionIds,
          nameFolderCodes,
          versions
        )
      ) {
        return false
      }
      return (
        options.includeAllChartsForOpTarget ||
        isTheoreticalOverPowerTargetDifficulty(song?.op_target_difficulty, record.difficulty)
      )
    }
    if (diffNames && !diffNames.has(record.difficulty)) return false

    const constMin = attributes.const?.min
    const constMax = attributes.const?.max
    if (typeof constMin === 'number' && record.const < constMin) return false
    if (typeof constMax === 'number' && record.const > constMax) return false

    if (genreNames && (!song?.genre || !genreNames.has(song.genre))) return false
    if (!isGoalNameFolderMatched(song?.name_folder_code, nameFolderCodes)) return false

    if (versionIds && versionIds.length > 0) {
      if (!song) return false
      const songVersionValue = resolveGoalVersionValueByReleaseDate(song.release, versions)
      if (!songVersionValue || !versionIds.includes(songVersionValue)) return false
    }

    return true
  })
}

/**
 * 総スコア目標の動的上限を解決する。
 *
 * @param params - 目標種別ごとの成果パラメータ。
 * @param filteredRecords - 現在の条件に一致した譜面レコード一覧。
 * @returns 明示された総スコア、または対象譜面数に基づく理論値。
 */
const resolveTotalScoreTarget = (
  params: GoalDTO['achievement_params'],
  filteredRecords: PlayerRecordDTO[]
): number => {
  return resolveGoalDynamicTarget(params, filteredRecords.length * MAX_SCORE, 'total', {
    rounding: 'ceil',
  })
}

/**
 * 目標の現在値、目標値、達成率を計算する。
 *
 * @param goal - 計算対象の目標。
 * @param filteredRecords - 目標条件に一致したプレイヤーレコード一覧。
 * @param songs - 楽曲マスタ一覧。
 * @param overPowerContext - OVER POWER目標で未解禁曲設定を反映するための追加入力。
 * @returns 対象件数、平均目標の合計不足点数、現在値・目標値・達成判定を含む進捗情報。
 */
export const calculateGoalProgress = (
  goal: GoalDTO,
  filteredRecords: PlayerRecordDTO[],
  songs: SongDTO[],
  overPowerContext?: GoalOverPowerProgressContext
): GoalProgressResult => {
  let current = 0
  let target = 1
  let hasUnknownMaxOp = false
  let targetCount = filteredRecords.length
  let remainingScore: number | undefined

  switch (goal.achievement_type) {
    case 'rank_count':
    case 'score_count': {
      const threshold = getNumberGoalTargetParam(goal.achievement_params, 'score')
      target = resolveCountTarget(goal.achievement_params, filteredRecords.length)
      current = filteredRecords.filter((record) => record.score >= threshold).length
      break
    }
    case 'rating_count': {
      const threshold = getNumberGoalTargetParam(goal.achievement_params, 'rating')
      const reachableRecords = filterRatingReachableRecords(filteredRecords, threshold)
      target = resolveCountTarget(goal.achievement_params, reachableRecords.length)
      current = reachableRecords.filter((record) => record.rating >= threshold).length
      targetCount = reachableRecords.length
      break
    }
    case 'avg_score': {
      target = getNumberGoalTargetParam(goal.achievement_params, 'score')
      const sum = filteredRecords.reduce((acc, record) => acc + record.score, 0)
      current = targetCount > 0 ? Math.floor(sum / targetCount) : 0
      remainingScore = Math.max(0, Math.ceil(target * targetCount - sum))
      break
    }
    case 'hardlamp_count': {
      target = resolveCountTarget(goal.achievement_params, filteredRecords.length)
      const lamp = getGoalLampParam(goal.achievement_params)
      if (typeof lamp !== 'string' || !isHardLampGoalValue(lamp)) {
        current = 0
        target = Math.max(target, 1)
        break
      }
      const hardLampName = resolveHardLampRecordName(lamp)
      const required = HARD_LAMP_ORDER[hardLampName] ?? 0
      current = filteredRecords.filter((record) => {
        const lamp = record.clear_lamp
        if (!lamp) return false
        return (HARD_LAMP_ORDER[lamp] ?? 0) >= required
      }).length
      break
    }
    case 'combolamp_count': {
      target = resolveCountTarget(goal.achievement_params, filteredRecords.length)
      const lamp = getGoalLampParam(goal.achievement_params)
      if (typeof lamp !== 'string' || !isComboLampGoalValue(lamp)) {
        current = 0
        target = Math.max(target, 1)
        break
      }
      const required =
        (lamp === 'FC' ? COMBO_LAMP_ORDER['FULL COMBO'] : COMBO_LAMP_ORDER['ALL JUSTICE']) ?? 0
      current = filteredRecords.filter((record) => {
        const lamp = record.combo_lamp
        if (!lamp) return false
        return (COMBO_LAMP_ORDER[lamp] ?? 0) >= required
      }).length
      break
    }
    case 'fullchain_count': {
      target = resolveCountTarget(goal.achievement_params, filteredRecords.length)
      const lamp = getGoalLampParam(goal.achievement_params)
      if (typeof lamp !== 'string' || !isFullChainGoalValue(lamp)) {
        current = 0
        target = Math.max(target, 1)
        break
      }
      const required = FULL_CHAIN_ORDER[resolveFullChainRecordName(lamp)]
      current = filteredRecords.filter((record) => {
        const fullChain = record.full_chain
        if (!fullChain) return false
        return FULL_CHAIN_ORDER[fullChain] >= required
      }).length
      break
    }
    case 'total_score': {
      target = resolveTotalScoreTarget(goal.achievement_params, filteredRecords)
      current = filteredRecords.reduce((acc, record) => acc + record.score, 0)
      break
    }
    case 'overpower_value': {
      const totals = calculateGoalOverPowerTotals({
        records: overPowerContext?.records ?? filteredRecords,
        songs,
        versions: overPowerContext?.versions ?? [],
        masterData: overPowerContext?.masterData ?? EMPTY_MASTER_DATA,
        attributes: goal.attributes,
        lockedSongs: overPowerContext?.lockedSongs ?? [],
        entries: overPowerContext?.entries,
      })
      const params =
        goal.achievement_params && typeof goal.achievement_params === 'object'
          ? goal.achievement_params
          : {}
      const resolvedTarget = resolveGoalDynamicTarget(params, totals.max, 'total')
      // 残りOP指定の目標値は減算で誤差が出るため、現在値と同じ桁へ丸める。割合指定は丸めると基準が変わるため、そのまま使う
      target =
        'remaining' in params && typeof params.remaining === 'number'
          ? roundOverPowerTotal(resolvedTarget)
          : resolvedTarget
      current = totals.current
      hasUnknownMaxOp = totals.hasUnknownMaxOp
      targetCount = totals.targetCount
      break
    }
    case 'overpower_percent': {
      target = getNumberGoalTargetParam(goal.achievement_params, 'total')
      const totals = calculateGoalOverPowerTotals({
        records: overPowerContext?.records ?? filteredRecords,
        songs,
        versions: overPowerContext?.versions ?? [],
        masterData: overPowerContext?.masterData ?? EMPTY_MASTER_DATA,
        attributes: goal.attributes,
        lockedSongs: overPowerContext?.lockedSongs ?? [],
        entries: overPowerContext?.entries,
      })
      current = totals.max > 0 ? (totals.current / totals.max) * 100 : 0
      hasUnknownMaxOp = totals.hasUnknownMaxOp
      targetCount = totals.targetCount
      break
    }
  }

  const safeTarget = target <= 0 ? 1 : target
  const rawPercent = (current / safeTarget) * 100
  const percent = Number.isFinite(rawPercent) ? Math.max(0, Math.min(rawPercent, 100)) : 0

  return {
    current,
    target,
    percent,
    achieved: targetCount > 0 && isAtLeast(current, target),
    targetCount,
    ...(remainingScore !== undefined ? { remainingScore } : {}),
    hasUnknownMaxOp,
  }
}
