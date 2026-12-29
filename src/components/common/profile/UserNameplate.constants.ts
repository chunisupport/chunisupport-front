/** プロフィールカードと操作ボタンで共通の最大幅。 */
export const USER_NAMEPLATE_MAX_WIDTH_CLASS = 'max-w-[380px]'

/** 親に左右余白がない場合のプロフィールカードと操作ボタンの幅。 */
export const USER_NAMEPLATE_WIDTH_CLASS = `mx-auto w-[calc(100%-2rem)] ${USER_NAMEPLATE_MAX_WIDTH_CLASS}`

/** プロフィールカードの指標表示で使用するラベル */
export const USER_NAMEPLATE_METRIC_LABELS = {
  rating: 'RATING',
  ratingRank: 'RATING RANK',
  best: 'BEST',
  new: 'NEW',
  overPower: 'OVER POWER',
  overPowerRank: 'OP RANK',
} as const

/** プロフィールカード下部に差し込む内容とその上の区切り線に使うスタイル */
export const USER_NAMEPLATE_FOOTER_CLASS = 'mt-4 border-t border-current/20 pt-3'

/** プロフィールカードの履歴導線で使用する文言 */
export const USER_NAMEPLATE_HISTORY_LINK_LABEL = 'レーティング・OP履歴'

/** 定数未判明の譜面がレーティングまたはOVER POWERの計算に含まれることを示すマーカー */
export const USER_NAMEPLATE_UNKNOWN_CONST_MARKER = '?'
/** 定数未判明の譜面がレーティングまたはOVER POWERの計算に含まれることを説明する文言 */
export const USER_NAMEPLATE_UNKNOWN_CONST_HINT = '定数未判明の譜面を計算に使用しています'

/** ネームプレートでレベルを隠すときの表示 */
export const USER_NAMEPLATE_HIDDEN_LEVEL_LABEL = 'Lv.＊＊＊'

/** プロフィールカードの表示設定で使用する文言 */
export const PROFILE_DISPLAY_SETTINGS_COPY = {
  triggerLabel: 'プロフィールカードの表示設定',
  triggerText: '表示設定',
  label: 'プロフィールカード',
  level: 'レベル',
  rank: '順位',
  total: '順位の全ユーザー数',
} as const
