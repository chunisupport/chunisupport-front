/** 更新差分のデザイン確認用の見出しと列構成。 */
export const SCORE_UPDATE_PREVIEW_COPY = {
  heading: 'RECORD STATISTICS',
  difficulty: '難易度',
  lamps: 'ランプ',
  fullChain: 'FCH',
  scores: 'スコア',
  current: '現行',
  singleFch: 'FCH 1列',
  twoFch: 'FCH 2列',
  split: 'FCH 3色・2表',
} as const

const COMBO_COLUMNS = ['AJ', 'FC'] as const
const RAINBOW_FCH_COLUMN = 'FCH-R'
const PLATINUM_FCH_COLUMN = 'FCH-P'
const SCORE_COLUMNS = ['MAX', 'SSS+', 'SSS', 'SS+', 'SS', 'S+', 'S'] as const

/** 比較する各表の先頭行に表示する列。 */
export const SCORE_UPDATE_PREVIEW_COLUMNS = {
  current: [...COMBO_COLUMNS, ...SCORE_COLUMNS],
  singleFch: [...COMBO_COLUMNS, SCORE_UPDATE_PREVIEW_COPY.fullChain, ...SCORE_COLUMNS],
  twoFch: [...COMBO_COLUMNS, RAINBOW_FCH_COLUMN, PLATINUM_FCH_COLUMN, ...SCORE_COLUMNS],
  lamps: COMBO_COLUMNS,
  scores: SCORE_COLUMNS,
} as const

/** 表示上は同名になる2つのFCH列の読み上げ・ツールチップ用ラベル。 */
export const SCORE_UPDATE_PREVIEW_FCH_COLUMN_LABELS: Partial<Record<string, string>> = {
  [RAINBOW_FCH_COLUMN]: 'FULL CHAIN RAINBOW',
  [PLATINUM_FCH_COLUMN]: 'FULL CHAIN PLATINUM',
}

const COLUMN_TINT = 'color-mix(in oklab, var(--cs-color-surface) 70%, transparent)'
const COLUMN_OVERLAY = `linear-gradient(${COLUMN_TINT}, ${COLUMN_TINT})`
const LAMP_GLOSS = 'var(--cs-gradient-record-lamp-badge-gloss)'
const RAINBOW_GRADIENT = 'var(--cs-gradient-lamp-all-justice-critical-bg)'
const RANK_PLUS_STRIPE = 'var(--cs-gradient-score-rank-plus-bg)'

/**
 * バッジの色と装飾を、本文の数字を読める明るさの列背景にする。
 *
 * @param color - バッジの下地色。
 * @param image - バッジのグラデーションや斜線。単色のバッジでは省略する。
 * @returns 表面色を重ねた列の背景スタイル。
 */
const columnBackground = (color: string, image = 'none') => ({
  'background-color': color,
  'background-image': `${COLUMN_OVERLAY}, ${image}`,
})

/** 2列案の全統計列に適用するバッジの配色。 */
export const SCORE_UPDATE_PREVIEW_COLUMN_BACKGROUNDS: Record<
  (typeof SCORE_UPDATE_PREVIEW_COLUMNS.twoFch)[number],
  ReturnType<typeof columnBackground>
> = {
  AJ: columnBackground('var(--cs-color-lamp-all-justice-bg)', LAMP_GLOSS),
  FC: columnBackground('var(--cs-color-lamp-full-combo-bg)', LAMP_GLOSS),
  [RAINBOW_FCH_COLUMN]: columnBackground('transparent', RAINBOW_GRADIENT),
  [PLATINUM_FCH_COLUMN]: columnBackground('var(--cs-color-lamp-all-justice-bg)', LAMP_GLOSS),
  MAX: columnBackground('transparent', RAINBOW_GRADIENT),
  'SSS+': columnBackground('var(--cs-color-score-rank-sssp-bg)'),
  SSS: columnBackground('var(--cs-color-score-rank-sss-bg)'),
  'SS+': columnBackground('var(--cs-color-score-rank-ss-bg)', RANK_PLUS_STRIPE),
  SS: columnBackground('var(--cs-color-score-rank-ss-bg)'),
  'S+': columnBackground('var(--cs-color-score-rank-s-bg)', RANK_PLUS_STRIPE),
  S: columnBackground('var(--cs-color-score-rank-s-bg)'),
}

/** 分割案のFCHグループに表示する色別の列。 */
export const SCORE_UPDATE_PREVIEW_FCH_COLUMNS = ['Gold', 'Platinum', 'Rainbow'] as const

/** 件数を表示する表の種類。 */
export type ScoreUpdatePreviewTableKind = keyof typeof SCORE_UPDATE_PREVIEW_COLUMNS

/** 左側に縦罫線を入れる列。 */
export const SCORE_UPDATE_PREVIEW_DIVIDERS: Record<ScoreUpdatePreviewTableKind, readonly string[]> =
  {
    current: ['MAX'],
    singleFch: ['MAX'],
    twoFch: [RAINBOW_FCH_COLUMN, 'MAX'],
    lamps: [],
    scores: [],
  }

/** 比較カードの表示順と、それぞれの集計表。 */
export const SCORE_UPDATE_PREVIEW_LAYOUTS = [
  { id: 'current', tables: ['current'] },
  { id: 'singleFch', tables: ['singleFch'] },
  { id: 'twoFch', tables: ['twoFch'] },
  { id: 'split', tables: ['lamps', 'scores'] },
] as const

/** 更新後の件数と、変動がある場合の増減。 */
type PreviewCount = readonly [total: number, delta?: number]

/** 通常譜面とWORLD'S ENDの色別累計を確認するためのダミーデータ。 */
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
  scores: readonly PreviewCount[]
}[] = [
  {
    label: 'ALL',
    lamps: [
      [3014, 1],
      [3301, 2],
      [764, -1],
      [143, 1],
      [11, 1],
    ],
    scores: [[278], [3093, 1], [3354, 2], [3512, 1], [3660], [3776], [3839]],
  },
  {
    label: 'BAS',
    labelClass: 'text-[var(--cs-color-difficulty-basic-bg)]',
    lamps: [[820], [836], [112], [23], [1]],
    scores: [[110], [821], [838], [845], [852], [858], [861]],
  },
  {
    label: 'ADV',
    labelClass: 'text-[var(--cs-color-difficulty-advanced-bg)]',
    lamps: [[816], [837], [140], [28], [2]],
    scores: [[96], [820], [842], [851], [855], [859], [863]],
  },
  {
    label: 'EXP',
    labelClass: 'text-[var(--cs-color-difficulty-expert-bg)]',
    lamps: [[790], [827], [184], [31], [3]],
    scores: [[49], [802], [834], [847], [854], [859], [862]],
  },
  {
    label: 'MAS',
    labelClass: 'text-[var(--cs-color-difficulty-master-bg)]',
    lamps: [[525, 1], [680, 2], [241, -1], [46, 1], [4]],
    scores: [[19], [593, 1], [709, 2], [765, 1], [812], [836], [852]],
  },
  {
    label: 'ULT',
    labelClass: 'text-[var(--cs-color-difficulty-ultima-bg)]',
    lamps: [[63], [121], [87], [15], [1, 1]],
    scores: [[4], [57], [131], [204], [287], [364], [401]],
  },
  {
    label: 'WE',
    lamps: [[4], [12], [9], [3], [0]],
    scores: [[0], [5], [10], [16], [24], [31], [39]],
  },
]
