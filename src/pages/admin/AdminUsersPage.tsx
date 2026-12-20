import { A } from '@solidjs/router'
import { createQuery, useQueryClient } from '@tanstack/solid-query'
import Lock from 'lucide-solid/icons/lock'
import LockOpen from 'lucide-solid/icons/lock-open'
import Trash from 'lucide-solid/icons/trash'
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from 'solid-js'
import {
  ADMIN_USER_LIST_PAGE_SIZE,
  deleteUserByUsername,
  updateUserPermission,
  updateUserSuspicious,
} from '../../api/users'
import { LoadError, Loading } from '../../components'
import { AppButton } from '../../components/common/AppButton'
import { AppConfirmDialog } from '../../components/common/AppConfirmDialog'
import { AppSelect } from '../../components/common/AppSelect'
import { AppSwitch } from '../../components/common/AppSwitch'
import { showErrorToast, showSuccessToast } from '../../components/common/AppToast'
import { AppTooltipIconButton } from '../../components/common/AppTooltipIconButton'
import { PaginationNav } from '../../components/common/PaginationNav'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import {
  adminQueryKeys,
  adminUserPermissionsQueryOptions,
  adminUserStatisticsQueryOptions,
  adminUsersQueryOptions,
} from '../../queries/admin'
import { authSession } from '../../stores/authSession'
import type { AccountType, AdminUserListResponse } from '../../types/api'
import { toUserFriendlyErrorMessage } from '../../utils/errorMessage'
import { formatInteger } from '../../utils/numberFormat'
import { formatOverPowerValue } from '../../utils/overPowerFormat'
import { resolvePagedListTotalPages } from '../../utils/pagination'
import { formatNullablePlayerRating } from '../../utils/ratingFormat'
import { buildUserProfilePagePath } from '../../utils/userProfileRoute'
import {
  ADMIN_USER_DELETE_WAIT_SECONDS,
  ADMIN_USER_DELETE_WAIT_TICK_MS,
  ADMIN_USER_LIST_COPY,
  ADMIN_USER_STATISTICS_COPY,
  formatAdminUserDeleteTargetMessage,
  formatAdminUserDeleteWaitLabel,
  formatAdminUserFlagLabel,
} from './AdminUsersPage.constants'
import { AdminUserTotalCard } from './AdminUserTotalCard'
import {
  type AdminUserListEditableFields,
  canLinkAdminUserProfile,
  formatAccountType,
  formatAdminUserDateTime,
  formatNullableText,
  updateAdminUserListRow,
} from './adminUserDisplay'

/**
 * 管理者向けユーザー管理ページ。
 * ユーザー集計と、ユーザー一覧の検索・ページング・権限変更・物理削除を提供する。
 * 公開かつプレイヤーデータ連携済みのユーザー名はプロフィールページへのリンクとして表示する。
 * テーブルヘッダおよび全データ行のセルでテキストの自動改行（折り返し）を禁止し、
 * 内容が長い場合は親要素の overflow-x-auto により横スクロールで表示する。
 * スクロール枠を絶対配置された非表示要素の配置基準にし、本文への横溢れを防ぐ。
 *
 * @returns ユーザー集計とユーザー管理操作を表示するページ。
 */
const AdminUsersPage = () => {
  useDocumentTitle(ADMIN_USER_LIST_COPY.pageTitle)

  const [searchInput, setSearchInput] = createSignal('')
  const [searchName, setSearchName] = createSignal('')
  const [page, setPage] = createSignal(1)
  const [updatingPermissionUsernames, setUpdatingPermissionUsernames] = createSignal<
    ReadonlySet<string>
  >(new Set())
  const [updatingSuspiciousUsernames, setUpdatingSuspiciousUsernames] = createSignal<
    ReadonlySet<string>
  >(new Set())
  const [deleteTargetUsername, setDeleteTargetUsername] = createSignal<string | null>(null)
  const [deleting, setDeleting] = createSignal(false)
  const [deleteWaitSeconds, setDeleteWaitSeconds] = createSignal(0)

  const queryClient = useQueryClient()
  const usersResponse = createQuery(() => adminUsersQueryOptions(searchName(), page()))
  const statisticsResponse = createQuery(adminUserStatisticsQueryOptions)
  const permissionsResponse = createQuery(adminUserPermissionsQueryOptions)

  const users = createMemo(() => usersResponse.data ?? [])
  const permissions = createMemo(() => permissionsResponse.data?.permissions ?? [])
  const hasRows = createMemo(() => users().length > 0)
  const totalPages = createMemo(() =>
    resolvePagedListTotalPages({
      currentPage: page(),
      pageSize: ADMIN_USER_LIST_PAGE_SIZE,
      itemCount: users().length,
      totalCount: searchName() ? undefined : statisticsResponse.data?.total_users,
    })
  )

  /** ユーザー一覧と集計を再取得する。 */
  const refresh = () => {
    void usersResponse.refetch()
    void statisticsResponse.refetch()
  }

  /**
   * 取得済みのすべての検索語・ページのユーザー一覧で、指定ユーザーの行だけを更新する。
   * 検索を切り替えた時に、別の一覧から変更前の値が表示されないようにするため。
   *
   * @param username - 更新するユーザー名。
   * @param patch - 行へ反映する値。
   * @returns なし。
   */
  const patchUserRow = (username: string, patch: Partial<AdminUserListEditableFields>): void => {
    queryClient.setQueriesData<AdminUserListResponse[]>(
      { queryKey: adminQueryKeys.userLists() },
      (current) => (current ? updateAdminUserListRow(current, username, patch) : current)
    )
  }

  /**
   * 入力中の検索語で1ページ目から再検索する。
   *
   * @param event - 検索フォームの submit イベント。
   */
  const handleSearch = (event: SubmitEvent) => {
    event.preventDefault()
    setPage(1)
    setSearchName(searchInput().trim())
  }

  /**
   * 最終ページが空になった場合は前のページへ戻す。
   */
  createEffect(() => {
    if (usersResponse.isFetching || usersResponse.isError) return
    if (users().length === 0 && page() > 1) {
      setPage(page() - 1)
    }
  })

  /**
   * 削除確認ダイアログを開くたびに、削除できるようになるまでの残り秒数を数え直す。
   * ダイアログを閉じるとタイマーを止める。
   */
  createEffect(() => {
    if (deleteTargetUsername() === null) return
    setDeleteWaitSeconds(ADMIN_USER_DELETE_WAIT_SECONDS)
    const timerId = window.setInterval(() => {
      setDeleteWaitSeconds((seconds) => Math.max(0, seconds - 1))
    }, ADMIN_USER_DELETE_WAIT_TICK_MS)
    onCleanup(() => window.clearInterval(timerId))
  })

  /**
   * 削除確認ダイアログの開閉要求を反映する。開く操作は削除ボタンから行うため、閉じる要求のみ扱う。
   *
   * @param open - ダイアログを開く場合はtrue。
   * @returns なし。
   */
  const handleDeleteDialogOpenChange = (open: boolean): void => {
    if (open) return
    setDeleteTargetUsername(null)
  }

  /**
   * 確認ダイアログで確定されたユーザーを物理削除し、完了後にダイアログを閉じる。
   *
   * @returns 処理完了後に解決されるPromise。
   */
  const handleDelete = async (): Promise<void> => {
    const username = deleteTargetUsername()
    if (!username) return

    setDeleting(true)
    try {
      await deleteUserByUsername(username)
      showSuccessToast(ADMIN_USER_LIST_COPY.deleteSuccess)
      refresh()
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, ADMIN_USER_LIST_COPY.deleteError))
    } finally {
      setDeleting(false)
      setDeleteTargetUsername(null)
    }
  }

  /**
   * プルダウンで選択されたユーザー権限を保存する。
   *
   * @param username - 権限を変更するユーザー名。
   * @param permission - プルダウンで選択された権限。
   * @returns 保存完了時に解決されるPromise。
   */
  const handlePermissionChange = async (
    username: string,
    permission: AccountType | null
  ): Promise<void> => {
    if (permission === null) return

    setUpdatingPermissionUsernames((current) => new Set(current).add(username))
    try {
      await updateUserPermission(username, permission)
      patchUserRow(username, { account_type: permission })
      showSuccessToast(ADMIN_USER_LIST_COPY.permissionUpdateSuccess)
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, ADMIN_USER_LIST_COPY.permissionUpdateError))
    } finally {
      setUpdatingPermissionUsernames((current) => {
        const next = new Set(current)
        next.delete(username)
        return next
      })
    }
  }

  /**
   * 指定されたユーザーの不審アカウントフラグを保存する。
   *
   * @param username - フラグを変更するユーザー名。
   * @param isSuspicious - 保存する不審アカウントフラグ。
   * @returns 保存完了時に解決されるPromise。
   */
  const handleSuspiciousChange = async (username: string, isSuspicious: boolean): Promise<void> => {
    setUpdatingSuspiciousUsernames((current) => new Set(current).add(username))
    try {
      await updateUserSuspicious(username, isSuspicious)
      patchUserRow(username, { is_suspicious: isSuspicious })
      showSuccessToast(ADMIN_USER_LIST_COPY.suspiciousUpdateSuccess)
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, ADMIN_USER_LIST_COPY.suspiciousUpdateError))
    } finally {
      setUpdatingSuspiciousUsernames((current) => {
        const next = new Set(current)
        next.delete(username)
        return next
      })
    }
  }

  return (
    <div class="mx-auto w-full max-w-6xl p-4 space-y-4">
      <div>
        <h1 class="text-2xl font-semibold">{ADMIN_USER_LIST_COPY.pageTitle}</h1>
        <p class="mt-1 text-sm text-text-muted">{ADMIN_USER_LIST_COPY.pageDescription}</p>
      </div>

      <section aria-labelledby="admin-user-statistics-heading">
        <h2 id="admin-user-statistics-heading" class="sr-only">
          {ADMIN_USER_STATISTICS_COPY.heading}
        </h2>
        <Show
          when={!statisticsResponse.isPending}
          fallback={
            <div class="h-28 rounded-lg border border-border bg-surface p-4">
              <Loading ariaLabel={ADMIN_USER_STATISTICS_COPY.loadingLabel} />
            </div>
          }
        >
          <Show
            when={!statisticsResponse.isError}
            fallback={
              <p
                class="rounded-lg border border-danger-border bg-danger-bg p-4 text-sm text-danger"
                role="alert"
              >
                {ADMIN_USER_STATISTICS_COPY.loadError}
              </p>
            }
          >
            <Show when={statisticsResponse.data} keyed>
              {(statistics) => (
                <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <AdminUserTotalCard
                    totalUsers={statistics.total_users}
                    dailyRegistrations={statistics.daily_registrations}
                  />
                  <div class="rounded-lg border border-border bg-surface p-4 shadow-sm">
                    <p class="text-sm text-text-muted">
                      {ADMIN_USER_STATISTICS_COPY.usersWithPlayerData}
                    </p>
                    <p class="mt-1 font-jost text-3xl font-semibold text-text tabular-nums">
                      {formatInteger(statistics.users_with_player_data)}
                    </p>
                  </div>
                  <div class="rounded-lg border border-border bg-surface p-4 shadow-sm">
                    <p class="text-sm text-text-muted">
                      {ADMIN_USER_STATISTICS_COPY.activePlayerDataLast30Days}
                    </p>
                    <p class="mt-1 font-jost text-3xl font-semibold text-text tabular-nums">
                      {formatInteger(statistics.active_player_data_last_30_days)}
                    </p>
                  </div>
                </div>
              )}
            </Show>
          </Show>
        </Show>
      </section>

      <div class="rounded-lg border border-border bg-surface p-4">
        <div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <search class="min-w-0">
            <form class="flex items-end gap-2" onSubmit={handleSearch}>
              <label class="min-w-0 flex-1 text-sm sm:w-72 sm:flex-none">
                <span class="mb-1 block text-text-muted">{ADMIN_USER_LIST_COPY.searchLabel}</span>
                <input
                  type="search"
                  value={searchInput()}
                  onInput={(event) => setSearchInput(event.currentTarget.value)}
                  class="w-full rounded border border-border-strong px-3 py-2 font-sans"
                  placeholder={ADMIN_USER_LIST_COPY.searchPlaceholder}
                />
              </label>
              <AppButton type="submit" variant="primary" class="shrink-0">
                {ADMIN_USER_LIST_COPY.searchButton}
              </AppButton>
            </form>
          </search>
          <PaginationNav
            currentPage={page()}
            totalPages={totalPages()}
            disabled={usersResponse.isFetching}
            onPageChange={setPage}
          />
        </div>
      </div>

      <Show when={usersResponse.isError}>
        <LoadError error={usersResponse.error} />
      </Show>

      <Show
        when={!usersResponse.isPending || hasRows()}
        fallback={
          <div class="h-40 rounded-lg border border-border bg-surface p-4">
            <Loading ariaLabel={ADMIN_USER_LIST_COPY.loadingLabel} />
          </div>
        }
      >
        <div class="relative overflow-x-auto rounded-lg border border-border bg-surface">
          <table class="min-w-full text-sm tabular-nums">
            <thead class="bg-surface-muted">
              <tr>
                <th class="whitespace-nowrap px-3 py-2 text-left">
                  {ADMIN_USER_LIST_COPY.tableHeaders.username}
                </th>
                <th class="whitespace-nowrap px-3 py-2 text-left">
                  {ADMIN_USER_LIST_COPY.tableHeaders.accountType}
                </th>
                <th class="whitespace-nowrap px-3 py-2 text-left">
                  {ADMIN_USER_LIST_COPY.tableHeaders.createdAt}
                </th>
                <th class="whitespace-nowrap px-3 py-2 text-left">
                  {ADMIN_USER_LIST_COPY.tableHeaders.updatedAt}
                </th>
                <th class="whitespace-nowrap px-3 py-2 text-left">
                  {ADMIN_USER_LIST_COPY.tableHeaders.playerName}
                </th>
                <th class="whitespace-nowrap px-3 py-2 text-left">
                  {ADMIN_USER_LIST_COPY.tableHeaders.rating}
                </th>
                <th class="whitespace-nowrap px-3 py-2 text-left">
                  {ADMIN_USER_LIST_COPY.tableHeaders.overpowerValue}
                </th>
                <th class="whitespace-nowrap px-3 py-2 text-center">
                  {ADMIN_USER_LIST_COPY.tableHeaders.suspicious}
                </th>
                <th class="whitespace-nowrap px-3 py-2 text-center">
                  {ADMIN_USER_LIST_COPY.tableHeaders.private}
                </th>
                <th class="whitespace-nowrap px-3 py-2 text-left">
                  {ADMIN_USER_LIST_COPY.tableHeaders.actions}
                </th>
              </tr>
            </thead>
            <tbody>
              <For each={users()}>
                {(user) => (
                  <tr class="border-t border-border">
                    <td class="whitespace-nowrap px-3 py-2 font-mono text-xs">
                      <Show when={canLinkAdminUserProfile(user)} fallback={user.username}>
                        <A
                          href={buildUserProfilePagePath(user.username, 'rating_best')}
                          class="text-action-primary hover:underline"
                        >
                          {user.username}
                        </A>
                      </Show>
                    </td>
                    <td class="whitespace-nowrap px-3 py-2">
                      <Show
                        when={!permissionsResponse.isPending}
                        fallback={
                          <div class="h-8 w-28">
                            <Loading
                              size="inline"
                              ariaLabel={ADMIN_USER_LIST_COPY.permissionLoadingLabel}
                            />
                          </div>
                        }
                      >
                        <Show
                          when={!permissionsResponse.isError}
                          fallback={
                            <p class="text-xs text-danger" role="alert">
                              {ADMIN_USER_LIST_COPY.permissionLoadError}
                            </p>
                          }
                        >
                          <div class="w-32">
                            <AppSelect<AccountType>
                              options={permissions()}
                              optionValue={(permission) => permission}
                              optionTextValue={formatAccountType}
                              value={user.account_type}
                              onChange={(permission) => {
                                // 表示中と同じ権限では保存APIを呼ばない
                                if (permission === user.account_type) return
                                void handlePermissionChange(user.username, permission)
                              }}
                              label={`${user.username}の${ADMIN_USER_LIST_COPY.permissionLabel}`}
                              labelVariant="srOnly"
                              formatLabel={formatAccountType}
                              disabled={
                                updatingPermissionUsernames().has(user.username) ||
                                authSession.user?.username === user.username
                              }
                              triggerClass="min-w-28 py-1"
                            />
                          </div>
                        </Show>
                      </Show>
                    </td>
                    <td class="whitespace-nowrap px-3 py-2">
                      {formatAdminUserDateTime(user.created_at)}
                    </td>
                    <td class="whitespace-nowrap px-3 py-2">
                      {formatAdminUserDateTime(user.updated_at)}
                    </td>
                    <td class="whitespace-nowrap px-3 py-2">
                      {formatNullableText(user.player_name)}
                    </td>
                    <td class="whitespace-nowrap px-3 py-2">
                      {formatNullablePlayerRating(user.rating)}
                    </td>
                    <td class="whitespace-nowrap px-3 py-2">
                      {user.overpower_value === null
                        ? '-'
                        : formatOverPowerValue(user.overpower_value)}
                    </td>
                    <td class="whitespace-nowrap px-3 py-2 text-center">
                      <AppSwitch
                        checked={user.is_suspicious}
                        onChange={(isSuspicious) =>
                          void handleSuspiciousChange(user.username, isSuspicious)
                        }
                        disabled={updatingSuspiciousUsernames().has(user.username)}
                        label={formatAdminUserFlagLabel(
                          user.username,
                          ADMIN_USER_LIST_COPY.suspiciousLabel
                        )}
                      />
                    </td>
                    <td class="whitespace-nowrap px-3 py-2 text-center">
                      <Show
                        when={user.is_private}
                        fallback={
                          <LockOpen
                            class="mx-auto h-5 w-5 text-text-muted"
                            role="img"
                            aria-label={ADMIN_USER_LIST_COPY.publicStatus}
                          />
                        }
                      >
                        <Lock
                          class="mx-auto h-5 w-5 text-action-primary"
                          role="img"
                          aria-label={ADMIN_USER_LIST_COPY.privateStatus}
                        />
                      </Show>
                    </td>
                    <td class="whitespace-nowrap px-3 py-2">
                      <AppTooltipIconButton
                        tone="danger"
                        label={ADMIN_USER_LIST_COPY.deleteButton}
                        onClick={() => setDeleteTargetUsername(user.username)}
                      >
                        <Trash class="h-4 w-4" aria-hidden="true" />
                      </AppTooltipIconButton>
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
      </Show>

      <Show
        when={!usersResponse.isFetching && !usersResponse.isError && !hasRows() && page() === 1}
      >
        <p class="text-sm text-text-subtle">{ADMIN_USER_LIST_COPY.empty}</p>
      </Show>

      <AppConfirmDialog
        open={deleteTargetUsername() !== null}
        onOpenChange={handleDeleteDialogOpenChange}
        title={ADMIN_USER_LIST_COPY.deleteDialogTitle}
        description={formatAdminUserDeleteTargetMessage(deleteTargetUsername() ?? '')}
        cancelLabel={ADMIN_USER_LIST_COPY.deleteDialogCancel}
        confirmLabel={
          deleting()
            ? ADMIN_USER_LIST_COPY.deleting
            : deleteWaitSeconds() > 0
              ? formatAdminUserDeleteWaitLabel(deleteWaitSeconds())
              : ADMIN_USER_LIST_COPY.deleteDialogSubmit
        }
        confirmVariant="danger"
        pending={deleting()}
        confirmDisabled={deleteWaitSeconds() > 0}
        class="font-sans"
        onConfirm={() => void handleDelete()}
      />
    </div>
  )
}

export default AdminUsersPage
