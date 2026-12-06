import { useParams, useSearchParams } from '@solidjs/router'
import { createQuery, useQueryClient } from '@tanstack/solid-query'
import type { Component } from 'solid-js'
import { createEffect, createMemo, createSignal, ErrorBoundary, Show } from 'solid-js'
import { unwrap } from 'solid-js/store'

import { fetchUserProfileSummary } from '../../../api/users'
import { LoadError, Loading, PlayerDataEmptyState } from '../../../components'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import {
  userProfileCourseRecordsQueryOptions,
  userProfileRecordQueryOptions,
  userProfileSummaryQueryOptions,
  userQueryKeys,
  userRatingQueryOptions,
} from '../../../queries/users'
import type {
  PlayerDTO,
  UserCourseRecordsDTO,
  UserRatingDTO,
  UserRecordDTO,
} from '../../../types/api'
import { isNotFoundApiError } from '../../../utils/apiError'
import { resolveOverPowerSubPage, resolveProfilePageQuery } from '../../../utils/userProfileRoute'
import NotFoundPage from '../../NotFoundPage'
import { UserProfileView } from './UserProfileView'

export type UserPageRatingProfile = {
  username: string
  player: PlayerDTO
  rating: UserRatingDTO
}

export type UserPageRecordProfile = {
  username: string
  player: PlayerDTO
  record: UserRecordDTO
}

/** ユーザー名とコースレコード取得結果を関連付けた表示用データ */
export type UserPageCourseRecordProfile = {
  /** 取得対象のユーザー名 */
  username: string
  /** コースレコード一覧レスポンス */
  records: UserCourseRecordsDTO
}

/**
 * プロフィールページのドキュメントタイトルを組み立てる。
 *
 * @param playerName - ゲーム内プレイヤー名。未取得の場合は undefined。
 * @param username - 公開ユーザー名。
 * @returns `playerName (@username)`。プレイヤー名がない場合はユーザー名のみ。
 */
const buildUserPageDocumentTitle = (playerName: string | undefined, username: string): string =>
  playerName ? `${playerName} (@${username})` : username

const UserPage: Component = () => {
  const params = useParams<{ username: string; page?: string; subPage?: string }>()
  const [searchParams] = useSearchParams()
  const [courseRecordProfileUsername, setCourseRecordProfileUsername] = createSignal<string>()

  /** COURSEタブを一度開いたユーザー名を記録し、そのユーザーのページ内でリソースを保持する */
  createEffect(() => {
    if (resolveProfilePageQuery(params.page, searchParams.page) === 'record_course') {
      setCourseRecordProfileUsername(params.username)
    }
  })

  const queryClient = useQueryClient()
  const profileQuery = createQuery(() => userProfileSummaryQueryOptions(params.username))
  // 共有のoptionsは変えず、この画面では一度だけ取得していた従来の挙動に合わせる。
  const ratingQuery = createQuery(() => ({
    ...userRatingQueryOptions(params.username),
    refetchOnWindowFocus: false,
  }))
  const recordQuery = createQuery(() => userProfileRecordQueryOptions(params.username))
  const courseRecordQuery = createQuery(() =>
    userProfileCourseRecordsQueryOptions(
      courseRecordProfileUsername() === params.username ? params.username : null
    )
  )

  /**
   * 未解禁曲設定の保存後にプロフィールを再取得し、カードのOP・OP%を更新する。
   * 再取得に失敗してもページ全体をエラー表示にしないよう、成功した結果だけを反映する。
   *
   * @param username - 設定を保存したユーザー名。
   * @returns プロフィール更新の完了を表すPromise。
   */
  const handleLockedSongsSaved = async (username: string): Promise<void> => {
    const profile = await fetchUserProfileSummary(username)
    // 保存中に別のユーザーへ移動した場合は、破棄済みのqueryを作り直さない。
    if (params.username === username) {
      queryClient.setQueryData(userQueryKeys.profileSummary(username), profile)
    }
  }

  /** @returns プロフィールまたはレーティングが存在しない場合は true。 */
  const isNotFound = () =>
    isNotFoundApiError(profileQuery.error) || isNotFoundApiError(ratingQuery.error)
  /**
   * 再取得に失敗しても表示済みのデータは表示し続けるため、取得状態ではなくデータの有無で判定する。
   *
   * @returns プロフィールとレーティングの両方を取得済みの場合は true。
   */
  const isLoaded = () => profileQuery.data !== undefined && ratingQuery.data !== undefined

  const linkedRatingProfile = createMemo<UserPageRatingProfile | undefined>(() => {
    const profile = profileQuery.data
    const rating = ratingQuery.data
    if (!isLoaded() || !profile?.player || !rating) return undefined

    return {
      username: profile.username,
      player: profile.player,
      rating,
    }
  })

  const linkedRecordProfile = createMemo<UserPageRecordProfile | undefined>(() => {
    const profile = profileQuery.data
    // queryのデータはstoreのプロキシになるため、大量のレコードは追跡しない素のオブジェクトで読む。
    const record = unwrap(recordQuery.data)
    if (!isLoaded() || !profile?.player || !record) return undefined

    return {
      username: profile.username,
      player: profile.player,
      record,
    }
  })

  /** コースタブで表示するユーザー名付きのコースレコード。未取得の場合は undefined。 */
  const courseRecordProfile = createMemo<UserPageCourseRecordProfile | undefined>(() => {
    const records = unwrap(courseRecordQuery.data)
    return records ? { username: params.username, records } : undefined
  })

  const hasPlayerData = createMemo((): boolean => isLoaded() && Boolean(profileQuery.data?.player))
  /**
   * 初期表示の失敗、またはレコード・OVER POWERタブ表示中のレコード取得失敗を返す。
   *
   * @returns 画面全体へ出すエラー。レーティングタブではレコード取得失敗を無視する。
   */
  const pageLoadError = createMemo(() => {
    if (isNotFound()) return undefined
    // 表示済みのデータがある場合は、再取得の失敗で画面全体をエラー表示にしない。
    if (profileQuery.isLoadingError) return profileQuery.error
    if (ratingQuery.isLoadingError) return ratingQuery.error
    const selectedPage = resolveProfilePageQuery(params.page, searchParams.page)
    if (
      selectedPage === 'record_normal' ||
      selectedPage === 'record_we' ||
      selectedPage === 'overpower'
    ) {
      return recordQuery.error ?? undefined
    }
    return undefined
  })
  const documentTitle = createMemo(() =>
    buildUserPageDocumentTitle(profileQuery.data?.player?.name, params.username)
  )

  useDocumentTitle(documentTitle)

  return (
    <ErrorBoundary
      fallback={(err: Error) => (
        <Show when={isNotFoundApiError(err)} fallback={<LoadError error={err} />}>
          <NotFoundPage />
        </Show>
      )}
    >
      <Show when={!isNotFound()} fallback={<NotFoundPage />}>
        <Show
          when={!pageLoadError()}
          fallback={
            <Show
              when={isNotFoundApiError(pageLoadError())}
              fallback={<LoadError error={pageLoadError()} />}
            >
              <NotFoundPage />
            </Show>
          }
        >
          <Show when={isLoaded()} fallback={<Loading />}>
            <Show when={hasPlayerData()} fallback={<PlayerDataEmptyState />}>
              <Show when={linkedRatingProfile()} fallback={<Loading />}>
                {(linkedProfile) => (
                  <UserProfileView
                    profile={linkedProfile()}
                    recordProfile={linkedRecordProfile}
                    courseRecordProfile={courseRecordProfile}
                    courseRecordError={() => courseRecordQuery.error}
                    selectedPage={resolveProfilePageQuery(params.page, searchParams.page)}
                    selectedOverPowerSubPage={resolveOverPowerSubPage(params.subPage)}
                    username={params.username}
                    onLockedSongsSaved={handleLockedSongsSaved}
                  />
                )}
              </Show>
            </Show>
          </Show>
        </Show>
      </Show>
    </ErrorBoundary>
  )
}

export default UserPage
