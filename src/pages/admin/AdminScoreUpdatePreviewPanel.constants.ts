import type { JSX } from 'solid-js'
import {
  RECORD_STATISTIC_COLUMN_BACKGROUNDS,
  RECORD_STATISTIC_FCH_COLUMN_LABELS,
  RECORD_STATISTIC_LAMP_COLUMNS,
  RECORD_STATISTIC_LAMP_DIVIDER_COLUMNS,
  RECORD_STATISTIC_SCORE_COLUMNS,
} from '../../components/common/record/recordStatisticColumns'

/** 更新差分のデザイン確認用の見出しと列構成。 */
export const SCORE_UPDATE_PREVIEW_COPY = {
  heading: 'RECORD STATISTICS',
  difficulty: '難易度',
  lamps: 'LAMP',
  fullChain: 'FCH',
  scores: 'SCORE',
  current: '現行',
  twoFch: 'FCH 2列',
  split: 'FCH 3色・2表',
  splitColored: 'FCH 3色・2表・色付き',
  splitColoredStrongBorder: 'FCH 3色・2表・色付き・濃い罫線',
} as const

const COMBO_COLUMNS = ['AJ', 'FC'] as const
const RAINBOW_FCH_COLUMN = 'FCH-R'
const PLATINUM_FCH_COLUMN = 'FCH-P'
const SCORE_COLUMNS = RECORD_STATISTIC_SCORE_COLUMNS

/** 比較する各表の先頭行に表示する列。 */
export const SCORE_UPDATE_PREVIEW_COLUMNS = {
  current: [...COMBO_COLUMNS, SCORE_UPDATE_PREVIEW_COPY.fullChain, ...SCORE_COLUMNS],
  twoFch: [...COMBO_COLUMNS, RAINBOW_FCH_COLUMN, PLATINUM_FCH_COLUMN, ...SCORE_COLUMNS],
  lamps: RECORD_STATISTIC_LAMP_COLUMNS,
  scores: SCORE_COLUMNS,
} as const

/** 表示上は同名になるFCH列の読み上げ・ツールチップ用ラベル。 */
export const SCORE_UPDATE_PREVIEW_FCH_COLUMN_LABELS: Partial<Record<string, string>> =
  RECORD_STATISTIC_FCH_COLUMN_LABELS

/** 色付き案の統計列に適用するバッジの配色。更新差分の本番表示と共通の配色を使う。 */
export const SCORE_UPDATE_PREVIEW_COLUMN_BACKGROUNDS: Partial<Record<string, JSX.CSSProperties>> =
  RECORD_STATISTIC_COLUMN_BACKGROUNDS

/** 件数を表示する表の種類。 */
export type ScoreUpdatePreviewTableKind = keyof typeof SCORE_UPDATE_PREVIEW_COLUMNS

/** 左側に縦罫線を入れる列。 */
export const SCORE_UPDATE_PREVIEW_DIVIDERS: Record<ScoreUpdatePreviewTableKind, readonly string[]> =
  {
    current: [SCORE_UPDATE_PREVIEW_COPY.fullChain, 'MAX'],
    twoFch: [RAINBOW_FCH_COLUMN, 'MAX'],
    lamps: RECORD_STATISTIC_LAMP_DIVIDER_COLUMNS,
    scores: [],
  }

/** 比較カードの表示順と、それぞれの集計表。 */
export const SCORE_UPDATE_PREVIEW_LAYOUTS = [
  { id: 'current', tables: ['current'], colored: false },
  { id: 'twoFch', tables: ['twoFch'], colored: true },
  { id: 'split', tables: ['scores', 'lamps'], colored: false },
  { id: 'splitColored', tables: ['scores', 'lamps'], colored: true },
  {
    id: 'splitColoredStrongBorder',
    tables: ['scores', 'lamps'],
    colored: true,
    strongBorder: true,
  },
] as const

/** 罫線の色クラス。列を色付けすると通常の罫線が背景に埋もれるため、一段濃い色も比較する。 */
export const SCORE_UPDATE_PREVIEW_BORDER_COLOR_CLASS = {
  normal: 'border-border',
  strong: 'border-border-strong',
} as const

/** 更新後の件数と、変動がある場合の増減。 */
type PreviewCount = readonly [total: number, delta?: number]

/** 通常譜面とWORLD'S ENDの色別・クリアランプ別累計を確認するためのダミーデータ。 */
export const SCORE_UPDATE_PREVIEW_ROWS: readonly {
  label: string
  labelClass?: string
  lamps: readonly [
    aj: PreviewCount,
    fc: PreviewCount,
    gold: PreviewCount,
    platinum: PreviewCount,
    rainbow: PreviewCount,
  ]
  /** CATASTROPHY・ABSOLUTE・BRAVE・HARD・CLEARの順の累計。 */
  clears: readonly PreviewCount[]
  scores: readonly PreviewCount[]
}[] = [
  {
    label: 'ALL',
    lamps: [
      [3014, 1],
      [3301, 2],
      [764, 1],
      [143, 1],
      [11, 1],
    ],
    clears: [[2], [412], [1265], [2890], [3857, 1]],
    scores: [[278], [3093, 1], [3354, 2], [3512, 1], [3660], [3776], [3839]],
  },
  {
    label: 'BAS',
    labelClass: 'text-[var(--cs-color-difficulty-basic-bg)]',
    lamps: [[820], [836], [112], [23], [1]],
    clears: [[0], [140], [420], [830], [862]],
    scores: [[110], [821], [838], [845], [852], [858], [861]],
  },
  {
    label: 'ADV',
    labelClass: 'text-[var(--cs-color-difficulty-advanced-bg)]',
    lamps: [[816], [837], [140], [28], [2]],
    clears: [[0], [130], [410], [820], [864]],
    scores: [[96], [820], [842], [851], [855], [859], [863]],
  },
  {
    label: 'EXP',
    labelClass: 'text-[var(--cs-color-difficulty-expert-bg)]',
    lamps: [[790], [827], [184], [31], [3]],
    clears: [[0], [95], [330], [760], [863]],
    scores: [[49], [802], [834], [847], [854], [859], [862]],
  },
  {
    label: 'MAS',
    labelClass: 'text-[var(--cs-color-difficulty-master-bg)]',
    lamps: [[525, 1], [680, 2], [241, 1], [46, 1], [4]],
    clears: [[1], [45], [98], [420], [858, 1]],
    scores: [[19], [593, 1], [709, 2], [765, 1], [812], [836], [852]],
  },
  {
    label: 'ULT',
    labelClass: 'text-[var(--cs-color-difficulty-ultima-bg)]',
    lamps: [[63], [121], [87], [15], [1, 1]],
    clears: [[1], [2], [7], [60], [410]],
    scores: [[4], [57], [131], [204], [287], [364], [401]],
  },
  {
    label: 'WE',
    lamps: [[4], [12], [9], [3], [0]],
    clears: [[0], [0], [1], [5], [38]],
    scores: [[0], [5], [10], [16], [24], [31], [39]],
  },
]
