/** chunirec APIアクセストークンの最大文字数（前後の空白を除いたコードポイント数。APIと同じ上限） */
export const CHUNIREC_TOKEN_MAX_LENGTH = 256

/** chunirec APIアクセストークンの発行方法を説明するページ */
export const CHUNIREC_API_DOCUMENTATION_URL =
  'https://developer.chunirec.net/docs/v2.0/access-token'

/** 補正対象一覧の仮想スクロール設定 */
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
    '初回同期時のスコア更新日時を、chunirecの記録に合わせて補正します。スコアが一致し、chunirec側の記録が古い譜面のみ対象です。',
  tokenLabel: 'chunirec APIアクセストークン',
  tokenDescription: 'トークンは保存せず、補正対象の確認と補正の通信にだけ使用します。',
  noPlayerData: 'プレイヤーデータを連携すると利用できます。',
  tokenPlaceholder: 'chunirec APIアクセストークンを入力',
  tokenTooLong: `トークンは${CHUNIREC_TOKEN_MAX_LENGTH}文字以内で入力してください。`,
  tokenDocumentation: 'chunirec APIアクセストークンの発行方法',
  previewButton: '補正対象を確認',
  previewingButton: '確認中',
  /** 確定ボタンの文言。補正対象件数を明示する。 */
  applyButton: (count: number) => `${count.toLocaleString('ja-JP')}件の更新日時を補正`,
  applyingButton: '補正中',
  closeButton: '閉じる',
  previewTitle: '補正対象の確認',
  countUnit: '件',
  initialSyncLabel: '初回同期',
  unknownDateLabel: '日付不明のため対象外',
  beforeLabel: '補正前',
  afterLabel: '補正後',
  scoreLabel: 'スコア',
  emptyPreview: '補正対象のスコアはありませんでした。',
  previewFailure: 'chunirecの記録を取得できませんでした。トークンと通信環境を確認してください。',
  applyFailure: '更新日時の補正に失敗しました。もう一度対象を確認してください。',
  stalePreview: 'スコアデータが更新されたため、もう一度対象を確認してください。',
  /** 補正完了時の文言。 */
  success: (count: number) => `${count.toLocaleString('ja-JP')}件の更新日時を補正しました。`,
  /** chunirecがトークンを受け付けなかった（APIの400）ときの文言。空や文字数超過は送信前に防いでいる。 */
  invalidToken: 'chunirec APIアクセストークンが無効です。トークンを確認してください。',
  /** 全利用者共通の上限に達したときの文言。Retry-Afterを分単位に切り上げて示す。 */
  retryAfter: (minutes: number) =>
    `chunirecへのリクエストが混み合っています。${minutes}分後に再度お試しください。`,
} as const
