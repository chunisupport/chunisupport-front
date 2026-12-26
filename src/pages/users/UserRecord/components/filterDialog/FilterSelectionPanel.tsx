import { TextField } from '@kobalte/core/text-field'
import type { Component } from 'solid-js'
import { createEffect, createSignal, Show } from 'solid-js'
import ChartConstRangeField from '../../../../../components/common/ChartConstRangeField'
import { NameFolderFilterMultiSelect } from '../../../../../components/common/DomainMultiSelect'
import { FILTER_DIALOG_FIELD_INPUT_CLASS } from '../../../../../components/common/filterStyles'
import {
  CHART_CONST_MAX,
  CHART_CONST_MIN,
  SCORE_MIN,
  SINGLE_RATING_MAX,
  SINGLE_RATING_MIN,
} from '../../../../../constants/chart'
import { normalizePlayerDataDifficulty } from '../../../../../constants/difficulty'
import {
  RECORD_CHAIN_LAMP_OPTIONS,
  RECORD_COMBO_LAMP_OPTIONS,
  RECORD_HARD_LAMP_OPTIONS,
} from '../../../../../constants/recordFilterOptions'
import type { MasterDataDTO, NameFolderDTO, VersionSummaryDTO } from '../../../../../types/api'
import type { ChainLamp } from '../../../../../types/record'
import type { FilterState } from '../../../../../types/recordFilter'
import {
  type ChartLevelLabel,
  getChartLevelFilterBoundary,
  toChartLevelFilterLabel,
} from '../../../../../utils/chartLevel'
import {
  toNullableAllDisplaySelection,
  toNullableAllFilterSelection,
} from '../../../../../utils/filterSelection'
import { toggleArray } from '../../../../../utils/filterValue'
import { sortMasterItemsBySortOrder } from '../../../../../utils/masterData'
import {
  parseNumberInput,
  toInputValue,
  updateOptionalNumberRange,
} from '../../../../../utils/rangeInput'
import { MAX_SCORE } from '../../../../../utils/scoreRank'
import {
  filterReleasedVersions,
  getShortVersionName,
  sortVersionsNewestFirst,
} from '../../../../../utils/versionConverter'
import DateRangeSection from '../../../components/filter/DateRangeSection'
import LampSection from '../../../components/filter/LampSection'
import MultiSelectFilterSection from '../../../components/filter/MultiSelectFilterSection'
import NumericRangeSection from '../../../components/filter/NumericRangeSection'
import ScoreSection from '../../../components/filter/ScoreSection'
import TopPercentRangeSection from '../../../components/filter/TopPercentRangeSection'
import { RECORD_FILTER_NAME_MAX_LENGTH } from '../../../components/savedRecordFilters'
import {
  JUSTICE_COUNT_RANGE_FILTER,
  OVER_POWER_RANGE_FILTER,
  SINGLE_RATING_RANGE_FILTER,
} from '../../../constants/rangeFilters'
import { formatFullChainLampLabel } from '../../../utils/fullChainDisplay'
import type { RecordRangePlaceholders } from '../../../utils/recordRangePlaceholders'
import { filterRankToScore, type ScoreRank, scoreToFilterRank } from '../../../utils/scoreRank'
import DifficultySection from './sections/DifficultySection'

type FilterSelectionPanelProps = {
  open: boolean
  rangePlaceholders?: RecordRangePlaceholders
  filters: FilterState
  /** 編集中フィルターを直前の状態から更新する。 */
  setFilters: (update: (prev: FilterState) => FilterState) => void
  masterData?: MasterDataDTO
  versions?: VersionSummaryDTO[]
  /** 楽曲名順フォルダ一覧（表示順） */
  nameFolders?: NameFolderDTO[]
  defaultFilter: FilterState
  resetKey: number
  /** 編集中のフィルター名。null の場合は編集中でない */
  editingFilterName?: string | null
  /** フィルター名が変更されたときのコールバック */
  onEditingFilterNameChange?: (name: string) => void
  /** お気に入り楽曲設定を開く */
  onOpenFavoriteSongs?: () => void
  /** お気に入り楽曲設定を無効化するか */
  favoriteSongsDisabled?: boolean
  /** 未解禁曲除外フィルターを無効化するか */
  lockedSongsDisabled?: boolean
}

/** フィルター名入力を API の最大文字数に丸める */
const limitNameInput = (value: string): string =>
  Array.from(value).slice(0, RECORD_FILTER_NAME_MAX_LENGTH).join('')

/** 通常のフィルターダイアログ上で Select の選択肢を前面に表示する z-index クラス */
const FILTER_SELECT_CONTENT_Z_INDEX_CLASS = 'z-60'

/**
 * プレイヤーレコードのフィルター条件を選択するパネルを描画する。
 *
 * @param props - フィルター状態、マスターデータ、リセット状態を含むパネル設定。
 * @returns フィルター条件を編集するための選択パネル。
 */
const FilterSelectionPanel: Component<FilterSelectionPanelProps> = (props) => {
  const [scoreRankMin, setScoreRankMin] = createSignal('0点')
  const [scoreRankMax, setScoreRankMax] = createSignal('SSS+')
  const [constLevelMin, setConstLevelMin] = createSignal('1')
  const [constLevelMax, setConstLevelMax] = createSignal('16')
  const [constMinInput, setConstMinInput] = createSignal(toInputValue(props.filters.const.min))
  const [constMaxInput, setConstMaxInput] = createSignal(toInputValue(props.filters.const.max))
  const [scoreMinInput, setScoreMinInput] = createSignal(toInputValue(props.filters.score.min))
  const [scoreMaxInput, setScoreMaxInput] = createSignal(toInputValue(props.filters.score.max))
  const [justiceCountMinInput, setJusticeCountMinInput] = createSignal(
    toInputValue(props.filters.justiceCount.min)
  )
  const [ratingMinInput, setRatingMinInput] = createSignal(toInputValue(props.filters.rating.min))
  const [ratingMaxInput, setRatingMaxInput] = createSignal(toInputValue(props.filters.rating.max))
  const [justiceCountMaxInput, setJusticeCountMaxInput] = createSignal(
    toInputValue(props.filters.justiceCount.max)
  )
  const [overPowerMinInput, setOverPowerMinInput] = createSignal(
    toInputValue(props.filters.overPower.min)
  )
  const [overPowerMaxInput, setOverPowerMaxInput] = createSignal(
    toInputValue(props.filters.overPower.max)
  )
  const [updatedAtMinInput, setUpdatedAtMinInput] = createSignal(props.filters.updatedAt.min)
  const [updatedAtMaxInput, setUpdatedAtMaxInput] = createSignal(props.filters.updatedAt.max)

  // フィルターダイアログが開かれた時にフィルター状態を同期
  createEffect(() => {
    if (!props.open) return
    setConstMinInput(toInputValue(props.filters.const.min))
    setConstMaxInput(toInputValue(props.filters.const.max))
    setScoreMinInput(toInputValue(props.filters.score.min))
    setScoreMaxInput(toInputValue(props.filters.score.max))
    setJusticeCountMinInput(toInputValue(props.filters.justiceCount.min))
    setJusticeCountMaxInput(toInputValue(props.filters.justiceCount.max))
    setRatingMinInput(toInputValue(props.filters.rating.min))
    setRatingMaxInput(toInputValue(props.filters.rating.max))
    setOverPowerMinInput(toInputValue(props.filters.overPower.min))
    setOverPowerMaxInput(toInputValue(props.filters.overPower.max))
    setUpdatedAtMinInput(props.filters.updatedAt.min)
    setUpdatedAtMaxInput(props.filters.updatedAt.max)
    setConstLevelMin(toChartLevelFilterLabel(props.filters.const.min))
    setConstLevelMax(toChartLevelFilterLabel(props.filters.const.max))
    setScoreRankMin(scoreToFilterRank(props.filters.score.min))
    setScoreRankMax(scoreToFilterRank(props.filters.score.max))
  })

  /** 定数入力モードの変更時に内部値を同期 */
  const handleConstFilterModeChange = (mode: 'level' | 'number') => {
    // レベル->定数の場合
    if (mode === 'number') {
      // 内部の保持値をそのままセット
      setConstMinInput(toInputValue(props.filters.const.min))
      setConstMaxInput(toInputValue(props.filters.const.max))
      // フィルター状態を更新
      props.setFilters((prev) => ({
        ...prev,
        constFilterMode: mode,
      }))
      return
    }
    // 定数->レベルの場合
    // 内部の保持値を変換してセット
    const nextMinLevel = toChartLevelFilterLabel(props.filters.const.min)
    const nextMaxLevel = toChartLevelFilterLabel(props.filters.const.max)
    const nextMinValue = getChartLevelFilterBoundary(nextMinLevel, 'min')
    const nextMaxValue = getChartLevelFilterBoundary(nextMaxLevel, 'max')
    setConstLevelMin(nextMinLevel)
    setConstLevelMax(nextMaxLevel)
    // フィルター状態を更新
    props.setFilters((prev) => ({
      ...prev,
      constFilterMode: mode,
      const: {
        min: nextMinValue,
        max: nextMaxValue,
      },
    }))
  }

  /**
   * 未プレイ除外を切り替える。オンにしたときは未プレイのみを解除する。
   *
   * @param checked - 未プレイ譜面を除外するか。
   * @returns なし。
   */
  const handleExcludeNoPlayChange = (checked: boolean) => {
    props.setFilters((prev) => ({
      ...prev,
      excludeNoPlay: checked,
      unplayedOnly: checked ? false : prev.unplayedOnly,
    }))
  }

  /**
   * 未プレイのみを切り替える。オンにしたときは未プレイ除外を解除する。
   *
   * @param checked - 未プレイ譜面だけを表示するか。
   * @returns なし。
   */
  const handleUnplayedOnlyChange = (checked: boolean) => {
    props.setFilters((prev) => ({
      ...prev,
      unplayedOnly: checked,
      excludeNoPlay: checked ? false : prev.excludeNoPlay,
    }))
  }

  /** 定数入力モードの変更時に内部値を同期 */
  const handleScoreFilterModeChange = (mode: 'number' | 'rank') => {
    // ランク->数値の場合
    if (mode === 'number') {
      // 内部の保持値をそのままセット
      setScoreMinInput(toInputValue(props.filters.score.min))
      setScoreMaxInput(toInputValue(props.filters.score.max))
      // フィルター状態を更新
      props.setFilters((prev) => ({
        ...prev,
        scoreFilterMode: mode,
      }))
      return
    }
    // 数値->ランクの場合
    // 内部の保持値を変換してセット
    const nextMinRank = scoreToFilterRank(props.filters.score.min)
    const nextMaxRank = scoreToFilterRank(props.filters.score.max)
    const nextMinValue = filterRankToScore(nextMinRank, 'min')
    const nextMaxValue = filterRankToScore(nextMaxRank, 'max')
    setScoreRankMin(nextMinRank)
    setScoreRankMax(nextMaxRank)
    // フィルター状態を更新
    props.setFilters((prev) => ({
      ...prev,
      scoreFilterMode: mode,
      score: {
        min: nextMinValue,
        max: nextMaxValue,
      },
    }))
  }

  /** レベル変更時に適切な定数をフィルターにセット */
  const handleConstLevelChange = (type: 'min' | 'max', value: string) => {
    if (type === 'min') {
      setConstLevelMin(value)
      const nextValue = getChartLevelFilterBoundary(value as ChartLevelLabel, 'min')
      setConstMinInput(toInputValue(nextValue))
      props.setFilters((prev) => ({
        ...prev,
        const: {
          ...prev.const,
          min: nextValue,
        },
      }))
      return
    }
    setConstLevelMax(value)
    const nextValue = getChartLevelFilterBoundary(value as ChartLevelLabel, 'max')
    setConstMaxInput(toInputValue(nextValue))
    props.setFilters((prev) => ({
      ...prev,
      const: {
        ...prev.const,
        max: nextValue,
      },
    }))
  }

  /** スコアランク変更時に適切なスコアをフィルターにセット */
  const handleScoreRankChange = (type: 'min' | 'max', value: string) => {
    const nextValue = filterRankToScore(value as ScoreRank, type)
    if (type === 'min') {
      setScoreRankMin(value)
      setScoreMinInput(toInputValue(nextValue))
      props.setFilters((prev) => ({
        ...prev,
        score: {
          ...prev.score,
          min: nextValue,
        },
      }))
      return
    }
    setScoreRankMax(value)
    setScoreMaxInput(toInputValue(nextValue))
    props.setFilters((prev) => ({
      ...prev,
      score: {
        ...prev.score,
        max: nextValue,
      },
    }))
  }

  /** @returns マスターデータを大文字の正規難易度へ変換した選択肢 */
  const difficulties = () =>
    props.masterData?.difficulties.flatMap((difficulty) => {
      const normalized = normalizePlayerDataDifficulty(difficulty.name)
      return normalized ? [normalized] : []
    }) ?? []
  const genres = () => sortMasterItemsBySortOrder(props.masterData?.genres ?? []).map((g) => g.name)
  const versions = () =>
    sortVersionsNewestFirst(filterReleasedVersions(props.versions ?? [])).map((version) =>
      getShortVersionName(version.name)
    )

  /**
   * JUSTICE数の入力値をフィルター状態へ反映する。
   *
   * @param type - 更新対象の範囲端。
   * @param value - 入力欄から受け取った文字列。
   */
  const commitJusticeCountRange = (type: 'min' | 'max', value: string) => {
    const nextRange = updateOptionalNumberRange(
      {
        min: props.filters.justiceCount.min,
        max: props.filters.justiceCount.max,
      },
      type,
      value,
      { min: JUSTICE_COUNT_RANGE_FILTER.min, max: JUSTICE_COUNT_RANGE_FILTER.max, integer: true }
    )
    const nextValue = toInputValue(nextRange[type])
    if (type === 'min') {
      setJusticeCountMinInput(nextValue)
      props.setFilters((prev) => ({
        ...prev,
        justiceCount: {
          ...prev.justiceCount,
          min: nextRange.min,
        },
      }))
      return
    }
    setJusticeCountMaxInput(nextValue)
    props.setFilters((prev) => ({
      ...prev,
      justiceCount: {
        ...prev.justiceCount,
        max: nextRange.max,
      },
    }))
  }

  /**
   * 単曲レートの入力値をフィルター状態へ反映する。
   *
   * @param type - 更新対象の範囲端。
   * @param value - 入力欄から受け取った文字列。
   */
  const commitRatingRange = (type: 'min' | 'max', value: string) => {
    const nextRange = updateOptionalNumberRange(props.filters.rating, type, value, {
      min: SINGLE_RATING_MIN,
      max: SINGLE_RATING_MAX,
      decimalPlaces: SINGLE_RATING_RANGE_FILTER.decimalPlaces,
    })
    const nextValue = toInputValue(nextRange[type])
    if (type === 'min') {
      setRatingMinInput(nextValue)
      props.setFilters((prev) => ({
        ...prev,
        rating: { ...prev.rating, min: nextRange.min },
      }))
      return
    }
    setRatingMaxInput(nextValue)
    props.setFilters((prev) => ({
      ...prev,
      rating: { ...prev.rating, max: nextRange.max },
    }))
  }

  /**
   * OVER POWERの入力値をフィルター状態へ反映する。
   *
   * @param type - 更新対象の範囲端。
   * @param value - 入力欄から受け取った文字列。
   */
  const commitOverPowerRange = (type: 'min' | 'max', value: string) => {
    const nextRange = updateOptionalNumberRange(
      {
        min: props.filters.overPower.min,
        max: props.filters.overPower.max,
      },
      type,
      value,
      {
        min: OVER_POWER_RANGE_FILTER.min,
        max: OVER_POWER_RANGE_FILTER.max,
        decimalPlaces: OVER_POWER_RANGE_FILTER.decimalPlaces,
      }
    )
    const nextValue = toInputValue(nextRange[type])
    if (type === 'min') {
      setOverPowerMinInput(nextValue)
      props.setFilters((prev) => ({
        ...prev,
        overPower: {
          ...prev.overPower,
          min: nextRange.min,
        },
      }))
      return
    }
    setOverPowerMaxInput(nextValue)
    props.setFilters((prev) => ({
      ...prev,
      overPower: {
        ...prev.overPower,
        max: nextRange.max,
      },
    }))
  }

  return (
    <div class="scrollbar-none min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden">
      <Show when={props.editingFilterName != null}>
        <div>
          <span class="block text-sm font-medium mb-1">フィルター名</span>
          <TextField>
            <TextField.Input
              class={`${FILTER_DIALOG_FIELD_INPUT_CLASS} font-sans`}
              maxLength={RECORD_FILTER_NAME_MAX_LENGTH}
              value={props.editingFilterName ?? ''}
              onInput={(event) =>
                props.onEditingFilterNameChange?.(limitNameInput(event.currentTarget.value))
              }
            />
          </TextField>
        </div>
      </Show>
      <DifficultySection
        difficulties={difficulties()}
        selected={props.filters.difficulties}
        opTargetOnly={props.filters.opTargetOnly}
        opTargetType={props.filters.opTargetType}
        favoriteSongsOnly={props.filters.favoriteSongsOnly}
        excludeLockedSongs={props.filters.excludeLockedSongs}
        onToggle={(diff) =>
          props.setFilters((prev) => ({
            ...prev,
            difficulties: toggleArray(prev.difficulties, diff),
          }))
        }
        onOpTargetOnlyChange={(checked) =>
          props.setFilters((prev) => ({
            ...prev,
            opTargetOnly: checked,
          }))
        }
        onOpTargetTypeChange={(type) =>
          props.setFilters((prev) => ({
            ...prev,
            opTargetType: type,
          }))
        }
        onFavoriteSongsOnlyChange={(checked) =>
          props.setFilters((prev) => ({
            ...prev,
            favoriteSongsOnly: checked,
          }))
        }
        onExcludeLockedSongsChange={(checked) =>
          props.setFilters((prev) => ({
            ...prev,
            excludeLockedSongs: checked,
          }))
        }
        onOpenFavoriteSongs={props.onOpenFavoriteSongs}
        favoriteSongsDisabled={props.favoriteSongsDisabled}
        lockedSongsDisabled={props.lockedSongsDisabled}
      />
      <ChartConstRangeField
        constFilterMode={props.filters.constFilterMode}
        minValue={constMinInput()}
        maxValue={constMaxInput()}
        constLevelMin={constLevelMin()}
        constLevelMax={constLevelMax()}
        onMinInput={setConstMinInput}
        onMaxInput={setConstMaxInput}
        onMinCommit={(value) => {
          setConstMinInput(value)
          props.setFilters((prev) => ({
            ...prev,
            const: {
              ...prev.const,
              min: parseNumberInput(value) ?? CHART_CONST_MIN,
            },
          }))
        }}
        onMaxCommit={(value) => {
          setConstMaxInput(value)
          props.setFilters((prev) => ({
            ...prev,
            const: {
              ...prev.const,
              max: parseNumberInput(value) ?? CHART_CONST_MAX,
            },
          }))
        }}
        onConstFilterModeChange={handleConstFilterModeChange}
        onConstLevelChange={handleConstLevelChange}
      />
      <ScoreSection
        scoreFilterMode={props.filters.scoreFilterMode}
        scoreMinInput={scoreMinInput()}
        scoreMaxInput={scoreMaxInput()}
        scoreRankMin={scoreRankMin()}
        scoreRankMax={scoreRankMax()}
        excludeNoPlay={props.filters.excludeNoPlay}
        unplayedOnly={props.filters.unplayedOnly}
        onScoreFilterModeChange={handleScoreFilterModeChange}
        onScoreMinInput={setScoreMinInput}
        onScoreMaxInput={setScoreMaxInput}
        onScoreMinCommit={(value) => {
          setScoreMinInput(value)
          props.setFilters((prev) => ({
            ...prev,
            score: {
              ...prev.score,
              min: parseNumberInput(value) ?? SCORE_MIN,
            },
          }))
        }}
        onScoreMaxCommit={(value) => {
          setScoreMaxInput(value)
          props.setFilters((prev) => ({
            ...prev,
            score: {
              ...prev.score,
              max: parseNumberInput(value) ?? MAX_SCORE,
            },
          }))
        }}
        onScoreRankChange={handleScoreRankChange}
        onExcludeNoPlayChange={handleExcludeNoPlayChange}
        onUnplayedOnlyChange={handleUnplayedOnlyChange}
      />
      <TopPercentRangeSection
        range={props.filters.topPercent}
        observedRange={props.rangePlaceholders?.topPercent}
        onChange={(topPercent) => props.setFilters((prev) => ({ ...prev, topPercent }))}
      />
      <NumericRangeSection
        config={SINGLE_RATING_RANGE_FILTER}
        observedRange={props.rangePlaceholders?.rating}
        minValue={ratingMinInput()}
        maxValue={ratingMaxInput()}
        onMinInput={setRatingMinInput}
        onMaxInput={setRatingMaxInput}
        onMinCommit={(value) => commitRatingRange('min', value)}
        onMaxCommit={(value) => commitRatingRange('max', value)}
      />
      <NumericRangeSection
        config={JUSTICE_COUNT_RANGE_FILTER}
        observedRange={props.rangePlaceholders?.justiceCount}
        minValue={justiceCountMinInput()}
        maxValue={justiceCountMaxInput()}
        onMinInput={setJusticeCountMinInput}
        onMaxInput={setJusticeCountMaxInput}
        onMinCommit={(value) => commitJusticeCountRange('min', value)}
        onMaxCommit={(value) => commitJusticeCountRange('max', value)}
      />
      <NumericRangeSection
        config={OVER_POWER_RANGE_FILTER}
        observedRange={props.rangePlaceholders?.overPower}
        minValue={overPowerMinInput()}
        maxValue={overPowerMaxInput()}
        onMinInput={setOverPowerMinInput}
        onMaxInput={setOverPowerMaxInput}
        onMinCommit={(value) => commitOverPowerRange('min', value)}
        onMaxCommit={(value) => commitOverPowerRange('max', value)}
      />
      <DateRangeSection
        minValue={updatedAtMinInput()}
        maxValue={updatedAtMaxInput()}
        onMinInput={setUpdatedAtMinInput}
        onMaxInput={setUpdatedAtMaxInput}
        onMinCommit={(value) => {
          setUpdatedAtMinInput(value)
          props.setFilters((prev) => ({
            ...prev,
            updatedAt: { ...prev.updatedAt, min: value },
          }))
        }}
        onMaxCommit={(value) => {
          setUpdatedAtMaxInput(value)
          props.setFilters((prev) => ({
            ...prev,
            updatedAt: { ...prev.updatedAt, max: value },
          }))
        }}
      />
      <LampSection
        title="コンボランプ"
        idPrefix="combo-lamp"
        lamps={RECORD_COMBO_LAMP_OPTIONS}
        selected={props.filters.combo_lamp}
        onToggle={(lamp) =>
          props.setFilters((prev) => ({
            ...prev,
            combo_lamp: toggleArray(prev.combo_lamp, lamp).filter(
              (l): l is FilterState['combo_lamp'][number] =>
                l === 'FULL COMBO' ||
                l === 'ALL JUSTICE' ||
                l === 'ALL JUSTICE CRITICAL' ||
                l === null
            ),
          }))
        }
        onExcludeNoPlayChange={handleExcludeNoPlayChange}
      />
      <LampSection
        title="FULL CHAIN"
        idPrefix="chain-lamp"
        lamps={RECORD_CHAIN_LAMP_OPTIONS}
        selected={props.filters.chain_lamp}
        formatLabel={formatFullChainLampLabel}
        onToggle={(lamp) =>
          props.setFilters((prev) => ({
            ...prev,
            chain_lamp: toggleArray(prev.chain_lamp, lamp).filter((l): l is ChainLamp =>
              RECORD_CHAIN_LAMP_OPTIONS.includes(l as ChainLamp)
            ),
          }))
        }
        onExcludeNoPlayChange={handleExcludeNoPlayChange}
      />
      <LampSection
        title="ハードランプ"
        idPrefix="hard-lamp"
        lamps={RECORD_HARD_LAMP_OPTIONS}
        selected={props.filters.hard_lamp}
        onToggle={(lamp) =>
          props.setFilters((prev) => ({
            ...prev,
            hard_lamp: toggleArray(prev.hard_lamp, lamp).filter(
              (l): l is 'FAILED' | 'CLEAR' | 'HARD' | 'BRAVE' | 'ABSOLUTE' | 'CATASTROPHY' | null =>
                l === 'FAILED' ||
                l === 'CLEAR' ||
                l === 'HARD' ||
                l === 'BRAVE' ||
                l === 'ABSOLUTE' ||
                l === 'CATASTROPHY' ||
                l === null
            ),
          }))
        }
        onExcludeNoPlayChange={handleExcludeNoPlayChange}
      />
      <MultiSelectFilterSection
        title="ジャンル"
        options={genres()}
        selected={props.filters.genres}
        placeholder="ジャンルを選択"
        contentZIndexClass={FILTER_SELECT_CONTENT_Z_INDEX_CLASS}
        onChange={(selectedGenres) =>
          props.setFilters((prev) => ({
            ...prev,
            genres: selectedGenres,
          }))
        }
      />
      <MultiSelectFilterSection
        title="バージョン"
        options={versions()}
        selected={toNullableAllDisplaySelection(props.filters.versions, versions())}
        placeholder="バージョンを選択"
        contentZIndexClass={FILTER_SELECT_CONTENT_Z_INDEX_CLASS}
        onChange={(selectedVersions) =>
          props.setFilters((prev) => ({
            ...prev,
            versions: toNullableAllFilterSelection(selectedVersions, versions()),
          }))
        }
      />
      <NameFolderFilterMultiSelect
        nameFolders={props.nameFolders ?? []}
        selected={props.filters.nameFolders}
        labelClass="text-text"
        contentZIndexClass={FILTER_SELECT_CONTENT_Z_INDEX_CLASS}
        onChange={(nameFolders) => props.setFilters((prev) => ({ ...prev, nameFolders }))}
      />
    </div>
  )
}

export default FilterSelectionPanel
