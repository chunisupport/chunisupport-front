import { Button } from '@kobalte/core/button'
import { Slider } from '@kobalte/core/slider'
import { createQuery } from '@tanstack/solid-query'
import ArrowRight from 'lucide-solid/icons/arrow-right'
import Calculator from 'lucide-solid/icons/calculator'
import Minus from 'lucide-solid/icons/minus'
import Plus from 'lucide-solid/icons/plus'
import RotateCcw from 'lucide-solid/icons/rotate-ccw'
import type { Component } from 'solid-js'
import { createEffect, createMemo, createSignal, For, Show } from 'solid-js'
import { AppButton, AppIconButton } from '../../components/common/AppButton'
import { AppTabContent, UnderlineTabs } from '../../components/common/AppTabs'
import { NormalizedTextField } from '../../components/common/NormalizedTextField'
import { SCORE_RANK_TEXT_CLASS } from '../../components/common/record/recordStyleClasses'
import { ScoreField } from '../../components/common/ScoreField'
import { OwnDataNotice } from '../../components/LoginRequiredState'
import { CHART_CONST_MAX, CHART_CONST_MIN, SINGLE_RATING_MAX } from '../../constants/chart'
import { RATING_SLOT_COUNT } from '../../constants/rating'
import { RATING_CALCULATOR_PATH } from '../../constants/routes'
import { getToolLink } from '../../constants/tools'
import { createPlayerDataStatus } from '../../hooks/createPlayerDataStatus'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { userRatingQueryOptions } from '../../queries/users'
import type { UserRatingDTO } from '../../types/api'
import { formatChartConst } from '../../utils/chartConstFormat'
import { formatInteger } from '../../utils/numberFormat'
import {
  clampNumber,
  normalizeChartConstRangeInput,
  normalizeHundredthsInput,
  normalizeNonNegativeDecimalInput,
  parseCommittedNumberInput,
} from '../../utils/rangeInput'
import {
  buildRequiredScoresByConstant,
  calculateBestAverageFromOverall,
  calculateFrameInsertionPreview,
  calculateMinScoreForSingleRating,
  calculateNewAverageFromOverall,
  calculateOverallFromFrames,
  calculateSingleRatingFromScore,
  calculateTargetRatingPlan,
  type FrameSlotInsertionPreview,
} from '../../utils/ratingCalculator'
import { formatPlayerRating, formatRatingFixed2 } from '../../utils/ratingFormat'
import { getScoreRank } from '../../utils/scoreRank'
import {
  FRAME_RATING_DEFAULTS,
  type FrameCalculatorSolvedField,
  QUICK_RATING_BONUS_PRESETS,
  QUICK_SCORE_PRESETS,
  QUICK_TARGET_OVERALL_DELTAS,
  RATING_CALCULATOR_COPY,
  RATING_CALCULATOR_TABS,
  type RatingCalculatorTab,
  SINGLE_RATING_DEFAULTS,
  type SingleRatingCalculationSource,
} from './ratingCalculator.constants'

const NUMERIC_INPUT_CLASS =
  'h-12 w-full min-w-0 rounded-md border border-border-strong bg-input-bg px-3 text-right font-jost text-lg font-medium tabular-nums text-text hover:border-input-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring'

const CHART_CONST_INPUT_CLASS =
  'h-10 w-28 min-w-0 rounded-md border border-border-strong bg-input-bg px-3 text-right font-jost text-base font-medium tabular-nums text-text hover:border-input-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring'

/**
 * 小数点以下4桁までの非負レーティング入力を正規化する。
 *
 * @param value - 入力欄の文字列。
 * @returns 受け入れる場合は正規化済み文字列、不正な場合は null。
 */
const normalizePlayerRatingInput = (value: string): string | null => {
  const normalized = normalizeNonNegativeDecimalInput(value)
  if (normalized === null) return null
  const [, fraction = ''] = normalized.split('.')
  if (fraction.length > FRAME_RATING_DEFAULTS.ratingInputDecimalPlaces) return null
  const parsed = parseCommittedNumberInput(normalized)
  if (parsed !== undefined && parsed > FRAME_RATING_DEFAULTS.ratingInputMax) {
    return FRAME_RATING_DEFAULTS.ratingInputMax.toFixed(
      FRAME_RATING_DEFAULTS.ratingInputDecimalPlaces
    )
  }
  return normalized
}

/**
 * 符号付きで小数点以下2桁の差分文字列を整形する。
 *
 * @param value - 差分値。
 * @returns 符号付きの差分表示。
 */
const formatSignedFixed2 = (value: number): string => {
  const sign = value > 0 ? '+' : value < 0 ? '-' : ''
  return `${sign}${formatRatingFixed2(Math.abs(value))}`
}

/**
 * 符号付きで小数点以下4桁の差分文字列を整形する。
 *
 * @param value - 差分値。
 * @returns 符号付きの差分表示。
 */
const formatSignedFixed4 = (value: number): string => {
  const sign = value > 0 ? '+' : value < 0 ? '-' : ''
  return `${sign}${formatPlayerRating(Math.abs(value))}`
}

/**
 * 入力／算出／逆算の状態バッジを表示する。
 *
 * @param props - バッジ種別。
 * @returns 状態を示すラベル要素。
 */
const FieldRoleBadge: Component<{
  role: 'input' | 'calculated' | 'reverse'
}> = (props) => {
  const badgeClass = () => {
    switch (props.role) {
      case 'input':
        return 'bg-surface-muted text-text-muted border-border'
      case 'calculated':
        return 'bg-success-bg text-success border-success/30'
      case 'reverse':
        return 'bg-action-primary/15 text-action-primary border-action-primary/30'
    }
  }

  const label = () => {
    switch (props.role) {
      case 'input':
        return RATING_CALCULATOR_COPY.inputBadge
      case 'calculated':
        return RATING_CALCULATOR_COPY.calculatedBadge
      case 'reverse':
        return RATING_CALCULATOR_COPY.reverseCalculatedBadge
    }
  }

  return (
    <span
      class={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${badgeClass()}`}
    >
      {label()}
    </span>
  )
}

/**
 * 1枠分の枠入りプレビューカードを表示する。
 *
 * @param props - 枠名と枠入り試算結果。
 * @returns 順位・枠下限差・総合レート変動を示すカード。
 */
const FrameInsertionCard: Component<{
  title: string
  preview: FrameSlotInsertionPreview
}> = (props) => (
  <div class="rounded-lg border border-border bg-surface p-3">
    <div class="flex items-center justify-between gap-2">
      <span class="text-xs font-medium text-text-muted">{props.title}</span>
      <span
        class={`rounded-full px-2 py-0.5 text-xs font-semibold ${
          props.preview.entersFrame
            ? 'bg-success-bg text-success'
            : 'bg-surface-muted text-text-muted'
        }`}
      >
        {props.preview.entersFrame && props.preview.rank !== null
          ? RATING_CALCULATOR_COPY.rankLabel(props.preview.rank)
          : RATING_CALCULATOR_COPY.outOfFrameLabel}
      </span>
    </div>
    <div class="mt-2 grid grid-cols-2 gap-2 text-xs">
      <div>
        <div class="text-text-muted">{RATING_CALCULATOR_COPY.overallDeltaLabel}</div>
        <div
          class={`font-jost text-base font-semibold tabular-nums ${
            props.preview.overallRatingDelta > 0 ? 'text-success' : 'text-text-muted'
          }`}
        >
          {formatSignedFixed4(props.preview.overallRatingDelta)}
        </div>
      </div>
      <div>
        <div class="text-text-muted">{RATING_CALCULATOR_COPY.floorDiffLabel}</div>
        <div class="font-jost text-base font-semibold tabular-nums text-text">
          {formatSignedFixed2(props.preview.floorDiff)}
        </div>
      </div>
    </div>
  </div>
)

/**
 * スコアと単曲レートの双方向換算・逆算タブを表示する。
 *
 * @param props - ログイン中のユーザーレーティングデータ（未ログイン・未登録時は undefined）。
 * @returns 双方向換算フォーム、枠入りプレビュー、定数別早見表。
 */
const SingleRatingTabPanel: Component<{
  userRating: UserRatingDTO | undefined
}> = (props) => {
  const [chartConstantInput, setChartConstantInput] = createSignal<string>(
    SINGLE_RATING_DEFAULTS.chartConstant
  )
  const [scoreInput, setScoreInput] = createSignal<string>(SINGLE_RATING_DEFAULTS.score)
  const [singleRatingInput, setSingleRatingInput] = createSignal<string>(
    SINGLE_RATING_DEFAULTS.singleRating
  )
  const [source, setSource] = createSignal<SingleRatingCalculationSource>('score')

  const parsedChartConstant = createMemo(() => {
    const parsed = parseCommittedNumberInput(chartConstantInput())
    if (parsed === undefined) return null
    return clampNumber(parsed, CHART_CONST_MIN, CHART_CONST_MAX)
  })

  const parsedScore = createMemo(() => {
    const parsed = parseCommittedNumberInput(scoreInput())
    return parsed === undefined ? null : parsed
  })

  const parsedSingleRating = createMemo(() => {
    const parsed = parseCommittedNumberInput(singleRatingInput())
    return parsed === undefined ? null : parsed
  })

  /** 逆算モード時に到達不能だった場合の理論上限レート。 */
  const unreachableMaxRating = createMemo(() => {
    const chartConstant = parsedChartConstant()
    const targetRating = parsedSingleRating()
    if (source() !== 'rating' || chartConstant === null || targetRating === null) return null
    const result = calculateMinScoreForSingleRating(targetRating, chartConstant)
    return result.status === 'unreachable' ? result.maxRating : null
  })

  /**
   * 譜面定数の変更時に、現在の基準入力側から反対側を再計算する。
   *
   * @param nextConstantText - 新しい譜面定数文字列。
   * @returns なし。
   */
  const syncFromConstant = (nextConstantText: string): void => {
    setChartConstantInput(nextConstantText)
    const nextConstant = parseCommittedNumberInput(nextConstantText)
    if (nextConstant === undefined) return
    const clampedConstant = clampNumber(nextConstant, CHART_CONST_MIN, CHART_CONST_MAX)

    if (source() === 'score') {
      const score = parsedScore()
      if (score !== null) {
        setSingleRatingInput(
          formatRatingFixed2(calculateSingleRatingFromScore(score, clampedConstant))
        )
      }
      return
    }

    const targetRating = parsedSingleRating()
    if (targetRating !== null) {
      const result = calculateMinScoreForSingleRating(targetRating, clampedConstant)
      setScoreInput(result.status === 'reachable' ? String(result.minScore) : '')
    }
  }

  /**
   * 譜面定数を 0.1 刻みで増減する。
   *
   * @param delta - 増減幅（+0.1 または -0.1）。
   * @returns なし。
   */
  const stepChartConstant = (delta: number): void => {
    const current = parsedChartConstant() ?? Number(SINGLE_RATING_DEFAULTS.chartConstant)
    const next = clampNumber(
      Math.round((current + delta) * 10) / 10,
      CHART_CONST_MIN,
      CHART_CONST_MAX
    )
    syncFromConstant(formatChartConst(next))
  }

  /**
   * スコア編集時に単曲レートを更新する。
   *
   * @param nextScoreText - 新しいスコア文字列。
   * @returns なし。
   */
  const handleScoreChange = (nextScoreText: string): void => {
    setSource('score')
    setScoreInput(nextScoreText)
    const score = parseCommittedNumberInput(nextScoreText)
    const chartConstant = parsedChartConstant()
    if (score === undefined || chartConstant === null) {
      setSingleRatingInput('')
      return
    }
    setSingleRatingInput(formatRatingFixed2(calculateSingleRatingFromScore(score, chartConstant)))
  }

  /**
   * 単曲レート編集時に必要スコアを逆算して更新する。
   *
   * @param nextRatingText - 新しい単曲レート文字列。
   * @returns なし。
   */
  const handleSingleRatingChange = (nextRatingText: string): void => {
    setSource('rating')
    setSingleRatingInput(nextRatingText)
    const targetRating = parseCommittedNumberInput(nextRatingText)
    const chartConstant = parsedChartConstant()
    if (targetRating === undefined || chartConstant === null) {
      setScoreInput('')
      return
    }
    const result = calculateMinScoreForSingleRating(targetRating, chartConstant)
    setScoreInput(result.status === 'reachable' ? String(result.minScore) : '')
  }

  /**
   * 計算方向（スコア→単曲レート / 単曲レート→スコア逆算）を反転する。
   *
   * @returns なし。
   */
  const toggleCalculationDirection = (): void => {
    const nextSource: SingleRatingCalculationSource = source() === 'score' ? 'rating' : 'score'
    setSource(nextSource)
    const chartConstant = parsedChartConstant()
    if (chartConstant === null) return

    if (nextSource === 'score') {
      const score = parsedScore()
      if (score !== null) {
        setSingleRatingInput(
          formatRatingFixed2(calculateSingleRatingFromScore(score, chartConstant))
        )
      }
      return
    }

    const targetRating = parsedSingleRating()
    if (targetRating !== null) {
      const result = calculateMinScoreForSingleRating(targetRating, chartConstant)
      setScoreInput(result.status === 'reachable' ? String(result.minScore) : '')
    }
  }

  /** 現在表示している有効な単曲レート（早見表・枠入りプレビュー用）。 */
  const effectiveSingleRating = createMemo(() => {
    const chartConstant = parsedChartConstant()
    if (source() === 'score') {
      const score = parsedScore()
      if (score === null || chartConstant === null) return null
      return calculateSingleRatingFromScore(score, chartConstant)
    }
    return parsedSingleRating()
  })

  /** 現在のスコアに対応するスコアランク。 */
  const currentScoreRank = createMemo(() => {
    const score = parsedScore()
    return score === null ? null : getScoreRank(score)
  })

  /** ログイン中の枠下限値（クイック入力チップ用）。 */
  const ownFrameFloors = createMemo(() => {
    const rating = props.userRating
    if (!rating) return null
    const bestSorted = [...rating.best].sort((a, b) => b.rating - a.rating)
    const newSorted = [...rating.new].sort((a, b) => b.rating - a.rating)
    const bestFloor =
      bestSorted.length >= RATING_SLOT_COUNT.best
        ? (bestSorted[RATING_SLOT_COUNT.best - 1]?.rating ?? null)
        : null
    const newFloor =
      newSorted.length >= RATING_SLOT_COUNT.new
        ? (newSorted[RATING_SLOT_COUNT.new - 1]?.rating ?? null)
        : null
    if (bestFloor === null && newFloor === null) return null
    return { bestFloor, newFloor }
  })

  /** ログイン中の枠入りプレビュー。 */
  const framePreview = createMemo(() => {
    const rating = props.userRating
    const singleRating = effectiveSingleRating()
    if (!rating || singleRating === null) return null
    return calculateFrameInsertionPreview(singleRating, rating)
  })

  /** 定数別必要スコア早見表。 */
  const requiredScoreRows = createMemo(() => {
    const singleRating = effectiveSingleRating()
    const chartConstant = parsedChartConstant()
    if (singleRating === null || chartConstant === null) return []
    return buildRequiredScoresByConstant(
      singleRating,
      chartConstant,
      SINGLE_RATING_DEFAULTS.tableStepRange
    )
  })

  return (
    <div class="mt-4 space-y-5">
      {/* 譜面定数（基準入力） */}
      <section class="rounded-lg border border-border bg-surface p-4">
        <div class="flex flex-wrap items-end gap-2">
          <div>
            <NormalizedTextField
              id="rating-calc-chart-const"
              label={RATING_CALCULATOR_COPY.chartConstantLabel}
              labelClass="mb-1 block text-sm font-medium text-text-muted"
              value={chartConstantInput()}
              inputMode="decimal"
              inputClass={CHART_CONST_INPUT_CLASS}
              normalizeInput={normalizeChartConstRangeInput}
              onChange={syncFromConstant}
              selectOnFocus
            />
          </div>
          <div class="flex items-center gap-1.5">
            <AppIconButton
              type="button"
              tone="surface"
              size="md"
              aria-label={RATING_CALCULATOR_COPY.chartConstantDecreaseAria}
              onClick={() => stepChartConstant(-SINGLE_RATING_DEFAULTS.chartConstantStep)}
            >
              <Minus class="h-4 w-4" aria-hidden="true" />
            </AppIconButton>
            <AppIconButton
              type="button"
              tone="surface"
              size="md"
              aria-label={RATING_CALCULATOR_COPY.chartConstantIncreaseAria}
              onClick={() => stepChartConstant(SINGLE_RATING_DEFAULTS.chartConstantStep)}
            >
              <Plus class="h-4 w-4" aria-hidden="true" />
            </AppIconButton>
          </div>
        </div>
      </section>

      {/* 双方向ペア：スコア ⇔ 単曲レート */}
      <section class="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        {/* スコア側 */}
        <div
          class={`flex flex-col justify-between rounded-lg border p-4 transition-colors ${
            source() === 'rating'
              ? 'border-action-primary/50 bg-surface'
              : 'border-border bg-surface'
          }`}
        >
          <div>
            <div class="mb-2 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-sm font-semibold text-text">
                  {RATING_CALCULATOR_COPY.scoreLabel}
                </span>
                <Show when={currentScoreRank()}>
                  {(rank) => (
                    <span class={`font-jost text-sm font-bold ${SCORE_RANK_TEXT_CLASS[rank()]}`}>
                      {rank()}
                    </span>
                  )}
                </Show>
              </div>
              <FieldRoleBadge role={source() === 'score' ? 'input' : 'reverse'} />
            </div>
            <ScoreField
              id="rating-calc-score"
              label={RATING_CALCULATOR_COPY.scoreLabel}
              labelVariant="srOnly"
              value={scoreInput()}
              inputClass={NUMERIC_INPUT_CLASS}
              onChange={handleScoreChange}
            />
            <Show when={unreachableMaxRating()}>
              {(maxRating) => (
                <p class="mt-2 text-xs font-medium text-danger" role="alert">
                  {RATING_CALCULATOR_COPY.unreachableScoreMessage(formatRatingFixed2(maxRating()))}
                </p>
              )}
            </Show>
          </div>
          <div class="mt-3 flex flex-wrap gap-1.5">
            <For each={QUICK_SCORE_PRESETS}>
              {(preset) => (
                <AppButton
                  type="button"
                  variant="surface"
                  size="xs"
                  shape="pill"
                  onClick={() => handleScoreChange(String(preset.score))}
                >
                  {preset.label}
                </AppButton>
              )}
            </For>
          </div>
        </div>

        {/* 中央の双方向インジケーター（クリックで計算方向を反転） */}
        <div class="flex items-center justify-center py-1 sm:px-1">
          <Button
            type="button"
            aria-label={RATING_CALCULATOR_COPY.toggleDirectionAria}
            onClick={toggleCalculationDirection}
            class={`inline-flex h-12 w-12 items-center justify-center rounded-full border-2 shadow-sm transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
              source() === 'score'
                ? 'border-success/50 bg-success-bg text-success hover:bg-success/20'
                : 'border-action-primary/50 bg-action-primary/15 text-action-primary hover:bg-action-primary/25'
            }`}
          >
            <ArrowRight
              class={`h-7 w-7 stroke-[2.5] transition-transform duration-300 ease-out ${
                source() === 'score' ? 'rotate-90 sm:rotate-0' : '-rotate-90 sm:rotate-180'
              }`}
              aria-hidden="true"
            />
          </Button>
        </div>

        {/* 単曲レート側 */}
        <div
          class={`flex flex-col justify-between rounded-lg border p-4 transition-colors ${
            source() === 'score' ? 'border-success/50 bg-surface' : 'border-border bg-surface'
          }`}
        >
          <div>
            <div class="mb-2 flex items-center justify-between gap-2">
              <span class="text-sm font-semibold text-text">
                {RATING_CALCULATOR_COPY.singleRatingLabel}
              </span>
              <FieldRoleBadge role={source() === 'rating' ? 'input' : 'calculated'} />
            </div>
            <NormalizedTextField
              id="rating-calc-single-rating"
              label={RATING_CALCULATOR_COPY.singleRatingLabel}
              labelClass="sr-only"
              value={singleRatingInput()}
              inputMode="decimal"
              inputClass={NUMERIC_INPUT_CLASS}
              normalizeInput={(value) => normalizeHundredthsInput(value, SINGLE_RATING_MAX)}
              onChange={handleSingleRatingChange}
              selectOnFocus
            />
          </div>
          <div class="mt-3 flex flex-wrap gap-1.5">
            <Show
              when={ownFrameFloors()}
              fallback={
                <For each={QUICK_RATING_BONUS_PRESETS}>
                  {(preset) => (
                    <AppButton
                      type="button"
                      variant="surface"
                      size="xs"
                      shape="pill"
                      onClick={() => {
                        const base =
                          parsedChartConstant() ?? Number(SINGLE_RATING_DEFAULTS.chartConstant)
                        handleSingleRatingChange(formatRatingFixed2(base + preset.bonus))
                      }}
                    >
                      {preset.label}
                    </AppButton>
                  )}
                </For>
              }
            >
              {(floors) => (
                <>
                  <Show when={floors().bestFloor !== null}>
                    <AppButton
                      type="button"
                      variant="surface"
                      size="xs"
                      shape="pill"
                      onClick={() =>
                        handleSingleRatingChange(formatRatingFixed2(floors().bestFloor ?? 0))
                      }
                    >
                      {RATING_CALCULATOR_COPY.bestFloorChipPrefix}{' '}
                      <span class="font-jost tabular-nums">
                        {formatRatingFixed2(floors().bestFloor ?? 0)}
                      </span>
                    </AppButton>
                  </Show>
                  <Show when={floors().newFloor !== null}>
                    <AppButton
                      type="button"
                      variant="surface"
                      size="xs"
                      shape="pill"
                      onClick={() =>
                        handleSingleRatingChange(formatRatingFixed2(floors().newFloor ?? 0))
                      }
                    >
                      {RATING_CALCULATOR_COPY.newFloorChipPrefix}{' '}
                      <span class="font-jost tabular-nums">
                        {formatRatingFixed2(floors().newFloor ?? 0)}
                      </span>
                    </AppButton>
                  </Show>
                </>
              )}
            </Show>
          </div>
        </div>
      </section>

      {/* 枠入りプレビュー（ログイン時のみ） */}
      <Show when={framePreview()}>
        {(preview) => (
          <section class="space-y-2">
            <h2 class="text-sm font-semibold text-text">
              {RATING_CALCULATOR_COPY.framePreviewTitle}
            </h2>
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FrameInsertionCard
                title={RATING_CALCULATOR_COPY.bestFrameLabel}
                preview={preview().best}
              />
              <FrameInsertionCard
                title={RATING_CALCULATOR_COPY.newFrameLabel}
                preview={preview().new}
              />
            </div>
          </section>
        )}
      </Show>

      {/* 定数別 必要スコア早見表 */}
      <Show when={requiredScoreRows().length > 0 && effectiveSingleRating() !== null}>
        <section class="rounded-lg border border-border bg-surface p-4">
          <div class="mb-3 flex items-center justify-between gap-2">
            <h2 class="text-sm font-semibold text-text">
              {RATING_CALCULATOR_COPY.requiredScoresTableTitle}
            </h2>
            <span class="font-jost text-sm font-semibold tabular-nums text-action-primary">
              {formatRatingFixed2(effectiveSingleRating() ?? 0)}
            </span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full border-collapse text-sm">
              <thead>
                <tr class="border-b border-border text-xs text-text-muted">
                  <th class="px-2 py-1.5 text-left font-medium">
                    {RATING_CALCULATOR_COPY.requiredScoresTableConstHeader}
                  </th>
                  <th class="px-2 py-1.5 text-right font-medium">
                    {RATING_CALCULATOR_COPY.requiredScoresTableScoreHeader}
                  </th>
                  <th class="px-2 py-1.5 text-right font-medium">
                    {RATING_CALCULATOR_COPY.requiredScoresTableRankHeader}
                  </th>
                </tr>
              </thead>
              <tbody>
                <For each={requiredScoreRows()}>
                  {(row) => {
                    const formattedConst = formatChartConst(row.chartConstant)
                    return (
                      <tr
                        class={`border-b border-border/60 transition-colors last:border-b-0 hover:bg-surface-hover ${
                          row.isBase ? 'bg-success-bg/60 font-semibold' : ''
                        }`}
                      >
                        <td class="px-2 py-1.5 font-jost tabular-nums text-text">
                          <Button
                            type="button"
                            class="rounded px-1.5 py-0.5 text-left font-jost tabular-nums text-text underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                            aria-label={RATING_CALCULATOR_COPY.applyChartConstantAria(
                              formattedConst
                            )}
                            onClick={() => syncFromConstant(formattedConst)}
                          >
                            {formattedConst}
                          </Button>
                        </td>
                        <td class="px-2 py-1.5 text-right font-jost tabular-nums text-text">
                          <Show
                            when={row.minScore !== null}
                            fallback={
                              <span class="font-sans text-xs text-text-muted">
                                {RATING_CALCULATOR_COPY.unreachableCellLabel}
                              </span>
                            }
                          >
                            {formatInteger(row.minScore ?? 0)}
                          </Show>
                        </td>
                        <td class="px-2 py-1.5 text-right font-jost font-bold">
                          <Show
                            when={row.scoreRank}
                            fallback={
                              <span class="text-text-muted">
                                {RATING_CALCULATOR_COPY.invalidNumberPlaceholder}
                              </span>
                            }
                          >
                            {(rank) => <span class={SCORE_RANK_TEXT_CLASS[rank()]}>{rank()}</span>}
                          </Show>
                        </td>
                      </tr>
                    )
                  }}
                </For>
              </tbody>
            </table>
          </div>
        </section>
      </Show>
    </div>
  )
}

/**
 * 枠平均・目標レートタブを表示する。
 *
 * @param props - ログイン中のユーザーレーティングデータ（未ログイン・未登録時は undefined）。
 * @returns 3項目相互計算フォームと目標レート達成プラン。
 */
const FrameRatingTabPanel: Component<{
  userRating: UserRatingDTO | undefined
}> = (props) => {
  const [overallInput, setOverallInput] = createSignal<string>(FRAME_RATING_DEFAULTS.overallRating)
  const [bestInput, setBestInput] = createSignal<string>(FRAME_RATING_DEFAULTS.bestAverage)
  const [newInput, setNewInput] = createSignal<string>(FRAME_RATING_DEFAULTS.newAverage)
  const [solvedField, setSolvedField] = createSignal<FrameCalculatorSolvedField>('overall')
  const [hasInitializedFromUser, setHasInitializedFromUser] = createSignal(false)

  const [targetOverallInput, setTargetOverallInput] = createSignal<string>(
    FRAME_RATING_DEFAULTS.targetOverallRating
  )
  const [bestWeightPercent, setBestWeightPercent] = createSignal<number>(
    FRAME_RATING_DEFAULTS.bestWeightPercent
  )

  /**
   * 自分の現在レート値で3項目と目標初期値をリセットする。
   *
   * @param rating - ユーザーのレーティングデータ。
   * @returns なし。
   */
  const applyOwnRating = (rating: UserRatingDTO): void => {
    const bestAvg = rating.best_average ?? 0
    const newAvg = rating.new_average ?? 0
    const overall = rating.rating ?? calculateOverallFromFrames(bestAvg, newAvg)
    setSolvedField('overall')
    setBestInput(formatPlayerRating(bestAvg))
    setNewInput(formatPlayerRating(newAvg))
    setOverallInput(formatPlayerRating(overall))
    const nextMilestone = Math.min(Math.ceil((overall + 0.0001) * 10) / 10, SINGLE_RATING_MAX)
    setTargetOverallInput(formatPlayerRating(nextMilestone))
  }

  createEffect(() => {
    const rating = props.userRating
    if (!rating || hasInitializedFromUser()) return
    applyOwnRating(rating)
    setHasInitializedFromUser(true)
  })

  /**
   * 現在の入力2項目から、算出対象1項目を再計算して反映する。
   *
   * @param nextSolved - 算出対象フィールド。
   * @param values - 最新の3項目文字列。
   * @returns なし。
   */
  const recomputeSolvedField = (
    nextSolved: FrameCalculatorSolvedField,
    values: { overall: string; best: string; new: string }
  ): void => {
    const overall = parseCommittedNumberInput(values.overall)
    const best = parseCommittedNumberInput(values.best)
    const newAvg = parseCommittedNumberInput(values.new)

    if (nextSolved === 'overall') {
      if (best === undefined || newAvg === undefined) return
      setOverallInput(formatPlayerRating(calculateOverallFromFrames(best, newAvg)))
      return
    }
    if (nextSolved === 'best') {
      if (overall === undefined || newAvg === undefined) return
      const solved = calculateBestAverageFromOverall(overall, newAvg)
      setBestInput(solved >= 0 ? formatPlayerRating(solved) : '')
      return
    }
    if (overall === undefined || best === undefined) return
    const solved = calculateNewAverageFromOverall(overall, best)
    setNewInput(solved >= 0 ? formatPlayerRating(solved) : '')
  }

  /**
   * 3項目のうちいずれかを編集したとき、算出対象を自動切替・再計算する。
   *
   * @param field - 編集された項目。
   * @param value - 入力文字列。
   * @returns なし。
   */
  const handleFieldChange = (field: FrameCalculatorSolvedField, value: string): void => {
    let nextSolved = solvedField()
    if (field === nextSolved) {
      nextSolved = field === 'overall' ? 'new' : 'overall'
      setSolvedField(nextSolved)
    }

    const nextValues = {
      overall: field === 'overall' ? value : overallInput(),
      best: field === 'best' ? value : bestInput(),
      new: field === 'new' ? value : newInput(),
    }

    if (field === 'overall') setOverallInput(value)
    if (field === 'best') setBestInput(value)
    if (field === 'new') setNewInput(value)

    recomputeSolvedField(nextSolved, nextValues)
  }

  /**
   * 指定項目を算出対象へ切り替え、即座に再計算する。
   *
   * @param field - 新しく算出対象にする項目。
   * @returns なし。
   */
  const selectSolvedField = (field: FrameCalculatorSolvedField): void => {
    setSolvedField(field)
    recomputeSolvedField(field, {
      overall: overallInput(),
      best: bestInput(),
      new: newInput(),
    })
  }

  /** 目標レート達成プランの試算結果。 */
  const targetPlan = createMemo(() => {
    const baseBest = parseCommittedNumberInput(bestInput())
    const baseNew = parseCommittedNumberInput(newInput())
    const targetOverall = parseCommittedNumberInput(targetOverallInput())

    if (baseBest === undefined || baseNew === undefined || targetOverall === undefined) {
      return null
    }

    return calculateTargetRatingPlan({
      currentBestAverage: baseBest,
      currentNewAverage: baseNew,
      targetOverallRating: targetOverall,
      bestWeightPercent: bestWeightPercent(),
    })
  })

  const frameFields: readonly {
    key: FrameCalculatorSolvedField
    id: string
    label: string
    value: () => string
  }[] = [
    {
      key: 'overall',
      id: 'rating-calc-overall',
      label: RATING_CALCULATOR_COPY.overallRatingLabel,
      value: overallInput,
    },
    {
      key: 'best',
      id: 'rating-calc-best-avg',
      label: RATING_CALCULATOR_COPY.bestFrameLabel,
      value: bestInput,
    },
    {
      key: 'new',
      id: 'rating-calc-new-avg',
      label: RATING_CALCULATOR_COPY.newFrameLabel,
      value: newInput,
    },
  ]

  return (
    <div class="mt-4 space-y-5">
      {/* 3項目 相互シミュレーション */}
      <section class="space-y-3">
        <Show when={props.userRating}>
          {(rating) => (
            <div class="flex justify-end">
              <AppButton
                type="button"
                variant="surface"
                size="xs"
                leftIcon={<RotateCcw class="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => applyOwnRating(rating())}
              >
                {RATING_CALCULATOR_COPY.resetToOwnDataButton}
              </AppButton>
            </div>
          )}
        </Show>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <For each={frameFields}>
            {(field) => {
              const isSolved = () => solvedField() === field.key
              return (
                <div
                  class={`flex flex-col justify-between rounded-lg border p-4 transition-colors ${
                    isSolved() ? 'border-action-primary/50 bg-surface' : 'border-border bg-surface'
                  }`}
                >
                  <div>
                    <div class="mb-2 flex items-center justify-between gap-2">
                      <span class="text-sm font-semibold text-text">{field.label}</span>
                      <FieldRoleBadge role={isSolved() ? 'reverse' : 'input'} />
                    </div>
                    <NormalizedTextField
                      id={field.id}
                      label={field.label}
                      labelClass="sr-only"
                      value={field.value()}
                      inputMode="decimal"
                      inputClass={NUMERIC_INPUT_CLASS}
                      normalizeInput={normalizePlayerRatingInput}
                      onChange={(value) => handleFieldChange(field.key, value)}
                      selectOnFocus
                    />
                  </div>
                  <div class="mt-3">
                    <AppButton
                      type="button"
                      variant={isSolved() ? 'primary' : 'surface'}
                      size="xs"
                      fullWidth
                      disabled={isSolved()}
                      onClick={() => selectSolvedField(field.key)}
                    >
                      {isSolved()
                        ? RATING_CALCULATOR_COPY.solvingBadge
                        : RATING_CALCULATOR_COPY.solveTargetButtonLabel}
                    </AppButton>
                  </div>
                </div>
              )
            }}
          </For>
        </div>
      </section>

      {/* 目標レート達成プラン（配分スライダー） */}
      <section class="rounded-lg border border-border bg-surface p-4 space-y-4">
        <h2 class="text-sm font-semibold text-text">{RATING_CALCULATOR_COPY.targetPlanTitle}</h2>

        <div class="space-y-2">
          <div class="max-w-xs">
            <NormalizedTextField
              id="rating-calc-target-overall"
              label={RATING_CALCULATOR_COPY.targetOverallLabel}
              labelClass="mb-1 block text-sm font-medium text-text-muted"
              value={targetOverallInput()}
              inputMode="decimal"
              inputClass={NUMERIC_INPUT_CLASS}
              normalizeInput={normalizePlayerRatingInput}
              onChange={setTargetOverallInput}
              selectOnFocus
            />
          </div>
          <div class="flex flex-wrap gap-1.5">
            <For each={QUICK_TARGET_OVERALL_DELTAS}>
              {(preset) => (
                <AppButton
                  type="button"
                  variant="surface"
                  size="xs"
                  shape="pill"
                  onClick={() => {
                    const base =
                      targetPlan()?.currentOverallRating ??
                      parseCommittedNumberInput(overallInput()) ??
                      Number(FRAME_RATING_DEFAULTS.overallRating)
                    const next = clampNumber(base + preset.delta, 0, SINGLE_RATING_MAX)
                    setTargetOverallInput(formatPlayerRating(next))
                  }}
                >
                  {preset.label}
                </AppButton>
              )}
            </For>
          </div>
        </div>

        <Slider
          class="flex w-full flex-col gap-2"
          minValue={0}
          maxValue={100}
          step={FRAME_RATING_DEFAULTS.weightStep}
          value={[bestWeightPercent()]}
          onChange={(values) => {
            const next = values[0]
            if (typeof next === 'number') setBestWeightPercent(next)
          }}
        >
          <div class="flex items-center justify-between text-xs font-medium text-text-muted">
            <Slider.Label>{RATING_CALCULATOR_COPY.weightSliderLabel}</Slider.Label>
            <div class="flex items-center gap-3 font-jost tabular-nums text-text">
              <span>{RATING_CALCULATOR_COPY.bestWeightLabel(bestWeightPercent())}</span>
              <span>{RATING_CALCULATOR_COPY.newWeightLabel(100 - bestWeightPercent())}</span>
            </div>
          </div>
          <Slider.Track class="relative h-2 w-full rounded-full bg-surface-muted">
            <Slider.Fill class="absolute h-full rounded-full bg-action-primary" />
            <Slider.Thumb class="absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-action-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
              <Slider.Input />
            </Slider.Thumb>
          </Slider.Track>
        </Slider>

        <Show when={targetPlan()}>
          {(plan) => (
            <Show
              when={plan().overallDelta > 0}
              fallback={
                <p class="rounded-md bg-success-bg px-3 py-2 text-sm font-medium text-success">
                  {RATING_CALCULATOR_COPY.targetAlreadyReachedMessage}
                </p>
              }
            >
              <div class="space-y-2">
                <Show when={!plan().isReachable}>
                  <p class="text-xs font-medium text-danger" role="alert">
                    {RATING_CALCULATOR_COPY.targetUnreachableMessage}
                  </p>
                </Show>
                <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div class="rounded-md border border-border bg-surface-muted/40 p-3">
                    <div class="text-xs font-medium text-text-muted">
                      {RATING_CALCULATOR_COPY.bestFrameLabel}
                    </div>
                    <div class="mt-1 font-jost text-xl font-bold tabular-nums text-text">
                      {formatPlayerRating(plan().requiredBestAverage)}
                    </div>
                    <div class="mt-2 flex items-center justify-between text-xs text-text-muted">
                      <span>{RATING_CALCULATOR_COPY.averageDeltaLabel}</span>
                      <span class="font-jost font-semibold tabular-nums text-success">
                        {formatSignedFixed4(plan().bestAverageDelta)}
                      </span>
                    </div>
                    <div class="mt-0.5 flex items-center justify-between text-xs text-text-muted">
                      <span>{RATING_CALCULATOR_COPY.totalDeltaLabel}</span>
                      <span class="font-jost font-semibold tabular-nums text-text">
                        {formatSignedFixed2(plan().bestTotalDelta)}
                      </span>
                    </div>
                  </div>

                  <div class="rounded-md border border-border bg-surface-muted/40 p-3">
                    <div class="text-xs font-medium text-text-muted">
                      {RATING_CALCULATOR_COPY.newFrameLabel}
                    </div>
                    <div class="mt-1 font-jost text-xl font-bold tabular-nums text-text">
                      {formatPlayerRating(plan().requiredNewAverage)}
                    </div>
                    <div class="mt-2 flex items-center justify-between text-xs text-text-muted">
                      <span>{RATING_CALCULATOR_COPY.averageDeltaLabel}</span>
                      <span class="font-jost font-semibold tabular-nums text-success">
                        {formatSignedFixed4(plan().newAverageDelta)}
                      </span>
                    </div>
                    <div class="mt-0.5 flex items-center justify-between text-xs text-text-muted">
                      <span>{RATING_CALCULATOR_COPY.totalDeltaLabel}</span>
                      <span class="font-jost font-semibold tabular-nums text-text">
                        {formatSignedFixed2(plan().newTotalDelta)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </Show>
          )}
        </Show>
      </section>
    </div>
  )
}

/**
 * CHUNITHMのレーティング計算機ページを表示する。
 *
 * スコアと単曲レートの双方向換算・逆算、およびベスト枠・新曲枠を使った
 * 目標レーティングのシミュレーションを提供する。
 *
 * @returns レーティング計算機ページ。
 */
const RatingCalculatorPage: Component = () => {
  const tool = getToolLink(RATING_CALCULATOR_PATH)
  useDocumentTitle(tool.title)

  const [activeTab, setActiveTab] = createSignal<RatingCalculatorTab>('single')
  const { noticeStatus, ownUsername } = createPlayerDataStatus()

  const userRatingQuery = createQuery(() => userRatingQueryOptions(ownUsername() ?? null))

  const userRating = createMemo(() =>
    ownUsername() !== undefined ? userRatingQuery.data : undefined
  )

  return (
    <div class="mx-auto max-w-3xl px-4 py-6">
      <header class="mb-5">
        <div class="flex items-center gap-2">
          <Calculator class="h-6 w-6 text-action-primary" aria-hidden="true" />
          <h1 class="text-2xl font-bold text-text">{tool.title}</h1>
        </div>
        <p class="mt-1 text-sm text-text-muted">{tool.description}</p>
      </header>

      <Show when={noticeStatus()}>
        {(status) => (
          <div class="mb-4">
            <OwnDataNotice status={status()} />
          </div>
        )}
      </Show>

      <UnderlineTabs options={RATING_CALCULATOR_TABS} value={activeTab()} onChange={setActiveTab}>
        <AppTabContent value="single">
          <SingleRatingTabPanel userRating={userRating()} />
        </AppTabContent>
        <AppTabContent value="frame">
          <FrameRatingTabPanel userRating={userRating()} />
        </AppTabContent>
      </UnderlineTabs>
    </div>
  )
}

export default RatingCalculatorPage
