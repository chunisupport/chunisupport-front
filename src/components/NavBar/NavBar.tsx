import { AlertDialog } from '@kobalte/core/alert-dialog'
import { Button } from '@kobalte/core/button'
import { Dialog } from '@kobalte/core/dialog'
import { DropdownMenu } from '@kobalte/core/dropdown-menu'
import { A, useLocation, useNavigate } from '@solidjs/router'
import { useQueryClient } from '@tanstack/solid-query'
import BadgeQuestionMark from 'lucide-solid/icons/badge-question-mark'
import ClipboardList from 'lucide-solid/icons/clipboard-list'
import Music from 'lucide-solid/icons/eighth-notes'
import Ellipsis from 'lucide-solid/icons/ellipsis'
import ExternalLink from 'lucide-solid/icons/external-link'
import FlagTriangleRight from 'lucide-solid/icons/flag-triangle-right'
import House from 'lucide-solid/icons/house'
import LogOut from 'lucide-solid/icons/log-out'
import Megaphone from 'lucide-solid/icons/megaphone'
import Palette from 'lucide-solid/icons/palette'
import History from 'lucide-solid/icons/rotate-ccw-clock'
import Settings from 'lucide-solid/icons/settings'
import Shield from 'lucide-solid/icons/shield'
import UsersRound from 'lucide-solid/icons/users-round'
import Wrench from 'lucide-solid/icons/wrench'
import type { JSX } from 'solid-js'
import { createEffect, createSignal, For, onMount, Show } from 'solid-js'
import { isNavItemActive } from './navItemMatching'

type NavBarProps = {
  children: JSX.Element
}

import { signOut } from 'firebase/auth'
import { fetchMe } from '../../api/users'
import { DOCUMENTATION_BASE_URL } from '../../config'
import { APP_ANNOUNCEMENTS_TITLE } from '../../constants/appAnnouncements'
import { CONTACT_FORM } from '../../constants/contactForm'
import { DISCORD_COMMUNITY } from '../../constants/discordCommunity'
import { EXTERNAL_LINK_NEW_TAB_DESCRIPTION } from '../../constants/externalLink'
import { EDITOR_MENU_TITLE, FRIENDS_PAGE_TITLE } from '../../constants/pageTitles'
import { LATEST_SCORE_UPDATE_TITLE } from '../../constants/playerLatestUpdate'
import {
  APP_ANNOUNCEMENTS_PATH,
  EDITOR_PATH,
  FRIENDS_PATH,
  LATEST_SCORE_UPDATE_PATH,
} from '../../constants/routes'
import { auth } from '../../lib/firebase'
import { authSession, clearAuthenticatedUser } from '../../stores/authSession'
import {
  clearFriendRequestNotification,
  friendRequestNotification,
  hydrateFriendRequestNotification,
  refreshFriendRequestNotificationIfStale,
  setActiveFriendRequestNotificationUser,
} from '../../stores/friendRequestNotification'
import {
  navBarCompactMode,
  navBarSide,
  navRailSide,
  navRailVerticalAlign,
} from '../../stores/navPlacementPreferences'
import { resolveAuthSession } from '../../usecases/auth/resolveAuthSession'
import { clearClientCache } from '../../usecases/cache/clearClientCache'
import type {
  NavBarSide,
  NavRailSide,
  NavRailVerticalAlign,
} from '../../utils/navPlacementPreference'
import MaintenanceStatusLabel from '../availability/MaintenanceStatusLabel'
import { AppButton } from '../common/AppButton'
import { AppDialog } from '../common/AppDialog'
import AppearanceSettings from '../common/AppearanceSettings'
import { APPEARANCE_SETTINGS_COPY } from '../common/AppearanceSettings.constants'
import { AppMenuContent, AppMenuItem, AppMenuTrigger } from '../common/AppMenu'
import NavPlacementSettings from '../common/NavPlacementSettings'

/** 縦レールを配置側へ寄せ、画面領域との境界線を引くクラス */
const NAV_RAIL_SIDE_CLASS: Record<NavRailSide, string> = {
  left: 'md:border-r',
  right: 'md:order-last md:border-l',
}

/** 縦レールの項目を、レール内の上端と下端のどちらへ寄せるかを表すクラス */
const NAV_RAIL_VERTICAL_ALIGN_CLASS: Record<NavRailVerticalAlign, string> = {
  top: 'justify-start',
  bottom: 'justify-end',
}

/** 縦レールの「その他」メニューを、トリガーのどちらの端へ揃えて開くか */
const NAV_RAIL_MENU_PLACEMENT = {
  left: 'bottom-start',
  right: 'bottom-end',
} as const satisfies Record<NavRailSide, string>

/** 縦レールの「その他」メニューを、レールの画面領域側へずらすクラス */
const NAV_RAIL_MENU_CONTENT_CLASS: Record<NavRailSide, string> = {
  left: 'absolute left-16 -top-12 ml-2',
  right: 'absolute right-16 -top-12 mr-2',
}

/** 横バーを配置側へ寄せ、画面領域との境界線を引くクラス */
const NAV_BAR_SIDE_CLASS: Record<NavBarSide, string> = {
  bottom: 'border-t',
  top: 'order-first border-b',
}

/** 横バーのラベル表示状態 */
type NavBarLabelMode = 'labeled' | 'iconOnly'

/** 横バーの内側余白。アイコンのみ表示では高さを抑える */
const NAV_BAR_PADDING_CLASS: Record<NavBarLabelMode, string> = {
  labeled: 'p-2',
  iconOnly: 'px-2 py-1',
}

/** 横バーの各項目の間隔と高さ。アイコンのみ表示でもタップしやすい高さを確保する */
const NAV_BAR_ITEM_SPACING_CLASS: Record<NavBarLabelMode, string> = {
  labeled: 'gap-1 py-2',
  iconOnly: 'min-h-11 py-1.5',
}

/** 横バーの「その他」メニューを、バーから画面領域側へ離して開くクラス */
const NAV_BAR_MENU_CONTENT_CLASS: Record<NavBarSide, string> = {
  bottom: 'absolute bottom-full left-1/2 mb-2 -translate-x-1/2',
  top: 'mt-2',
}

/**
 * その他メニューに表示する項目を表す。
 * @property label 画面に表示する項目名
 * @property icon 項目名の左側に表示するアイコン要素を返す関数
 * @property path 選択時に遷移する内部パスまたは外部URL
 * @property action 遷移以外に実行するメニュー固有の操作
 * @property hasNotificationDot 通知ドットを表示するか
 */
type DropdownItem = {
  label: string
  icon: () => JSX.Element
  path?: string
  action?: 'appearance' | 'logout'
  hasNotificationDot?: boolean
}

type NavItem = {
  id: 'home' | 'goals' | 'tools' | 'songs' | 'others'
  label: string
  path: string
  icon: () => JSX.Element
  matchPattern?: RegExp
  matchPrefix?: boolean
  dropdown?: DropdownItem[]
  requiresAuth?: boolean
}

/**
 * アプリケーション共通のナビゲーション、画面領域、メンテナンス状態ラベルを表示する。
 * @param props ナビゲーション内に表示する画面要素
 * @returns ナビゲーション付きの画面レイアウト
 */
const NavBar = (props: NavBarProps) => {
  const [showLoginDialog, setShowLoginDialog] = createSignal(false)
  const [showLogoutDialog, setShowLogoutDialog] = createSignal(false)
  const [showAppearanceDialog, setShowAppearanceDialog] = createSignal(false)
  const queryClient = useQueryClient()

  const username = () => authSession.user?.username ?? null
  const isLoading = () => authSession.status === 'unknown'

  const location = useLocation()
  const navigate = useNavigate()

  /**
   * 認証状態に応じたナビゲーション項目を構築する。
   *
   * @returns 現在表示するナビゲーション項目。
   */
  const getNavItems = (): NavItem[] => {
    const uname = username()
    const userPath = uname ? `/users/${encodeURIComponent(uname)}` : '#'
    const dropdownBase: DropdownItem[] = [
      // 設定・ログアウトはログイン時のみ
      ...(uname
        ? [
            ...(authSession.user?.account_type === 'ADMIN'
              ? [
                  {
                    label: '管理メニュー',
                    icon: () => <Shield class="h-4 w-4" aria-hidden="true" />,
                    path: '/admin',
                  },
                ]
              : []),
            ...(authSession.user?.account_type === 'EDITOR'
              ? [
                  {
                    label: EDITOR_MENU_TITLE,
                    icon: () => <Shield class="h-4 w-4" aria-hidden="true" />,
                    path: EDITOR_PATH,
                  },
                ]
              : []),
            {
              label: FRIENDS_PAGE_TITLE,
              icon: () => <UsersRound class="h-4 w-4" aria-hidden="true" />,
              path: FRIENDS_PATH,
              hasNotificationDot: friendRequestNotification.hasPendingReceivedRequest,
            },
            {
              label: APP_ANNOUNCEMENTS_TITLE,
              icon: () => <Megaphone class="h-4 w-4" aria-hidden="true" />,
              path: APP_ANNOUNCEMENTS_PATH,
            },
            {
              label: LATEST_SCORE_UPDATE_TITLE,
              icon: () => <History class="h-4 w-4" aria-hidden="true" />,
              path: LATEST_SCORE_UPDATE_PATH,
            },
            {
              label: '設定',
              icon: () => <Settings class="h-4 w-4" aria-hidden="true" />,
              path: '/settings',
            },
          ]
        : []),
      {
        label: APPEARANCE_SETTINGS_COPY.sectionTitle,
        icon: () => <Palette class="h-4 w-4" aria-hidden="true" />,
        action: 'appearance' as const,
      },
      {
        label: 'ヘルプ',
        icon: () => <BadgeQuestionMark class="h-4 w-4" aria-hidden="true" />,
        path: DOCUMENTATION_BASE_URL,
      },
      {
        label: CONTACT_FORM.label,
        icon: () => <ClipboardList class="h-4 w-4" aria-hidden="true" />,
        path: CONTACT_FORM.url,
      },
      {
        label: DISCORD_COMMUNITY.label,
        icon: () => (
          <img
            src="/Discord-Symbol-Blurple.svg"
            alt=""
            width="16"
            height="16"
            class="h-4 w-4 object-contain"
          />
        ),
        path: DISCORD_COMMUNITY.url,
      },
      ...(uname
        ? [
            {
              label: 'ログアウト',
              icon: () => <LogOut class="h-4 w-4" aria-hidden="true" />,
              action: 'logout' as const,
            },
          ]
        : []),
    ]

    return [
      {
        id: 'home',
        label: 'ホーム',
        path: userPath,
        icon: () => <House class="h-6 w-6" aria-hidden="true" />,
        requiresAuth: true,
      },
      {
        id: 'goals',
        label: '目標',
        path: '/goals',
        icon: () => <FlagTriangleRight class="h-6 w-6" aria-hidden="true" />,
        matchPrefix: true,
        requiresAuth: true,
      },
      {
        id: 'tools',
        label: 'ツール',
        path: '/tools',
        icon: () => <Wrench class="h-6 w-6" aria-hidden="true" />,
        matchPrefix: true,
      },
      {
        id: 'songs',
        label: '楽曲DB',
        path: '/songs',
        icon: () => <Music class="h-6 w-6" aria-hidden="true" />,
        matchPrefix: true,
      },
      {
        id: 'others',
        label: 'その他',
        path: '#',
        matchPattern: /a^/, // マッチしないダミーパターン
        icon: () => <Ellipsis class="h-6 w-6" aria-hidden="true" />,
        dropdown: dropdownBase,
      },
    ]
  }

  // コンポーネントマウント時に認証セッションを解決する
  // resolveAuthSession 内で重複フェッチが排除されるため、RequireAuth と同時にマウントされても API 呼び出しは1回のみ
  onMount(() => {
    resolveAuthSession(() => fetchMe({ redirectOnUnauthorized: false }))
  })

  createEffect(() => {
    const uname = username()

    if (authSession.status === 'authenticated' && uname) {
      setActiveFriendRequestNotificationUser(uname)
      void hydrateFriendRequestNotification(uname)
        .then(() => refreshFriendRequestNotificationIfStale(queryClient, uname))
        .catch(() => undefined)
      return
    }

    if (authSession.status === 'unauthenticated') {
      clearFriendRequestNotification()
    }
  })

  /**
   * 横バーのラベル表示状態を取得する。
   *
   * @returns コンパクトモードならアイコンのみ、それ以外はラベルも表示する。
   */
  const navBarLabelMode = (): NavBarLabelMode => (navBarCompactMode() ? 'iconOnly' : 'labeled')

  /**
   * ナビゲーション項目が現在のパスでアクティブかを判定する。
   *
   * @param item - 判定対象の項目。
   * @returns アクティブ表示するなら true。
   */
  const isActive = (item: NavItem): boolean =>
    isNavItemActive(item, location.pathname, authSession.user?.username)

  /**
   * その他メニューの項目選択を処理する。
   * @param item 選択されたメニュー項目
   * @returns なし
   */
  const handleDropdownSelect = (item: DropdownItem) => {
    if (item.action === 'appearance') {
      // モバイル環境では、DropdownMenu のクローズ時フォーカス復元と Dialog オープン時フォーカス奪取が
      // 同一タップ内で競合し、ダイアログが開いてすぐ閉じることがあるため、次のイベントループで開く。
      window.setTimeout(() => {
        setShowAppearanceDialog(true)
      }, 0)
      return
    }

    if (item.action === 'logout') {
      window.setTimeout(() => {
        setShowLogoutDialog(true)
      }, 0)
      return
    }

    const path = item.path ?? '#'
    if (path.startsWith('http')) {
      window.open(path, '_blank', 'noopener,noreferrer')
    } else {
      navigate(path)
    }
  }

  /**
   * その他メニューを開いた時に、期限切れのフレンド申請通知だけ更新する。
   *
   * @param open - その他メニューが開かれたか。
   * @returns なし。
   */
  const handleOthersMenuOpenChange = (open: boolean): void => {
    const uname = username()
    if (open && uname) {
      void refreshFriendRequestNotificationIfStale(queryClient, uname).catch(() => undefined)
    }
  }

  const handleLogout = async () => {
    await signOut(auth)
    await clearClientCache().catch(() => undefined)
    clearFriendRequestNotification()
    clearAuthenticatedUser()
    setShowLogoutDialog(false)
    navigate('/login')
  }

  /**
   * その他メニューの項目を共通スタイルで描画する。
   *
   * @param item - 描画するメニュー項目。
   * @returns ドロップダウンメニュー項目。
   */
  const renderDropdownItem = (item: DropdownItem): JSX.Element => (
    <AppMenuItem
      icon={item.icon()}
      label={
        <span class="inline-flex items-center gap-1">
          {item.label}
          {item.path?.startsWith('http') && (
            <>
              <ExternalLink class="h-3.5 w-3.5" aria-hidden="true" />
              <span class="sr-only">{EXTERNAL_LINK_NEW_TAB_DESCRIPTION}</span>
            </>
          )}
        </span>
      }
      hasNotificationDot={item.hasNotificationDot}
      tone={item.action === 'logout' ? 'danger' : 'default'}
      onSelect={() => handleDropdownSelect(item)}
    />
  )

  return (
    <div class="h-dvh overflow-hidden flex md:flex-row flex-col">
      {/* PC用nav-bar 768px以上 */}
      <aside
        class={`hidden md:flex md:w-24 md:flex-col md:border-border md:bg-surface ${NAV_RAIL_SIDE_CLASS[navRailSide()]}`}
      >
        <nav
          class={`flex flex-1 flex-col px-2 py-6 ${NAV_RAIL_VERTICAL_ALIGN_CLASS[navRailVerticalAlign()]}`}
        >
          <For each={getNavItems()}>
            {(item) =>
              item.dropdown ? (
                <DropdownMenu
                  placement={NAV_RAIL_MENU_PLACEMENT[navRailSide()]}
                  onOpenChange={handleOthersMenuOpenChange}
                >
                  <AppMenuTrigger
                    variant="navRail"
                    label={item.label}
                    icon={item.icon()}
                    hasNotificationDot={friendRequestNotification.hasPendingReceivedRequest}
                  />
                  <DropdownMenu.Portal>
                    <AppMenuContent class={NAV_RAIL_MENU_CONTENT_CLASS[navRailSide()]}>
                      <For each={item.dropdown}>
                        {(dropdownItem) => renderDropdownItem(dropdownItem)}
                      </For>
                    </AppMenuContent>
                  </DropdownMenu.Portal>
                </DropdownMenu>
              ) : // 未ログイン時はrequiresAuthがtrueの項目を押すと警告ダイアログを表示
              item.requiresAuth && !isLoading() && !username() ? (
                <Button
                  type="button"
                  class="flex flex-col items-center gap-1 rounded-md px-0 py-3 text-xs font-semibold text-disabled-text w-full"
                  onClick={() => setShowLoginDialog(true)}
                >
                  <span class="text-lg">{item.icon()}</span>
                  <span>{item.label}</span>
                </Button>
              ) : (
                <A
                  href={item.path}
                  class="flex flex-col items-center gap-1 rounded-md px-0 py-3 text-xs font-semibold text-nav-text hover:bg-surface-hover"
                  classList={{
                    '!bg-action-primary !text-text-inverse hover:!bg-action-primary-hover hover:!text-text-inverse':
                      isActive(item),
                  }}
                >
                  <span class="text-lg">{item.icon()}</span>
                  <span>{item.label}</span>
                </A>
              )
            }
          </For>
        </nav>
      </aside>

      <div class="flex flex-col min-h-0 flex-1 min-w-0">
        {/* relative: 内部の absolute 要素 (sr-only 等) が文書全体を伸ばし、iOS Safari で外枠ごとスクロールするのを防ぐ */}
        <main id="app-main" class="relative flex-1 min-h-0 overflow-y-auto">
          {props.children}
          <MaintenanceStatusLabel />
        </main>

        {/* スマホ用nav-bar 768px未満 */}
        <nav
          class={`md:hidden z-40 flex items-center justify-between border-border bg-surface shadow-sm ${
            NAV_BAR_PADDING_CLASS[navBarLabelMode()]
          } ${NAV_BAR_SIDE_CLASS[navBarSide()]}`}
        >
          <For each={getNavItems()}>
            {(item) =>
              item.dropdown ? (
                <DropdownMenu onOpenChange={handleOthersMenuOpenChange}>
                  <AppMenuTrigger
                    variant="navBar"
                    label={item.label}
                    icon={item.icon()}
                    hideLabel={navBarLabelMode() === 'iconOnly'}
                    class={NAV_BAR_ITEM_SPACING_CLASS[navBarLabelMode()]}
                    hasNotificationDot={friendRequestNotification.hasPendingReceivedRequest}
                  />
                  <DropdownMenu.Portal>
                    <AppMenuContent class={NAV_BAR_MENU_CONTENT_CLASS[navBarSide()]}>
                      <For each={item.dropdown}>
                        {(dropdownItem) => renderDropdownItem(dropdownItem)}
                      </For>
                    </AppMenuContent>
                  </DropdownMenu.Portal>
                </DropdownMenu>
              ) : // 未ログイン時はrequiresAuthがtrueの項目を押すと警告ダイアログを表示
              item.requiresAuth && !isLoading() && !username() ? (
                <Button
                  type="button"
                  class={`flex-1 flex flex-col items-center rounded-md px-0 text-xs font-semibold text-disabled-text justify-center ${
                    NAV_BAR_ITEM_SPACING_CLASS[navBarLabelMode()]
                  }`}
                  onClick={() => setShowLoginDialog(true)}
                >
                  <span class="text-lg">{item.icon()}</span>
                  <Show
                    when={navBarLabelMode() === 'labeled'}
                    fallback={<span class="sr-only">{item.label}</span>}
                  >
                    <span>{item.label}</span>
                  </Show>
                </Button>
              ) : (
                <A
                  href={item.path}
                  class={`flex-1 flex flex-col items-center rounded-md px-0 text-xs font-semibold text-nav-text justify-center ${
                    NAV_BAR_ITEM_SPACING_CLASS[navBarLabelMode()]
                  }`}
                  classList={{
                    '!bg-action-primary !text-text-inverse hover:!bg-action-primary-hover hover:!text-text-inverse':
                      isActive(item),
                  }}
                >
                  <span class="text-lg">{item.icon()}</span>
                  <Show
                    when={navBarLabelMode() === 'labeled'}
                    fallback={<span class="sr-only">{item.label}</span>}
                  >
                    <span>{item.label}</span>
                  </Show>
                </A>
              )
            }
          </For>
        </nav>

        {/* 未ログイン警告ダイアログ */}
        <Dialog open={showLoginDialog()} onOpenChange={setShowLoginDialog} preventScroll={false}>
          <Dialog.Portal>
            <Dialog.Overlay class="fixed inset-0 bg-overlay z-50" />
            <Dialog.Content class="fixed left-1/2 top-1/2 z-50 w-80 -translate-x-1/2 -translate-y-1/2 rounded-lg bg-surface p-6 shadow-lg flex flex-col items-center">
              <Dialog.Title class="text-lg font-bold mb-2">ログインが必要です</Dialog.Title>
              <Dialog.Description class="mb-4 text-sm text-text-muted">
                この機能を利用するにはログインが必要です。
              </Dialog.Description>
              <div class="flex gap-4 mt-2">
                <AppButton onClick={() => setShowLoginDialog(false)}>戻る</AppButton>
                <AppButton
                  variant="primary"
                  onClick={() => {
                    setShowLoginDialog(false)
                    navigate('/login')
                  }}
                >
                  ログイン画面へ
                </AppButton>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog>

        {/* ログアウト確認AlertDialog */}
        <AlertDialog open={showLogoutDialog()} onOpenChange={setShowLogoutDialog}>
          <AlertDialog.Portal>
            <AlertDialog.Overlay class="fixed inset-0 bg-overlay z-50" />
            <AlertDialog.Content class="fixed left-1/2 top-1/2 z-50 w-80 -translate-x-1/2 -translate-y-1/2 rounded-lg bg-surface p-6 shadow-lg flex flex-col items-center">
              <AlertDialog.Title class="text-lg font-bold mb-2">
                ログアウトしますか？
              </AlertDialog.Title>
              <AlertDialog.Description class="mb-4 text-sm text-text-muted">
                本当にログアウトしますか？
              </AlertDialog.Description>
              <div class="flex gap-4 mt-2">
                <AppButton onClick={() => setShowLogoutDialog(false)}>キャンセル</AppButton>
                <AppButton variant="danger" onClick={handleLogout}>
                  ログアウト
                </AppButton>
              </div>
            </AlertDialog.Content>
          </AlertDialog.Portal>
        </AlertDialog>

        <AppDialog
          open={showAppearanceDialog()}
          onOpenChange={setShowAppearanceDialog}
          preventScroll={false}
          layer="nav"
          size="md"
          title={APPEARANCE_SETTINGS_COPY.sectionTitle}
          description={APPEARANCE_SETTINGS_COPY.dialogDescription}
          descriptionSpacing="regular"
        >
          <div class="mt-4 grid gap-6">
            <AppearanceSettings />
            <NavPlacementSettings scope="current" />
          </div>
        </AppDialog>
      </div>
    </div>
  )
}

export default NavBar
