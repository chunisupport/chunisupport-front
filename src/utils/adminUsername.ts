import type { AdminUserListResponse } from '../types/api'

/**
 * 管理者ユーザー一覧から、検索語と完全一致するユーザー名を1件に絞る。
 *
 * @param users - 管理者向けユーザー一覧。
 * @param query - ユーザー名またはプレイヤー名。
 * @returns 一意なユーザー名。該当なしはnone、複数はmultiple。
 */
export const resolveExactAdminUsername = (
  users: readonly Pick<AdminUserListResponse, 'username' | 'player_name'>[],
  query: string
): string | 'none' | 'multiple' => {
  const matchedUsernames = [
    ...new Set(
      users
        .filter((user) => user.username === query || user.player_name === query)
        .map((user) => user.username)
    ),
  ]
  if (matchedUsernames.length === 0) return 'none'
  if (matchedUsernames.length > 1) return 'multiple'

  return matchedUsernames[0] ?? 'none'
}
