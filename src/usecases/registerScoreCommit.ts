import { PLAYER_DATA_STATISTICS_DIFFICULTIES } from '../constants/difficulty'
import type {
  PlayerDataMetricDiffs,
  PlayerDataNullableNumberDiff,
  PlayerDataNumberDiff,
  PlayerDataResult,
  PlayerDataStatisticsDifficulty,
  PlayerDataStatisticsGroup,
  PlayerDataUpdateResult,
  SkippedRecord,
} from '../types/api'

/** 旧保存形式を正規化した、すべての項目を必ず持つメトリクス差分 */
type NormalizedPlayerDataMetricDiffs = Required<PlayerDataMetricDiffs>

/** 旧保存形式を正規化した、メトリクス差分を必ず持つ更新結果 */
export type NormalizedPlayerDataUpdateResult = Omit<PlayerDataUpdateResult, 'metric_diffs'> & {
  metric_diffs: NormalizedPlayerDataMetricDiffs
}

/** 画面表示用に正規化した登録結果 */
export type NormalizedPlayerDataResult = NormalizedPlayerDataUpdateResult & {
  skipped_records: SkippedRecord[]
}

type RegisterScoreCommitDependencies = {
  commitPlayerData: (uploadToken: string, confirmed: boolean) => Promise<PlayerDataResult>
  clearUserApiCache: () => Promise<void>
  invalidateFriendRankings: () => Promise<void>
  ensureSongsLoaded: () => void
  ensureWorldsendSongsLoaded: () => void
}

type RegisterScoreCommitInput = {
  uploadToken: string
  /** 本人が確認画面で、自分のデータとして登録すると確認したか。省略時は未確認 */
  confirmed?: boolean
}

type RegisterScoreCommitResult = {
  result: NormalizedPlayerDataResult
}

/** 数値差分のゼロ値を生成する */
const createEmptyDiff = (): PlayerDataNumberDiff => ({ before: 0, after: 0, delta: 0 })

/**
 * nullableな小数差分の空値を生成する。
 *
 * @returns 更新前後と差分がすべてnullの値。
 */
const createEmptyFloat64Diff = () => ({ before: null, after: null, delta: null })

/**
 * 旧保存形式に補完するメトリクス差分の空値を生成する。
 *
 * @returns レート、OVER POWER値、OP%を空差分で初期化した値。
 */
const createEmptyMetricDiffs = (): NormalizedPlayerDataMetricDiffs => ({
  rating: createEmptyFloat64Diff(),
  overpower_value: createEmptyFloat64Diff(),
  overpower_percent: createEmptyFloat64Diff(),
})

/**
 * 件数を表示できないランプ別件数の空値を生成する。
 *
 * @returns 登録前後の件数と増減がすべてnullの値。
 */
const createUnknownDiff = (): PlayerDataNullableNumberDiff => ({
  before: null,
  after: null,
  delta: null,
})

/** 統計グループのゼロ値を生成する。ランプ別件数は旧形式で欠落するため、表示できない値にする */
const createEmptyStatisticsGroup = (): PlayerDataStatisticsGroup => ({
  total_high_score: createEmptyDiff(),
  record_statistics: {
    aj: createEmptyDiff(),
    fc: createEmptyDiff(),
    clr: createEmptyDiff(),
    fch: createEmptyDiff(),
    max: createEmptyDiff(),
    sss_plus: createEmptyDiff(),
    sss: createEmptyDiff(),
    ss_plus: createEmptyDiff(),
    ss: createEmptyDiff(),
    s_plus: createEmptyDiff(),
    s: createEmptyDiff(),
    fch_platinum: createUnknownDiff(),
    fch_rainbow: createUnknownDiff(),
    hard: createUnknownDiff(),
    brave: createUnknownDiff(),
    absolute: createUnknownDiff(),
    catastrophy: createUnknownDiff(),
  },
})

/**
 * APIから返された統計グループ内の欠落項目をゼロ値で補完する。
 *
 * @param group - APIから返された統計グループ。未返却の場合はundefined。
 * @returns すべての表示対象項目を保持する統計グループ。
 */
const normalizeStatisticsGroup = (
  group: PlayerDataStatisticsGroup | undefined
): PlayerDataStatisticsGroup => {
  const emptyGroup = createEmptyStatisticsGroup()

  return {
    total_high_score: group?.total_high_score ?? emptyGroup.total_high_score,
    record_statistics: {
      ...emptyGroup.record_statistics,
      ...group?.record_statistics,
    },
  }
}

/**
 * APIレスポンスの配列フィールドを画面で扱いやすい形へ正規化する。
 *
 * @param result - スコア登録APIまたは保存済み最新更新結果APIから返却された更新結果。
 * @returns 差分配列、スキップ配列、固定統計グループが常に表示可能な登録結果。
 */
export const normalizePlayerDataResult = (
  result: PlayerDataUpdateResult & { skipped_records?: SkippedRecord[] }
): NormalizedPlayerDataResult => {
  const emptyMetricDiffs = createEmptyMetricDiffs()
  const byDifficulty = Object.fromEntries(
    PLAYER_DATA_STATISTICS_DIFFICULTIES.map((difficulty) => [
      difficulty,
      normalizeStatisticsGroup(result.statistics?.by_difficulty?.[difficulty]),
    ])
  ) as Record<PlayerDataStatisticsDifficulty, PlayerDataStatisticsGroup>

  return {
    ...result,
    statistics: {
      overall: normalizeStatisticsGroup(result.statistics?.overall),
      by_difficulty: byDifficulty,
    },
    metric_diffs: {
      rating: result.metric_diffs?.rating ?? emptyMetricDiffs.rating,
      overpower_value: result.metric_diffs?.overpower_value ?? emptyMetricDiffs.overpower_value,
      overpower_percent:
        result.metric_diffs?.overpower_percent ?? emptyMetricDiffs.overpower_percent,
    },
    changes: Array.isArray(result.changes) ? result.changes : [],
    skipped_records: Array.isArray(result.skipped_records) ? result.skipped_records : [],
  }
}

/**
 * スコア登録結果の差分に応じて、必要な楽曲マスタ読み込みを開始する。
 *
 * @param result - 正規化済みのスコア登録結果。
 * @param dependencies - 楽曲マスタ読み込み開始関数群。
 * @returns 戻り値はありません。
 */
export const requestChangedSongMasters = (
  result: PlayerDataUpdateResult,
  dependencies: Pick<
    RegisterScoreCommitDependencies,
    'ensureSongsLoaded' | 'ensureWorldsendSongsLoaded'
  >
): void => {
  if (result.changes.some((change) => change.record_type === 'standard')) {
    dependencies.ensureSongsLoaded()
  }
  if (result.changes.some((change) => change.record_type === 'worldsend')) {
    dependencies.ensureWorldsendSongsLoaded()
  }
}

/**
 * 一時保存済みスコアを確定し、キャッシュ破棄と最新更新画面の表示準備（楽曲マスタの先読み）を開始する。
 *
 * @param input - アップロードトークンと本人確認の有無。
 * @param dependencies - API呼び出しと周辺データ取得を行う依存関数群。
 * @returns 補助キャッシュの更新完了を待たずに返す、正規化済み登録結果。正規化は楽曲マスタ先読みの判定にも使う。
 */
export const commitRegisterScore = async (
  input: RegisterScoreCommitInput,
  dependencies: RegisterScoreCommitDependencies
): Promise<RegisterScoreCommitResult> => {
  const result = normalizePlayerDataResult(
    await dependencies.commitPlayerData(input.uploadToken, input.confirmed ?? false)
  )

  // 確定済みスコアの結果表示は、派生キャッシュ更新の失敗で妨げない。
  void Promise.allSettled([
    dependencies.clearUserApiCache(),
    dependencies.invalidateFriendRankings(),
  ])

  requestChangedSongMasters(result, dependencies)

  return {
    result,
  }
}
