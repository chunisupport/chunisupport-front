/** chunirec APIアクセストークンの最大文字数（前後の空白を除いたコードポイント数。APIと同じ上限） */
export const CHUNIREC_TOKEN_MAX_LENGTH = 256

/** chunirec APIアクセストークンの発行方法を説明するページ */
export const CHUNIREC_API_DOCUMENTATION_URL =
  'https://developer.chunirec.net/docs/v2.0/access-token'

/** 反映対象一覧の仮想スクロール設定 */
export const CHUNIREC_DATE_CORRECTION_LIST_VIRTUAL = {
  /** 1行の固定高さ(px) */
  rowHeight: 64,
  /** 表示範囲の上下に先読みする行数 */
  overscan: 6,
  /** スクロール領域の初回計測前に使う仮の高さ(px) */
  initialViewportHeight: 600,
} as const

/** chunirec日時補正の画面文言 */
export const CHUNIREC_DATE_CORRECTION_COPY = {
  title: '更新日時の補正（chunirec）',
  description:
    '初回同期時のスコア更新日時をchunirecの記録に合わせて補正し、ChuniSupportの最古の記録より前のchunirecの成績をスコア履歴に追加します。',
  tokenLabel: 'chunirec APIアクセストークン',
  tokenDescription: 'トークンは保存せず、反映対象の確認と反映の通信にだけ使用します。',
  noPlayerData: 'プレイヤーデータを連携すると利用できます。',
  tokenPlaceholder: 'chunirec APIアクセストークンを入力',
  tokenTooLong: `トークンは${CHUNIREC_TOKEN_MAX_LENGTH}文字以内で入力してください。`,
  tokenDocumentation: 'chunirec APIアクセストークンの発行方法',
  previewButton: '反映対象を確認',
  previewingButton: '確認中',
  /** 確定ボタンの文言。補正と履歴追加の合計件数を明示する。 */
  applyButton: (count: number) => `${count.toLocaleString('ja-JP')}件を反映`,
  applyingButton: '反映中',
  closeButton: '閉じる',
  previewTitle: '反映対象の確認',
  countUnit: '件',
  correctionLabel: '補正',
  historyLabel: '履歴追加',
  initialSyncLabel: '初回同期',
  unknownDateLabel: '日付不明のため対象外',
  beforeLabel: '補正前',
  afterLabel: '補正後',
  scoreLabel: 'スコア',
  emptyPreview: '補正・履歴追加の対象はありませんでした。',
  previewFailure: 'chunirecの記録を取得できませんでした。トークンと通信環境を確認してください。',
  applyFailure: '反映に失敗しました。もう一度対象を確認してください。',
  stalePreview: 'スコアデータが更新されたため、もう一度対象を確認してください。',
  /** 反映完了時の文言。補正と履歴追加の件数を示す。 */
  success: (updated: number, inserted: number) =>
    `更新日時を${updated.toLocaleString('ja-JP')}件補正し、履歴を${inserted.toLocaleString('ja-JP')}件追加しました。`,
  /** chunirecがトークンを受け付けなかった（APIの400）ときの文言。空や文字数超過は送信前に防いでいる。 */
  invalidToken: 'chunirec APIアクセストークンが無効です。トークンを確認してください。',
  /** 全利用者共通の上限に達したときの文言。Retry-Afterを分単位に切り上げて示す。 */
  retryAfter: (minutes: number) =>
    `chunirecへのリクエストが混み合っています。${minutes}分後に再度お試しください。`,
} as const
