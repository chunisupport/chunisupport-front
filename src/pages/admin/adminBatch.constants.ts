import type { AppTabOption } from '../../components/common/AppTabs'
import type {
  BatchJobStatus,
  BatchJobTrigger,
  SongBatchDatasourceLocationKind,
  SongBatchDatasourceType,
  SongBatchMode,
} from '../../types/api'
import type { AdminBatchTabValue } from './adminBatchTab'

/** バッチ管理画面のタブ選択肢 */
export const ADMIN_BATCH_TAB_OPTIONS: readonly AppTabOption<AdminBatchTabValue>[] = [
  { value: 'song', label: '楽曲バッチ' },
  { value: 'chartStats', label: '譜面統計バッチ' },
  { value: 'playerData', label: '再計算バッチ' },
]

/** 各バッチの実行フォームと実行履歴で共通して表示する文言 */
export const BATCH_JOB_COPY = {
  runSection: '手動実行',
  runButton: '実行',
  runningButton: '実行中',
  historySection: '実行履歴',
  loadingHistory: '実行履歴を読み込んでいます',
  historyLoadFailed: '実行履歴を取得できませんでした。',
  historyRefreshFailed: '最新の実行履歴を取得できませんでした。',
  retryButton: '再読み込み',
  emptyHistory: '実行履歴はありません',
  cancelButton: 'キャンセル',
  submitting: '送信中...',
  startedAt: '開始日時 (JST)',
  startedAtUnknown: '未記録',
  duration: '所要時間',
  deletedRequester: '削除済みユーザー',
} as const

/** ジョブ状態の表示名 */
export const BATCH_JOB_STATUS_LABELS: Record<BatchJobStatus, string> = {
  RUNNING: '実行中',
  SUCCEEDED: '成功',
  SUCCEEDED_WITH_WARNINGS: '警告あり',
  FAILED: '失敗',
  INTERRUPTED: '中断',
}

/** 起動元の表示名。管理画面からの実行は要求者名を併せて表示する */
export const BATCH_JOB_TRIGGER_LABELS: Record<BatchJobTrigger, string> = {
  CLI: 'CLI',
  ADMIN: '管理画面',
}

/** 楽曲バッチタブに表示する文言 */
export const SONG_BATCH_COPY = {
  settingsSection: '運用設定',
  modeLabel: '実行モード',
  fillMissingReleaseDateLabel: '未設定のリリース日を補完',
  maintenanceOnly: 'メンテナンス中のみ選択可能',
  startSuccess: '楽曲バッチを開始しました。',
  startFailure: '楽曲バッチを開始できませんでした。',
  warningCount: '除外データソース',
  warningCountUnit: (count: number) => `${count}件`,
  fillMissingReleaseDateBadge: 'リリース日補完',
} as const

/**
 * 確認ダイアログの実行ボタンに、有効化までの残り秒数を付けた文言を返す。
 *
 * @param label - 実行ボタンの文言。
 * @param remainingSeconds - 有効化までの残り秒数。
 * @returns 残り秒数がある場合は「文言 (秒数)」、ない場合は文言のみ。
 */
export const formatSongBatchConfirmLabel = (label: string, remainingSeconds: number): string =>
  remainingSeconds > 0 ? `${label} (${remainingSeconds})` : label

/** 実行モードの表示名 */
export const SONG_BATCH_MODE_LABELS: Record<SongBatchMode, string> = {
  NORMAL: '通常実行',
  MAJOR_UPDATE: '大型アップデート',
}

/** 実行モードの選択肢 */
export const SONG_BATCH_MODE_OPTIONS: readonly {
  /** APIへ送信する実行モード */
  value: SongBatchMode
  /** 選択肢の表示名 */
  label: string
  /** 使用するデータソースの概要 */
  description: string
}[] = [
  {
    value: 'NORMAL',
    label: SONG_BATCH_MODE_LABELS.NORMAL,
    description: '有効なデータソースから更新',
  },
  {
    value: 'MAJOR_UPDATE',
    label: SONG_BATCH_MODE_LABELS.MAJOR_UPDATE,
    description: '公式データと有効な追加楽曲で更新',
  },
]

/** 実行モードごとの確認ダイアログ文言 */
export const SONG_BATCH_CONFIRMATION_COPY: Record<
  SongBatchMode,
  {
    /** 確認ダイアログの見出し */
    title: string
    /** 操作の影響を示す文言 */
    description: string
    /** 確定ボタンの文言 */
    confirmButton: string
  }
> = {
  NORMAL: {
    title: '楽曲バッチを実行しますか？',
    description: '有効なデータソースを取得し、楽曲・譜面データを更新します。',
    confirmButton: '実行する',
  },
  MAJOR_UPDATE: {
    title: '大型アップデートを実行しますか？',
    description:
      '公式データと、有効な場合は追加楽曲を使って楽曲・譜面データを更新し、公式レベルに応じて譜面定数を未確定に戻します。',
    confirmButton: '実行する',
  },
}

/** 実行条件を持たないバッチのタブに表示する文言 */
export type SimpleBatchCopy = {
  /** 開始できたときのトースト */
  readonly startSuccess: string
  /** 開始できなかったときのエラー */
  readonly startFailure: string
  /** 確認ダイアログの見出し */
  readonly confirmTitle: string
  /** 確認ダイアログで操作の影響を示す文言 */
  readonly confirmDescription: string
  /** 確認ダイアログの確定ボタン */
  readonly confirmButton: string
}

/** 譜面統計バッチタブに表示する文言 */
export const CHART_STATS_BATCH_COPY: SimpleBatchCopy = {
  startSuccess: '譜面統計バッチを開始しました。',
  startFailure: '譜面統計バッチを開始できませんでした。',
  confirmTitle: '譜面統計バッチを実行しますか？',
  confirmDescription:
    '全プレイヤーの記録から譜面統計とベスト枠採用率を再集計します。公開データには次回の定期更新で反映されます。',
  confirmButton: '実行する',
}

/** プレイヤーデータ再計算バッチタブに表示する文言 */
export const PLAYER_DATA_BATCH_COPY: SimpleBatchCopy = {
  startSuccess: '再計算バッチを開始しました。',
  startFailure: '再計算バッチを開始できませんでした。',
  confirmTitle: '再計算バッチを実行しますか？',
  confirmDescription:
    '最新の楽曲・譜面データをもとに、全プレイヤーのレーティングと OVER POWER を再計算します。レーティング帯の統計へ反映するには、完了後に譜面統計バッチを実行してください。',
  confirmButton: '実行する',
}

/** 楽曲バッチの定期実行パネルに表示する文言 */
export const SONG_BATCH_SCHEDULE_COPY = {
  heading: '定期実行',
  switchLabel: '楽曲バッチの定期実行を切り替える',
  enabled: '有効',
  paused: '停止中',
  loading: '定期実行の設定を読み込んでいます',
  loadFailed: '定期実行の設定を取得できませんでした。',
  retryButton: '再読み込み',
  updatedAt: '最終更新 (JST)',
  cancelButton: 'キャンセル',
  submitting: '処理中...',
  pauseConfirm: {
    title: '定期実行を停止しますか？',
    description:
      'CLI からの定期実行（通常実行・リリース日補完）を停止します。管理画面からの手動実行は引き続き可能です。',
    confirmButton: '停止する',
    success: '定期実行を停止しました。',
    failure: '定期実行の停止に失敗しました。',
  },
  resumeConfirm: {
    title: '定期実行を再開しますか？',
    description: 'CLI からの定期実行（通常実行・リリース日補完）を再開します。',
    confirmButton: '再開する',
    success: '定期実行を再開しました。',
    failure: '定期実行の再開に失敗しました。',
  },
} as const

/** 楽曲バッチのデータソース名の表示名 */
export const SONG_BATCH_DATASOURCE_LABELS: Record<SongBatchDatasourceType, string> = {
  official: '公式データ',
  additional_songs: '追加楽曲',
  st1027: 'st1027',
  mainframe: 'mainframe（譜面定数）',
  otoge_db: 'otoge-db',
}

/** 楽曲バッチのデータソースの取得先入力欄のラベル */
export const SONG_BATCH_DATASOURCE_LOCATION_LABELS: Record<
  SongBatchDatasourceLocationKind,
  string
> = {
  URL: 'URL',
  SHEET_ID: 'スプレッドシートID',
}

/** 楽曲バッチのデータソース設定パネルに表示する文言 */
export const SONG_BATCH_DATASOURCE_COPY = {
  heading: 'データソース',
  summary: (enabledCount: number, totalCount: number) => `${enabledCount} / ${totalCount} 有効`,
  missingLocationSummary: '未設定あり',
  invalidLocationSummary: '要修復あり',
  loading: 'データソース設定を読み込んでいます',
  loadFailed: 'データソース設定を取得できませんでした。',
  retryButton: '再読み込み',
  enabled: '有効',
  disabled: '無効',
  required: '必須',
  locationNotSet: '未設定',
  locationInvalid: '要修復',
  locationInvalidDescription: '保存済みの取得先が不正です。編集して修復してください。',
  editButton: '編集',
  repairButton: '修復',
  editAriaLabel: (name: string) => `${name}を編集`,
  repairAriaLabel: (name: string) => `${name}の不正な取得先を修復`,
  dialogTitle: (name: string) => `${name} の設定`,
  switchLabel: '取得対象に含める',
  /** 一覧のスイッチに対象データソース名を含める。 */
  rowSwitchLabel: (name: string) => `${name}を取得対象に含める`,
  closeLabel: '閉じる',
  updatedAt: '最終更新 (JST)',
  cancelButton: 'キャンセル',
  saveButton: '保存',
  saving: '保存中...',
  saveSuccess: (name: string) => `${name} の設定を保存しました。`,
  saveFailure: '設定を保存できませんでした。',
} as const
