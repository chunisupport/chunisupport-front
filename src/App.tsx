import { A, Navigate, Route, Router, useLocation, usePreloadRoute } from '@solidjs/router'
import { createQuery } from '@tanstack/solid-query'
import Calculator from 'lucide-solid/icons/calculator'
import ChartColumnStacked from 'lucide-solid/icons/chart-column-stacked'
import ChartNoAxesCombined from 'lucide-solid/icons/chart-no-axes-combined'
import Dices from 'lucide-solid/icons/dices'
import Flag from 'lucide-solid/icons/flag'
import Gauge from 'lucide-solid/icons/gauge'
import Globe from 'lucide-solid/icons/globe'
import Grid3X3 from 'lucide-solid/icons/grid-3x3'
import ListOrdered from 'lucide-solid/icons/list-ordered'
import Lock from 'lucide-solid/icons/lock'
import Percent from 'lucide-solid/icons/percent'
import ScanSearch from 'lucide-solid/icons/scan-search'
import Swords from 'lucide-solid/icons/swords'
import Target from 'lucide-solid/icons/target'
import Trophy from 'lucide-solid/icons/trophy'
import type { Component, JSX } from 'solid-js'
import { createEffect, createMemo, createResource, ErrorBoundary, For, lazy, Show } from 'solid-js'

import {
  Announcements,
  AppToastRegion,
  LoadError,
  Loading,
  NavBar,
  X_TIMELINE_HEADING,
  XTimeline,
} from './components'
import ApplicationAvailabilityGate from './components/availability/ApplicationAvailabilityGate'
import { SelectableCardLink } from './components/common/SelectableCardButton'
import RequireAuth from './components/guards/RequireAuth'
import RequirePlayerData from './components/guards/RequirePlayerData'
import RequireRole from './components/guards/RequireRole'
import { LandingProfileCard } from './components/LandingProfileCard/LandingProfileCard'

import {
  FOOTER_COPYRIGHT_TEXT,
  FOOTER_COPYRIGHT_TEXT_2,
  FOOTER_DISCLAIMER_TEXT,
} from './constants/footer'
import { LANDING_GUEST_HERO_SECTION_CLASS } from './constants/landingPage'
import { PLAY_HISTORY_ROLES } from './constants/playHistory'
import {
  ADMIN_APP_ANNOUNCEMENTS_PATH,
  ADMIN_BATCH_PATH,
  ADMIN_CHART_RANKING_PATH,
  ADMIN_COURSE_RANKING_PATH,
  ADMIN_COURSES_PATH,
  ADMIN_DATA_COVERAGE_PATH,
  ADMIN_MAINTENANCE_PATH,
  ADMIN_PATH,
  ADMIN_PLAYER_RANKING_PATH,
  ADMIN_PREVIEWS_PATH,
  ADMIN_VERSIONS_PATH,
  ADMIN_WORLDSEND_CHART_RANKING_PATH,
  ALL_SONG_BEST_FRAME_PATH,
  APP_ANNOUNCEMENTS_PATH,
  BEST_SLOT_RANKING_PATH,
  BORDER_CALCULATOR_PATH,
  CHART_CONSTANT_CALCULATOR_PATH,
  CHART_STATS_PATH,
  COURSES_PATH,
  DASHBOARD_PATH,
  EDITOR_COURSES_PATH,
  EDITOR_PATH,
  EDITOR_SONGS_PATH,
  FRIEND_VS_PATH,
  FRIENDS_PATH,
  LATEST_SCORE_UPDATE_PATH,
  LOCKED_SONG_DISCOVERY_PATH,
  MAINTENANCE_LOGIN_PATH,
  ONLINE_WEAK_CHART_INSPECTOR_PATH,
  OVER_POWER_CALCULATOR_PATH,
  PLAYER_RANK_PATH,
  RANDOM_SONG_SELECTOR_PATH,
  RATING_CALCULATOR_PATH,
  RATING_THEORETICAL_CHECKER_PATH,
  REGISTER_SCORE_PATH,
  SONGS_PATH,
  STAFF_LOGIN_PATH,
  TOOLS_PATH,
  UNI_FILL_MATRIX_PATH,
  USER_PLAY_HISTORY_PATH,
  VERSION_CONQUEST_PATH,
  WEAK_CHART_INSPECTOR_PATH,
  WORLDSEND_SONGS_PATH,
} from './constants/routes'
import { STAFF_ROLES } from './constants/staffRoles'
import {
  DISABLED_TOOL_BADGE_TEXT,
  isToolLinkListed,
  RESTRICTED_TOOL_LOCK_LABEL,
  TOOL_CATEGORIES,
  TOOL_LINKS,
  type ToolLink,
  type ToolLinkIcon,
} from './constants/tools'
import { useRememberAppMainScrollNavigationType } from './hooks/useAppMainScrollRestoration'
import { useDocumentTitle } from './hooks/useDocumentTitle'
import { useRobotsMeta } from './hooks/useRobotsMeta'
import NotFoundPage from './pages/NotFoundPage'
import { currentAuthResolutionQueryOptions } from './queries/authResolution'
import { authSession, getAuthenticatedUser } from './stores/authSession'
import type { AccountType } from './types/api'
import { resolveHomeView } from './usecases/auth/resolveHomeView'
import { loadChunkWithFrontendReload } from './utils/frontendVersion'

const Login = lazy(() => import('./pages/auth/Login/Login'))
const StaffLogin = lazy(() => import('./pages/auth/StaffLogin/StaffLogin'))
const Register = lazy(() => import('./pages/auth/Register/Register'))
const ForbiddenPage = lazy(() => import('./pages/ForbiddenPage'))
const MaintenanceLoginPage = lazy(() => import('./pages/maintenance/MaintenanceLoginPage'))

const UserPage = lazy(() => import('./pages/users/UserPage/UserPage'))
const UserPlayHistoryPage = lazy(() => import('./pages/users/UserPlayHistory/UserPlayHistoryPage'))
const UserStatsPage = lazy(() => import('./pages/users/UserStats/UserStatsPage'))
const GoalsList = lazy(() => import('./pages/goals/GoalsList/GoalsList'))

const SongsList = lazy(() => import('./pages/songs/SongsList/SongsList'))
const WorldsendSongsList = lazy(() => import('./pages/songs/WorldsendSongsList/WorldsendSongsList'))
const SongDetail = lazy(() => import('./pages/songs/SongDetail/SongDetail'))
const CoursesList = lazy(() => import('./pages/songs/CoursesList/CoursesList'))
const CourseDetail = lazy(() => import('./pages/songs/CourseDetail/CourseDetail'))
const WorldsendSongDetail = lazy(
  () => import('./pages/songs/WorldsendSongDetail/WorldsendSongDetail')
)
const SongScoreHistory = lazy(() => import('./pages/songs/SongScoreHistory/SongScoreHistory'))
const WorldsendScoreHistory = lazy(
  () => import('./pages/songs/WorldsendScoreHistory/WorldsendScoreHistory')
)

const Settings = lazy(() => import('./pages/settings/Settings'))
const FriendsPage = lazy(() => import('./pages/friends/FriendsPage'))
const AppAnnouncementsPage = lazy(() => import('./pages/announcements/AppAnnouncementsPage'))
const FriendVsPage = lazy(() => import('./pages/tools/FriendVsPage'))

const RegisterScorePage = lazy(() => import('./pages/register-score/RegisterScorePage'))
const LatestScoreUpdatePage = lazy(() => import('./pages/register-score/LatestScoreUpdatePage'))

const OverPowerCalculatorPage = lazy(() => import('./pages/tools/OverPowerCalculatorPage'))
const RatingCalculatorPage = lazy(() => import('./pages/tools/RatingCalculatorPage'))
const ChartConstantCalculatorPage = lazy(() => import('./pages/tools/ChartConstantCalculatorPage'))
const ChartStatsPage = lazy(() => import('./pages/tools/ChartStats'))
const BorderCalculatorPage = lazy(() => import('./pages/tools/BorderCalculatorPage'))
const WeakChartInspectorPage = lazy(() => import('./pages/tools/WeakChartInspectorPage'))
const OnlineWeakChartInspectorPage = lazy(
  () => import('./pages/tools/OnlineWeakChartInspectorPage')
)
const RandomSongSelectorPage = lazy(() => import('./pages/tools/RandomSongSelectorPage'))
const PlayerRankPage = lazy(() => import('./pages/tools/RatingRank/RatingRankPage'))
const BestSlotRankingPage = lazy(() => import('./pages/tools/BestSlotRankingPage'))
const AllSongBestFramePage = lazy(() => import('./pages/tools/AllSongBestFramePage'))
const RatingTheoreticalCheckerPage = lazy(() => import('./pages/tools/NewSongSssPlusToolPage'))
const PlayerStatsDashboardPage = lazy(() => import('./pages/tools/PlayerStatsDashboard'))
const UniFillMatrixPage = lazy(() => import('./pages/tools/UniFillMatrix'))
const VersionConquestPage = lazy(() => import('./pages/tools/VersionConquest'))
const LockedSongDiscoveryPage = lazy(() => import('./pages/tools/LockedSongDiscoveryPage'))

const AdminPage = lazy(() => import('./pages/admin/AdminPage'))
const AdminDataCoveragePage = lazy(() => import('./pages/admin/AdminDataCoveragePage'))
const AdminChartRankingPage = lazy(() => import('./pages/admin/AdminChartRankingPage'))
const AdminCourseRankingPage = lazy(() => import('./pages/admin/AdminCourseRankingPage'))
const AdminPlayerRankingPage = lazy(() => import('./pages/admin/AdminPlayerRankingPage'))
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'))
const AdminSongsPage = lazy(() => import('./pages/admin/AdminSongsPage'))
const AdminCoursesPage = lazy(() => import('./pages/admin/AdminCoursesPage'))
const AdminHonorsPage = lazy(() => import('./pages/admin/AdminHonorsPage'))
const AdminMaintenancePage = lazy(() => import('./pages/admin/AdminMaintenancePage'))
const AdminVersionsPage = lazy(() => import('./pages/admin/AdminVersionsPage'))
const AdminAppAnnouncementsPage = lazy(() => import('./pages/admin/AdminAppAnnouncementsPage'))
const AdminBatchPage = lazy(() => import('./pages/admin/AdminBatchPage'))
const AdminPreviewsPage = lazy(() => import('./pages/admin/AdminPreviewsPage'))
const EditorPage = lazy(() => import('./pages/editor/EditorPage'))
const EditorSongsPage = lazy(() => import('./pages/editor/EditorSongsPage'))
const EditorCoursesPage = lazy(() => import('./pages/editor/EditorCoursesPage'))

/**
 * route module を事前取得できる遅延コンポーネント。
 *
 * @typeParam P - route component の props 型。
 */
type LazyRouteComponent<P extends object> = Component<P> & {
  preload: () => Promise<{ default: Component<P> }>
}

/**
 * 指定された画面のコード先読みを維持し、共通ナビゲーション内に表示する。
 *
 * @typeParam P - 対象画面の props 型。
 * @param Component - 共通ナビゲーション内へ配置する画面。
 * @returns 共通ナビゲーションを付与した route component。
 */
const withNavBar = <P extends object>(Component: Component<P> & { preload?: () => void }) => {
  return Object.assign(
    (props: P) => (
      <NavBar>
        <Component {...props} />
      </NavBar>
    ),
    { preload: Component.preload }
  )
}

/**
 * 指定された画面のコード先読みを維持し、認証 guard の許可分岐内に表示する。
 *
 * @typeParam P - 対象画面の props 型。
 * @param Component - 認証を要求する画面。
 * @returns 認証 guard を付与した route component。
 */
const withAuth = <P extends object>(Component: Component<P> & { preload?: () => void }) => {
  return Object.assign(
    (props: P) => (
      <RequireAuth>
        <Component {...props} />
      </RequireAuth>
    ),
    { preload: Component.preload }
  )
}

/**
 * 指定された画面のコード先読みを維持し、アカウント種別 guard の許可分岐内に表示する。
 *
 * @typeParam P - 対象画面の props 型。
 * @param allowedRoles - 表示を許可するアカウント種別。
 * @param Component - アカウント種別を要求する画面。
 * @returns アカウント種別 guard を付与した route component。
 */
const withRole = <P extends object>(
  allowedRoles: AccountType[],
  Component: Component<P> & { preload?: () => void }
) => {
  return Object.assign(
    (props: P) => (
      <RequireRole allowedRoles={allowedRoles}>
        <Component {...props} />
      </RequireRole>
    ),
    { preload: Component.preload }
  )
}

/**
 * 指定された画面のコード先読みを維持し、プレイヤーデータ guard の許可分岐内に表示する。
 * 未ログイン・プレイヤーデータ未登録の場合は、ログインまたはデータ登録を案内する。
 *
 * @typeParam P - 対象画面の props 型。
 * @param Component - 自分のプレイヤーデータを要求する画面。
 * @returns プレイヤーデータ guard を付与した route component。
 */
const withPlayerData = <P extends object>(Component: Component<P> & { preload?: () => void }) => {
  return Object.assign(
    (props: P) => (
      <RequirePlayerData>
        <Component {...props} />
      </RequirePlayerData>
    ),
    { preload: Component.preload }
  )
}

/**
 * route module の取得待ちと取得失敗を、ページ内の非同期処理とは独立して共通表示へ接続する。
 *
 * @typeParam P - 対象画面の props 型。
 * @param Component - 遅延読み込みする route component。
 * @returns 共通の loading・error boundary を付与した route component。
 */
const withRouteLoadBoundary = <P extends object>(Component: LazyRouteComponent<P>) => {
  let loadedModule: { default: Component<P> } | undefined

  const RouteBoundary = (props: P) => {
    // route 全体を Suspense で囲むとページ内 resource の待機まで捕捉するため、module だけを明示的に待つ。
    const [routeModule] = createResource(
      () =>
        loadedModule ??
        loadChunkWithFrontendReload(Component.preload).then((module) => {
          loadedModule = module
          return module
        })
    )

    return (
      <ErrorBoundary fallback={(error) => <LoadError error={error} />}>
        <Show when={routeModule()} fallback={<Loading />}>
          {(module) => {
            const RouteComponent = module().default
            return <RouteComponent {...props} />
          }}
        </Show>
      </ErrorBoundary>
    )
  }

  return Object.assign(RouteBoundary, {
    /**
     * 可用性判定中にコードだけを取得する。失敗は描画時の境界へ委ねる。
     * @returns なし。
     */
    preload: (): void => {
      void Component.preload().catch(() => {})
    },
  })
}

/**
 * トップページ専用のフッターを表示する。
 *
 * @returns ライセンス表記を含むフッター。
 */
const LandingFooter = () => {
  return (
    <footer class="border-t border-border bg-surface px-4 py-5 text-sm text-text-muted">
      <div class="mx-auto flex w-full max-w-4xl flex-col items-center gap-1">
        <span>{FOOTER_COPYRIGHT_TEXT}</span>
        <span>{FOOTER_COPYRIGHT_TEXT_2}</span>
        <span>{FOOTER_DISCLAIMER_TEXT}</span>
      </div>
    </footer>
  )
}

/**
 * トップページを表示する。
 * 未ログイン時は導入カード、お知らせ、Xタイムラインの高さを先に確保する。
 *
 * @returns ランディングページ。
 */
const LandingPage = () => {
  useDocumentTitle()

  const authStatus = createQuery(currentAuthResolutionQueryOptions)

  const homeView = createMemo(() => {
    return resolveHomeView({
      authStatus: authStatus.data ?? 'unknown',
      username: getAuthenticatedUser()?.username ?? null,
    })
  })
  const authenticatedUsername = createMemo(() => {
    const view = homeView()
    return view.type === 'authenticated' ? view.username : null
  })

  return (
    <div class="flex min-h-dvh flex-col">
      <main class="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8">
        <Show
          when={homeView().type !== 'loading'}
          fallback={
            <section class={`${LANDING_GUEST_HERO_SECTION_CLASS} flex items-center justify-center`}>
              <Loading />
            </section>
          }
        >
          <Show
            when={authenticatedUsername()}
            fallback={
              <section class={LANDING_GUEST_HERO_SECTION_CLASS}>
                <h1 class="mb-2 text-2xl font-semibold">ChuniSupport</h1>
                <p class="mb-4 text-sm text-text-muted">
                  ログインまたは新規登録して、プレイデータを管理しましょう。
                </p>
                <div class="flex flex-wrap gap-3">
                  <A
                    href="/login"
                    class="rounded-md border border-border-strong px-4 py-2 text-sm font-medium hover:bg-surface-muted"
                  >
                    ログイン
                  </A>
                  <A
                    href="/register"
                    class="rounded-md bg-action-primary px-4 py-2 text-sm font-medium text-text-inverse hover:bg-action-primary-hover"
                  >
                    新規登録
                  </A>
                </div>
              </section>
            }
          >
            {(username) => <LandingProfileCard username={username()} />}
          </Show>
        </Show>

        <div class="grid gap-6 md:grid-cols-2 md:items-start">
          <Announcements />

          <section class="min-w-0">
            <h2 class="mb-3 text-xl font-semibold">{X_TIMELINE_HEADING}</h2>
            <XTimeline />
          </section>
        </div>
      </main>
      <LandingFooter />
    </div>
  )
}

/**
 * ツールリンクの種類に対応するアイコンを表示する。
 * @param props.icon - 表示するツールアイコンの種類。
 * @param props.disabled - 無効状態の見た目で表示するかどうか。
 * @returns ツールカード用アイコン
 */
const ToolCardIcon = (props: { icon: ToolLinkIcon; disabled?: boolean }) => {
  const iconClass = `h-5 w-5 ${props.disabled === true ? 'text-text-muted' : 'text-action-primary'}`

  switch (props.icon) {
    case 'calculator':
      return <Calculator class={iconClass} aria-hidden="true" />
    case 'target':
      return <Target class={iconClass} aria-hidden="true" />
    case 'chart':
      return <ChartNoAxesCombined class={iconClass} aria-hidden="true" />
    case 'globe':
      return <Globe class={iconClass} aria-hidden="true" />
    case 'distribution':
      return <ChartColumnStacked class={iconClass} aria-hidden="true" />

    case 'random':
      return <Dices class={iconClass} aria-hidden="true" />
    case 'ranking':
      return <Trophy class={iconClass} aria-hidden="true" />
    case 'percent':
      return <Percent class={iconClass} aria-hidden="true" />
    case 'gauge':
      return <Gauge class={iconClass} aria-hidden="true" />
    case 'list':
      return <ListOrdered class={iconClass} aria-hidden="true" />
    case 'discover':
      return <ScanSearch class={iconClass} aria-hidden="true" />
    case 'friendVs':
      return <Swords class={iconClass} aria-hidden="true" />
    case 'matrix':
      return <Grid3X3 class={iconClass} aria-hidden="true" />
    case 'flag':
      return <Flag class={iconClass} aria-hidden="true" />
  }
}

/**
 * ツールカード内の共通表示要素を表示する。
 * ADMIN 限定ツールはカード右上に南京錠アイコンを重ねる。
 * @param props.tool - 表示対象のツールリンク情報。
 * @returns アイコン、タイトル、説明、状態ラベルを含むツールカード内容。
 */
const ToolCardContent = (props: { tool: ToolLink }) => {
  return (
    <div class="relative">
      <SelectableCardLink
        href={props.tool.href}
        disabled={props.tool.disabled}
        class={`min-h-24 items-center font-sans ${props.tool.allowedRoles ? 'pr-8' : ''}`}
        icon={
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-muted">
            <ToolCardIcon icon={props.tool.icon} disabled={props.tool.disabled} />
          </span>
        }
        title={props.tool.title}
        titleClass="text-base"
        description={props.tool.description}
      >
        <Show when={props.tool.disabled === true}>
          <span class="w-fit rounded-full border border-border bg-surface px-2 py-0.5 text-xs font-medium text-text-muted">
            {DISABLED_TOOL_BADGE_TEXT}
          </span>
        </Show>
      </SelectableCardLink>
      <Show when={props.tool.allowedRoles}>
        <span
          class="pointer-events-none absolute top-2 right-2 text-text-muted"
          role="img"
          aria-label={RESTRICTED_TOOL_LOCK_LABEL}
          title={RESTRICTED_TOOL_LOCK_LABEL}
        >
          <Lock class="h-4 w-4" aria-hidden="true" />
        </span>
      </Show>
    </div>
  )
}

/**
 * ツールを分類ごとの見出しとカード一覧で表示する。
 * 利用できるアカウント種別を限定したツールは、対象外のユーザーの一覧から除外する。
 * @returns 分類ごとにまとめたツールページ。
 */
const ToolsPage = () => {
  useDocumentTitle('ツール')
  const listedTools = createMemo(() =>
    TOOL_LINKS.filter((tool) => isToolLinkListed(tool, authSession.user?.account_type))
  )

  return (
    <div class="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
      <h1 class="text-2xl font-semibold">ツール</h1>
      <div class="flex flex-col gap-6">
        <For each={TOOL_CATEGORIES}>
          {(category) => (
            <section class="flex flex-col gap-3" aria-labelledby={`tool-category-${category.id}`}>
              <h2 id={`tool-category-${category.id}`} class="text-lg font-semibold">
                {category.title}
              </h2>
              <div class="grid gap-3 sm:grid-cols-2">
                <For each={listedTools().filter((tool) => tool.category === category.id)}>
                  {(tool) => <ToolCardContent tool={tool} />}
                </For>
              </div>
            </section>
          )}
        </For>
      </div>
    </div>
  )
}

const LoadableAdminPage = withRouteLoadBoundary(AdminPage)
const LoadableAdminDataCoveragePage = withRouteLoadBoundary(AdminDataCoveragePage)
const LoadableAdminChartRankingPage = withRouteLoadBoundary(AdminChartRankingPage)
const LoadableAdminCourseRankingPage = withRouteLoadBoundary(AdminCourseRankingPage)
const LoadableAdminPlayerRankingPage = withRouteLoadBoundary(AdminPlayerRankingPage)
const LoadableAdminUsersPage = withRouteLoadBoundary(AdminUsersPage)
const LoadableAdminSongsPage = withRouteLoadBoundary(AdminSongsPage)
const LoadableAdminCoursesPage = withRouteLoadBoundary(AdminCoursesPage)
const LoadableAdminHonorsPage = withRouteLoadBoundary(AdminHonorsPage)
const LoadableAdminMaintenancePage = withRouteLoadBoundary(AdminMaintenancePage)
const LoadableAdminVersionsPage = withRouteLoadBoundary(AdminVersionsPage)
const LoadableAdminAppAnnouncementsPage = withRouteLoadBoundary(AdminAppAnnouncementsPage)
const LoadableAdminBatchPage = withRouteLoadBoundary(AdminBatchPage)
const LoadableAdminPreviewsPage = withRouteLoadBoundary(AdminPreviewsPage)
const LoadableEditorPage = withRouteLoadBoundary(EditorPage)
const LoadableEditorSongsPage = withRouteLoadBoundary(EditorSongsPage)
const LoadableEditorCoursesPage = withRouteLoadBoundary(EditorCoursesPage)
const LoadableUserPlayHistoryPage = withRouteLoadBoundary(UserPlayHistoryPage)

/**
 * 管理者・編集者だけに直近のプレイ履歴ページを表示する。
 *
 * @returns 権限制御と読み込み境界を備えたプレイ履歴ページ。
 */
const GuardedUserPlayHistoryPage = () => (
  <RequireRole allowedRoles={PLAY_HISTORY_ROLES}>
    <LoadableUserPlayHistoryPage />
  </RequireRole>
)

/**
 * ADMIN 権限を要求して管理メニューを表示する。
 *
 * @returns 権限制御と route module 読み込み境界を付与した管理メニュー。
 */
const GuardedAdminPage = () => (
  <RequireRole allowedRoles={['ADMIN']}>
    <LoadableAdminPage />
  </RequireRole>
)

/**
 * ADMINまたはEDITOR権限を要求してデータ充足状況画面を表示する。
 *
 * @returns 権限制御と route module 読み込み境界を付与したデータ充足状況画面。
 */
const GuardedAdminDataCoveragePage = () => (
  <RequireRole allowedRoles={['ADMIN', 'EDITOR']}>
    <LoadableAdminDataCoveragePage />
  </RequireRole>
)

/**
 * ADMIN 権限を要求して譜面ランキング画面を表示する。
 *
 * @returns 権限制御と route module 読み込み境界を付与した譜面ランキング画面。
 */
const GuardedAdminChartRankingPage = () => (
  <RequireRole allowedRoles={['ADMIN']}>
    <LoadableAdminChartRankingPage />
  </RequireRole>
)

/**
 * ADMIN 権限を要求してコースランキング画面を表示する。
 *
 * @returns 権限制御と読み込み境界を備えたコースランキング画面。
 */
const GuardedAdminCourseRankingPage = () => (
  <RequireRole allowedRoles={['ADMIN']}>
    <LoadableAdminCourseRankingPage />
  </RequireRole>
)

/**
 * ADMIN 権限を要求してプレイヤー順位ランキング画面を表示する。
 *
 * @returns 権限制御と読み込み境界を備えたプレイヤー順位ランキング画面。
 */
const GuardedAdminPlayerRankingPage = () => (
  <RequireRole allowedRoles={['ADMIN']}>
    <LoadableAdminPlayerRankingPage />
  </RequireRole>
)

/**
 * ADMIN 権限を要求してユーザー管理画面を表示する。
 *
 * @returns 権限制御と route module 読み込み境界を付与したユーザー管理画面。
 */
const GuardedAdminUsersPage = () => (
  <RequireRole allowedRoles={['ADMIN']}>
    <LoadableAdminUsersPage />
  </RequireRole>
)

/**
 * ADMIN 権限を要求して楽曲管理画面を表示する。
 *
 * @returns 権限制御と route module 読み込み境界を付与した楽曲管理画面。
 */
const GuardedAdminSongsPage = () => (
  <RequireRole allowedRoles={['ADMIN']}>
    <LoadableAdminSongsPage />
  </RequireRole>
)

/**
 * ADMIN 権限を要求してコース管理画面を表示する。
 *
 * @returns 権限制御と route module 読み込み境界を付与したコース管理画面。
 */
const GuardedAdminCoursesPage = () => (
  <RequireRole allowedRoles={['ADMIN']}>
    <LoadableAdminCoursesPage />
  </RequireRole>
)

/**
 * EDITOR権限を要求して楽曲編集画面を表示する。
 *
 * @returns 権限制御済みの楽曲編集画面。
 */
const GuardedEditorSongsPage = () => (
  <RequireRole allowedRoles={['EDITOR']}>
    <LoadableEditorSongsPage />
  </RequireRole>
)

/**
 * EDITOR権限を要求してコース編集画面を表示する。
 *
 * @returns 権限制御済みのコース編集画面。
 */
const GuardedEditorCoursesPage = () => (
  <RequireRole allowedRoles={['EDITOR']}>
    <LoadableEditorCoursesPage />
  </RequireRole>
)

/**
 * EDITOR権限を要求して編集メニューを表示する。
 *
 * @returns 権限制御と route module 読み込み境界を付与した編集メニュー。
 */
const GuardedEditorPage = () => (
  <RequireRole allowedRoles={['EDITOR']}>
    <LoadableEditorPage />
  </RequireRole>
)

/**
 * ADMIN 権限を要求して称号管理画面を表示する。
 *
 * @returns 権限制御済みの称号管理画面。
 */
const GuardedAdminHonorsPage = () => (
  <RequireRole allowedRoles={['ADMIN']}>
    <LoadableAdminHonorsPage />
  </RequireRole>
)

/**
 * ADMIN 権限を要求してメンテナンス管理画面を表示する。
 *
 * @returns 権限制御済みのメンテナンス管理画面。
 */
const GuardedAdminMaintenancePage = () => (
  <RequireRole allowedRoles={['ADMIN']}>
    <LoadableAdminMaintenancePage />
  </RequireRole>
)

/**
 * ADMIN 権限を要求してバッチ管理画面を表示する。
 *
 * @returns 権限制御済みのバッチ管理画面。
 */
const GuardedAdminBatchPage = () => (
  <RequireRole allowedRoles={['ADMIN']}>
    <LoadableAdminBatchPage />
  </RequireRole>
)

/**
 * ADMIN 権限を要求してお知らせ管理画面を表示する。
 *
 * @returns 権限制御済みのお知らせ管理画面。
 */
const GuardedAdminAppAnnouncementsPage = () => (
  <RequireRole allowedRoles={['ADMIN']}>
    <LoadableAdminAppAnnouncementsPage />
  </RequireRole>
)

/**
 * ADMIN 権限を要求してバージョン管理画面を表示する。
 *
 * @returns 権限制御済みのバージョン管理画面。
 */
const GuardedAdminVersionsPage = () => (
  <RequireRole allowedRoles={['ADMIN']}>
    <LoadableAdminVersionsPage />
  </RequireRole>
)

/**
 * ADMIN 権限を要求してテスト用ページ集を表示する。
 *
 * @returns 権限制御と route module 読み込み境界を付与したテスト用ページ集。
 */
const GuardedAdminPreviewsPage = () => (
  <RequireRole allowedRoles={['ADMIN']}>
    <LoadableAdminPreviewsPage />
  </RequireRole>
)

/**
 * ルートのコードを状態確認と並列に取得し、API可用性ゲートと共通トースト領域で包む。
 * 楽曲一覧のスクロール復元のため、直近の遷移種別も記録する。
 *
 * @param props - 現在のrouteが解決した画面。
 * @returns 可用性制御を適用したアプリケーションルート。
 */
const ApplicationRoot = (props: { children?: JSX.Element }) => {
  const location = useLocation()
  const preloadRoute = usePreloadRoute()
  // ゲート内の画面はマウントせず、遷移先のコードだけを状態確認と並列に取得する。
  createEffect(() => {
    preloadRoute(new URL(location.pathname, window.location.origin), { preloadData: false })
  })
  useRobotsMeta()
  useRememberAppMainScrollNavigationType()

  // 接続不能画面でも更新通知を出せるよう、トースト領域はゲートの外に置く。
  return (
    <>
      <ApplicationAvailabilityGate>{props.children}</ApplicationAvailabilityGate>
      <AppToastRegion />
    </>
  )
}

/**
 * アプリ全体の route と共通 shell を構成する。
 *
 * @returns トップレベル route、toast 領域を含むアプリケーション。
 */
const App = () => {
  return (
    <Router root={ApplicationRoot}>
      {/* ランディングページ */}
      <Route path="/" component={LandingPage} />

      {/* 認証 */}
      <Route path="/login" component={withRouteLoadBoundary(Login)} />
      <Route path={STAFF_LOGIN_PATH} component={withRouteLoadBoundary(StaffLogin)} />
      <Route path="/register" component={withRouteLoadBoundary(Register)} />
      <Route path="/403" component={withRouteLoadBoundary(ForbiddenPage)} />
      <Route
        path={MAINTENANCE_LOGIN_PATH}
        component={withRouteLoadBoundary(MaintenanceLoginPage)}
      />

      {/* ユーザ */}
      <Route path={USER_PLAY_HISTORY_PATH} component={withNavBar(GuardedUserPlayHistoryPage)} />
      <Route
        path="/users/:username/stats"
        component={withNavBar(withRouteLoadBoundary(UserStatsPage))}
      />
      <Route
        path="/users/:username/:page?/:subPage?"
        component={withNavBar(withRouteLoadBoundary(UserPage))}
      />
      <Route path="/goals" component={withNavBar(withAuth(withRouteLoadBoundary(GoalsList)))} />

      {/* 楽曲 */}
      <Route path={SONGS_PATH} component={withNavBar(withRouteLoadBoundary(SongsList))} />
      <Route
        path={WORLDSEND_SONGS_PATH}
        component={withNavBar(withRouteLoadBoundary(WorldsendSongsList))}
      />
      <Route path={COURSES_PATH} component={withNavBar(withRouteLoadBoundary(CoursesList))} />
      <Route
        path={`${COURSES_PATH}/:displayid`}
        component={withNavBar(withRouteLoadBoundary(CourseDetail))}
      />
      <Route
        path={`${WORLDSEND_SONGS_PATH}/:displayid/chart-detail`}
        component={withNavBar(withAuth(withRouteLoadBoundary(WorldsendScoreHistory)))}
      />
      <Route
        path={`${WORLDSEND_SONGS_PATH}/:displayid`}
        component={withNavBar(withRouteLoadBoundary(WorldsendSongDetail))}
      />
      <Route
        path={`${SONGS_PATH}/:displayid/chart-detail`}
        component={withNavBar(withAuth(withRouteLoadBoundary(SongScoreHistory)))}
      />
      <Route
        path={`${SONGS_PATH}/:displayid`}
        component={withNavBar(withRouteLoadBoundary(SongDetail))}
      />

      {/* 設定 */}
      <Route
        path="/settings/:section?"
        component={withNavBar(withAuth(withRouteLoadBoundary(Settings)))}
      />

      {/* その他 */}
      <Route
        path={APP_ANNOUNCEMENTS_PATH}
        component={withNavBar(withAuth(withRouteLoadBoundary(AppAnnouncementsPage)))}
      />
      <Route
        path={`${FRIENDS_PATH}/:tab?`}
        component={withNavBar(withAuth(withRouteLoadBoundary(FriendsPage)))}
      />
      <Route
        path={REGISTER_SCORE_PATH}
        component={withNavBar(withAuth(withRouteLoadBoundary(RegisterScorePage)))}
      />
      <Route
        path={LATEST_SCORE_UPDATE_PATH}
        component={withNavBar(withPlayerData(withRouteLoadBoundary(LatestScoreUpdatePage)))}
      />
      <Route path={TOOLS_PATH} component={withNavBar(ToolsPage)} />
      <Route
        path={FRIEND_VS_PATH}
        component={withNavBar(withPlayerData(withRouteLoadBoundary(FriendVsPage)))}
      />
      <Route
        path={OVER_POWER_CALCULATOR_PATH}
        component={withNavBar(withRouteLoadBoundary(OverPowerCalculatorPage))}
      />
      <Route
        path={RATING_CALCULATOR_PATH}
        component={withNavBar(withRole(STAFF_ROLES, withRouteLoadBoundary(RatingCalculatorPage)))}
      />
      <Route
        path={CHART_CONSTANT_CALCULATOR_PATH}
        component={withNavBar(withRouteLoadBoundary(ChartConstantCalculatorPage))}
      />
      <Route
        path={CHART_STATS_PATH}
        component={withNavBar(withRouteLoadBoundary(ChartStatsPage))}
      />
      <Route
        path={BORDER_CALCULATOR_PATH}
        component={withNavBar(withRouteLoadBoundary(BorderCalculatorPage))}
      />
      <Route
        path={WEAK_CHART_INSPECTOR_PATH}
        component={withNavBar(withPlayerData(withRouteLoadBoundary(WeakChartInspectorPage)))}
      />
      <Route
        path={ONLINE_WEAK_CHART_INSPECTOR_PATH}
        component={withNavBar(withPlayerData(withRouteLoadBoundary(OnlineWeakChartInspectorPage)))}
      />
      <Route
        path={RANDOM_SONG_SELECTOR_PATH}
        component={withNavBar(withRouteLoadBoundary(RandomSongSelectorPage))}
      />
      <Route
        path={PLAYER_RANK_PATH}
        component={withNavBar(withAuth(withRouteLoadBoundary(PlayerRankPage)))}
      />
      <Route
        path={BEST_SLOT_RANKING_PATH}
        component={withNavBar(withRouteLoadBoundary(BestSlotRankingPage))}
      />
      <Route
        path={ALL_SONG_BEST_FRAME_PATH}
        component={withNavBar(withPlayerData(withRouteLoadBoundary(AllSongBestFramePage)))}
      />
      <Route
        path={RATING_THEORETICAL_CHECKER_PATH}
        component={withNavBar(withRouteLoadBoundary(RatingTheoreticalCheckerPage))}
      />
      <Route
        path={DASHBOARD_PATH}
        component={withNavBar(withPlayerData(withRouteLoadBoundary(PlayerStatsDashboardPage)))}
      />
      <Route
        path={UNI_FILL_MATRIX_PATH}
        component={withNavBar(withPlayerData(withRouteLoadBoundary(UniFillMatrixPage)))}
      />
      <Route
        path={VERSION_CONQUEST_PATH}
        component={withNavBar(
          withRole(STAFF_ROLES, withPlayerData(withRouteLoadBoundary(VersionConquestPage)))
        )}
      />
      <Route
        path={LOCKED_SONG_DISCOVERY_PATH}
        component={withNavBar(withPlayerData(withRouteLoadBoundary(LockedSongDiscoveryPage)))}
      />

      {/* 管理 */}
      <Route path={ADMIN_PATH} component={withNavBar(GuardedAdminPage)} />
      <Route path={ADMIN_DATA_COVERAGE_PATH} component={withNavBar(GuardedAdminDataCoveragePage)} />
      <Route path={ADMIN_CHART_RANKING_PATH} component={withNavBar(GuardedAdminChartRankingPage)} />
      <Route
        path={ADMIN_COURSE_RANKING_PATH}
        component={withNavBar(GuardedAdminCourseRankingPage)}
      />
      <Route
        path={ADMIN_PLAYER_RANKING_PATH}
        component={withNavBar(GuardedAdminPlayerRankingPage)}
      />
      <Route
        path={ADMIN_WORLDSEND_CHART_RANKING_PATH}
        component={withNavBar(GuardedAdminChartRankingPage)}
      />
      <Route path="/admin/users" component={withNavBar(GuardedAdminUsersPage)} />
      <Route path="/admin/songs" component={withNavBar(GuardedAdminSongsPage)} />
      <Route path={ADMIN_COURSES_PATH} component={withNavBar(GuardedAdminCoursesPage)} />
      <Route path="/admin/honors" component={withNavBar(GuardedAdminHonorsPage)} />
      <Route path={ADMIN_MAINTENANCE_PATH} component={withNavBar(GuardedAdminMaintenancePage)} />
      <Route
        path={ADMIN_APP_ANNOUNCEMENTS_PATH}
        component={withNavBar(GuardedAdminAppAnnouncementsPage)}
      />
      <Route path={ADMIN_VERSIONS_PATH} component={withNavBar(GuardedAdminVersionsPage)} />
      <Route path={`${ADMIN_BATCH_PATH}/:tab?`} component={withNavBar(GuardedAdminBatchPage)} />
      {/* 楽曲バッチ単独だった頃の管理画面URL。ブックマークからの遷移をバッチ管理画面へ移す */}
      <Route path="/admin/song-batch" component={() => <Navigate href={ADMIN_BATCH_PATH} />} />
      <Route
        path={`${ADMIN_PREVIEWS_PATH}/:tab?`}
        component={withNavBar(GuardedAdminPreviewsPage)}
      />
      {/* テスト用ページ集へ統合する前の個別URL。ブックマークからの遷移を該当タブへ移す */}
      <Route
        path="/admin/rating-image-dom"
        component={() => <Navigate href={`${ADMIN_PREVIEWS_PATH}/rating-image`} />}
      />
      <Route
        path="/admin/nameplate-preview"
        component={() => <Navigate href={ADMIN_PREVIEWS_PATH} />}
      />

      {/* 編集 */}
      <Route path={EDITOR_PATH} component={withNavBar(GuardedEditorPage)} />
      <Route path={EDITOR_SONGS_PATH} component={withNavBar(GuardedEditorSongsPage)} />
      <Route path={EDITOR_COURSES_PATH} component={withNavBar(GuardedEditorCoursesPage)} />

      {/* 404 */}
      <Route path="*" component={NotFoundPage} />
    </Router>
  )
}

export default App
