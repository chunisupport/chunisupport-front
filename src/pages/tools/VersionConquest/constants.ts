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
  unplayedScore: '-',
} as const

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

/** 保存済みの値がない場合に使う表示設定 */
export const VERSION_CONQUEST_DEFAULT_VIEW_SETTINGS: VersionConquestViewSettings = {
  title: 'spirit',
  hideConquered: false,
}

/** バージョン制覇の表示設定を保存する localStorage キー */
export const VERSION_CONQUEST_VIEW_SETTINGS_STORAGE_KEY =
  'chunisupport-version-conquest-view-settings'
