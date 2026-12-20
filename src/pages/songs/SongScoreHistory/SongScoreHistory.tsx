import { useLocation, useNavigate, useParams, useSearchParams } from '@solidjs/router'
import { useQuery } from '@tanstack/solid-query'
import { createMemo, Show } from 'solid-js'
import { LoadError, Loading } from '../../../components'
import { DifficultyBadge } from '../../../components/common/DifficultyBadge'
import {
  buildAdminChartRankingPath,
  buildSongDetailPath,
  isChartDetailFromSongDetailState,
} from '../../../constants/routes'
import { joinDocumentTitleParts } from '../../../constants/site'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { songFriendRankingQueryOptions } from '../../../queries/friendRankings'
import {
  ownSongScoreHistoryQueryOptions,
  standardSongDetailQueryOptions,
} from '../../../queries/songDetail'
import { authSession } from '../../../stores/authSession'
import { isNotFoundOrInvalidDisplayIdApiError } from '../../../utils/apiError'
import { parseScoreHistoryDifficulty } from '../../../utils/scoreHistory'
import NotFoundPage from '../../NotFoundPage'
import ChartDetailPage from '../components/chartDetail/ChartDetailPage'
import { CHART_DETAIL_PAGE_TITLE } from '../components/chartDetail/constants'

/**
 * ログインユーザーの譜面詳細を表示する。
 *
 * @returns 対象譜面のスコア履歴とフレンドランキングを表示する画面。
 */
const SongScoreHistory = () => {
  const params = useParams<{ displayid: string }>()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const difficulty = createMemo(() => parseScoreHistoryDifficulty(searchParams.diff))
  const songDetailPath = createMemo(() =>
    buildSongDetailPath(params.displayid, difficulty() ?? undefined)
  )
  const song = useQuery(() => standardSongDetailQueryOptions(params.displayid))
  const history = useQuery(() =>
    ownSongScoreHistoryQueryOptions(
      authSession.user?.username ?? null,
      params.displayid,
      difficulty()
    )
  )
  const friendRanking = useQuery(() =>
    songFriendRankingQueryOptions(
      authSession.user?.username ?? null,
      params.displayid,
      difficulty()
    )
  )

  /** @returns 取得済みの楽曲詳細。未取得の場合は undefined。 */
  const currentSong = () => song.data
  /** スコア履歴の取得失敗時は空の履歴へフォールバックし、画面側のエラー表示を使う。 */
  const currentHistory = () => (history.isError ? undefined : history.data)
  const isValidChart = createMemo(() => {
    const songData = currentSong()
    const selectedDifficulty = difficulty()
    return Boolean(songData && selectedDifficulty && songData.charts[selectedDifficulty])
  })
  /** 存在しない・形式不正の表示IDは存在しない曲とみなして404表示にする */
  const isSongNotFound = createMemo(() => isNotFoundOrInvalidDisplayIdApiError(song.error))

  useDocumentTitle(() =>
    joinDocumentTitleParts(currentSong()?.title ?? '楽曲', CHART_DETAIL_PAGE_TITLE)
  )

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

    navigate(songDetailPath())
  }

  return (
    <Show when={difficulty()} fallback={<NotFoundPage />}>
      <Show
        when={!song.isError}
        fallback={
          <Show when={isSongNotFound()} fallback={<LoadError error={song.error} />}>
            <NotFoundPage />
          </Show>
        }
      >
        <Show when={!song.isPending} fallback={<Loading />}>
          <Show when={isValidChart()} fallback={<NotFoundPage />}>
            <ChartDetailPage
              title={currentSong()?.title ?? '-'}
              artist={currentSong()?.artist || '-'}
              badge={<DifficultyBadge difficulty={difficulty() ?? 'MASTER'} />}
              onBack={handleSongDetailReturn}
              historyEntries={currentHistory()?.entries ?? []}
              isHistoryLoading={history.isLoading}
              historyError={history.error}
              friendRankingEntries={friendRanking.data?.ranking ?? []}
              isFriendRankingLoading={friendRanking.isLoading}
              friendRankingError={friendRanking.error}
              adminRankingHref={buildAdminChartRankingPath(
                params.displayid,
                difficulty() ?? 'MASTER'
              )}
            />
          </Show>
        </Show>
      </Show>
    </Show>
  )
}

export default SongScoreHistory
