import type { JSX } from 'solid-js'

/** RECORD STATISTICSのSCORE表の列。各スコアランク以上を達成した件数を表す */
export const RECORD_STATISTIC_SCORE_COLUMNS = [
  'MAX',
  'SSS+',
  'SSS',
  'SS+',
  'SS',
  'S+',
  'S',
] as const

/** RECORD STATISTICSのLAMP表の列。強いランプから順に、各ランプ以上を達成した件数を表す */
export const RECORD_STATISTIC_LAMP_COLUMNS = [
  'AJ',
  'FC',
  'FCH-R',
  'FCH-P',
  'FCH-G',
  'CTS',
  'ABS',
  'BRV',
  'HRD',
  'CLR',
] as const

/** RECORD STATISTICSの集計列 */
export type RecordStatisticColumn =
  | (typeof RECORD_STATISTIC_SCORE_COLUMNS)[number]
  | (typeof RECORD_STATISTIC_LAMP_COLUMNS)[number]

/** FULL CHAINの3列で共通に表示する見出し。色で区別するため、見出しは同じ文字にする */
export const RECORD_STATISTIC_FCH_COLUMN_TEXT = 'FCH'

/** 見出しが同じになるFULL CHAIN列の、読み上げ・ツールチップ用ラベル */
export const RECORD_STATISTIC_FCH_COLUMN_LABELS: Readonly<
  Partial<Record<RecordStatisticColumn, string>>
> = {
  'FCH-R': 'FULL CHAIN RAINBOW',
  'FCH-P': 'FULL CHAIN PLATINUM',
  'FCH-G': 'FULL CHAIN GOLD',
}

/** LAMP表で左側に区切り線を入れる列（AJ・FC | FULL CHAIN | クリアランプ） */
export const RECORD_STATISTIC_LAMP_DIVIDER_COLUMNS: readonly RecordStatisticColumn[] = [
  'FCH-R',
  'CTS',
]

/**
 * 列背景に重ねる表面色のレイヤーを作る。
 *
 * @param percent - 表面色の割合。大きいほど列背景が薄くなる。
 * @returns 単色のグラデーションレイヤー。
 */
const columnOverlay = (percent: number) => {
  const tint = `color-mix(in oklab, var(--cs-color-surface) ${percent}%, transparent)`
  return `linear-gradient(${tint}, ${tint})`
}
const COLUMN_OVERLAY = columnOverlay(70)
// SSS+〜Sは他の列より一段薄くする
const RANK_COLUMN_OVERLAY = columnOverlay(80)
const LAMP_GLOSS = 'var(--cs-gradient-record-lamp-badge-gloss)'
const RAINBOW_GRADIENT = 'var(--cs-gradient-lamp-all-justice-critical-bg)'
const RANK_PLUS_STRIPE = 'var(--cs-gradient-score-rank-plus-bg)'

/**
 * バッジの色と装飾を、本文の数字を読める明るさの列背景にする。
 *
 * @param color - バッジの下地色。
 * @param image - バッジのグラデーションや斜線。単色のバッジでは省略する。
 * @param overlay - 重ねる表面色のレイヤー。
 * @returns 表面色を重ねた列の背景スタイル。
 */
const columnBackground = (
  color: string,
  image = 'none',
  overlay = COLUMN_OVERLAY
): JSX.CSSProperties => ({
  'background-color': color,
  'background-image': `${overlay}, ${image}`,
})

/** RECORD STATISTICSの各列に適用する、レコードのランプ・ランクバッジと同じ配色の背景 */
export const RECORD_STATISTIC_COLUMN_BACKGROUNDS: Readonly<
  Record<RecordStatisticColumn, JSX.CSSProperties>
> = {
  AJ: columnBackground('var(--cs-color-lamp-all-justice-bg)', LAMP_GLOSS),
  FC: columnBackground('var(--cs-color-lamp-full-combo-bg)', LAMP_GLOSS),
  'FCH-R': columnBackground('transparent', RAINBOW_GRADIENT),
  'FCH-P': columnBackground('var(--cs-color-lamp-all-justice-bg)', LAMP_GLOSS),
  'FCH-G': columnBackground('var(--cs-color-lamp-full-combo-bg)', LAMP_GLOSS),
  CTS: columnBackground('transparent', RAINBOW_GRADIENT),
  ABS: columnBackground('var(--cs-color-lamp-absolute-bg)', LAMP_GLOSS),
  BRV: columnBackground('var(--cs-color-lamp-brave-bg)', LAMP_GLOSS),
  HRD: columnBackground('var(--cs-color-lamp-hard-bg)'),
  CLR: columnBackground('var(--cs-color-lamp-clear-bg)'),
  MAX: columnBackground('transparent', RAINBOW_GRADIENT),
  'SSS+': columnBackground('var(--cs-color-score-rank-sssp-bg)', 'none', RANK_COLUMN_OVERLAY),
  SSS: columnBackground('var(--cs-color-score-rank-sss-bg)', 'none', RANK_COLUMN_OVERLAY),
  'SS+': columnBackground(
    'var(--cs-color-score-rank-ss-bg)',
    RANK_PLUS_STRIPE,
    RANK_COLUMN_OVERLAY
  ),
  SS: columnBackground('var(--cs-color-score-rank-ss-bg)', 'none', RANK_COLUMN_OVERLAY),
  'S+': columnBackground('var(--cs-color-score-rank-s-bg)', RANK_PLUS_STRIPE, RANK_COLUMN_OVERLAY),
  S: columnBackground('var(--cs-color-score-rank-s-bg)', 'none', RANK_COLUMN_OVERLAY),
}
