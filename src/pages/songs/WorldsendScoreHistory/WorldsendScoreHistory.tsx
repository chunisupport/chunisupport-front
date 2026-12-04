import { useLocation, useNavigate, useParams } from '@solidjs/router'
import { useQuery } from '@tanstack/solid-query'
import { createMemo, Show } from 'solid-js'
import { LoadError, Loading } from '../../../components'
import { WORLDSEND_SCORE_LABEL } from '../../../constants/chart'
import {
  buildAdminWorldsendChartRankingPath,
  buildWorldsendSongDetailPath,
  isChartDetailFromSongDetailState,
} from '../../../constants/routes'
import { joinDocumentTitleParts } from '../../../constants/site'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { worldsendFriendRankingQueryOptions } from '../../../queries/friendRankings'
import {
  ownWorldsendScoreHistoryQueryOptions,
  worldsendSongDetailQueryOptions,
} from '../../../queries/songDetail'
import { authSession } from '../../../stores/authSession'
import { isNotFoundOrInvalidDisplayIdApiError } from '../../../utils/apiError'
import NotFoundPage from '../../NotFoundPage'
import ChartDetailPage from '../components/chartDetail/ChartDetailPage'
import { CHART_DETAIL_PAGE_TITLE } from '../components/chartDetail/constants'
import WorldsendBadge from '../components/WorldsendBadge'

/**
 * ログインユーザーの WORLD'S END 譜面詳細を表示する。
 *
 * @returns スコア履歴グラフとフレンドランキングを表示する画面。
 */
const WorldsendScoreHistory = () => {
  const params = useParams<{ displayid: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const song = useQuery(() => worldsendSongDetailQueryOptions(params.displayid))
  const history = useQuery(() =>
    ownWorldsendScoreHistoryQueryOptions(authSession.user?.username ?? null, params.displayid)
  )
  const friendRanking = useQuery(() =>
    worldsendFriendRankingQueryOptions(authSession.user?.username ?? null, params.displayid)
  )
  /** @returns 取得済みの楽曲詳細。未取得の場合は undefined。 */
  const currentSong = () => song.data
  /** スコア履歴の取得失敗時は空の履歴へフォールバックし、画面側のエラー表示を使う。 */
  const currentHistory = () => (history.isError ? undefined : history.data)
  useDocumentTitle(() =>
    joinDocumentTitleParts(currentSong()?.title ?? WORLDSEND_SCORE_LABEL, CHART_DETAIL_PAGE_TITLE)
  )
  /** 存在しない・形式不正の表示IDは存在しない曲とみなして404表示にする */
  const isSongNotFound = createMemo(() => isNotFoundOrInvalidDisplayIdApiError(song.error))

  /**
   * 楽曲詳細から入った履歴では詳細URLを積まず、元の詳細履歴へ戻す。
   *
   * @returns なし。
   */
  const handleSongDetailReturn = (): void => {
    if (isChartDetailFromSongDetailState(location.state)) {
      navigate(-1)
      return
    }

    navigate(buildWorldsendSongDetailPath(params.displayid))
  }

  return (
    <Show
      when={!song.isError}
      fallback={
        <Show when={isSongNotFound()} fallback={<LoadError error={song.error} />}>
          <NotFoundPage />
        </Show>
      }
    >
      <Show when={!song.isPending} fallback={<Loading />}>
        <ChartDetailPage
          title={currentSong()?.title ?? '-'}
          artist={currentSong()?.artist || '-'}
          badge={<WorldsendBadge />}
          onBack={handleSongDetailReturn}
          historyEntries={currentHistory()?.entries ?? []}
          isHistoryLoading={history.isLoading}
          historyError={history.error}
          friendRankingEntries={friendRanking.data?.ranking ?? []}
          isFriendRankingLoading={friendRanking.isLoading}
          friendRankingError={friendRanking.error}
          adminRankingHref={buildAdminWorldsendChartRankingPath(params.displayid)}
        />
      </Show>
    </Show>
  )
}

export default WorldsendScoreHistory
