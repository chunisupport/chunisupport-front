export interface ErrorResponse {
  error?: {
    status: number
    code: string
  }
}

/**
 * GET /version が返すAPIバージョン情報。
 */
export interface ApiVersionResponse {
  /** API アプリケーション名 */
  app_name: string
  /** API のビルド日時または開発環境識別子 */
  build_date: string
  /** API の Git 短縮コミットハッシュ */
  commit_hash: string
  /** API バイナリの Go バージョン */
  go_version: string
}

/** キャッシュ更新判定 API が返す更新日時レスポンス */
export interface UpdatedAtResponseDTO {
  /** 対象データの最新更新日時。未登録の場合は null */
  updated_at: string | null
}

/** 楽曲キャッシュ更新判定 API が返す更新日時と変更世代のレスポンス */
export interface SongsUpdatedAtResponseDTO extends UpdatedAtResponseDTO {
  /** 公開中の楽曲データの変更世代。キャッシュ判定では一致・不一致だけを比較する */
  revision: number
}

/** ユーザーキャッシュ更新判定 API が返す更新日時と統計世代のレスポンス */
export interface UserUpdatedAtResponseDTO extends UpdatedAtResponseDTO {
  /** 公開中の上位%統計スナップショットの変更世代。キャッシュ判定では一致・不一致だけを比較する */
  stats_revision: number
}

/** APIが返すシステムの運用状態 */
export type SystemStatus = 'operational' | 'maintenance'

/** GET /internal/system/status が返すシステム状態 */
export interface SystemStatusDTO {
  /** 現在の運用状態 */
  status: SystemStatus
  /** メンテナンス中に一般利用者へ表示するコメント。通常稼働中は空文字、開始予約中は予約したコメント */
  comment: string
  /** メンテナンスの開始予約日時。予約がない場合とメンテナンス中は null */
  scheduled_start_at: string | null
  /** 状態を最後に更新した日時 */
  updated_at: string
}

/** PUT /internal/admin/maintenance に送信する状態更新内容 */
export interface UpdateMaintenanceRequest {
  /** メンテナンスを有効（開始予約を含む）にする場合は true */
  enabled: boolean
  /** 有効化時に一般利用者へ表示するコメント。無効化時は空文字 */
  comment: string
  /** 開始を予約する日時（RFC3339）。即時開始・更新・終了では省略する */
  scheduled_start_at?: string
}

/** 譜面定数調査サイトへの送信設定 */
export interface ChartConstantResearchSettingDTO {
  /** 管理者が送信を有効にしている場合は true */
  enabled: boolean
  /** 送信先が設定され、送信できる環境の場合は true。false の間は有効にできない */
  available: boolean
  /** 設定を最後に更新した日時 */
  updated_at: string
}

/** 譜面定数調査サイトへの送信設定の更新内容 */
export interface UpdateChartConstantResearchSettingRequest {
  /** 送信を有効にする場合は true */
  enabled: boolean
}

/** 楽曲バッチの定期実行設定 */
export interface SongBatchScheduleSettingDTO {
  /** cron などからの定期実行（通常実行・リリース日補完）を停止している場合は true */
  paused: boolean
  /** 設定を最後に更新した日時 */
  updated_at: string
}

/** 楽曲バッチの定期実行設定の更新内容 */
export interface UpdateSongBatchScheduleSettingRequest {
  /** 定期実行を停止する場合は true */
  paused: boolean
}

/** 楽曲バッチのデータソースの種類 */
export type SongBatchDatasourceType =
  | 'official'
  | 'additional_songs'
  | 'st1027'
  | 'mainframe'
  | 'otoge_db'

/** 楽曲バッチのデータソースの取得先の形式 */
export type SongBatchDatasourceLocationKind = 'URL' | 'SHEET_ID'

/** 楽曲バッチのデータソース設定 */
export interface SongBatchDatasourceDTO {
  type: SongBatchDatasourceType
  /** 楽曲バッチで使う場合は true */
  enabled: boolean
  /** 止められる場合は true。公式データは必須のため false */
  can_disable: boolean
  location_kind: SongBatchDatasourceLocationKind
  /** 取得先のURLまたはスプレッドシートID。未設定は null */
  location: string | null
  /** 設定を最後に更新した日時 */
  updated_at: string
}

/** 楽曲バッチのデータソース設定一覧 */
export interface SongBatchDatasourceListDTO {
  datasources: SongBatchDatasourceDTO[]
}

/** 楽曲バッチのデータソース設定の更新内容 */
export interface UpdateSongBatchDatasourceRequest {
  enabled: boolean
  location: string
}

/** バッチジョブの起動元 */
export type BatchJobTrigger = 'CLI' | 'ADMIN'

/** バッチジョブの状態。警告付き成功は楽曲バッチだけが返す */
export type BatchJobStatus =
  | 'RUNNING'
  | 'SUCCEEDED'
  | 'SUCCEEDED_WITH_WARNINGS'
  | 'FAILED'
  | 'INTERRUPTED'

/** 管理画面から実行できるバッチのジョブに共通する項目 */
export interface BatchJobDTO {
  /** ジョブID（UUID） */
  id: string
  /** 起動元 */
  trigger: BatchJobTrigger
  /** 管理画面から実行したユーザー名。CLI 実行または要求者削除後は null */
  requested_by: string | null
  /** ジョブの状態 */
  status: BatchJobStatus
  /** 開始日時 */
  started_at: string
  /** 終了日時。実行中は null */
  finished_at: string | null
  /** 失敗・中断の理由。成功・実行中、および理由が分からない中断では null */
  error_message: string | null
}

/** 楽曲バッチの実行モード */
export type SongBatchMode = 'NORMAL' | 'MAJOR_UPDATE'

/** POST /internal/admin/song-batch/jobs に送信する実行条件 */
export interface StartSongBatchJobRequest {
  /** 実行モード */
  mode: SongBatchMode
  /** データソースから日付が得られない新規楽曲へ実行日を補完する場合は true */
  fill_missing_release_date: boolean
}

/** 楽曲バッチジョブの状態 */
export interface SongBatchJobDTO extends BatchJobDTO {
  /** 実行モード */
  mode: SongBatchMode
  /** リリース日補完の有無 */
  fill_missing_release_date: boolean
  /** 利用できず除外した補完データソースの件数 */
  warning_count: number
}

/** GET /internal/admin/song-batch/jobs が返す実行履歴 */
export interface SongBatchJobListDTO {
  /** 開始日時の新しい順に並んだジョブ */
  jobs: SongBatchJobDTO[]
}

/** 譜面統計バッチジョブの状態 */
export interface ChartStatsBatchJobDTO extends BatchJobDTO {
  /** ジョブの状態。譜面統計バッチは警告付き成功を返さない */
  status: Exclude<BatchJobStatus, 'SUCCEEDED_WITH_WARNINGS'>
}

/** GET /internal/admin/chart-stats-batch/jobs が返す実行履歴 */
export interface ChartStatsBatchJobListDTO {
  /** 開始日時の新しい順に並んだジョブ */
  jobs: ChartStatsBatchJobDTO[]
}

/** プレイヤーデータ再計算バッチジョブの状態。形式は譜面統計バッチと同じ */
export type PlayerDataBatchJobDTO = ChartStatsBatchJobDTO

/** GET /internal/admin/player-data-batch/jobs が返す実行履歴 */
export interface PlayerDataBatchJobListDTO {
  /** 開始日時の新しい順に並んだジョブ */
  jobs: PlayerDataBatchJobDTO[]
}

/** APIが返すエラーコード */
export type ErrorCode =
  // 汎用
  | 'bad_request'
  | 'internal_error'
  // 認証
  | 'unauthorized'
  | 'invalid_credentials'
  | 'invalid_recovery_credentials'
  | 'invalid_token'
  | 'invalid_turnstile_token'
  | 'token_expired'
  | 'missing_token'
  | 'recent_sign_in_required'
  | 'last_admin_cannot_delete_account'
  // 権限
  | 'forbidden'
  | 'firebase_uid_already_linked'
  | 'firebase_account_unchanged'
  // ユーザー
  | 'registration_failed'
  | 'user_not_found'
  | 'operation_failed'
  // プレイヤー
  | 'player_not_linked'
  | 'player_not_found'
  | 'player_metric_history_not_found'
  // ユーザーデータ移行
  | 'data_transfer_player_not_found'
  | 'data_transfer_invalid_file'
  | 'data_transfer_invalid_signature'
  | 'data_transfer_unsupported_schema'
  | 'data_transfer_invalid_data'
  | 'data_transfer_unresolved_reference'
  | 'data_transfer_destination_not_empty'
  // chunirec日時補正
  | 'chunirec_user_protected'
  | 'chunirec_user_not_found'
  | 'chunirec_score_higher'
  // 楽曲・譜面
  | 'song_not_found'
  | 'chart_not_found'
  | 'ultima_already_exists'
  | 'ultima_in_use'
  | 'invalid_genre_id'
  | 'invalid_difficulty_id'
  | 'invalid_difficulty'
  | 'score_history_not_found'
  | 'score_history_unsupported_difficulty'
  // データ
  | 'validation_failed'
  | 'resource_not_found'
  | 'conflict'
  | 'confirmation_required'
  | 'api_token_not_found'
  | 'api_token_limit_exceeded'
  | 'api_token_name_conflict'
  | 'invalid_api_token_name'
  | 'invalid_api_token_id'
  | 'payload_too_large'
  // Goals
  | 'goal_not_found'
  | 'goal_limit_exceeded'
  | 'goal_invalid_title'
  | 'goal_invalid_achievement_type'
  | 'goal_invalid_achievement_params'
  | 'goal_invalid_attributes'
  | 'goal_invalid_gauge_start'
  | 'goal_invalid_order'
  | 'invalid_goal_input'
  | 'goal_group_not_found'
  | 'goal_group_limit_exceeded'
  | 'goal_group_invalid_name'
  | 'goal_group_conflict'
  | 'goal_group_invalid_order'
  // Record Filters
  | 'record_filter_not_found'
  | 'record_filter_limit_exceeded'
  | 'invalid_record_filter_input'
  | 'invalid_record_filter_id'
  // Friends
  | 'friendship_limit_exceeded'
  | 'friendship_conflict'
  | 'friend_request_not_found'
  | 'friend_not_found'
  | 'friend_score_comparison_unavailable'
  | 'favorite_song_limit_exceeded'
  // X アカウント連携
  | 'x_account_not_linked'
  | 'invalid_x_credentials'
  | 'x_api_unavailable'
  // 入力検証
  | 'username_empty'
  | 'username_too_short'
  | 'username_too_long'
  | 'username_invalid_char'
  | 'username_forbidden'
  | 'username_taken'
  | 'comment_too_long'
  | 'comment_invalid_char'
  | 'comment_inappropriate'
  | 'comment_moderation_unavailable'
  | 'password_too_short'
  | 'password_too_long'
  | 'invalid_password'
  | 'app_version_unsupported'
  | 'duplicate_official_idx'
  // バージョン管理
  | 'invalid_version_input'
  | 'version_not_found'
  | 'version_name_conflict'
  | 'version_not_latest'
  | 'version_in_use'
  // 楽曲バッチ
  | 'song_batch_already_running'
  | 'song_batch_job_not_found'
  | 'invalid_song_batch_job_id'
  | 'invalid_song_batch_mode'
  | 'song_batch_datasource_not_found'
  | 'invalid_song_batch_datasource_location'
  | 'song_batch_datasource_cannot_be_disabled'
  // 譜面統計バッチ
  | 'chart_stats_batch_already_running'
  | 'chart_stats_batch_job_not_found'
  | 'invalid_chart_stats_batch_job_id'
  // プレイヤーデータ再計算バッチ
  | 'player_data_batch_already_running'
  | 'player_data_batch_job_not_found'
  | 'invalid_player_data_batch_job_id'
  // その他
  | 'not_found'
  | 'method_not_allowed'
  | 'unsupported_media_type'
  | 'too_many_requests'
  | 'service_unavailable'
  | 'maintenance_mode'

/** APIエラーコードに対応する利用者向けメッセージ */
export const errorMessages: Record<ErrorCode, string> = {
  bad_request: 'リクエスト形式が不正です',
  internal_error: 'サーバーエラーが発生しました',
  unauthorized: '認証が必要です',
  invalid_credentials: 'ユーザー名またはパスワードが正しくありません',
  invalid_recovery_credentials: 'リカバリーコードが無効または使用済みです',
  invalid_token: '認証トークンが無効です',
  invalid_turnstile_token: '認証確認に失敗しました。もう一度お試しください',
  token_expired: '認証トークンの有効期限が切れています',
  missing_token: '認証トークンが必要です',
  recent_sign_in_required: '再認証が必要です。もう一度ログインを行ってください',
  last_admin_cannot_delete_account:
    '最後の管理者は退会できません。「ユーザー管理」で別のユーザーを管理者にしてから退会してください。',
  forbidden: 'アクセス権限がありません',
  firebase_uid_already_linked: 'このアカウントはすでに別のユーザーに連携されています',
  firebase_account_unchanged: '現在と同じGoogleアカウントです',
  registration_failed: 'このユーザー名は使用できません',
  user_not_found: 'ユーザーが見つかりません',
  operation_failed: '操作に失敗しました',
  player_not_linked: 'プレイヤーデータが連携されていません',
  player_not_found: 'プレイヤーが見つかりません',
  player_metric_history_not_found: 'RATING・OVER POWER・OP%履歴が見つかりません',
  data_transfer_player_not_found: 'エクスポートできるプレイヤーデータがありません',
  data_transfer_invalid_file: '選択した移行ファイルを読み込めません',
  data_transfer_invalid_signature: '移行ファイルの署名を確認できません',
  data_transfer_unsupported_schema: 'この移行ファイル形式には対応していません',
  data_transfer_invalid_data: '移行ファイル内のデータが不正です',
  data_transfer_unresolved_reference: '移行先で参照できないデータが含まれています',
  data_transfer_destination_not_empty: '移行先アカウントには既に対象データがあります',
  chunirec_user_protected:
    'chunirecで非公開に設定されています。chunirecで一時的に公開に変更してから再度お試しください',
  chunirec_user_not_found:
    'chunirecにこのユーザー名のユーザーが見つかりません。ユーザー名を確認してください',
  chunirec_score_higher:
    'chunirecにChuniSupportの自己ベストを上回る記録があります。ChuniSupportに最新のスコアを同期してから再度お試しください。解消しない場合はユーザー名を確認してください',
  song_not_found: '楽曲が見つかりません',
  chart_not_found: '譜面が見つかりません',
  ultima_already_exists: 'この楽曲にはすでにULTIMA譜面があります',
  ultima_in_use:
    'スコア・履歴・プレイログ・コース・未解禁設定に参照されているULTIMA譜面は削除できません',
  invalid_genre_id: 'ジャンルIDが不正です',
  invalid_difficulty_id: '難易度IDが不正です',
  invalid_difficulty: '難易度の指定が不正です',
  score_history_not_found: 'スコア履歴が見つかりません',
  score_history_unsupported_difficulty: 'スコア履歴に対応していない難易度です',
  validation_failed: '入力内容に誤りがあります',
  resource_not_found: 'データが見つかりません',
  conflict: 'データが競合しています',
  confirmation_required: '登録前に本人確認が必要です',
  api_token_not_found: 'APIトークンが見つかりません',
  api_token_limit_exceeded: 'APIトークンの発行上限に達しています',
  api_token_name_conflict: '同じ名前のAPIトークンがすでに存在します',
  invalid_api_token_name: 'APIトークン名は1〜50文字で入力してください',
  invalid_api_token_id: 'APIトークンの指定が不正です',
  payload_too_large: 'データサイズが大きすぎます',
  goal_not_found: '目標が見つかりません',
  goal_limit_exceeded: '目標の上限件数に達しています',
  goal_invalid_title: '目標タイトルが不正です',
  goal_invalid_achievement_type: '目標種別が不正です',
  goal_invalid_achievement_params: '目標パラメータが不正です',
  goal_invalid_attributes: '目標条件が不正です',
  goal_invalid_gauge_start: 'ゲージのスタート位置が不正です',
  goal_invalid_order: '目標の並び順が不正です',
  invalid_goal_input: '目標入力が不正です',
  goal_group_not_found: '目標グループが見つかりません',
  goal_group_limit_exceeded: '目標グループの上限件数に達しています',
  goal_group_invalid_name: '目標グループ名が不正です',
  goal_group_conflict: '同じ名前の目標グループがすでに存在します',
  goal_group_invalid_order: '目標グループの並び順が不正です',
  record_filter_not_found: '保存済みフィルターが見つかりません',
  record_filter_limit_exceeded: '保存済みフィルターの上限件数に達しています',
  invalid_record_filter_input: '保存済みフィルターの入力内容が不正です',
  invalid_record_filter_id: '保存済みフィルターIDが不正です',
  friendship_limit_exceeded: 'フレンド枠の上限に達しています',
  friendship_conflict: '既に申請中、またはフレンドになっています',
  friend_request_not_found: '対象のフレンド申請が見つかりません',
  friend_not_found: '承認済みフレンドが見つかりません',
  friend_score_comparison_unavailable: 'プレイヤーデータが未連携のため比較できません',
  favorite_song_limit_exceeded: 'お気に入り楽曲の上限件数に達しています',
  x_account_not_linked: 'Xが連携されていません',
  invalid_x_credentials: 'Xの認証情報を確認できませんでした',
  x_api_unavailable: 'Xからアカウント情報を取得できませんでした',
  username_empty: 'ユーザーネームが空です',
  username_too_short: 'ユーザーネームは5文字以上である必要があります',
  username_too_long: 'ユーザーネームは50文字以内である必要があります',
  username_invalid_char:
    'ユーザーネームは小文字英数字と_のみ使用でき、英数字を1文字以上含む必要があります',
  username_forbidden: 'このユーザーネームは使用できません',
  username_taken: 'このユーザーネームはすでに使用されています',
  comment_too_long: 'コメントは100文字以内である必要があります',
  comment_invalid_char: 'コメントに改行などの使用できない文字が含まれています',
  comment_inappropriate: 'コメントに不適切な表現が含まれている可能性があるため保存できません',
  comment_moderation_unavailable:
    'コメントの内容を確認できなかったため保存できませんでした。時間をおいて再度お試しください',
  password_too_short: 'パスワードは8文字以上である必要があります',
  password_too_long: 'パスワードは128文字以内である必要があります',
  invalid_password: 'パスワードが無効です',
  app_version_unsupported: 'データが古くなっています',
  duplicate_official_idx: '同じ公式IDがすでに存在します',
  invalid_version_input: 'バージョン名または稼働日の入力内容が不正です',
  version_not_found: '対象のバージョンが見つかりません',
  version_name_conflict: '同じバージョン名がすでに存在します',
  version_not_latest: '最新版以外のバージョンは削除できません',
  version_in_use: '対象バージョンの期間に楽曲があるため削除できません',
  song_batch_already_running: '楽曲バッチが実行中です。終了してから再度実行してください',
  song_batch_job_not_found: '対象の楽曲バッチジョブが見つかりません',
  invalid_song_batch_job_id: '楽曲バッチジョブのIDが不正です',
  invalid_song_batch_mode: '楽曲バッチの実行モードが不正です',
  song_batch_datasource_not_found: '楽曲バッチのデータソースが見つかりません',
  invalid_song_batch_datasource_location: 'データソースの取得先の形式が正しくありません',
  song_batch_datasource_cannot_be_disabled: 'このデータソースは必須のため止められません',
  chart_stats_batch_already_running: '譜面統計バッチが実行中です。終了してから再度実行してください',
  chart_stats_batch_job_not_found: '対象の譜面統計バッチジョブが見つかりません',
  invalid_chart_stats_batch_job_id: '譜面統計バッチジョブのIDが不正です',
  player_data_batch_already_running:
    'プレイヤーデータ再計算バッチが実行中です。終了してから再度実行してください',
  player_data_batch_job_not_found: '対象のプレイヤーデータ再計算バッチジョブが見つかりません',
  invalid_player_data_batch_job_id: 'プレイヤーデータ再計算バッチジョブのIDが不正です',
  not_found: 'リソースが見つかりません',
  method_not_allowed: '許可されていない操作です',
  unsupported_media_type: 'サポートされていないメディアタイプです',
  too_many_requests: 'リクエストが多すぎます。しばらく待ってから再試行してください',
  service_unavailable: 'サービスが一時的に利用できません',
  maintenance_mode: '現在メンテナンス中です',
}

/**
 * エラーレスポンスのエラーコードに対応する表示用メッセージを取得する。
 *
 * @param error - APIのエラーレスポンス。
 * @returns 対応するメッセージ。未知のエラーコードでは汎用メッセージ。
 */
export const getErrorMessage = (error: ErrorResponse): string => {
  const code = error.error?.code
  if (code && code in errorMessages) {
    return errorMessages[code as ErrorCode]
  }
  return 'エラーが発生しました'
}

export interface ChartDTO {
  const: number
  is_const_unknown: boolean
  notes: number | null
  notes_designer?: string | null
  updated_at?: string | null
}

export interface SongDTO {
  id: string
  title: string
  /** Wikiのページタイトル。未設定の場合はnull。フィールド追加前のキャッシュでは省略される */
  wiki_page_title?: string | null
  reading: string | null
  /** APIが判定した楽曲名順フォルダのコード */
  name_folder_code: string
  artist: string
  genre: string
  bpm: number | null
  release: string | null
  official_idx?: string
  jacket: string | null
  maxop: number
  is_maxop_unknown: boolean
  /** 理論値OVER POWERが最大となる譜面の難易度。譜面がない場合は null */
  op_target_difficulty: PlayerDataDifficulty | null
  /** 最新の2週間ごとの更新で追加された楽曲かどうか */
  is_new: boolean
  /** 楽曲のプレイに解禁が必要かどうか */
  unlock_required: boolean
  /** 難易度別譜面。APIは存在しない難易度をnullで返す場合がある */
  charts: Partial<Record<PlayerDataDifficulty, ChartDTO | null>>
}

export interface ManagedSongDTO extends SongDTO {
  is_deleted: boolean
  updated_at: string
}

// --- 楽曲統計用型定義 ---
export interface SongStatsRankDTO {
  aaal: number
  s: number
  sp: number
  ss: number
  ssp: number
  sss: number
  sssp: number
  max: number
}

export interface SongStatsComboDTO {
  none: number
  fc: number
  aj: number
  /** ALL JUSTICE CRITICALを達成したプレイヤー数 */
  ajc: number
}

export interface SongStatsClearDTO {
  failed: number
  clear: number
  hard: number
  brave: number
  absolute: number
  catastrophy: number
}

export interface SongStatsBandDTO {
  rating_band: string
  rank: SongStatsRankDTO
  combo: SongStatsComboDTO
  clear: SongStatsClearDTO
  average_score: number | null
  /** レーティング帯別の中央値スコア。集計対象がない場合はnull */
  median_score: number | null
  player_count: number
}

export interface SongStatsResponseDTO {
  song_id: string
  stats: SongStatsBandDTO[]
}

/** スコア履歴の1件を表す */
export interface ScoreHistoryEntryDTO {
  score: number
  clear_lamp: PlayerRecordDTO['clear_lamp']
  combo_lamp: PlayerRecordDTO['combo_lamp']
  full_chain: PlayerRecordDTO['full_chain']
  updated_at: string
}

/** 譜面単位のスコア履歴レスポンス */
export interface ScoreHistoryResponseDTO {
  entries: ScoreHistoryEntryDTO[]
}

/** 保存済みのプレイ履歴1件。譜面を照合できない場合は曲名または難易度がnullになる。 */
export interface PlayerPlayHistoryEntryDTO
  extends Pick<ScoreHistoryEntryDTO, 'score' | 'clear_lamp' | 'combo_lamp' | 'full_chain'> {
  title: string | null
  difficulty: CourseChartDifficulty | null
  played_at: string
}

/** 新しい順に並んだ直近のプレイ履歴。 */
export interface PlayerPlayHistoryResponseDTO {
  entries: PlayerPlayHistoryEntryDTO[]
}

/** 配信中の期間限定のお知らせ。`kind` は今後増える可能性があるため string で受ける。 */
export interface AppAnnouncementDTO {
  /** お知らせの固有ID */
  id: string
  /** 選択したときの動作。`message` または `link` */
  kind: string
  /** バナーと一覧に表示する文言 */
  title: string
  /** `message` の本文。`[リンクテキスト](URL)` 記法を含みうるプレーンテキスト */
  body: string | null
  /** `link` の遷移先。`/` 始まりはアプリ内パス、それ以外は外部URL */
  target_url: string | null
  /** 表示開始日時（RFC3339） */
  starts_at: string
  /** 表示終了日時（RFC3339、この時刻を含まない） */
  expires_at: string
  /** true の場合は利用者が閉じられない */
  pinned: boolean
  /** ログイン中の自動ポップアップ対象かどうか */
  auto_popup: boolean
  /** 閉じた利用者にも再表示させるときに増えるバージョン */
  revision: number
}

/** `GET /internal/app-announcements` の応答 */
export interface AppAnnouncementsResponseDTO {
  announcements: AppAnnouncementDTO[]
}

/** 管理画面からお知らせを追加するリクエスト。本文型は target_url、リンク型は body を null にする */
export interface AppAnnouncementRequestDTO {
  kind: AppAnnouncementKind
  title: string
  body: string | null
  target_url: string | null
  /** 表示開始日時（RFC3339） */
  starts_at: string
  /** 表示終了日時（RFC3339、この時刻を含まない） */
  expires_at: string
  /** true の場合は利用者が閉じられない */
  pinned: boolean
  /** 省略時は追加で false、更新では保存済みの値を維持する */
  auto_popup?: boolean
}

/** 管理画面からお知らせを更新するリクエスト */
export interface UpdateAppAnnouncementRequestDTO extends AppAnnouncementRequestDTO {
  /** true の場合は revision を1つ増やし、閉じた利用者にも再表示させる */
  bump_revision: boolean
}

/** 管理画面から登録できるお知らせの種別 */
export type AppAnnouncementKind = 'message' | 'link'

/** フレンドランキングの対象楽曲概要 */
export interface FriendRankingSongDTO {
  /** 楽曲表示ID */
  id: string
  /** 楽曲名 */
  title: string
  /** アーティスト名 */
  artist: string
}

/** フレンドランキングの対象譜面概要 */
export interface FriendRankingChartDTO {
  /** 大文字の難易度ドメイン値 */
  difficulty: PlayerDataDifficulty
  /** 譜面定数 */
  const: number
  /** 譜面定数が推定値か */
  is_const_unknown: boolean
}

/** フレンドランキング1行分の現在スコア */
export interface FriendRankingEntryDTO {
  /** 同点を考慮した順位 */
  rank: number
  /** ユーザー名 */
  username: string
  /** プレイヤー名 */
  player_name: string
  /** 現在スコア */
  score: number
  /** 単曲レーティング */
  rating: number
  /** OVER POWER値 */
  overpower: number
  /** OVER POWER達成率 */
  overpower_percent: number
  /** クリアランプ */
  clear_lamp: PlayerRecordDTO['clear_lamp']
  /** コンボランプ */
  combo_lamp: PlayerRecordDTO['combo_lamp']
  /** フルチェインランプ */
  full_chain: PlayerRecordDTO['full_chain']
  /** レコード更新日時 */
  updated_at: string
  /** ログインユーザー自身の行か */
  is_self: boolean
}

/** フレンドスコア比較の勝敗 */
export type FriendScoreComparisonResult = 'SELF_WIN' | 'DRAW' | 'FRIEND_WIN'

/** フレンドスコア比較の対象ユーザー */
export interface FriendScoreComparisonUserDTO {
  /** ユーザー名 */
  username: string
  /** プレイヤー名 */
  player_name: string
}

/** フレンドスコア比較の集計 */
export interface FriendScoreComparisonSummaryDTO {
  /** 対象難易度の全有効譜面数 */
  total_charts: number
  /** 自分の勝利数 */
  self_wins: number
  /** 引き分け数。両者未プレイを含む */
  draws: number
  /** フレンドの勝利数 */
  friend_wins: number
  /** 自分のプレイ済み数 */
  self_played: number
  /** フレンドのプレイ済み数 */
  friend_played: number
  /** 両者プレイ済み数 */
  both_played: number
  /** 自分だけプレイ済みの数 */
  self_only_played: number
  /** フレンドだけプレイ済みの数 */
  friend_only_played: number
  /** 両者未プレイ数 */
  both_unplayed: number
}

/** フレンドスコア比較の1人分レコード。未プレイはスコア0、ランプと更新日時はnull */
export interface FriendScoreComparisonRecordDTO {
  /** レコードが存在するか */
  is_played: boolean
  /** 現在のベストスコア。未プレイは0 */
  score: number
  /** クリアランプ。未プレイまたはNONEはnull */
  clear_lamp: PlayerRecordDTO['clear_lamp']
  /** コンボランプ。未プレイまたはNONEはnull */
  combo_lamp: PlayerRecordDTO['combo_lamp']
  /** フルチェイン。未プレイまたはNONEはnull */
  full_chain: PlayerRecordDTO['full_chain']
  /** レコード更新日時。未プレイはnull */
  updated_at: string | null
}

/** フレンドスコア比較の楽曲概要 */
export interface FriendScoreComparisonSongDTO {
  /** 楽曲表示ID */
  id: string
  /** 楽曲名 */
  title: string
  /** 楽曲名の読み。未設定の場合はnull。 */
  reading: string | null
  /** アーティスト名 */
  artist: string
}

/** フレンドスコア比較の譜面概要 */
export interface FriendScoreComparisonChartDTO {
  /** 譜面定数 */
  const: number
  /** 譜面定数が推定値か */
  is_const_unknown: boolean
}

/** フレンドスコア比較の1譜面 */
export interface FriendScoreComparisonItemDTO {
  /** 対象楽曲 */
  song: FriendScoreComparisonSongDTO
  /** 対象譜面 */
  chart: FriendScoreComparisonChartDTO
  /** 自分のレコード */
  self: FriendScoreComparisonRecordDTO
  /** フレンドのレコード */
  friend: FriendScoreComparisonRecordDTO
  /** 自分のスコアからフレンドのスコアを引いた値 */
  score_difference: number
  /** 勝敗 */
  result: FriendScoreComparisonResult
}

/** 承認済みフレンドとの指定難易度スコア比較 */
export interface FriendScoreComparisonResponseDTO {
  /** 大文字の難易度 */
  difficulty: PlayerDataDifficulty
  /** 自分 */
  self: FriendScoreComparisonUserDTO
  /** フレンド */
  friend: FriendScoreComparisonUserDTO
  /** 勝敗とプレイ状態の集計 */
  summary: FriendScoreComparisonSummaryDTO
  /** マスタ順の比較行 */
  items: FriendScoreComparisonItemDTO[]
}

/** WORLD'S END譜面のフレンド比較用譜面概要 */
export interface WorldsendFriendScoreComparisonChartDTO {
  /** 星レベル。未設定の場合は null */
  level_star: number | null
  /** 譜面属性。未設定の場合は null */
  attribute: string | null
}

/** フレンドVSで選択できる通常難易度またはWORLD'S END。 */
export type FriendComparisonDifficulty = PlayerDataDifficulty | "WORLD'S END"

/** WORLD'S END譜面のフレンド比較1行 */
export interface WorldsendFriendScoreComparisonItemDTO
  extends Omit<FriendScoreComparisonItemDTO, 'chart'> {
  chart: WorldsendFriendScoreComparisonChartDTO
}

/** WORLD'S END譜面のフレンド比較レスポンス */
export interface WorldsendFriendScoreComparisonResponseDTO
  extends Omit<FriendScoreComparisonResponseDTO, 'difficulty' | 'items'> {
  difficulty: "WORLD'S END"
  items: WorldsendFriendScoreComparisonItemDTO[]
}

/** 通常譜面のフレンドランキングレスポンス */
export interface FriendRankingResponseDTO {
  /** 対象楽曲 */
  song: FriendRankingSongDTO
  /** 対象譜面 */
  chart: FriendRankingChartDTO
  /** 自分とフレンドのランキング */
  ranking: FriendRankingEntryDTO[]
  /** 自分の順位。未プレイの場合は null */
  my_rank: number | null
  /** ランキング対象人数 */
  total: number
}

/** WORLD'S ENDのフレンドランキング1行分 */
export interface WorldsendFriendRankingEntryDTO {
  /** 同点を考慮した順位 */
  rank: number
  /** ユーザー名 */
  username: string
  /** プレイヤー名 */
  player_name: string
  /** 現在スコア */
  score: number
  /** クリアランプ */
  clear_lamp: WorldsendRecordDTO['clear_lamp']
  /** コンボランプ */
  combo_lamp: WorldsendRecordDTO['combo_lamp']
  /** フルチェインランプ */
  full_chain: WorldsendRecordDTO['full_chain']
  /** ログインユーザー自身の行か */
  is_self: boolean
}

/** WORLD'S ENDのフレンドランキングレスポンス */
export interface WorldsendFriendRankingResponseDTO {
  /** 自分とフレンドのランキング */
  ranking: WorldsendFriendRankingEntryDTO[]
  /** 自分の順位。未プレイの場合は null */
  my_rank: number | null
  /** ランキング対象人数 */
  total: number
}

// --- マスターデータ用型定義 ---
export interface MasterItemDTO {
  id: number
  name: string
  sort_order?: number
}

/** ジャンルマスタ。表示幅を抑えるための超ショート名（例: P&A）を持つ */
export interface GenreDTO extends MasterItemDTO {
  short_name: string
}

export interface RatingBandDTO {
  id: number
  label: string
  min_inclusive: number | null
  max_exclusive: number | null
  sort_order: number
}

/** ベスト枠ランキングに表示する楽曲概要 */
export interface BestSlotRankingSongDTO {
  id: string
  title: string
}

/** ベスト枠ランキングに表示する譜面概要 */
export interface BestSlotRankingChartDTO {
  difficulty: PlayerDataDifficulty
  const: number
  is_const_unknown: boolean
}

/** ベスト枠採用率ランキングの1件 */
export interface BestSlotRankingEntryDTO {
  rank: number
  song: BestSlotRankingSongDTO
  chart: BestSlotRankingChartDTO
  best_player_count: number
  best_player_percentage: number
  /** 選択レート帯でこの譜面をプレイした全プレイヤーの平均スコア */
  average_score: number | null
}

/** ベスト枠平均レート帯別ランキングAPIのレスポンス */
export interface BestSlotRankingResponseDTO {
  rating_band: string
  eligible_player_count: number
  ranking: BestSlotRankingEntryDTO[]
  next_cursor: string | null
}

/** 管理者向け譜面ランキングの楽曲情報 */
export interface AdminChartRankingSongDTO {
  id: string
  title: string
  artist: string
}

/** 管理者向け譜面ランキングの譜面情報 */
export interface AdminChartRankingChartDTO {
  difficulty: PlayerDataDifficulty | "WORLD'S END"
  const?: number
  is_const_unknown?: boolean
  level_star?: number
  attribute?: string
  is_worldsend: boolean
}

/** 管理者向け譜面ランキングの1件 */
export interface AdminChartRankingEntryDTO {
  rank: number
  username: string
  player_name: string
  score: number
  rating?: number
  overpower?: number
  overpower_percent?: number
  clear_lamp: PlayerRecordDTO['clear_lamp']
  combo_lamp: PlayerRecordDTO['combo_lamp']
  full_chain: PlayerRecordDTO['full_chain']
  updated_at: string
}

/** 管理者向け譜面ランキングAPIのレスポンス */
export interface AdminChartRankingResponseDTO {
  song: AdminChartRankingSongDTO
  chart: AdminChartRankingChartDTO
  ranking: AdminChartRankingEntryDTO[]
  total: number
}

export interface AchievementTypeDTO {
  code: string
  label?: string
  name?: string
}
/** ポゼッションのマスタ名称 */
export type PossessionName = 'normal' | 'silver' | 'gold' | 'platina' | 'rainbow' | 'kiwami'

/** 楽曲名順フォルダのマスタ。内部数値IDは公開しない。 */
export interface NameFolderDTO {
  code: string
  name: string
  sort_order: number
}

export interface MasterDataDTO {
  /** 楽曲名順フォルダ一覧（sort_order昇順） */
  name_folders: NameFolderDTO[]
  genres: GenreDTO[]
  difficulties: MasterItemDTO[]
  versions: VersionDTO[]
  account_types: MasterItemDTO[]
  rating_bands: RatingBandDTO[]
  achievement_types: AchievementTypeDTO[]
  /** ポゼッション一覧（ID順）。`name` は `PlayerDTO.possession` の名称に対応する */
  possessions: MasterItemDTO[]
}

export interface VersionDTO {
  id: number
  name: string
  /** 表示幅を抑えるための超ショート名（例: CRY+） */
  short_name: string
  released_at: string
}

/** 管理者向けバージョン作成リクエスト */
export interface CreateVersionRequestDTO {
  name: string
  short_name: string
  released_at: string
}

/** 管理者向けバージョン改名リクエスト */
export interface RenameVersionRequestDTO {
  name: string
  short_name: string
}

export interface VersionSummaryDTO {
  name: string
  /** 表示幅を抑えるための超ショート名（例: CRY+） */
  short_name: string
  released_at: string
}

export type GoalAchievementType =
  | 'rank_count'
  | 'score_count'
  | 'rating_count'
  | 'avg_score'
  | 'hardlamp_count'
  | 'combolamp_count'
  | 'fullchain_count'
  | 'rainbow_count'
  | 'total_score'
  | 'overpower_value'
  | 'overpower_percent'

/** 目標の譜面定数範囲の入力方法。`level` はレベル指定、`number` は譜面定数指定 */
export type GoalConstFilterMode = 'level' | 'number'

export interface GoalAttributes {
  diff?: number | number[]
  chart_target?: 'OP_TARGET'
  const?: {
    min?: number
    max?: number
  }
  /**
   * `const` の入力方法。再編集時の表示復元にのみ使い、絞り込みには常に `const` を使う。
   * 入力方法の保存前に作成した目標では省略され、`number` として扱う。
   */
  const_filter_mode?: GoalConstFilterMode
  genre?: number | number[]
  ver?: number | number[]
  /** 楽曲名順フォルダのコード。未指定時は全楽曲名順が対象 */
  name_folder?: string | string[]
}

export type GoalAchievementParams =
  | {
      rating: number
      count?: number
      remaining?: number
      percent?: number
    }
  | {
      score: number
      count?: number
      remaining?: number
      percent?: number
    }
  | {
      score: number
    }
  | {
      lamp: 'HRD' | 'BRV' | 'ABS' | 'CTS'
      count?: number
      remaining?: number
      percent?: number
    }
  | {
      lamp: 'FC' | 'AJ'
      count?: number
      remaining?: number
      percent?: number
    }
  | {
      lamp: 'GOLD' | 'PLATINUM' | 'RAINBOW'
      count?: number
      remaining?: number
      percent?: number
    }
  | {
      count?: number
      remaining?: number
      percent?: number
    }
  | {
      total?: number
      remaining?: number
      percent?: number
    }

export interface GoalDTO {
  id: number
  group_id: number | null
  title: string
  achievement_type: GoalAchievementType
  achievement_params: GoalAchievementParams
  attributes: GoalAttributes
  /** 現在値を目標までの残量として表示するか */
  invert_value: boolean
  /** 達成率を残り割合として表示するか */
  invert_percentage: boolean
  /** 進捗ゲージを0%として描く値。単位は目標種別の現在値と同じで、0は従来どおり0から描く */
  gauge_start: number
  /** 達成率表示もゲージと同じくスタート位置から計算するか */
  apply_gauge_start_to_percentage: boolean
  sort_order: number
  created_at: string
}

export type GoalCreateRequest = Omit<GoalDTO, 'id' | 'sort_order' | 'created_at'>
export type GoalUpdateRequest = Omit<GoalDTO, 'id' | 'sort_order' | 'created_at'>

/** API が返す目標グループ */
export interface GoalGroupDTO {
  id: number
  name: string
  sort_order: number
  created_at: string
}

/** 目標グループの作成・更新リクエスト */
export interface GoalGroupRequest {
  name: string
}

// --------------------------------

/** 保存済みレコードフィルターの対象種別 */
export type RecordFilterType = 'standard' | 'worldsend'

/** API が返す保存済みレコードフィルター */
export interface RecordFilterDTO<TFilter = unknown> {
  id: string
  name: string
  filter_type: RecordFilterType
  schema_version: number
  filter: TFilter
  created_at: string
  updated_at: string
}

/** 保存済みレコードフィルターの作成・更新リクエスト */
export type RecordFilterRequest<TFilter = unknown> = Pick<
  RecordFilterDTO<TFilter>,
  'name' | 'filter_type' | 'schema_version' | 'filter'
>

/** 保存済みレコードフィルター一覧レスポンス */
export interface RecordFiltersResponse<TFilter = unknown> {
  filters: RecordFilterDTO<TFilter>[]
}

// --------------------------------

/** APIが返すアカウント種別 */
export type AccountType = 'PLAYER' | 'EDITOR' | 'ADMIN' | 'EXTDEV'

export interface UserDTO {
  username: string
  account_type: AccountType
  is_private: boolean
  last_score_update: string | null
}

/** API に保存された、連携中の X アカウントの識別情報 */
export interface XAccountDTO {
  /** X の数値ユーザーID。Firebase の `twitter.com` プロバイダのユーザーIDと照合する */
  id: string
  /** `@` を除いた X のユーザー名 */
  username: string
}

/** GET /internal/me/x-account のレスポンス */
export interface XAccountResponse {
  /** 一度も取得していない場合は null */
  x_account: XAccountDTO | null
}

/** PUT /internal/me/x-account に送る、X ログイン直後の OAuth 1.0a アクセストークン */
export interface XAccountSyncRequest {
  access_token: string
  access_token_secret: string
}

/** GET /internal/users/:username/comment と PUT /internal/me/comment のレスポンス */
export interface UserCommentResponse {
  /** プロフィールコメント。未設定の場合は null */
  comment: string | null
}

/** フレンド・申請一覧に表示する相手ユーザー概要 */
export interface FriendshipUserDTO {
  /** ユーザー名。プロフィール遷移に使用する公開ID */
  username: string
  /** プレイヤーレベル。プレイヤーデータ未連携の場合は null */
  player_level: number | null
  /** プレイヤー名。プレイヤーデータ未連携の場合は null */
  player_name: string | null
  /** 計算済みレーティング。プレイヤーデータ未連携の場合は null */
  rating: number | null
  /** OVER POWER値。プレイヤーデータ未連携の場合は null */
  overpower_value: number | null
  /** ポゼッション名。プレイヤーデータ未連携、または非公開の未承認相手の場合は null */
  possession: PossessionName | null
  /** 非公開アカウントかどうか */
  is_private: boolean
  /** 申請日時 */
  requested_at: string
  /** 承認日時。申請中の場合は null または未返却 */
  accepted_at?: string | null
}

/** フレンド・申請一覧APIのレスポンス */
export interface FriendshipListResponse {
  /** フレンドまたは申請ユーザー概要の一覧 */
  items: FriendshipUserDTO[]
}

/** GET /internal/friends/slots のレスポンス。フレンド枠の上限と使用数 */
export interface FriendshipSlotsResponse {
  /** フレンド枠の上限人数 */
  limit: number
  /** 使用中の枠数。承認済みフレンドと自分が送った申請中の合計で、届いた申請は含まない */
  used: number
}

/** フレンド申請APIのリクエスト */
export interface FriendRequestCreateRequest {
  /** 完全一致で検索する申請先ユーザー名 */
  username: string
}

/** 登録直後と保存済み最新結果で共通するプレイヤーデータ更新結果 */
export interface PlayerDataUpdateResult {
  app_ver: string
  imported_at: string
  /** 登録後のプレイヤープロフィール情報 */
  profile: PlayerDataProfile
  summary: PlayerDataSummary
  /** 登録前後のレート・OVER POWER値・OP%差分。schema version 1では未返却 */
  metric_diffs?: PlayerDataMetricDiffs
  /** 登録前後の通常譜面およびWORLD'S END集計差分 */
  statistics: PlayerDataStatistics
  counts: PlayerDataCounts
  /** 実際に新規追加または更新されたスコア差分。0件の場合は空配列 */
  changes: PlayerDataRecordChange[]
}

/** プレイヤーデータ登録APIが返す更新結果 */
export interface PlayerDataResult extends PlayerDataUpdateResult {
  skipped_records: SkippedRecord[]
}

/** 保存済みの最新プレイヤーデータ更新結果 */
export interface PlayerLatestUpdateResult extends PlayerDataUpdateResult {
  /** 保存形式のスキーマバージョン */
  schema_version: number
}

/** スコア登録・保存済み更新結果のプロフィール。マスタ参照は名称で返る。 */
export interface PlayerDataProfile {
  name: string
  level: number
  rating: number | null
  /** クラスエンブレムのマスタ名。未設定・解決不能時はnull */
  class_emblem: string | null
  /** クラスエンブレムベースのマスタ名。未設定・解決不能時はnull */
  class_emblem_base: string | null
  /** ポゼッション名。保存済みの旧形式でも API が normal に補完する */
  possession: PossessionName
  last_played_at: string | null
  overpower_value: number | null
  overpower_percent: number | null
}

export interface PlayerDataSummary {
  name: string
  level: number
  rating: number | null
  last_played_at: string | null
  overpower_value: number | null
  overpower_percentage: number | null
}

export type PlayerDataDifficulty = 'BASIC' | 'ADVANCED' | 'EXPERT' | 'MASTER' | 'ULTIMA'

/** 更新差分の統計グループとして返る通常難易度とWORLD'S END */
export type PlayerDataStatisticsDifficulty = PlayerDataDifficulty | 'WE'

/** 登録前後のnullableな小数差分 */
export interface PlayerDataFloat64Diff {
  before: number | null
  after: number | null
  delta: number | null
}

/** レート、OVER POWER値、OP%の登録前後差分 */
export interface PlayerDataMetricDiffs {
  rating: PlayerDataFloat64Diff
  overpower_value: PlayerDataFloat64Diff
  /** OP%の差分。schema version 1、2では未返却 */
  overpower_percent?: PlayerDataFloat64Diff
}

/** 登録前後の整数差分 */
export interface PlayerDataNumberDiff {
  before: number
  after: number
  delta: number
}

/**
 * 保存済み最新更新結果のschema version 3以前で、登録前後の件数を復元できない整数差分。
 * 件数は `null`、増減を計算できない場合は `delta` も `null` になる。
 */
export interface PlayerDataNullableNumberDiff {
  before: number | null
  after: number | null
  delta: number | null
}

/** 通常譜面の達成件数差分。ランプとスコアランクはいずれもその値以上を達成した件数 */
export interface PlayerDataRecordStatisticsDiff {
  aj: PlayerDataNumberDiff
  fc: PlayerDataNumberDiff
  clr: PlayerDataNumberDiff
  /** FULL CHAIN GOLD以上 */
  fch: PlayerDataNumberDiff
  max: PlayerDataNumberDiff
  sss_plus: PlayerDataNumberDiff
  sss: PlayerDataNumberDiff
  ss_plus: PlayerDataNumberDiff
  ss: PlayerDataNumberDiff
  s_plus: PlayerDataNumberDiff
  s: PlayerDataNumberDiff
  /** FULL CHAIN PLATINUM以上 */
  fch_platinum: PlayerDataNumberDiff | PlayerDataNullableNumberDiff
  /** FULL CHAIN RAINBOW */
  fch_rainbow: PlayerDataNumberDiff | PlayerDataNullableNumberDiff
  /** HARD以上 */
  hard: PlayerDataNumberDiff | PlayerDataNullableNumberDiff
  /** BRAVE以上 */
  brave: PlayerDataNumberDiff | PlayerDataNullableNumberDiff
  /** ABSOLUTE以上 */
  absolute: PlayerDataNumberDiff | PlayerDataNullableNumberDiff
  /** CATASTROPHY */
  catastrophy: PlayerDataNumberDiff | PlayerDataNullableNumberDiff
}

/** 全体、通常難易度、またはWORLD'S ENDの集計差分 */
export interface PlayerDataStatisticsGroup {
  total_high_score: PlayerDataNumberDiff
  record_statistics: PlayerDataRecordStatisticsDiff
}

/** 通常譜面全体、固定5難易度、およびWORLD'S ENDの集計差分 */
export interface PlayerDataStatistics {
  overall: PlayerDataStatisticsGroup
  by_difficulty: Record<PlayerDataStatisticsDifficulty, PlayerDataStatisticsGroup>
}

export interface PlayerDataCounts {
  /** 通常譜面レコードの保存対象件数 */
  standard_records_upserted: number
  /** WORLD'S END レコードの保存対象件数 */
  worldsend_records_upserted: number
  /** 通常譜面レコードのスキップ件数 */
  standard_records_skipped: number
  /** WORLD'S END レコードのスキップ件数 */
  worldsend_records_skipped: number
  /** 称号データのスキップ件数 */
  honors_skipped: number
  /** 通常譜面レコードの実更新件数 */
  standard_records_actually_changed: number
  /** WORLD'S END レコードの実更新件数 */
  worldsend_records_actually_changed: number
  /** コースレコードの保存対象件数 */
  course_records_upserted: number
  /** コースレコードのスキップ件数 */
  course_records_skipped: number
  /** コースレコードの実更新件数 */
  course_records_actually_changed: number
}

/** 通常譜面・WORLD'S ENDの登録差分 */
export interface PlayerDataSongRecordChange {
  /** 登録差分のレコード種別 */
  record_type: 'standard' | 'worldsend'
  change_type: 'new' | 'updated'
  idx: string
  /** 通常譜面は大文字難易度名、WORLD'S ENDはWE */
  diff: PlayerDataDifficulty | 'WE'
  before: PlayerDataRecordState | null
  after: PlayerDataRecordState
}

/** コースレコードの登録差分 */
export interface PlayerDataCourseRecordChange {
  /** 登録差分のレコード種別 */
  record_type: 'course'
  change_type: 'new' | 'updated'
  /** コースの公式インデックス */
  idx: string
  /** コースクラス */
  course_class: string
  before: PlayerDataCourseRecordState | null
  after: PlayerDataCourseRecordState
}

/** コースマスタの表示に必要な情報 */
export interface CourseDTO {
  /** コースの表示用ID */
  id: string
  /** コースの公式インデックス */
  idx: string
  /** コースタイトル */
  name: string
  /** コースクラス */
  class: string
  /** コース一覧の登録済みトラック。旧キャッシュでは省略される。 */
  tracks?: CourseTrackDTO[]
}

/** コース統計のレーティング帯1件分 */
export interface CourseStatsBandDTO {
  /** レーティング帯のラベル（ALL、-14.9、15.0 など） */
  rating_band: string
  /** コンボランプ別の人数 */
  combo: { none: number; fc: number; aj: number }
  /** クリア状態別の人数 */
  clear: { failed: number; clear: number }
  /** 平均スコア。集計対象がない場合はnull */
  average_score: number | null
  /** 中央値スコア。集計対象がない場合はnull */
  median_score: number | null
  /** プレイ人数 */
  player_count: number
}

/** コース統計レスポンス */
export interface CourseStatsResponseDTO {
  /** コースの表示用ID */
  course_id: string
  /** レーティング帯別統計。未集計の場合は空配列 */
  stats: CourseStatsBandDTO[]
}

/** コースの選曲方式。 */
export type CourseTrackSelectionType = 'FIXED' | 'RANDOM_FILTER' | 'RANDOM_POOL'

/** コースのランダム選曲条件。両端の表示レベルを候補に含める。 */
export interface CourseTrackFilterDTO {
  min_level?: string
  max_level?: string
  genres?: string[]
}

/** コースで直接参照できる譜面の難易度。 */
export type CourseChartDifficulty = PlayerDataDifficulty | 'WORLDSEND'

/** コースで参照する譜面。idは楽曲の公開ID。 */
export interface CourseChartRefDTO {
  id: string
  difficulty: CourseChartDifficulty
}

/** コース詳細の候補譜面。難易度に合わせて定数またはWORLD'S END固有情報を返す。 */
export type CourseTrackCandidateDTO = { id: string; title: string; jacket: string | null } & (
  | { difficulty: PlayerDataDifficulty; const: number; is_const_unknown: boolean }
  | {
      difficulty: 'WORLDSEND'
      attribute: string | null
      level_star: number | null
      notes: number | null
    }
)

/** 一覧と更新APIで使う、登録済みトラックの定義。 */
export type CourseTrackDTO = { track_no: number } & (
  | { selection_type: 'FIXED'; charts: CourseChartRefDTO[] }
  | { selection_type: 'RANDOM_FILTER'; filter: CourseTrackFilterDTO }
  | { selection_type: 'RANDOM_POOL'; charts: CourseChartRefDTO[] }
)

/**
 * 公開コース詳細のトラック。
 * 削除済み楽曲の譜面は charts から除かれ、公開できる譜面がない枠では charts が省略される。
 */
export type CourseDetailTrackDTO = { track_no: number; candidates: CourseTrackCandidateDTO[] } & (
  | { selection_type: 'FIXED'; charts?: CourseChartRefDTO[] }
  | { selection_type: 'RANDOM_FILTER'; filter: CourseTrackFilterDTO }
  | { selection_type: 'RANDOM_POOL'; charts?: CourseChartRefDTO[] }
)

/** 現在の候補を含む公開コース詳細。構成未登録の場合は空配列。 */
export interface CourseDetailDTO extends Omit<CourseDTO, 'tracks'> {
  tracks: CourseDetailTrackDTO[]
}

/** 編集者向けコースマスタ。削除済みを含み、更新日時を返す */
export interface ManagedCourseDTO extends CourseDTO {
  /** 論理削除済みかどうか。false の場合は API が省略することがある */
  is_deleted?: boolean
  /** コースマスタの更新日時 */
  updated_at?: string
}

/** 編集者向けコース一覧レスポンス */
export interface ManagedCoursesResponse {
  courses: ManagedCourseDTO[]
}

/** コース追加リクエスト */
export interface CreateCourseRequestDTO {
  /** 公式インデックス */
  idx: string
  /** コース名 */
  name: string
  /** コースクラス */
  class: string
}

/** コース名称・クラス更新リクエスト */
export interface UpdateCourseRequestDTO {
  /** コース名 */
  name: string
  /** コースクラス */
  class: string
}

/** プレイヤーデータ登録で返されるレコード差分 */
export type PlayerDataRecordChange = PlayerDataSongRecordChange | PlayerDataCourseRecordChange

/** 通常譜面・WORLD'S ENDの差分状態 */
export interface PlayerDataRecordState {
  score: number
  clear_lamp: string | null
  combo_lamp: string | null
  full_chain: string | null
}

/** ハード・フルチェインを持たないコースレコードの差分状態 */
export interface PlayerDataCourseRecordState {
  score: number
  is_clear: boolean
  combo_lamp: string | null
}

export interface SkippedRecord {
  /** スキップされたレコード種別 */
  record_type: 'standard' | 'worldsend' | 'course' | 'honor'
  reason: string
  details: string
}

/** 保存済みの計算レート順位。未連携・未計算なら null。 */
export interface UserRatingRankDTO {
  rating_rank: number | null
  /** 計算OVER POWERの順位。未計算時はnull、旧APIでは省略される。 */
  overpower_rank?: number | null
}

/** 計算レート近傍順位の1行。匿名行ではユーザー名とプレイヤー名が省略される。 */
export interface RatingNeighborDTO {
  rank: number
  /** 末尾のゼロを含む小数点以下4桁の文字列。 */
  calculated_rating: string
  best_average: string | null
  new_average: string | null
  username?: string
  player_name?: string
}

/** 本人を起点とする計算レート近傍順位。 */
export interface MyRatingNeighborsDTO {
  self: RatingNeighborDTO | null
  above: RatingNeighborDTO[]
  below: RatingNeighborDTO[]
}

/** 計算OVER POWER近傍順位の1行。匿名行では名前が省略される。 */
export interface OverPowerNeighborDTO {
  rank: number
  /** 末尾のゼロを含む小数点以下3桁の文字列。 */
  calculated_overpower: string
  username?: string
  player_name?: string
}

/** 本人を起点とする計算OVER POWER近傍順位。 */
export interface MyOverPowerNeighborsDTO {
  self: OverPowerNeighborDTO | null
  above: OverPowerNeighborDTO[]
  below: OverPowerNeighborDTO[]
}

export interface UserProfileDTO {
  username: string
  player: PlayerDTO | null
}

/** 管理者向けユーザー一覧APIが返すユーザー情報 */
export interface AdminUserListResponse {
  username: string
  last_sign_in_time?: string | null
  last_refresh_time?: string | null
  account_type: AccountType
  created_at: string
  updated_at: string
  player_name: string | null
  rating: number | null
  overpower_value: number | null
  is_suspicious: boolean
  is_private: boolean
}

/** 管理者向け権限候補取得APIが返す権限一覧 */
export interface AdminUserPermissionsResponse {
  permissions: AccountType[]
}

/** 管理者向けユーザー集計APIが返す日別新規登録者数 */
export interface AdminUserDailyRegistrationDTO {
  /** 集計日（JSTの YYYY-MM-DD 形式） */
  date: string
  /** その日の新規登録者数 */
  count: number
}

/** 管理者向けユーザー集計APIが返す件数 */
export interface AdminUserStatisticsResponse {
  /** 全ユーザー数 */
  total_users: number
  /** プレイヤーデータが紐付けられているユーザー数 */
  users_with_player_data: number
  /** 直近30日以内に更新されたプレイヤーデータ数 */
  active_player_data_last_30_days: number
  /** 日別新規登録者数の推移（古い日付順） */
  daily_registrations?: AdminUserDailyRegistrationDTO[]
}

export interface UserRatingMetaDTO {
  updated_at: string | null
}

export interface UserRatingDTO {
  rating: number | null
  best_average: number | null
  new_average: number | null
  best: PlayerRecordDTO[]
  best_candidate: PlayerRecordDTO[]
  new: PlayerRecordDTO[]
  new_candidate: PlayerRecordDTO[]
  meta: UserRatingMetaDTO
}

/** 公式RATING・公式OVER POWER・公式OP%履歴の1件を表す */
export interface PlayerMetricHistoryEntryDTO {
  /** CHUNITHM-NETから取得した公式RATING */
  rating: number
  /** CHUNITHM-NETから取得した公式OVER POWER */
  overpower: number
  /** CHUNITHM-NETから取得した公式OP%。記録開始前はnull */
  overpower_percent: number | null
  /** CHUNITHM-NETからのデータ取得完了日時 */
  data_collected_at: string
}

/** プレイヤー単位の公式RATING・公式OVER POWER・公式OP%履歴レスポンス */
export interface PlayerMetricHistoryResponseDTO {
  /** 現在値を先頭に新しい順で並んだ公式指標のスナップショット */
  entries: PlayerMetricHistoryEntryDTO[]
}

/** 内部APIのプロフィール取得・プレイヤー作成レスポンスで返るプレイヤー情報。 */
export interface PlayerDTO {
  name: string
  level: number
  rating: number
  /** 解決済みのクラスエンブレムのマスタ名。未設定・解決不能時はnull */
  class_emblem: string | null
  /** 解決済みのクラスエンブレムベースのマスタ名。未設定・解決不能時はnull */
  class_emblem_base: string | null
  /** ポゼッション名 */
  possession: PossessionName
  last_played_at: string | null
  overpower_value: number | null
  overpower_percent: number | null
  /** CHUNITHM-NETから取得した公式OVER POWER */
  official_overpower: number
  /** CHUNITHM-NETから取得した公式OP%。記録開始前はnull */
  official_overpower_percent: number | null
  team_name: string | null
  team_color: string | null
  honors: HonorDTO[]
  created_at: string
  updated_at: string
}

/**
 * POST /internal/player-data/commit が本人確認を求める際に返す、一時保存データ中の公式プロフィール。
 */
export interface PlayerDataConfirmationProfile {
  /** プレイヤー名 */
  name: string
  /** プレイヤーレベル */
  level: number
  /** 公式RATING。取得できなかった場合は null */
  rating: number | null
  /** 公式OVER POWER。取得できなかった場合は null */
  overpower_value: number | null
  /** 公式OP%。取得できなかった場合は null */
  overpower_percent: number | null
  /** クラスエンブレムのマスタ名。未設定・解決不能時は null */
  class_emblem: string | null
  /** クラスエンブレムベースのマスタ名。未設定・解決不能時は null */
  class_emblem_base: string | null
  /** ポゼッション名 */
  possession: PossessionName
  /** チーム名。未所属の場合は null */
  team_name: string | null
  /** 称号（スロット順） */
  honors: HonorDTO[]
  /** 最終プレイ日時（CHUNITHM-NETの表記のまま）。取得できなかった場合は null */
  last_played: string | null
}

/** POST /internal/player-data/commit の本人確認を求める 409 応答 */
export interface PlayerDataConfirmationRequiredResponse extends ErrorResponse {
  profile: PlayerDataConfirmationProfile
}

export interface HonorDTO {
  slot: 1 | 2 | 3
  name: string
  type_name:
    | 'normal'
    | 'copper'
    | 'silver'
    | 'gold'
    | 'platina'
    | 'rainbow'
    | 'staff'
    | 'ongeki'
    | 'maimai'
    | 'sp'
    | 'phoenix_g'
    | 'phoenix_p'
    | 'phoenix_r'
    | 'expert'
    | 'master'
    | 'ultima'
  image_url: string | null
}

export interface AdminHonorDTO {
  id: number
  name: string
  type_name: string
  image_url: string
  created_at: string | null
}

export interface AdminHonorsResponse {
  honors: AdminHonorDTO[]
}

export interface HonorRequestDTO {
  name: string
  type_name: string
  image_url: string
}

export interface HonorTypesResponse {
  honor_types: MasterItemDTO[]
}

export interface UserRecordMetaDTO {
  updated_at: string | null
}

export interface UserRecordDTO {
  /** 通常譜面のユーザーレコード */
  standard: PlayerRecordDTO[]
  /** WORLD'S END のユーザーレコード */
  worldsend?: WorldsendRecordDTO[]
  meta: UserRecordMetaDTO
}

/** 通常楽曲1曲分のユーザーレコードレスポンス */
export interface UserStandardSongRecordDTO {
  standard: PlayerRecordDTO[]
  meta: UserRecordMetaDTO
}

/** WORLD'S END楽曲1曲分のユーザーレコードレスポンス */
export interface UserWorldsendSongRecordDTO {
  worldsend: WorldsendRecordDTO | null
  meta: UserRecordMetaDTO
}

/** コースモード1件分のユーザーレコード */
export interface CourseRecordDTO {
  /** コースの表示用ID */
  id: string
  /** コースの公式インデックス */
  idx: string
  /** コースタイトル */
  name: string
  /** コースクラス */
  class: string
  /** プレイ済みか */
  is_played: boolean
  /** 3曲合計スコア */
  score: number
  /** ChuniSupport内（ALL帯・全プレイ記録）での上位%（0.01〜100.00）。未プレイまたは未集計時はnull */
  top_percent?: number | null
  /** コースをクリア済みか */
  is_clear: boolean
  /** コースのコンボランプ */
  combo_lamp: 'FULL COMBO' | 'ALL JUSTICE' | null
  /** レコード更新日時 */
  updated_at: string | null
}

/** 現行または過去のコースベスト記録。 */
export type CourseScoreHistoryEntryDTO = Pick<
  CourseRecordDTO,
  'score' | 'is_clear' | 'combo_lamp'
> & { updated_at: string }

/** コーススコア履歴レスポンス。現行ベストが先頭、それ以降は新しい順。 */
export interface CourseScoreHistoryResponseDTO {
  entries: CourseScoreHistoryEntryDTO[]
}

/** コースランキングに表示する順位付きの自己ベスト。 */
export type CourseRankingEntryDTO = CourseScoreHistoryEntryDTO & {
  rank: number
  username: string
  player_name: string
}

/** 管理者向けコースランキング。totalは表示上限適用前の件数。 */
export interface AdminCourseRankingResponseDTO {
  course: Pick<CourseRecordDTO, 'id' | 'name' | 'class'>
  ranking: CourseRankingEntryDTO[]
  total: number
}

/** コースのフレンドランキング。本人の記録はis_selfで識別する。 */
export interface FriendCourseRankingResponseDTO
  extends Omit<AdminCourseRankingResponseDTO, 'ranking'> {
  ranking: (CourseRankingEntryDTO & { is_self: boolean })[]
}

/** ユーザーのコースレコード一覧レスポンス */
export interface UserCourseRecordsDTO {
  courses: CourseRecordDTO[]
  meta: UserRecordMetaDTO
}

export interface PlayerLockedSongResponseItem {
  id: string
  title: string
  is_ultima: boolean
}

export interface PlayerLockedSongsResponse {
  items: PlayerLockedSongResponseItem[]
}

export interface PlayerLockedSongRequest {
  id: string
  is_ultima?: boolean
}

export interface PlayerLockedSongsBatchRequest {
  add?: PlayerLockedSongRequest[]
  delete?: PlayerLockedSongRequest[]
}

/** ユーザーがお気に入りに登録した楽曲 */
export interface PlayerFavoriteSongResponseItem {
  id: string
  title: string
  jacket: string | null
  favorited_at: string
}

/** お気に入り楽曲一覧APIのレスポンス */
export interface PlayerFavoriteSongsResponse {
  items: PlayerFavoriteSongResponseItem[]
}

/** お気に入り楽曲登録APIのリクエスト */
export interface PlayerFavoriteSongRequest {
  id: string
}

export interface UserProfileWithRecordsDTO {
  username: string
  player: PlayerDTO | null
  records: UserRecordDTO | null
  updated_at: string | null
}

export interface PlayerRecordDTO {
  is_played: boolean
  /** 曲ごとの現在OVER POWER集計対象か。楽曲マスタ上の理論値対象譜面ではない */
  is_op_target: boolean
  updated_at: string | null
  difficulty: PlayerDataDifficulty
  id: string
  title: string
  artist: string
  const: number
  is_const_unknown: boolean
  // 補足: 未プレイデータの場合でも、score・rating・overpowerは0が返る仕様である。
  score: number
  /** ChuniSupport内（ALL帯・全プレイ記録）での上位%（0.01〜100.00）。未プレイまたは未集計時はnull */
  top_percent?: number | null
  rating: number
  overpower: number
  /** AJ時のJUSTICE数。AJ以外または算出不能な場合はnull */
  justice_count: number | null
  /** OVER POWER達成率 */
  overpower_percent: number
  img: string
  clear_lamp: 'FAILED' | 'CLEAR' | 'HARD' | 'BRAVE' | 'ABSOLUTE' | 'CATASTROPHY' | null
  combo_lamp: 'FULL COMBO' | 'ALL JUSTICE' | null
  full_chain: 'FULL CHAIN GOLD' | 'FULL CHAIN PLATINUM' | 'FULL CHAIN RAINBOW' | null
  slot: string | null
}

export interface WorldsendRecordDTO {
  is_played: boolean
  updated_at: string | null
  id: string
  title: string
  artist: string
  level_star: number | null
  attribute: string | null
  notes: number | null
  score: number
  /** ChuniSupport内（ALL帯・全プレイ記録）での上位%（0.01〜100.00）。未プレイまたは未集計時はnull */
  top_percent?: number | null
  /** AJ時のJUSTICE数。AJ以外または算出不能な場合はnull */
  justice_count: number | null
  img: string
  clear_lamp: 'FAILED' | 'CLEAR' | 'HARD' | 'BRAVE' | 'ABSOLUTE' | 'CATASTROPHY' | null
  combo_lamp: 'FULL COMBO' | 'ALL JUSTICE' | null
  full_chain: 'FULL CHAIN GOLD' | 'FULL CHAIN PLATINUM' | 'FULL CHAIN RAINBOW' | null
}

export interface WorldsendChartDTO {
  attribute: string | null
  level_star: number | null
  notes: number | null
  notes_designer?: string | null
  updated_at?: string | null
}

export interface WorldsendSongDTO {
  id: string
  title: string
  /** Wikiのページタイトル。未設定の場合はnull。フィールド追加前のキャッシュでは省略される */
  wiki_page_title?: string | null
  reading: string | null
  /** APIが判定した楽曲名順フォルダのコード */
  name_folder_code: string
  artist: string
  genre: string | null
  bpm: number | null
  release: string | null
  official_idx: string
  jacket: string | null
  is_new: boolean
  /** 楽曲のプレイに解禁が必要かどうか */
  unlock_required: boolean
  charts: { WORLDSEND?: WorldsendChartDTO }
  // API仕様書に未記載だが include_deleted=true 時に削除状態の判別に利用
  is_deleted?: boolean
}

export interface ManagedWorldsendSongDTO extends WorldsendSongDTO {
  is_deleted: boolean
  updated_at: string
}

export interface UpdateChartRequestDTO {
  const: number
  is_const_unknown: boolean
  notes: number | null
  notes_designer?: string | null
}

export interface CreateSongChartRequestDTO {
  difficulty: PlayerDataDifficulty
  const: number
  is_const_unknown: boolean
  notes: number | null
  notes_designer?: string | null
}

export interface CreateSongRequestDTO {
  official_idx: string
  title: string
  /** Wikiのページタイトル。省略時またはnullの場合は未設定。空文字は不可 */
  wiki_page_title?: string | null
  reading?: string | null
  artist: string
  genre: string
  bpm: number | null
  released_at: string | null
  jacket: string | null
  /** 最新の2週間ごとの更新で追加された楽曲かどうか。省略時はfalse */
  is_new?: boolean
  /** 楽曲のプレイに解禁が必要かどうか。省略時はfalse */
  unlock_required?: boolean
  charts?: CreateSongChartRequestDTO[]
}

export interface UpdateSongRequestDTO {
  id: string
  title: string
  /** Wikiのページタイトル。省略時は既存値を維持し、nullで削除する。空文字は不可 */
  wiki_page_title?: string | null
  reading: string | null
  artist: string
  genre: string | null
  bpm: number | null
  released_at: string | null
  jacket: string | null
  /** 最新の2週間ごとの更新で追加された楽曲かどうか。省略またはnullの場合はfalseとして更新 */
  is_new?: boolean | null
  /** 楽曲のプレイに解禁が必要かどうか。省略またはnullの場合は既存値を維持 */
  unlock_required?: boolean | null
  /** 未登録の ULTIMA 譜面を楽曲の更新と同時に追加する場合は true */
  create_ultima?: boolean
  charts: Record<string, UpdateChartRequestDTO>
}

export interface UpdateWorldsendChartRequestDTO {
  attribute: string | null
  level_star: number | null
  notes: number | null
  notes_designer?: string | null
}

export interface CreateWorldsendSongRequestDTO {
  official_idx: string
  title: string
  /** Wikiのページタイトル。省略時またはnullの場合は未設定。空文字は不可 */
  wiki_page_title?: string | null
  reading?: string | null
  artist: string
  genre: string
  bpm: number | null
  released_at: string | null
  jacket: string | null
  is_new?: boolean
  /** 楽曲のプレイに解禁が必要かどうか。省略時はfalse */
  unlock_required?: boolean
  chart?: UpdateWorldsendChartRequestDTO
}

export interface UpdateWorldsendSongRequestDTO {
  id: string
  title: string
  /** Wikiのページタイトル。省略時は既存値を維持し、nullで削除する。空文字は不可 */
  wiki_page_title?: string | null
  reading: string | null
  artist: string
  genre: string | null
  bpm: number | null
  released_at: string | null
  jacket: string | null
  is_new: boolean
  /** 楽曲のプレイに解禁が必要かどうか。省略またはnullの場合は既存値を維持 */
  unlock_required?: boolean | null
  charts?: {
    WORLDSEND?: UpdateWorldsendChartRequestDTO
  } | null
}

// --------------------------------

/** 移行対象に含まれるセクション別データ件数 */
export interface DataTransferCountsResponse {
  records: number
  record_histories: number
  worldsend_records: number
  worldsend_record_histories: number
  metric_histories: number
  course_records: number
  honors: number
  favorite_songs: number
  locked_songs: number
  goal_groups: number
  goals: number
  record_filters: number
}

/** 移行を確定できない理由 */
export type DataTransferBlocker = 'destination_not_empty' | 'unresolved_references'

/** 移行ファイル検証結果 */
export interface DataTransferValidationResponse {
  /** 現在のアカウントへ移行できる場合は true */
  importable: boolean
  /** 移行対象のプレイヤー名 */
  player_name: string
  /** 移行対象のデータ件数 */
  counts: DataTransferCountsResponse
  /** 移行を確定できない理由 */
  blockers: DataTransferBlocker[]
  /** 移行先マスターで解決できない参照 */
  unresolved_references: string[]
  /** 解決できない参照の総数 */
  unresolved_reference_count: number
}

/** ユーザーデータ移行の確定結果 */
export interface DataTransferImportResponse {
  /** 保存されたデータ件数 */
  counts: DataTransferCountsResponse
}

/** エクスポートAPIから受け取ったダウンロード情報 */
export interface DataTransferExportFile {
  /** 署名付き移行JSON */
  blob: Blob
  /** ダウンロード時に使用するファイル名 */
  filename: string
}

/** chunirec日時補正の確認対象1件 */
export interface ChunirecDateCorrectionChange {
  id: string
  title: string
  difficulty: string
  attribute?: string
  score: number
  before: string
  after: string
}

/** chunirec日時補正のプレビュー */
export interface ChunirecDateCorrectionPreviewResponse {
  initial_sync_at: string | null
  preview_id: string
  changes: ChunirecDateCorrectionChange[]
  unknown_date_count: number
}

/** chunirec日時補正の確定結果 */
export interface ChunirecDateCorrectionApplyResponse {
  updated: number
}

// --------------------------------

/** APIトークンの管理画面用情報 */
export interface ApiToken {
  /** APIトークンID。名称変更・削除時に使用する、16文字の小文字16進数 */
  id: string
  /** ユーザーが指定した表示名 */
  name: string
  /** APIトークンで許可される操作 */
  permission: ApiTokenPermission
  /** true の場合、本人やフレンドであっても非公開ユーザーを参照できない */
  public_only: boolean
  /** 表示用のトークン先頭5文字。旧仕様からの移行データは null */
  token_prefix: string | null
  /** 最終利用日時。未使用の場合は null */
  last_used_at: string | null
  /** 発行日時 */
  created_at: string
}

/** APIトークンの権限 */
export type ApiTokenPermission = 'read' | 'read_write'

/** APIトークン発行リクエスト */
export interface ApiTokenIssueRequest {
  /** 前後空白を除いて1〜50文字の表示名 */
  name: string
  /** 発行後は変更できないAPIトークン権限 */
  permission: ApiTokenPermission
  /** 発行後は変更できない、公開ユーザーのみ参照する設定 */
  public_only: boolean
}

/** APIトークン発行時に一度だけ返る平文トークン付きレスポンス */
export interface ApiTokenIssueResponse extends ApiToken {
  /** 発行された平文APIトークン */
  token: string
}

/** APIトークン一覧レスポンス */
export interface ApiTokenListResponse {
  /** 新しい順に並んだAPIトークン一覧 */
  tokens: ApiToken[]
}

/** APIトークン名称変更リクエスト */
export interface ApiTokenRenameRequest {
  /** 前後空白を除いて1〜50文字の新しい表示名 */
  name: string
}
