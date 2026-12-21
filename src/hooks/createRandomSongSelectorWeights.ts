import { type Accessor, createEffect, createMemo, createSignal } from 'solid-js'
import {
  RANDOM_SONG_SELECTOR_DEFAULTS,
  RANDOM_SONG_SELECTOR_VALIDATION,
} from '../constants/randomSongSelector'
import type { PlayerDataDifficulty } from '../types/api'
import { formatChartConst } from '../utils/chartConstFormat'
import {
  aggregateRandomSongCandidateWeights,
  createChartConstsByLevelMap,
  getRandomSongCompleteLevelWeightOptions,
  hasInvalidRandomSongWeightValue,
  parseRandomSongWeightValue,
  parseRandomSongWeightValues,
  RANDOM_SONG_SELECTOR_DIFFICULTIES,
  type RandomSongCandidate,
  type RandomSongDifficultyFilter,
  type RandomSongLevelWeightOption,
} from '../utils/randomSongSelector'

const WEIGHT_PERCENT_FORMATTER = new Intl.NumberFormat('ja-JP', {
  maximumFractionDigits: 1,
})

const EMPTY_WEIGHT_PERCENT_LABEL = '0%'

/**
 * 出やすさの倍率入力値を数値へ変換する。
 *
 * @param value - 入力された倍率。
 * @param enabled - 抽選対象に含める場合は true。
 * @returns 抽選比率計算に使う倍率。無効または不正値の場合は null。
 */
const parseRandomSongWeightForPercent = (value: string, enabled = true): number | null => {
  if (!enabled) return 0
  return parseRandomSongWeightValue(value)
}

/**
 * 出やすさの重み総量が同じ設定グループ内で占める割合を表示用に変換する。
 *
 * @param weightMass - 対象項目に含まれる候補の重み総量。
 * @param total - 同じ設定グループ内の重み総量。
 * @returns 表示用のグループ内出現割合。重みがオーバーフローする場合は無効値の表示。
 */
const formatRandomSongWeightPercent = (weightMass: number | null, total: number): string => {
  if (weightMass === null || !Number.isFinite(weightMass) || !Number.isFinite(total)) {
    return RANDOM_SONG_SELECTOR_VALIDATION.invalidDrawRatePercentLabel
  }
  if (total <= 0 || weightMass <= 0) return EMPTY_WEIGHT_PERCENT_LABEL

  return `${WEIGHT_PERCENT_FORMATTER.format((weightMass / total) * 100)}%`
}

type RandomSongSelectorWeightOptions = {
  allCandidates: Accessor<readonly RandomSongCandidate[]>
  candidates: Accessor<readonly RandomSongCandidate[]>
  selectedDifficulties: Accessor<readonly RandomSongDifficultyFilter[]>
}

/** @returns 全難易度を既定倍率で初期化した設定。 */
const createDefaultDifficultyWeights = (): Record<PlayerDataDifficulty, string> => ({
  BASIC: RANDOM_SONG_SELECTOR_DEFAULTS.defaultWeight,
  ADVANCED: RANDOM_SONG_SELECTOR_DEFAULTS.defaultWeight,
  EXPERT: RANDOM_SONG_SELECTOR_DEFAULTS.defaultWeight,
  MASTER: RANDOM_SONG_SELECTOR_DEFAULTS.defaultWeight,
  ULTIMA: RANDOM_SONG_SELECTOR_DEFAULTS.defaultWeight,
})

/**
 * 絞り込み後の候補に対する難易度・レベル・定数別の倍率と表示確率を管理する。
 * @param options - 倍率の集計に使う候補と選択中の難易度。
 * @returns 倍率の編集、検証、抽選用の設定、初期化操作。
 */
export const createRandomSongSelectorWeights = (options: RandomSongSelectorWeightOptions) => {
  const [difficultyWeights, setDifficultyWeights] = createSignal(createDefaultDifficultyWeights())
  const [constWeights, setConstWeights] = createSignal<Record<string, string>>({})
  const [constWeightEnabled, setConstWeightEnabled] = createSignal<Record<string, boolean>>({})

  const selectedDifficultyWeightOptions = createMemo(() =>
    RANDOM_SONG_SELECTOR_DIFFICULTIES.filter((difficulty) =>
      options.selectedDifficulties().includes(difficulty)
    )
  )

  const constWeightOptions = createMemo(() =>
    [
      ...new Set(options.candidates().map((candidate) => formatChartConst(candidate.chartConst))),
    ].sort((left, right) => Number(left) - Number(right))
  )
  const allChartConstsByLevel = createMemo(() =>
    createChartConstsByLevelMap(options.allCandidates())
  )
  const completeLevelWeightOptions = createMemo(() =>
    getRandomSongCompleteLevelWeightOptions(allChartConstsByLevel(), options.candidates())
  )
  /**
   * 候補全体を一度だけ走査し、出現割合表示用の重みを分類別に集計する。
   *
   * @returns 抽選で有効な倍率を使った全体・難易度別・レベル別・譜面定数別の候補重み。
   */
  const candidateWeightSummary = createMemo(() => {
    const currentDifficultyWeights = difficultyWeights()
    const currentDifficultyWeightOptions = selectedDifficultyWeightOptions()
    const currentConstWeights = constWeights()
    const currentConstWeightEnabled = constWeightEnabled()

    return aggregateRandomSongCandidateWeights(options.candidates(), (candidate) => {
      const chartConst = formatChartConst(candidate.chartConst)
      const difficultyWeight = parseRandomSongWeightForPercent(
        currentDifficultyWeightOptions.includes(candidate.difficulty)
          ? currentDifficultyWeights[candidate.difficulty]
          : RANDOM_SONG_SELECTOR_DEFAULTS.defaultWeight
      )
      const constWeight = parseRandomSongWeightForPercent(
        currentConstWeights[chartConst] ?? RANDOM_SONG_SELECTOR_DEFAULTS.defaultWeight,
        currentConstWeightEnabled[chartConst] !== false
      )

      if (difficultyWeight === null || constWeight === null) return null
      return difficultyWeight * constWeight
    })
  })
  const selectedDifficultyWeights = createMemo(
    () =>
      Object.fromEntries(
        selectedDifficultyWeightOptions().map((difficulty) => [
          difficulty,
          difficultyWeights()[difficulty],
        ])
      ) as Partial<Record<PlayerDataDifficulty, string>>
  )
  const selectedConstWeights = createMemo(
    () =>
      Object.fromEntries(
        constWeightOptions().map((chartConst) => [
          chartConst,
          constWeightEnabled()[chartConst] === false
            ? '0'
            : (constWeights()[chartConst] ?? RANDOM_SONG_SELECTOR_DEFAULTS.defaultWeight),
        ])
      ) as Partial<Record<string, string>>
  )
  const hasInvalidWeights = createMemo(
    () =>
      hasInvalidRandomSongWeightValue(selectedDifficultyWeights()) ||
      hasInvalidRandomSongWeightValue(selectedConstWeights()) ||
      !Number.isFinite(candidateWeightSummary().total)
  )

  const randomSongWeight = createMemo(() => ({
    difficultyWeights: parseRandomSongWeightValues(selectedDifficultyWeights()),
    constWeights: parseRandomSongWeightValues(selectedConstWeights()),
  }))

  createEffect(() => {
    const options = constWeightOptions()
    if (options.length === 0) return

    setConstWeights((prev) =>
      Object.fromEntries(
        options.map((chartConst) => [
          chartConst,
          prev[chartConst] ?? RANDOM_SONG_SELECTOR_DEFAULTS.defaultWeight,
        ])
      )
    )
    setConstWeightEnabled((prev) =>
      Object.fromEntries(options.map((chartConst) => [chartConst, prev[chartConst] ?? true]))
    )
  })

  /** @returns 倍率と抽選対象を現在の候補に合わせて初期化する。 */
  const reset = (): void => {
    setDifficultyWeights(createDefaultDifficultyWeights())
    setConstWeights(
      Object.fromEntries(
        constWeightOptions().map((chartConst) => [
          chartConst,
          RANDOM_SONG_SELECTOR_DEFAULTS.defaultWeight,
        ])
      )
    )
    setConstWeightEnabled(
      Object.fromEntries(constWeightOptions().map((chartConst) => [chartConst, true]))
    )
  }

  /**
   * 難易度別の重み入力値を更新する。
   *
   * @param difficulty - 更新対象の難易度。
   * @param value - 新しい重み入力値。
   * @returns なし。
   */
  const handleDifficultyWeightChange = (difficulty: PlayerDataDifficulty, value: string): void => {
    setDifficultyWeights((prev) => ({ ...prev, [difficulty]: value }))
  }

  /**
   * 定数別の出やすさ入力値を更新する。
   *
   * @param chartConst - 更新対象の譜面定数。
   * @param value - 新しい出やすさ入力値。
   * @returns なし。
   */
  const handleConstWeightChange = (chartConst: string, value: string): void => {
    setConstWeights((prev) => ({ ...prev, [chartConst]: value }))
  }

  /**
   * 定数別の抽選対象オンオフを更新する。
   *
   * @param chartConst - 更新対象の譜面定数。
   * @param enabled - 抽選対象に含める場合は true。
   * @returns なし。
   */
  const handleConstWeightEnabledChange = (chartConst: string, enabled: boolean): void => {
    setConstWeightEnabled((prev) => ({ ...prev, [chartConst]: enabled }))
  }

  /**
   * レベル内の全譜面定数へ同じ出やすさを設定する。
   *
   * @param option - 一括設定するレベルと譜面定数。
   * @param value - 新しい重み入力値。
   * @returns なし。
   */
  const handleLevelWeightChange = (option: RandomSongLevelWeightOption, value: string): void => {
    setConstWeights((prev) => ({
      ...prev,
      ...Object.fromEntries(option.chartConsts.map((chartConst) => [chartConst, value])),
    }))
  }

  /**
   * レベル内の全譜面定数の抽選対象オンオフを更新する。
   *
   * @param option - 一括設定するレベルと譜面定数。
   * @param enabled - 抽選対象に含める場合は true。
   * @returns なし。
   */
  const handleLevelWeightEnabledChange = (
    option: RandomSongLevelWeightOption,
    enabled: boolean
  ): void => {
    setConstWeightEnabled((prev) => ({
      ...prev,
      ...Object.fromEntries(option.chartConsts.map((chartConst) => [chartConst, enabled])),
    }))
  }

  /**
   * 難易度別の候補重みが全候補内で占める割合を取得する。
   *
   * @param difficulty - 表示対象の難易度。
   * @returns 全候補の重み総量に対する難易度別の出現割合。
   */
  const difficultyWeightPercentLabel = (difficulty: PlayerDataDifficulty): string => {
    if (parseRandomSongWeightForPercent(difficultyWeights()[difficulty]) === null) {
      return RANDOM_SONG_SELECTOR_VALIDATION.invalidDrawRatePercentLabel
    }

    const summary = candidateWeightSummary()
    return formatRandomSongWeightPercent(summary.byDifficulty.get(difficulty) ?? 0, summary.total)
  }

  /**
   * 定数別の候補重みが全候補内で占める割合を取得する。
   *
   * @param chartConst - 表示対象の譜面定数。
   * @returns 全候補の重み総量に対する定数別の出現割合。
   */
  const constWeightPercentLabel = (chartConst: string): string => {
    if (
      parseRandomSongWeightForPercent(
        constWeights()[chartConst] ?? RANDOM_SONG_SELECTOR_DEFAULTS.defaultWeight,
        constWeightEnabled()[chartConst] !== false
      ) === null
    ) {
      return RANDOM_SONG_SELECTOR_VALIDATION.invalidDrawRatePercentLabel
    }

    const summary = candidateWeightSummary()
    return formatRandomSongWeightPercent(summary.byChartConst.get(chartConst) ?? 0, summary.total)
  }

  /**
   * レベル内の候補重みが全候補内で占める割合を取得する。
   *
   * @param option - 表示対象のレベルと譜面定数。
   * @returns 全候補の重み総量に対するレベル別の出現割合。
   */
  const levelWeightPercentLabel = (option: RandomSongLevelWeightOption): string => {
    const summary = candidateWeightSummary()
    if (summary.invalidLevelLabels.has(option.levelLabel)) {
      return RANDOM_SONG_SELECTOR_VALIDATION.invalidDrawRatePercentLabel
    }

    return formatRandomSongWeightPercent(summary.byLevel.get(option.levelLabel) ?? 0, summary.total)
  }

  /**
   * レベル内で共通の出やすさが設定されている場合だけ、その値を取得する。
   *
   * @param option - 表示対象のレベルと譜面定数。
   * @returns 共通の重み。定数ごとに異なる場合は空文字。
   */
  const levelWeightValue = (option: RandomSongLevelWeightOption): string => {
    const values = option.chartConsts.map(
      (chartConst) => constWeights()[chartConst] ?? RANDOM_SONG_SELECTOR_DEFAULTS.defaultWeight
    )

    return values.every((value) => value === values[0]) ? values[0] : ''
  }

  /**
   * レベル内の譜面定数に異なる出やすさが混在しているか判定する。
   *
   * @param option - 判定対象のレベルと譜面定数。
   * @returns 定数ごとに異なる値が設定されている場合は true。すべて同じ値（すべて空欄を含む）なら false。
   */
  const isLevelWeightMixed = (option: RandomSongLevelWeightOption): boolean => {
    const values = option.chartConsts.map(
      (chartConst) => constWeights()[chartConst] ?? RANDOM_SONG_SELECTOR_DEFAULTS.defaultWeight
    )

    return values.some((value) => value !== values[0])
  }

  return {
    difficultyWeights,
    constWeights,
    constWeightEnabled,
    selectedDifficultyWeightOptions,
    constWeightOptions,
    completeLevelWeightOptions,
    hasInvalidWeights,
    randomSongWeight,
    handleDifficultyWeightChange,
    handleConstWeightChange,
    handleConstWeightEnabledChange,
    handleLevelWeightChange,
    handleLevelWeightEnabledChange,
    difficultyWeightPercentLabel,
    constWeightPercentLabel,
    levelWeightPercentLabel,
    levelWeightValue,
    isLevelWeightMixed,
    reset,
  }
}
