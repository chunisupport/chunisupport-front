/** chunirec日時補正の画面文言 */
export const CHUNIREC_API_DOCUMENTATION_URL =
  'https://developer.chunirec.net/docs/v2.0/access-token'

export const CHUNIREC_DATE_CORRECTION_COPY = {
  title: 'chunirecの記録日時を補正',
  description:
    'chunirec APIから取得した日時が分かる記録だけを使い、ChuniSupportの初回同期日時を補正します。1970年の日時不明データは対象外です。',
  tokenLabel: 'chunirec APIアクセストークン',
  tokenDescription: 'トークンは保存せず、確認と確定の通信にだけ使用します。',
  tokenPlaceholder: 'chunirec APIトークンを入力',
  tokenDocumentation: 'chunirec APIトークンの発行方法',
  previewButton: '変更内容を確認',
  previewingButton: '確認中',
  applyButton: 'この変更を確定',
  applyingButton: '確定中',
  previewTitle: '変更内容',
  initialSyncLabel: '判定した初回同期日時',
  dateTimeTimezone: 'JST',
  changeCountLabel: '日時を補正する件数',
  unknownDateLabel: '日時不明で対象外の件数',
  beforeLabel: '変更前',
  afterLabel: '変更後（chunirecでの記録更新日時）',
  songLabel: '楽曲・難易度',
  scoreLabel: 'スコア',
  emptyPreview: '補正対象はありません。',
  previewFailure: '変更内容の確認に失敗しました。トークンと通信状態を確認してください。',
  applyFailure: '日時補正の確定に失敗しました。内容を再確認してください。',
  stalePreview: 'データが更新されたため、プレビューを作り直してください。',
  success: '件の日時を補正しました。',
} as const
