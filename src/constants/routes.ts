export const LOGIN_PATH = '/login'
/** 公開導線を持たないメール・パスワードログイン画面のパス */
export const STAFF_LOGIN_PATH = '/staff/login'
/** スタッフ向けメンテナンス時ログイン画面のパス */
export const MAINTENANCE_LOGIN_PATH = '/maintenance/login'
/** ユーザーページのベースパス */
export const USERS_PATH = '/users'
/** 管理者・編集者向けの直近プレイ履歴ページのパス。 */
export const USER_PLAY_HISTORY_PATH = `${USERS_PATH}/:username/play-history`
export const REGISTER_PATH = '/register'
export const REGISTER_SCORE_PATH = '/register-score'
/** 保存済みの最新スコア更新結果画面のパス */
export const LATEST_SCORE_UPDATE_PATH = '/latest-score-update'
/** 新しいホーム画面レイアウトの試作プレビューパス */
export const TEST_HOME_PATH = '/test-home'
/** 配信中のお知らせ一覧画面のパス */
export const APP_ANNOUNCEMENTS_PATH = '/announcements'
export const TOOLS_PATH = '/tools'
/** ログイン本人の近傍順位を表示するパス。 */
export const PLAYER_RANK_PATH = `${TOOLS_PATH}/player-rank`
/** 全譜面レコード統計画面のパス */
export const CHART_STATS_PATH = `${TOOLS_PATH}/chart-stats`
/** フレンド画面のパス */
export const FRIENDS_PATH = '/friends'
/** フレンドとの譜面スコア比較画面のパス */
export const FRIEND_VS_PATH = `${TOOLS_PATH}/friend-vs`
/** 通常楽曲一覧画面のパス */
export const SONGS_PATH = '/songs'
/** WORLD'S END楽曲一覧画面のパス */
export const WORLDSEND_SONGS_PATH = `${SONGS_PATH}/worldsend`
/** コース一覧画面のパス */
export const COURSES_PATH = `${SONGS_PATH}/courses`
/** OVER POWER計算機の公開パス。 */
export const OVER_POWER_CALCULATOR_PATH = `${TOOLS_PATH}/overpower-calc`
/** レーティング計算機の公開パス。 */
export const RATING_CALCULATOR_PATH = `${TOOLS_PATH}/rating-calculator`
export const CHART_CONSTANT_CALCULATOR_PATH = `${TOOLS_PATH}/chart-constant-calculator`
export const BORDER_CALCULATOR_PATH = `${TOOLS_PATH}/border-calculator`
export const WEAK_CHART_INSPECTOR_PATH = `${TOOLS_PATH}/weak-chart-inspector`
/** レート帯別平均スコアと比較する苦手譜面インスペクター */
export const ONLINE_WEAK_CHART_INSPECTOR_PATH = `${TOOLS_PATH}/weak-chart-inspector-online`
export const RANDOM_SONG_SELECTOR_PATH = `${TOOLS_PATH}/random-song-selector`
/** 未解禁曲ディスカバー画面のパス */
export const LOCKED_SONG_DISCOVERY_PATH = `${TOOLS_PATH}/locked-song-discovery`
/** ベスト枠・新曲枠理論値チェッカー画面のパス */
export const RATING_THEORETICAL_CHECKER_PATH = `${TOOLS_PATH}/rating-theoretical-checker`
/** ベスト枠ランキング画面のパス */
export const BEST_SLOT_RANKING_PATH = `${TOOLS_PATH}/best-slot-ranking`
/** 全曲ベスト枠画面のパス */
export const ALL_SONG_BEST_FRAME_PATH = `${TOOLS_PATH}/all-song-best-frame`
/** ダッシュボード画面のパス */
export const DASHBOARD_PATH = `${TOOLS_PATH}/dashboard`
/** ウニ埋めマトリクス画面のパス */
export const UNI_FILL_MATRIX_PATH = `${TOOLS_PATH}/fill-matrix`
/** バージョン制覇画面のパス */
export const VERSION_CONQUEST_PATH = `${TOOLS_PATH}/version-conquest`
/** EDITOR向け編集メニューのパス */
export const EDITOR_PATH = '/editor'
/** EDITOR向け楽曲編集画面のパス */
export const EDITOR_SONGS_PATH = `${EDITOR_PATH}/songs`
/** EDITOR向けコース編集画面のパス */
export const EDITOR_COURSES_PATH = `${EDITOR_PATH}/courses`
/** EDITOR向け楽曲データ報告の審査画面のパス */
export const EDITOR_SONG_REPORTS_PATH = `${EDITOR_PATH}/song-reports`
/** ADMIN向け管理メニューのパス */
export const ADMIN_PATH = '/admin'
/** スタッフ向けデータ充足状況画面のパス */
export const ADMIN_DATA_COVERAGE_PATH = `${ADMIN_PATH}/data-coverage`
/** ADMIN向け通常譜面ランキング画面のパス */
export const ADMIN_CHART_RANKING_PATH = `${ADMIN_PATH}/chart-rankings/songs/:displayid/charts/:difficulty`
/** ADMIN向けWORLD'S END譜面ランキング画面のパス */
export const ADMIN_WORLDSEND_CHART_RANKING_PATH = `${ADMIN_PATH}/chart-rankings/worldsend-songs/:displayid`
/** ADMIN向けメンテナンス管理画面のパス */
export const ADMIN_MAINTENANCE_PATH = `${ADMIN_PATH}/maintenance`
/** ADMIN向けお知らせ管理画面のパス */
export const ADMIN_APP_ANNOUNCEMENTS_PATH = `${ADMIN_PATH}/app-announcements`
/** ADMIN向けバージョン管理画面のパス */
export const ADMIN_VERSIONS_PATH = `${ADMIN_PATH}/versions`
/** ADMIN向けバッチ管理画面のパス */
export const ADMIN_BATCH_PATH = `${ADMIN_PATH}/batch`
/** ADMIN向けコース管理画面のパス */
export const ADMIN_COURSES_PATH = `${ADMIN_PATH}/courses`
/** ADMIN向けコースランキング画面のパス */
export const ADMIN_COURSE_RANKING_PATH = `${ADMIN_PATH}/course-rankings/:displayid`
/** ADMIN向けプレイヤー順位ランキング画面のパス */
export const ADMIN_PLAYER_RANKING_PATH = `${ADMIN_PATH}/player-rankings`
/** ADMIN向けテスト用ページ集のパス。プロフィールカードとレーティング画像DOMの確認タブを持つ */
export const ADMIN_PREVIEWS_PATH = `${ADMIN_PATH}/previews`

/** 楽曲詳細から譜面詳細へ遷移したことを表すルーター state */
export const CHART_DETAIL_FROM_SONG_DETAIL_STATE = {
  source: 'song-detail',
} as const

/**
 * 通常楽曲詳細画面パスを生成する。
 *
 * @param displayId - 楽曲表示ID。
 * @param difficulty - 初期選択する難易度ドメイン値。
 * @returns 通常楽曲詳細画面パス。
 */
export const buildSongDetailPath = (displayId: string, difficulty?: string): string => {
  const path = `${SONGS_PATH}/${encodeURIComponent(displayId)}`
  if (!difficulty) return path

  return `${path}?${new URLSearchParams({ diff: difficulty.toLowerCase() }).toString()}`
}

/**
 * WORLD'S END 楽曲詳細画面パスを生成する。
 *
 * @param displayId - 楽曲表示ID。
 * @returns WORLD'S END 楽曲詳細画面パス。
 */
export const buildWorldsendSongDetailPath = (displayId: string): string =>
  `${WORLDSEND_SONGS_PATH}/${encodeURIComponent(displayId)}`

/**
 * コース詳細画面パスを生成する。
 *
 * @param displayId - コース表示ID。
 * @returns コース詳細画面パス。
 */
export const buildCourseDetailPath = (displayId: string): string =>
  `${COURSES_PATH}/${encodeURIComponent(displayId)}`

/**
 * 比較相手を指定したフレンドVS画面パスを生成する。
 *
 * @param friendUsername - 比較相手のユーザー名。
 * @returns フレンド指定クエリを含むフレンドVS画面パス。
 */
export const buildFriendVsPath = (friendUsername: string): string =>
  `${FRIEND_VS_PATH}?${new URLSearchParams({ friend: friendUsername }).toString()}`

/**
 * 楽曲詳細から譜面詳細へ遷移した state か判定する。
 *
 * @param value - ルーター location state。
 * @returns 楽曲詳細からの遷移 state の場合は true。
 */
export const isChartDetailFromSongDetailState = (
  value: unknown
): value is typeof CHART_DETAIL_FROM_SONG_DETAIL_STATE =>
  typeof value === 'object' &&
  value !== null &&
  'source' in value &&
  value.source === CHART_DETAIL_FROM_SONG_DETAIL_STATE.source

/**
 * 通常譜面の譜面詳細画面パスを生成する。
 *
 * @param displayId - 楽曲表示ID。
 * @param difficulty - 大文字の難易度ドメイン値。
 * @returns 難易度クエリを含む譜面詳細画面パス。
 */
export const buildSongChartDetailPath = (displayId: string, difficulty: string): string =>
  `${SONGS_PATH}/${encodeURIComponent(displayId)}/chart-detail?${new URLSearchParams({
    diff: difficulty.toLowerCase(),
  }).toString()}`

/**
 * WORLD'S END の譜面詳細画面パスを生成する。
 *
 * @param displayId - 楽曲表示ID。
 * @returns WORLD'S END 譜面詳細画面パス。
 */
export const buildWorldsendChartDetailPath = (displayId: string): string =>
  `${WORLDSEND_SONGS_PATH}/${encodeURIComponent(displayId)}/chart-detail`

/**
 * ADMIN向け通常譜面ランキング画面のパスを生成する。
 *
 * @param displayId - 楽曲表示ID。
 * @param difficulty - 大文字の難易度ドメイン値。
 * @returns 表示IDと難易度を含む通常譜面ランキング画面のパス。
 */
export const buildAdminChartRankingPath = (displayId: string, difficulty: string): string =>
  `${ADMIN_PATH}/chart-rankings/songs/${encodeURIComponent(displayId)}/charts/${encodeURIComponent(difficulty.toUpperCase())}`

/**
 * ADMIN向けWORLD'S END譜面ランキング画面のパスを生成する。
 *
 * @param displayId - 楽曲表示ID。
 * @returns 表示IDを含むWORLD'S END譜面ランキング画面のパス。
 */
export const buildAdminWorldsendChartRankingPath = (displayId: string): string =>
  `${ADMIN_PATH}/chart-rankings/worldsend-songs/${encodeURIComponent(displayId)}`

/**
 * 管理者向けコースランキングのパスを生成する。
 *
 * @param displayId - コースの公開ID。
 * @returns コースランキング画面のパス。
 */
export const buildAdminCourseRankingPath = (displayId: string): string =>
  ADMIN_COURSE_RANKING_PATH.replace(':displayid', () => encodeURIComponent(displayId))

/** プレイヤー順位で切り替える指標 */
export type PlayerRankMetric = 'rating' | 'overpower'

/** プレイヤー順位の指標を表すクエリ名。既定の計算レートではクエリを省く。 */
export const PLAYER_RANK_METRIC_QUERY = 'metric'

/**
 * URLのクエリ文字列からプレイヤー順位の指標を読み取る。
 *
 * @param search - `location.search` 形式のクエリ文字列。
 * @returns 計算OVER POWERの指定があれば `overpower`、それ以外は `rating`。
 */
export const parsePlayerRankMetric = (search: string): PlayerRankMetric =>
  new URLSearchParams(search).get(PLAYER_RANK_METRIC_QUERY) === 'overpower' ? 'overpower' : 'rating'

/**
 * 管理者向けプレイヤー順位ランキングのパスを生成する。
 *
 * @param metric - 表示する指標。
 * @returns 指標をクエリに含むプレイヤー順位ランキング画面のパス。
 */
export const buildAdminPlayerRankingPath = (metric: PlayerRankMetric): string =>
  metric === 'overpower'
    ? `${ADMIN_PLAYER_RANKING_PATH}?${PLAYER_RANK_METRIC_QUERY}=overpower`
    : ADMIN_PLAYER_RANKING_PATH
