import { THEORETICAL_OVER_POWER_TARGET_LABEL } from '../../constants/chart'
import {
  RANDOM_SONG_OP_TARGET_FILTER,
  type RandomSongDifficultyFilter,
} from '../../utils/randomSongSelector'

/**
 * ランダム選曲ツールの難易度絞り込み表示名。
 */
export const RANDOM_SONG_SELECTOR_DIFFICULTY_FILTER_LABELS = {
  BASIC: 'BASIC',
  ADVANCED: 'ADVANCED',
  EXPERT: 'EXPERT',
  MASTER: 'MASTER',
  ULTIMA: 'ULTIMA',
  [RANDOM_SONG_OP_TARGET_FILTER]: THEORETICAL_OVER_POWER_TARGET_LABEL,
} satisfies Record<RandomSongDifficultyFilter, string>

/**
 * ランダム選曲ツールで使う短い入力項目ラベル。
 */
export const RANDOM_SONG_SELECTOR_FIELD_LABELS = {
  score: 'スコア',
  drawRate: '出やすさ',
} as const

/**
 * ランダム選曲ツールの表示文言。タイトルと説明文はツール一覧の定義を参照すること。
 */
export const RANDOM_SONG_SELECTOR_COPY = {
  goalFilterLabel: '目標で絞る',
  goalFilterDialogTitle: '目標で絞る',
  goalFilterNoneLabel: '絞り込みなし',
  goalFilterCancelLabel: 'キャンセル',
  goalFilterApplyLabel: '適用',
  goalFilterFetchErrorMessage: '目標を取得できませんでした。',
  goalFilterRecordFetchErrorMessage: '目標の未達成状況を取得できませんでした。',
  goalFilterEmptyMessage: '絞り込みに利用できる目標がありません。',
  countLabel: '曲数',
  difficultyLabel: '難易度',
  favoriteOnlyLabel: 'お気に入りからランダム',
  genreLabel: 'ジャンル',
  versionLabel: 'バージョン',
  nameFolderLabel: '楽曲名順',
  advancedSettingsLabel: '高度な設定',
  recordFilterSettingsLabel: '自分のレコードで絞る',
  clearRecordFiltersLabel: 'レコード条件を解除',
  drawRateLabel: RANDOM_SONG_SELECTOR_FIELD_LABELS.drawRate,
  drawRatePercentLabel: '確率',
  mixedWeightPlaceholder: '個別設定',
  difficultyWeightLabel: '難易度別',
  levelWeightLabel: 'レベル別',
  constWeightLabel: '定数別',
  recordVisibleLabel: 'レコードを表示',
  playStatusLabel: 'プレイ状況',
  lampLabel: 'ランプ',
  minScoreLabel: 'スコア 下限',
  maxScoreLabel: 'スコア 上限',
  bestFrameLabel: 'ベスト枠',
  recordFetchErrorMessage: 'レコード情報を取得できませんでした。',
  favoriteFetchErrorMessage: 'お気に入り楽曲を取得できませんでした。',
  drawButtonLabel: '選曲',
  resetButtonLabel: 'クリア',
  resetConfirmTitle: '条件を初期化しますか？',
  resetConfirmDescription: '現在の絞り込みと選曲結果を初期状態に戻します。',
  resetCancelLabel: 'キャンセル',
  resetConfirmLabel: '初期化',
  closeButtonLabel: '閉じる',
  resultLabel: '選曲結果',
  candidateCountLabel: '候補',
  noCandidatesMessage: '条件に合う譜面はありません。',
  noResultsMessage: '選曲すると結果が表示されます。',
} as const
