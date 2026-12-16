import type { FrameRatingField } from '../../utils/ratingCalculator'
import { SCORE_RANK_MIN_SCORES, type ScoreRank } from '../../utils/scoreRank'

/** レーティング計算機のタブ一覧。 */
export const RATING_CALCULATOR_TABS = [
  { value: 'single', label: 'スコア ⇔ 単曲レート' },
  { value: 'frame', label: '枠平均・目標レート' },
] as const

/** レーティング計算機のタブ値。 */
export type RatingCalculatorTab = (typeof RATING_CALCULATOR_TABS)[number]['value']

/** 単曲レートタブの基準入力方向。 */
export type SingleRatingCalculationSource = 'score' | 'rating'

/** 枠平均タブで算出対象とする項目。 */
export type FrameCalculatorSolvedField = FrameRatingField

/** 単曲レートタブの初期値。 */
export const SINGLE_RATING_DEFAULTS = {
  chartConstant: '14.5',
  score: '1007500',
  singleRating: '16.50',
  chartConstantStep: 0.1,
  tableStepRange: 5,
} as const

/** 枠平均・目標レートタブの初期値。 */
export const FRAME_RATING_DEFAULTS = {
  bestAverage: '16.0000',
  newAverage: '15.5000',
  overallRating: '15.8000',
  targetOverallRating: '16.0000',
  bestWeightPercent: 60,
  weightStep: 5,
  ratingInputMax: 20,
  ratingInputDecimalPlaces: 4,
} as const

/** スコア入力欄のクイック入力プリセット。 */
export const QUICK_SCORE_PRESETS: readonly { label: ScoreRank; score: number }[] = [
  { label: 'SS+', score: SCORE_RANK_MIN_SCORES['SS+'] },
  { label: 'SSS', score: SCORE_RANK_MIN_SCORES.SSS },
  { label: 'SSS+', score: SCORE_RANK_MIN_SCORES['SSS+'] },
]

/** 未ログイン時に単曲レート欄へ表示する定数加算プリセット。 */
export const QUICK_RATING_BONUS_PRESETS: readonly { label: string; bonus: number }[] = [
  { label: '+1.00', bonus: 1.0 },
  { label: '+1.50', bonus: 1.5 },
  { label: '+2.00', bonus: 2.0 },
  { label: '+2.15', bonus: 2.15 },
]

/** 目標総合レートのクイック加算プリセット。 */
export const QUICK_TARGET_OVERALL_DELTAS: readonly { label: string; delta: number }[] = [
  { label: '+0.05', delta: 0.05 },
  { label: '+0.10', delta: 0.1 },
  { label: '+0.25', delta: 0.25 },
  { label: '+0.50', delta: 0.5 },
]

/** レーティング計算機の表示文言。 */
export const RATING_CALCULATOR_COPY = {
  chartConstantLabel: '譜面定数',
  chartConstantDecreaseAria: '譜面定数を0.1下げる',
  chartConstantIncreaseAria: '譜面定数を0.1上げる',
  scoreLabel: 'スコア',
  singleRatingLabel: '単曲レート',
  inputBadge: '入力',
  calculatedBadge: '算出',
  reverseCalculatedBadge: '逆算',
  bestFloorChipPrefix: 'ベスト枠下限',
  newFloorChipPrefix: '新曲枠下限',
  unreachableScoreMessage: (maxRating: string): string =>
    `この譜面定数では到達不能（上限 ${maxRating}）`,
  framePreviewTitle: '枠入りプレビュー',
  bestFrameLabel: 'ベスト枠 (30曲)',
  newFrameLabel: '新曲枠 (20曲)',
  overallRatingLabel: '総合レート',
  outOfFrameLabel: '枠外',
  rankLabel: (rank: number): string => `${rank}位相当`,
  overallDeltaLabel: '総合レート変動',
  floorDiffLabel: '枠下限差',
  requiredScoresTableTitle: '定数別 必要スコア早見表',
  requiredScoresTableConstHeader: '定数',
  requiredScoresTableScoreHeader: '必要スコア',
  requiredScoresTableRankHeader: 'ランク',
  unreachableCellLabel: '到達不能',
  solveTargetButtonLabel: '算出対象にする',
  solvingBadge: '算出中',
  resetToOwnDataButton: '自分の現在値に戻す',
  targetPlanTitle: '目標レート達成プラン',
  targetOverallLabel: '目標総合レート',
  weightSliderLabel: 'ベスト枠 / 新曲枠の配分',
  bestWeightLabel: (percent: number): string => `ベスト枠 ${percent}%`,
  newWeightLabel: (percent: number): string => `新曲枠 ${percent}%`,
  averageDeltaLabel: '平均増加',
  totalDeltaLabel: '枠合計増加',
  targetAlreadyReachedMessage: 'すでに目標に到達しています',
  targetUnreachableMessage: '理論上限を超える配分です',
  invalidNumberPlaceholder: '-',
  applyChartConstantAria: (chartConstant: string): string => `譜面定数 ${chartConstant} を適用`,
  toggleDirectionAria: 'スコアから計算と単曲レートから逆算を切り替える',
} as const
