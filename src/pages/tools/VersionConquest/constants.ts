import { PLAYER_STATS_ACHIEVEMENT_LABEL } from '../../../constants/playerStats'
import type { PlayerStatsAchievement } from '../../../utils/playerStatsDashboard'
import type { VersionConquestViewSettings } from '../../../utils/versionConquest'

/** バージョン制覇画面の表示文言。タイトルと説明文はツール一覧の定義を参照すること。 */
export const VERSION_CONQUEST_COPY = {
  achievementLabel: '埋め条件',
  hideConqueredLabel: '制覇済みを隠す',
  conqueredLabel: '制覇済み',
  conqueredSummaryLabel: '制覇したバージョン数',
  allConqueredLabel: 'すべてのバージョンを制覇済み',
  progressSuffix: ' 進捗',
  unplayedScore: '-',
} as const

/** バージョン制覇で選択できる埋め条件（表示順） */
export const VERSION_CONQUEST_ACHIEVEMENTS = [
  'played',
  'clear',
  'hard',
  'brave',
  'absolute',
  'catastrophe',
  's',
  'sPlus',
  'ss',
  'ssPlus',
  'sss',
  'sssPlus',
  'fc',
  'aj',
  'ajc',
] as const satisfies readonly PlayerStatsAchievement[]

/** 埋め条件選択肢1件分の値と表示名 */
export type VersionConquestAchievementOption = {
  value: PlayerStatsAchievement
  label: string
}

/** 埋め条件の選択肢（表示順） */
export const VERSION_CONQUEST_ACHIEVEMENT_OPTIONS: VersionConquestAchievementOption[] =
  VERSION_CONQUEST_ACHIEVEMENTS.map((value) => ({
    value,
    label: PLAYER_STATS_ACHIEVEMENT_LABEL[value],
  }))

/** 保存済みの値がない場合に使う表示設定 */
export const VERSION_CONQUEST_DEFAULT_VIEW_SETTINGS: VersionConquestViewSettings = {
  achievement: 'clear',
  hideConquered: false,
}

/** バージョン制覇の表示設定を保存する localStorage キー */
export const VERSION_CONQUEST_VIEW_SETTINGS_STORAGE_KEY =
  'chunisupport-version-conquest-view-settings'
