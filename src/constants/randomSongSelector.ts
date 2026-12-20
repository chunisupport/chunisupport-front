import type { PlayerDataDifficulty } from '../types/api'

/**
 * ランダム選曲結果を保存する sessionStorage キー。
 */
export const RANDOM_SONG_RESULTS_STORAGE_KEY = 'chunisupport:random-song-selector:results'

/**
 * ランダム選曲ツールの初期値。
 */
export const RANDOM_SONG_SELECTOR_DEFAULTS = {
  count: '3',
  minScore: '',
  maxScore: '',
  defaultWeight: '1',
  showRecord: true,
  favoriteOnly: false,
} as const

/**
 * ランダム選曲ツールの初期選択難易度。
 */
export const RANDOM_SONG_SELECTOR_DEFAULT_DIFFICULTIES: PlayerDataDifficulty[] = [
  'MASTER',
  'ULTIMA',
]

/** ランダム選曲を実行できない場合の表示文言。 */
export const RANDOM_SONG_SELECTOR_VALIDATION = {
  invalidCountMessage: '曲数は1以上で入力してください。',
  invalidConstRangeMessage: 'レベル・譜面定数の範囲を確認してください。',
  invalidScoreRangeMessage: 'スコアの範囲を確認してください。',
  invalidWeightMessage:
    '出やすさは0以上の数値で入力してください。倍率の積や重み合計が大きすぎる場合は、倍率を小さくしてください。',
  unavailableGoalMessage: '適用中の目標を確認できないため、選曲できません。',
  unavailableRecordMessage: 'レコード情報を確認できないため、選曲できません。',
  invalidDrawRatePercentLabel: '-',
} as const

/**
 * プレイ状況フィルターの選択肢。
 */
export const RANDOM_SONG_PLAY_STATUS_OPTIONS = [
  { value: 'all', label: 'すべて' },
  { value: 'played', label: 'プレイ済み' },
  { value: 'unplayed', label: '未プレイ' },
] as const

/**
 * ベスト枠フィルターの選択肢。
 */
export const RANDOM_SONG_BEST_FRAME_OPTIONS = [
  { value: 'all', label: 'すべて' },
  { value: 'only', label: 'ベスト枠のみ' },
  { value: 'exclude', label: 'ベスト枠除外' },
] as const

/**
 * ランダム選曲ツールのランプフィルター選択肢。
 */
export const RANDOM_SONG_LAMP_OPTIONS = [
  { value: 'AJC', label: 'AJC' },
  { value: 'AJ', label: 'AJ' },
  { value: 'FC', label: 'FC' },
  { value: 'CATASTROPHY', label: 'CATASTROPHY' },
  { value: 'ABSOLUTE', label: 'ABSOLUTE' },
  { value: 'BRAVE', label: 'BRAVE' },
  { value: 'HARD', label: 'HARD' },
  { value: 'CLEAR', label: 'CLEAR' },
  { value: 'FAILED', label: 'FAILED' },
  { value: 'NONE', label: '未プレイ' },
] as const

/** 初期状態で選択する全ランプの値。 */
export const RANDOM_SONG_LAMP_VALUES = RANDOM_SONG_LAMP_OPTIONS.map((option) => option.value)
