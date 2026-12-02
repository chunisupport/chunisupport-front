import { useNavigate, useSearchParams } from '@solidjs/router'
import { useQueryClient } from '@tanstack/solid-query'
import { createSignal, onCleanup, onMount, Show } from 'solid-js'

import { postPlayerDataCommit } from '../../api/register-data'
import { Loading } from '../../components'
import { LATEST_SCORE_UPDATE_PATH } from '../../constants/routes'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { invalidateFriendRankings } from '../../queries/friendRankings'
import { invalidateCoursesUpdatedAtCache } from '../../queries/masterData'
import { removeUserRecordQuery } from '../../queries/users'
import { clearCachedUserApiResponses } from '../../repositories/userApiCacheRepository'
import { authSession } from '../../stores/authSession'
import { useSongsData } from '../../stores/songsData'
import { commitRegisterScore } from '../../usecases/registerScoreCommit'
import { toUserFriendlyErrorMessage } from '../../utils/errorMessage'
import { REGISTER_SCORE_COPY } from './constants'
import { isValidUploadToken, normalizeUploadTokenParam } from './registerScoreToken'

/**
 * エラー表示に利用するメッセージへ変換する。
 *
 * @param error - API呼び出しで発生したエラー。
 * @returns 画面表示用のエラーメッセージ。
 */
const resolveRegisterScoreErrorMessage = (error: unknown): string => {
  return toUserFriendlyErrorMessage(error, REGISTER_SCORE_COPY.fallbackError)
}

/**
 * `/register-score` でアップロードトークンを確定保存し、結果は最新更新画面で表示する。
 * 確定済みトークンはAPIで削除されるため、履歴を置き換えて遷移し、再読み込みや戻る操作での再送を防ぐ。
 *
 * @returns スコア登録画面。
 */
const RegisterScorePage = () => {
  const [searchParams] = useSearchParams<{ token: string | string[] }>()
  const songsData = useSongsData()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  /** 確定失敗時の表示文言。確定中は null */
  const [errorMessage, setErrorMessage] = createSignal<string | null>(null)
  /** 確定完了前に別画面へ移った場合、移動先を最新更新画面で上書きしないための目印 */
  let disposed = false
  onCleanup(() => {
    disposed = true
  })
  /**
   * ログイン中ユーザーのフレンドランキングキャッシュを無効化する。
   *
   * @returns 表示中ランキングの再取得完了時に解決されるPromise。
   */
  const invalidateCurrentUserFriendRankings = (): Promise<void> => {
    const username = authSession.user?.username
    return username ? invalidateFriendRankings(queryClient, username) : Promise.resolve()
  }

  /**
   * スコア確定後に本人の共有楽曲レコードを同期的に破棄し、ユーザーAPIの保存データを削除する。
   * 最新更新画面への遷移前に破棄するため、直後に開いたプロフィールでも旧レコードを使わない。
   *
   * @param username - スコア登録を開始したユーザー名。
   * @returns 保存データ削除の完了を表すPromise。
   */
  const clearScoreCaches = (username: string | undefined): Promise<void> => {
    if (username) removeUserRecordQuery(queryClient, username)
    return clearCachedUserApiResponses()
  }

  useDocumentTitle(REGISTER_SCORE_COPY.title)

  onMount(async () => {
    const uploadToken = normalizeUploadTokenParam(searchParams.token)
    if (!uploadToken || !isValidUploadToken(uploadToken)) {
      setErrorMessage(REGISTER_SCORE_COPY.invalidToken)
      return
    }

    try {
      const username = authSession.user?.username
      await commitRegisterScore(
        { uploadToken },
        {
          commitPlayerData: postPlayerDataCommit,
          clearUserApiCache: () => clearScoreCaches(username),
          invalidateFriendRankings: invalidateCurrentUserFriendRankings,
          ensureSongsLoaded: songsData.ensureSongsLoaded,
          ensureWorldsendSongsLoaded: songsData.ensureWorldsendSongsLoaded,
        }
      )
      invalidateCoursesUpdatedAtCache()
      if (!disposed) navigate(LATEST_SCORE_UPDATE_PATH, { replace: true })
    } catch (error) {
      setErrorMessage(resolveRegisterScoreErrorMessage(error))
    }
  })

  return (
    <main class="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4">
      <h1 class="text-2xl font-semibold">{REGISTER_SCORE_COPY.title}</h1>

      <Show
        when={errorMessage()}
        fallback={
          <section class="rounded-lg border border-border bg-surface p-6">
            <Loading />
            <p class="mt-4 text-center text-sm text-text-muted" aria-live="polite">
              {REGISTER_SCORE_COPY.processing}
            </p>
          </section>
        }
      >
        {(message) => (
          <p class="rounded-md border border-danger-border bg-danger-bg px-3 py-2 text-sm text-danger">
            {message()}
          </p>
        )}
      </Show>
    </main>
  )
}

export default RegisterScorePage
