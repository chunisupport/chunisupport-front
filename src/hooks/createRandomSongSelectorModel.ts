import { type Accessor, batch, createEffect, createMemo, createSignal, untrack } from 'solid-js'
import {
  RANDOM_SONG_LAMP_VALUES,
  RANDOM_SONG_RESULTS_STORAGE_KEY,
  RANDOM_SONG_SELECTOR_DEFAULT_DIFFICULTIES,
  RANDOM_SONG_SELECTOR_DEFAULTS,
  RANDOM_SONG_SELECTOR_VALIDATION,
} from '../constants/randomSongSelector'
import type { GoalFilterOptions } from '../queries/masterData'
import type { GoalDTO, PlayerRecordDTO, SongDTO, VersionDTO } from '../types/api'
import { createFullChartConstRange } from '../utils/chartLevel'
import {
  normalizeVersionFilterSelection,
  resolveReleasedVersionFilterSelection,
} from '../utils/filterSelection'
import { toggleOverPowerTargetDifficulty } from '../utils/overPowerTargetDifficultyToggle'
import {
  filterRandomSongCandidatesByGoal,
  isRandomSongGoalFilterAvailable,
} from '../utils/randomSongGoalFilter'
import {
  buildRandomSongCandidates,
  createRandomSongCandidateKey,
  createRandomSongRecordMap,
  drawRandomSongs,
  filterRandomSongCandidates,
  filterRandomSongCandidatesByFavorite,
  filterRandomSongCandidatesByRecord,
  parseOptionalRandomSongDecimal,
  parseRandomSongDrawCount,
  type RandomSongBestFrameFilter,
  type RandomSongCandidate,
  type RandomSongDifficultyFilter,
  type RandomSongLampFilter,
  type RandomSongPlayStatusFilter,
  restoreRandomSongResults,
} from '../utils/randomSongSelector'
import { getReleasedVersionShortNames, sortVersionsNewestFirst } from '../utils/versionConverter'
import {
  type ChartConstRangeSelection,
  createChartConstRangeDraft,
} from './createChartConstRangeDraft'
import { createRandomSongSelectorWeights } from './createRandomSongSelectorWeights'

/** 取得済みレコードとベスト枠。 */
export type RandomSongSelectorRecordData = {
  records: readonly PlayerRecordDTO[]
  bestRecords: readonly PlayerRecordDTO[]
}

/** 保存済み目標と属性の解決に使う選択肢。 */
export type RandomSongSelectorGoalData = {
  goals: readonly GoalDTO[]
  options: GoalFilterOptions
}

type RandomSongSelectorModelOptions = {
  songs: Accessor<readonly SongDTO[]>
  /** 楽曲一覧の再検証が完了し、選曲と結果の照合に使えるかどうか。 */
  songsReady: Accessor<boolean>
  versions: Accessor<readonly VersionDTO[] | undefined>
  recordData: Accessor<RandomSongSelectorRecordData | undefined>
  favoriteSongIds: Accessor<ReadonlySet<string> | undefined>
  goalData: Accessor<RandomSongSelectorGoalData | undefined>
}

const EMPTY_FAVORITE_SONG_IDS: ReadonlySet<string> = new Set()

/**
 * sessionStorage から保存済みの選曲結果キーを読み取る。
 *
 * @returns 保存されている譜面単位キー。存在しない場合は空配列。
 */
const readStoredRandomSongResultKeys = (): string[] => {
  try {
    const rawValue = sessionStorage.getItem(RANDOM_SONG_RESULTS_STORAGE_KEY)
    if (!rawValue) return []

    const parsed = JSON.parse(rawValue)
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === 'string')
      : []
  } catch {
    return []
  }
}

/**
 * 選曲結果を sessionStorage に保存する。
 *
 * @param results - 保存する選曲結果。
 * @returns なし。
 */
const writeStoredRandomSongResults = (results: readonly RandomSongCandidate[]): void => {
  try {
    if (results.length === 0) {
      sessionStorage.removeItem(RANDOM_SONG_RESULTS_STORAGE_KEY)
      return
    }

    sessionStorage.setItem(
      RANDOM_SONG_RESULTS_STORAGE_KEY,
      JSON.stringify(results.map(createRandomSongCandidateKey))
    )
  } catch {
    // sessionStorage が使えない環境でも選曲フローは継続する。
  }
}

/**
 * ランダム選曲の入力、候補、抽選、保存済み結果の復元を管理する。
 * @param options - 楽曲、バージョン、本人データを取得するアクセサ。
 * @returns 条件設定、抽選、結果表示に必要な状態と操作。
 */
export const createRandomSongSelectorModel = (options: RandomSongSelectorModelOptions) => {
  const [count, setCount] = createSignal<string>(RANDOM_SONG_SELECTOR_DEFAULTS.count)
  const [constSelection, setConstSelection] = createSignal<ChartConstRangeSelection>({
    constFilterMode: 'level',
    constRange: createFullChartConstRange(),
  })
  const constRangeDraft = createChartConstRangeDraft({
    get: constSelection,
    set: setConstSelection,
  })
  /** @returns 入力途中も含む譜面定数の下限文字列。 */
  const minConst = (): string => constRangeDraft.fieldProps.minValue
  /** @returns 入力途中も含む譜面定数の上限文字列。 */
  const maxConst = (): string => constRangeDraft.fieldProps.maxValue
  const [selectedDifficulties, setSelectedDifficulties] = createSignal<
    RandomSongDifficultyFilter[]
  >([...RANDOM_SONG_SELECTOR_DEFAULT_DIFFICULTIES])
  const [selectedGenres, setSelectedGenres] = createSignal<string[]>([])
  const [selectedVersions, setSelectedVersions] = createSignal<string[] | null>(null)
  const [selectedNameFolders, setSelectedNameFolders] = createSignal<string[] | null>(null)
  const [selectedGoalId, setSelectedGoalId] = createSignal<number | null>(null)
  const [favoriteOnly, setFavoriteOnly] = createSignal<boolean>(
    RANDOM_SONG_SELECTOR_DEFAULTS.favoriteOnly
  )
  const [playStatus, setPlayStatus] = createSignal<RandomSongPlayStatusFilter>('all')
  const [bestFrame, setBestFrame] = createSignal<RandomSongBestFrameFilter>('all')
  const [selectedLamps, setSelectedLamps] = createSignal<RandomSongLampFilter[]>([
    ...RANDOM_SONG_LAMP_VALUES,
  ])
  const [minScore, setMinScore] = createSignal<string>(RANDOM_SONG_SELECTOR_DEFAULTS.minScore)
  const [maxScore, setMaxScore] = createSignal<string>(RANDOM_SONG_SELECTOR_DEFAULTS.maxScore)
  const [showRecord, setShowRecord] = createSignal<boolean>(
    RANDOM_SONG_SELECTOR_DEFAULTS.showRecord
  )
  const [filterInitialized, setFilterInitialized] = createSignal(false)
  const [resultsRestored, setResultsRestored] = createSignal(false)
  const [results, setResults] = createSignal<RandomSongCandidate[]>([])

  const allCandidates = createMemo(() => {
    const versions = options.versions()
    if (!versions) return []

    return buildRandomSongCandidates(options.songs(), versions)
  })
  const genreOptions = createMemo(() =>
    [...new Set(allCandidates().map((candidate) => candidate.genre))].sort((left, right) =>
      left.localeCompare(right, 'ja')
    )
  )
  const versionOptions = createMemo(() => {
    const candidateVersions = new Set(allCandidates().map((candidate) => candidate.version))
    // 候補の解決は全件で行い、未来名の候補が公開済み選択肢から外れる。
    return getReleasedVersionShortNames(sortVersionsNewestFirst(options.versions() ?? [])).filter(
      (version) => candidateVersions.has(version)
    )
  })
  const parsedMinConst = createMemo(() => parseOptionalRandomSongDecimal(minConst()))
  const parsedMaxConst = createMemo(() => parseOptionalRandomSongDecimal(maxConst()))
  const parsedMinScore = createMemo(() => parseOptionalRandomSongDecimal(minScore()))
  const parsedMaxScore = createMemo(() => parseOptionalRandomSongDecimal(maxScore()))
  const parsedCount = createMemo(() => parseRandomSongDrawCount(count()))

  /**
   * 自分のレコード絞り込みが初期条件から変更されているかを返す。
   *
   * @returns いずれかのレコード絞り込み条件が有効な場合は true。
   */
  const isRecordFilterActive = createMemo(
    () =>
      playStatus() !== 'all' ||
      bestFrame() !== 'all' ||
      parsedMinScore() !== null ||
      parsedMaxScore() !== null ||
      selectedLamps().length !== RANDOM_SONG_LAMP_VALUES.length
  )

  const recordsByChartKey = createMemo(() =>
    createRandomSongRecordMap(options.recordData()?.records ?? [])
  )
  const bestChartKeys = createMemo(
    () => new Set(createRandomSongRecordMap(options.recordData()?.bestRecords ?? []).keys())
  )
  const hasMyRecordData = createMemo(() => options.recordData() !== undefined)

  const selectableGoals = createMemo(() =>
    (options.goalData()?.goals ?? []).filter(isRandomSongGoalFilterAvailable)
  )
  const selectedGoal = createMemo(() =>
    selectableGoals().find((goal) => goal.id === selectedGoalId())
  )
  /** @returns 目標を解決できるかに関わらず、適用中の目標IDがあれば true。 */
  const isGoalFilterActive = () => selectedGoalId() !== null

  const hasMyFavoriteData = createMemo(() => options.favoriteSongIds() !== undefined)

  /**
   * 自分のレコード表示が現在有効かどうかを返します。
   *
   * @returns レコード取得済みかつ表示設定が有効な場合は true。
   */
  const shouldShowRecord = createMemo(() => hasMyRecordData() && showRecord())

  const constRangeError = createMemo(() => {
    const min = parsedMinConst()
    const max = parsedMaxConst()

    if (
      (minConst().trim() !== '' && (min === null || Number.isNaN(min))) ||
      (maxConst().trim() !== '' && (max === null || Number.isNaN(max))) ||
      (min !== null && max !== null && min > max)
    ) {
      return RANDOM_SONG_SELECTOR_VALIDATION.invalidConstRangeMessage
    }

    return null
  })
  const scoreRangeError = createMemo(() => {
    const scoreMin = parsedMinScore()
    const scoreMax = parsedMaxScore()

    if (
      (minScore().trim() !== '' && (scoreMin === null || Number.isNaN(scoreMin))) ||
      (maxScore().trim() !== '' && (scoreMax === null || Number.isNaN(scoreMax))) ||
      (scoreMin !== null && scoreMax !== null && scoreMin > scoreMax)
    ) {
      return RANDOM_SONG_SELECTOR_VALIDATION.invalidScoreRangeMessage
    }

    return null
  })
  /** @returns 通常の絞り込みで選曲できる譜面。必要なレコードの未取得時は空配列。 */
  const standardFilteredCandidates = createMemo(() => {
    if (isRecordFilterActive() && !hasMyRecordData()) return []

    const basicFilteredCandidates = filterRandomSongCandidates(allCandidates(), {
      difficulties: selectedDifficulties(),
      genres: selectedGenres(),
      versions: resolveReleasedVersionFilterSelection(
        normalizeVersionFilterSelection(selectedVersions(), versionOptions()),
        versionOptions()
      ),
      nameFolders: selectedNameFolders(),
      minConst: parsedMinConst(),
      maxConst: parsedMaxConst(),
    })
    const favoriteFilteredCandidates = filterRandomSongCandidatesByFavorite(
      basicFilteredCandidates,
      options.favoriteSongIds() ?? EMPTY_FAVORITE_SONG_IDS,
      favoriteOnly()
    )

    if (!hasMyRecordData()) return favoriteFilteredCandidates

    return filterRandomSongCandidatesByRecord(
      favoriteFilteredCandidates,
      recordsByChartKey(),
      bestChartKeys(),
      {
        playStatus: playStatus(),
        bestFrame: bestFrame(),
        minScore: parsedMinScore(),
        maxScore: parsedMaxScore(),
        lamps: selectedLamps(),
      }
    )
  })
  /** @returns 適用中の条件を満たす譜面。適用中の目標を解決できない場合は空配列。 */
  const filteredCandidates = createMemo(() => {
    if (!isGoalFilterActive()) return standardFilteredCandidates()

    const goal = selectedGoal()
    const goalData = options.goalData()
    const versions = options.versions()
    if (!goal || !goalData || !versions || !hasMyRecordData()) return []

    return filterRandomSongCandidatesByGoal(
      allCandidates(),
      recordsByChartKey(),
      goal,
      goalData.options,
      versions
    )
  })

  const weights = createRandomSongSelectorWeights({
    allCandidates,
    candidates: standardFilteredCandidates,
    selectedDifficulties,
  })
  /** @returns 選曲に必要なデータまたは入力のエラー。選曲可能な場合は null。 */
  const validationMessage = createMemo(() => {
    if (isGoalFilterActive() && !selectedGoal()) {
      return RANDOM_SONG_SELECTOR_VALIDATION.unavailableGoalMessage
    }
    if ((isGoalFilterActive() || isRecordFilterActive()) && !hasMyRecordData()) {
      return RANDOM_SONG_SELECTOR_VALIDATION.unavailableRecordMessage
    }
    if (parsedCount() === null) return RANDOM_SONG_SELECTOR_VALIDATION.invalidCountMessage
    if (isGoalFilterActive()) return null
    return (
      constRangeError() ??
      scoreRangeError() ??
      (weights.hasInvalidWeights() ? RANDOM_SONG_SELECTOR_VALIDATION.invalidWeightMessage : null)
    )
  })

  createEffect(() => {
    if (filterInitialized()) return

    const genres = genreOptions()
    const versions = versionOptions()
    if (genres.length === 0 || versions.length === 0) return

    untrack(() => {
      setSelectedGenres(genres)
      setSelectedVersions(null)
      setFilterInitialized(true)
    })
  })

  // 先行表示したキャッシュの一覧には最新の譜面がない場合があるため、保存済み結果の復元と照合は再検証後に行う。
  createEffect(() => {
    if (resultsRestored() || !options.songsReady()) return

    const candidates = allCandidates()
    if (candidates.length === 0) return

    untrack(() => {
      setResults(restoreRandomSongResults(candidates, readStoredRandomSongResultKeys()))
      setResultsRestored(true)
    })
  })

  createEffect(() => {
    const candidates = allCandidates()
    if (!options.songsReady() || !untrack(resultsRestored) || untrack(results).length === 0) return

    setResults((previous) =>
      restoreRandomSongResults(candidates, previous.map(createRandomSongCandidateKey))
    )
  })

  createEffect(() => {
    if (!resultsRestored()) return

    writeStoredRandomSongResults(results())
  })

  /**
   * 現在の条件でランダム選曲を実行する。
   *
   * @returns なし。
   */
  const handleDraw = (): void => {
    const drawCount = parsedCount()
    if (drawCount === null || validationMessage() !== null || !options.songsReady()) return

    setResults(
      drawRandomSongs(
        filteredCandidates(),
        drawCount,
        isGoalFilterActive() ? {} : weights.randomSongWeight()
      )
    )
  }

  /**
   * プレイ状況、ベスト枠、スコア、ランプの条件を初期状態へ戻す。
   * @returns なし。
   */
  const clearRecordFilters = (): void => {
    batch(() => {
      setPlayStatus('all')
      setBestFrame('all')
      setMinScore(RANDOM_SONG_SELECTOR_DEFAULTS.minScore)
      setMaxScore(RANDOM_SONG_SELECTOR_DEFAULTS.maxScore)
      setSelectedLamps([...RANDOM_SONG_LAMP_VALUES])
    })
  }

  /**
   * 条件を初期状態へ戻す。
   *
   * @returns なし。
   */
  const handleReset = (): void => {
    batch(() => {
      setCount(RANDOM_SONG_SELECTOR_DEFAULTS.count)
      const fullRange = createFullChartConstRange()
      setConstSelection({ constFilterMode: 'level', constRange: fullRange })
      constRangeDraft.sync(fullRange)
      clearRecordFilters()
      setShowRecord(RANDOM_SONG_SELECTOR_DEFAULTS.showRecord)
      setFavoriteOnly(RANDOM_SONG_SELECTOR_DEFAULTS.favoriteOnly)
      setSelectedDifficulties([...RANDOM_SONG_SELECTOR_DEFAULT_DIFFICULTIES])
      setSelectedGenres(genreOptions())
      setSelectedVersions(null)
      setSelectedNameFolders(null)
      setSelectedGoalId(null)
      weights.reset()
      setResults([])
      // 復元前にクリアした場合も、保存済みの結果を後から復元しない。
      setResultsRestored(true)
    })
  }

  /**
   * 難易度絞り込みをOP対象と通常難易度が同時選択されない形で切り替える。
   *
   * @param difficulty - 切り替える難易度絞り込み値。
   * @returns なし。
   */
  const handleDifficultyFilterToggle = (difficulty: RandomSongDifficultyFilter): void => {
    setSelectedDifficulties((current) => toggleOverPowerTargetDifficulty(current, difficulty))
  }

  /**
   * 選曲候補に対応する自分のレコードを取得する。
   *
   * @param candidate - 選曲結果の譜面候補。
   * @returns 対応するユーザーレコード。未取得または未存在の場合は undefined。
   */
  const recordForCandidate = (candidate: RandomSongCandidate): PlayerRecordDTO | undefined =>
    recordsByChartKey().get(createRandomSongCandidateKey(candidate))

  return {
    basic: {
      count,
      setCount,
      favoriteOnly,
      setFavoriteOnly,
      hasMyFavoriteData,
      selectedDifficulties,
      handleDifficultyFilterToggle,
      genreOptions,
      selectedGenres,
      setSelectedGenres,
      versionOptions,
      selectedVersions,
      setSelectedVersions,
      selectedNameFolders,
      setSelectedNameFolders,
      constRangeField: constRangeDraft.fieldProps,
      constRangeError,
    },
    record: {
      clearRecordFilters,
      isRecordFilterActive,
      hasMyRecordData,
      playStatus,
      setPlayStatus,
      bestFrame,
      setBestFrame,
      minScore,
      setMinScore,
      maxScore,
      setMaxScore,
      scoreRangeError,
      selectedLamps,
      setSelectedLamps,
    },
    goal: {
      selectableGoals,
      selectedGoalId,
      setSelectedGoalId,
      isGoalFilterActive,
    },
    weights,
    filteredCandidates,
    validationMessage,
    handleDraw,
    handleReset,
    results: {
      results,
      shouldShowRecord,
      hasMyRecordData,
      setShowRecord,
      recordForCandidate,
    },
  }
}

/** ランダム選曲の各セクションに渡す状態と操作。 */
export type RandomSongSelectorModel = ReturnType<typeof createRandomSongSelectorModel>
