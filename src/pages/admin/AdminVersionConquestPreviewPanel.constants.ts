import type { AppTabOption } from '../../components/common/AppTabs'
import {
  VERSION_CONQUEST_TITLES,
  type VersionConquestDifficulty,
  type VersionConquestTitle,
} from '../../utils/versionConquest'
import { VERSION_CONQUEST_TITLE_LABELS } from '../tools/VersionConquest/constants'

/** バージョン制覇カードの確認画面の文言 */
export const ADMIN_VERSION_CONQUEST_PREVIEW_COPY = {
  titleSelectLabel: '表示中の称号',
} as const

/** 表示中の称号の選択肢 */
export const ADMIN_VERSION_CONQUEST_TITLE_OPTIONS: readonly AppTabOption<VersionConquestTitle>[] =
  VERSION_CONQUEST_TITLES.map((value) => ({
    value,
    label: VERSION_CONQUEST_TITLE_LABELS[value].name,
  }))

/** 表示中の称号以外に、どの称号を制覇済みとして塗るか */
export type VersionConquestPreviewOtherTitles = 'all' | 'none'

/** カード1枚分のサンプル */
export type VersionConquestPreviewSample = {
  /** サンプルの説明 */
  label: string
  /** 集計上のバージョン名 */
  version: string
  /** 難易度ごとの譜面数 */
  totals: Record<VersionConquestDifficulty, number>
  /** 難易度ごとの未達成譜面数。すべて0なら表示中の称号で制覇済み */
  remaining: Record<VersionConquestDifficulty, number>
  /** 表示中の称号以外で制覇済みにする称号 */
  otherTitles: VersionConquestPreviewOtherTitles
  /** 稼働中の最新バージョンとして表示するか */
  current: boolean
}

/** 確認画面で並べるサンプル。制覇済み・未制覇・稼働中の見た目を一通り並べる */
export const VERSION_CONQUEST_PREVIEW_SAMPLES: readonly VersionConquestPreviewSample[] = [
  {
    label: '制覇済み（全称号）',
    version: 'CHUNITHM',
    totals: { BASIC: 72, ADVANCED: 72, EXPERT: 72, MASTER: 72 },
    remaining: { BASIC: 0, ADVANCED: 0, EXPERT: 0, MASTER: 0 },
    otherTitles: 'all',
    current: false,
  },
  {
    label: '制覇済み（表示中の称号のみ）',
    version: 'AIR',
    totals: { BASIC: 58, ADVANCED: 58, EXPERT: 58, MASTER: 58 },
    remaining: { BASIC: 0, ADVANCED: 0, EXPERT: 0, MASTER: 0 },
    otherTitles: 'none',
    current: false,
  },
  {
    label: '未制覇（残りわずか・他の称号は制覇済み）',
    version: 'STAR PLUS',
    totals: { BASIC: 41, ADVANCED: 41, EXPERT: 41, MASTER: 41 },
    remaining: { BASIC: 0, ADVANCED: 0, EXPERT: 1, MASTER: 2 },
    otherTitles: 'all',
    current: false,
  },
  {
    label: '未制覇（序盤）',
    version: 'AMAZON',
    totals: { BASIC: 64, ADVANCED: 64, EXPERT: 64, MASTER: 64 },
    remaining: { BASIC: 12, ADVANCED: 20, EXPERT: 38, MASTER: 57 },
    otherTitles: 'none',
    current: false,
  },
  {
    label: '稼働中（制覇済み）',
    version: 'VERSE',
    totals: { BASIC: 30, ADVANCED: 30, EXPERT: 30, MASTER: 30 },
    remaining: { BASIC: 0, ADVANCED: 0, EXPERT: 0, MASTER: 0 },
    otherTitles: 'none',
    current: true,
  },
  {
    label: '稼働中（未制覇）',
    version: 'VERSE',
    totals: { BASIC: 30, ADVANCED: 30, EXPERT: 30, MASTER: 30 },
    remaining: { BASIC: 2, ADVANCED: 4, EXPERT: 9, MASTER: 15 },
    otherTitles: 'none',
    current: true,
  },
]
