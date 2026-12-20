import type {
  VersionConquestTitle,
  VersionConquestViewSettings,
} from '../../../utils/versionConquest'

/** バージョン制覇画面の表示文言。タイトルと説明文はツール一覧の定義を参照すること。 */
export const VERSION_CONQUEST_COPY = {
  titleSelectLabel: '称号',
  hideConqueredLabel: '制覇済みを隠す',
  conqueredLabel: '制覇済み',
  notConqueredLabel: '未制覇',
  conqueredVersionsLabel: '制覇したバージョン数',
  allConqueredLabel: 'すべてのバージョンを制覇済み',
  progressSuffix: ' 進捗',
  remainingPrefix: '残 ',
  remainingHeading: '未達成',
  songUnit: '曲',
  chartUnit: '譜面',
  unplayedScore: '-',
} as const

/** バージョン制覇の称号では初代を ORIGIN と呼ぶため、この画面だけ表示名を置き換える */
export const VERSION_CONQUEST_VERSION_DISPLAY_NAMES: Readonly<Record<string, string>> = {
  CHUNITHM: 'ORIGIN',
  'CHUNITHM PLUS': 'ORIGIN PLUS',
}

/** 達成率表示の小数点以下桁数 */
export const VERSION_CONQUEST_PERCENT_DECIMAL_PLACES = 1

/** 称号1件分の表示名と取得条件 */
export type VersionConquestTitleLabel = {
  /** 称号名 */
  name: string
  /** バージョン内の BASIC〜MASTER 全譜面で必要な到達条件 */
  requirement: string
}

/** 称号ごとの表示名と取得条件 */
export const VERSION_CONQUEST_TITLE_LABELS: Record<
  VersionConquestTitle,
  VersionConquestTitleLabel
> = {
  spirit: { name: 'SPIRIT', requirement: 'S' },
  tribute: { name: 'TRIBUTE', requirement: 'SSS' },
  legend: { name: 'LEGEND', requirement: 'ALL JUSTICE' },
  forever: { name: 'FOREVER', requirement: 'FULL CHAIN' },
}

/** 称号ごとのランク色トークンクラス（SPIRIT=銀 / TRIBUTE=金 / LEGEND=虹 / FOREVER=プラチナ） */
export const VERSION_CONQUEST_TITLE_TONE_CLASS: Record<VersionConquestTitle, string> = {
  spirit: 'version-conquest-title--spirit',
  tribute: 'version-conquest-title--tribute',
  legend: 'version-conquest-title--legend',
  forever: 'version-conquest-title--forever',
}

/** 保存済みの値がない場合に使う表示設定 */
export const VERSION_CONQUEST_DEFAULT_VIEW_SETTINGS: VersionConquestViewSettings = {
  title: 'spirit',
  hideConquered: false,
}

/** バージョン制覇の表示設定を保存する localStorage キー */
export const VERSION_CONQUEST_VIEW_SETTINGS_STORAGE_KEY =
  'chunisupport-version-conquest-view-settings'
