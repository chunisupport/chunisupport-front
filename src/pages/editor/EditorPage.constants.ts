import {
  ADMIN_DATA_COVERAGE_PATH,
  EDITOR_COURSES_PATH,
  EDITOR_SONG_REPORTS_PATH,
  EDITOR_SONGS_PATH,
} from '../../constants/routes'

/** 編集メニュー画面に表示する文言 */
export const EDITOR_PAGE_COPY = {
  pageTitle: '編集',
  heading: '編集メニュー',
  description: '編集者向けのメニューです。',
} as const

/** 編集メニューに表示する各画面へのリンク */
export const EDITOR_PAGE_LINKS = [
  {
    href: ADMIN_DATA_COVERAGE_PATH,
    title: 'データ充足状況',
    description: '譜面定数・ノーツ数・NOTES DESIGNERの充足状況を確認します。',
    icon: 'coverage',
  },
  {
    href: EDITOR_SONGS_PATH,
    title: '楽曲管理',
    description: '楽曲一覧と楽曲情報を確認・編集します。',
    icon: 'songs',
  },
  {
    href: EDITOR_COURSES_PATH,
    title: 'コース管理',
    description: 'コース一覧とコース情報を確認・編集します。',
    icon: 'courses',
  },
  {
    href: EDITOR_SONG_REPORTS_PATH,
    title: 'データ報告の審査',
    description: '楽曲名・ノーツ数・譜面製作者の報告を採用・却下します。',
    icon: 'reports',
  },
] as const
