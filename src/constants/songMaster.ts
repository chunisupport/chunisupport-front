/** 楽曲マスタ編集フォームの入力上限 */
export const SONG_EDIT_INPUT_LIMITS = {
  notesDesigner: 100,
  wikiPageTitle: 300,
} as const

/** 楽曲 CRUD 成功後の正規データ再取得に失敗した場合の表示文言 */
export const SONG_DATA_REFRESH_ERROR_MESSAGE =
  '操作は完了しましたが、最新の楽曲データを取得できませんでした。再読み込みしてください。'

/** 楽曲更新日時をメモリ上で再利用する期間（5分）。経過後は API で再検証する */
export const SONGS_UPDATED_AT_CACHE_TTL_MS = 5 * 60 * 1_000

/** 楽曲データを使う可視タブで変更を確認する間隔。 */
export const SONGS_REVISION_POLL_INTERVAL_MS = 60_000

/** 短時間のタブ切り替えで確認通信が連発するのを避ける。 */
export const SONGS_REVISION_MIN_CHECK_INTERVAL_MS = 10_000

/** 保存済みの通常楽曲一覧は表示できるが、計算用の鮮度を確認できない場合の文言。 */
export const SONGS_REVALIDATION_ERROR_MESSAGE = '最新の楽曲データを確認できませんでした。'

/** コース更新日時をメモリ上で再利用する期間（5分）。経過後は API で再検証する */
export const COURSES_UPDATED_AT_CACHE_TTL_MS = 5 * 60 * 1_000
