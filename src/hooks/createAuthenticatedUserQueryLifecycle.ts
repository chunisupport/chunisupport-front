import { useQueryClient } from '@tanstack/solid-query'
import { createEffect } from 'solid-js'
import { courseQueryKeys } from '../queries/courses'
import { clearFriendQueriesForUser } from '../queries/friends'
import { removeOwnGoalsQuery } from '../queries/goals'
import { goalsListQueryKeys } from '../queries/goalsList'
import { playerDataStatusQueryKeys } from '../queries/playerDataStatus'
import { playerStatsQueryKeys } from '../queries/playerStats'
import { removeFavoriteSongsQueriesForViewer, removeUserRecordQuery } from '../queries/users'
import { authSession } from '../stores/authSession'

/**
 * ログアウトやユーザー名の変更時に、旧ユーザーのフレンド・コース・レコード・お気に入り・目標・統計のキャッシュを破棄する Primitive。
 * キーにユーザー名を含まない本人用queryも、取得中の結果を別アカウントの画面で共有しないよう破棄する。
 * プレイヤーデータ登録状態は表示中の画面が購読したまま認証状態が変わるため、破棄ではなく初期化して判定し直す。
 *
 * @returns なし。
 */
export const createAuthenticatedUserQueryLifecycle = (): void => {
  const queryClient = useQueryClient()
  let previousUsername: string | null = null

  createEffect(() => {
    const currentUsername = authSession.user?.username ?? null
    const usernameToClear = previousUsername
    previousUsername = currentUsername

    if (usernameToClear && usernameToClear !== currentUsername) {
      queryClient.removeQueries({ queryKey: courseQueryKeys.user(usernameToClear) })
      removeUserRecordQuery(queryClient, usernameToClear)
      removeFavoriteSongsQueriesForViewer(queryClient, usernameToClear)
      removeOwnGoalsQuery(queryClient, usernameToClear)
      queryClient.removeQueries({ queryKey: goalsListQueryKeys.own() })
      queryClient.removeQueries({ queryKey: playerStatsQueryKeys.all })
      void clearFriendQueriesForUser(queryClient, usernameToClear)
      // removeQueriesでは購読中の画面に旧ユーザーの結果が残るため、初期化と再取得を行う。
      void queryClient.resetQueries({ queryKey: playerDataStatusQueryKeys.own() })
    }
  })
}
