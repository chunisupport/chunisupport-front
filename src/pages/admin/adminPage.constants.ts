import {
  ADMIN_APP_ANNOUNCEMENTS_PATH,
  ADMIN_BATCH_PATH,
  ADMIN_COURSES_PATH,
  ADMIN_DATA_COVERAGE_PATH,
  ADMIN_MAINTENANCE_PATH,
  ADMIN_PREVIEWS_PATH,
  ADMIN_VERSIONS_PATH,
  EDITOR_SONG_REPORTS_PATH,
} from '../../constants/routes'

/** 管理画面のテキスト入力欄に共通で使うスタイル。スクロール領域内でも欠けないよう、フォーカスリングは内側に出す */
export const ADMIN_TEXT_INPUT_CLASS =
  'w-full rounded border border-border-strong bg-surface px-3 py-2 font-sans text-base text-text outline-none transition hover:border-input-border-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60'

/** 管理メニュー画面に表示する文言 */
export const ADMIN_PAGE_COPY = {
  pageTitle: '管理',
  heading: '管理ページ',
  description: '管理者向けのメニューです。',
} as const

/** 管理メニューに表示する各管理画面へのリンク */
export const ADMIN_PAGE_LINKS = [
  {
    href: ADMIN_DATA_COVERAGE_PATH,
    title: 'データ充足状況',
    description: '譜面定数・ノーツ数・NOTES DESIGNERの充足状況を確認します。',
    icon: 'coverage',
  },
  {
    href: ADMIN_APP_ANNOUNCEMENTS_PATH,
    title: 'お知らせ管理',
    description: 'プロフィールカード上部に表示するお知らせを追加、修正、削除します。',
    icon: 'announcements',
  },
  {
    href: ADMIN_MAINTENANCE_PATH,
    title: 'メンテナンス管理',
    description: 'メンテナンス状態と一般向けコメントを管理します。',
    icon: 'maintenance',
  },
  {
    href: '/admin/users',
    title: 'ユーザー管理',
    description: 'ユーザー一覧、検索、削除、復活を行います。',
    icon: 'users',
  },
  {
    href: '/admin/songs',
    title: '楽曲管理',
    description: '楽曲一覧、編集、削除、復活を行います。',
    icon: 'songs',
  },
  {
    href: ADMIN_COURSES_PATH,
    title: 'コース管理',
    description: 'コース一覧、編集、削除、復活を行います。',
    icon: 'courses',
  },
  {
    href: EDITOR_SONG_REPORTS_PATH,
    title: 'データ報告の審査',
    description: '楽曲名・ノーツ数・譜面製作者の報告を採用・却下します。',
    icon: 'reports',
  },
  {
    href: '/admin/honors',
    title: '称号管理',
    description: '称号一覧、クラス、画像URLを確認します。',
    icon: 'honors',
  },
  {
    href: ADMIN_VERSIONS_PATH,
    title: 'バージョン管理',
    description: 'バージョン名と稼働日を追加、修正、削除します。',
    icon: 'versions',
  },
  {
    href: ADMIN_BATCH_PATH,
    title: 'バッチ管理',
    description: '楽曲データの取り込みや譜面統計の再集計を実行し、実行履歴を確認します。',
    icon: 'batch',
  },
  {
    href: ADMIN_PREVIEWS_PATH,
    title: 'テスト用ページ集',
    description: 'プロフィールカードやレーティング画像DOMの表示を確認します。',
    icon: 'ratingImage',
  },
] as const
