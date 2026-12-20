import type { AdminSettingSwitchCopy } from './AdminSettingSwitchPanel'

/** 譜面定数調査サイトへの送信設定パネルに表示する文言 */
export const ADMIN_CHART_CONSTANT_RESEARCH_COPY = {
  heading: '譜面定数調査サイトへの送信',
  description:
    'オンにすると、データ登録のたびにベスト枠・新曲枠と各候補枠を chuni.kichi2004.jp へ送信します。',
  switchLabel: '譜面定数調査サイトへ送信する',
  on: '送信する',
  off: '送信しない',
  unavailable: '送信先が設定されていない環境のため、オンにできません。',
  loading: '送信設定を確認しています',
  loadFailed: '送信設定を取得できませんでした。',
  retryButton: '再取得',
  updatedAt: '最終更新 (JST)',
  cancelButton: 'キャンセル',
  submitting: '処理中...',
  onConfirm: {
    title: '送信を開始しますか？',
    description: '次のデータ登録から、ベスト枠などのプレイデータを外部サイトへ送信します。',
    confirmButton: '送信を開始する',
    success: '譜面定数調査サイトへの送信を開始しました。',
    failure: '送信の開始に失敗しました。',
  },
  offConfirm: {
    title: '送信を停止しますか？',
    description: '次のデータ登録から、外部サイトへの送信を行いません。',
    confirmButton: '送信を停止する',
    success: '譜面定数調査サイトへの送信を停止しました。',
    failure: '送信の停止に失敗しました。',
  },
} as const satisfies AdminSettingSwitchCopy & { readonly unavailable: string }
