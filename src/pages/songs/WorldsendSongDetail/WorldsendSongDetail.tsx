import { useParams } from '@solidjs/router'
import { createMemo, createResource, Show } from 'solid-js'
import { fetchSongStats, fetchWorldsendSongByDisplayId } from '../../../api/songs'
import { LoadError } from '../../../components'
import { showErrorToast } from '../../../components/common/AppToast'
import { joinDocumentTitleParts } from '../../../constants/site'
import { SONG_DATA_REFRESH_ERROR_MESSAGE } from '../../../constants/songMaster'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { authSession } from '../../../stores/authSession'
import { useSongsData } from '../../../stores/songsData'
import type { WorldsendSongDTO } from '../../../types/api'
import { fetchUserRatingWithCache } from '../../../usecases/cache/fetchUserRatingWithCache'
import { fetchUserWorldsendSongRecordWithCache } from '../../../usecases/cache/fetchUserSongRecordWithCache'
import { isNotFoundOrInvalidDisplayIdApiError } from '../../../utils/apiError'
import { toUserFriendlyErrorMessage } from '../../../utils/errorMessage'
import NotFoundPage from '../../NotFoundPage'
import SongDetailLayout from '../components/SongDetailLayout'
import { useSongDetailBase } from '../components/useSongDetailBase'
import OwnScoreCard, { type OwnScoreItem } from '../SongDetail/components/OwnScoreCard'
import SongStatsTabs from '../SongDetail/components/SongStatsTabs'
import { buildWorldsendOwnScoreItem, getWorldsendTitleMeta } from '../worldsendDetailModel'
import WorldsendSongInfoCard from './components/WorldsendSongInfoCard'
import { getWorldsendDisplayIdSource, isWorldsendSongDetailNotFound } from './worldsendRouteParams'

const worldsendDifficulty = [{ label: "WORLD'S END", value: 'worldsend' }]

type WorldsendSongDetailLoadState =
  | {
      type: 'loaded'
      song: WorldsendSongDTO
    }
  | {
      type: 'notFound'
    }
  | {
      type: 'error'
      error: unknown
    }

/**
 * WORLD'S END楽曲詳細の初期表示に必要な楽曲情報を取得する。
 *
 * @param displayId - 表示対象の楽曲表示ID。
 * @returns WORLD'S END楽曲詳細の初期表示状態。
 */
const fetchWorldsendSongDetailLoadState = async (
  displayId: string
): Promise<WorldsendSongDetailLoadState> => {
  try {
    return { type: 'loaded', song: await fetchWorldsendSongByDisplayId(displayId) }
  } catch (error) {
    if (isNotFoundOrInvalidDisplayIdApiError(error)) {
      return { type: 'notFound' }
    }

    return { type: 'error', error }
  }
}

/**
 * WORLD'S END楽曲詳細を表示する。
 * 不正な表示IDはAPIを呼ばず、Not Found を表示する。
 *
 * @returns WORLD'S END楽曲詳細、または Not Found。
 */
const WorldsendSongDetail = () => {
  const params = useParams<{ displayid: string }>()

  const displayIdSource = () => getWorldsendDisplayIdSource(params.displayid)

  const songsData = useSongsData()
  const [songState, { refetch: refetchSongState }] = createResource(
    displayIdSource,
    fetchWorldsendSongDetailLoadState
  )
  const song = createMemo(() => {
    const state = songState()
    return state?.type === 'loaded' ? state.song : undefined
  })
  const songLoadError = createMemo(() => {
    const state = songState()
    return state?.type === 'error' ? state.error : undefined
  })
  const { masterData, songVersionName, handleBack } = useSongDetailBase(() => song())
  const [stats] = createResource(displayIdSource, (displayId) =>
    fetchSongStats(displayId, worldsendDifficulty[0].value)
  )
  const [ownRating] = createResource(
    () => (authSession.status === 'authenticated' ? authSession.user?.username : null),
    fetchUserRatingWithCache
  )
  const [ownRecords] = createResource(
    () => {
      const username =
        authSession.status === 'authenticated' ? authSession.user?.username : undefined
      const displayId = displayIdSource()
      return username && displayId ? { username, displayId } : null
    },
    ({ username, displayId }) => fetchUserWorldsendSongRecordWithCache(username, displayId)
  )
  const ownBestAverage = createMemo(() => (ownRating.error ? undefined : ownRating())?.best_average)
  /** 表示中の楽曲に対応するログインユーザーの WORLD'S END レコードを取得する */
  const ownRecord = createMemo(() => (ownRecords.error ? undefined : ownRecords()))
  /** WORLD'S END の自己スコアカード表示項目を構築する */
  const ownScoreItems = createMemo<OwnScoreItem[]>(() => [buildWorldsendOwnScoreItem(ownRecord())])
  /** 統計表との比較に使うログインユーザーのプレイ済みスコアを取得する */
  const ownScore = createMemo(() =>
    authSession.status === 'authenticated' && ownRecord()?.is_played
      ? ownRecord()?.score
      : undefined
  )

  const titleMeta = createMemo(() => {
    const currentSong = song()
    if (!currentSong) return { title: '-', artist: '-' }
    return getWorldsendTitleMeta(currentSong)
  })

  /**
   * 楽曲マスタ更新後に詳細と一覧キャッシュを再取得する。
   *
   * @returns 再取得完了後に解決される Promise。
   */
  const handleSongUpdated = async (): Promise<void> => {
    try {
      await Promise.all([refetchSongState(), songsData.refreshWorldsendSongs()])
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, SONG_DATA_REFRESH_ERROR_MESSAGE))
    }
  }

  useDocumentTitle(() =>
    joinDocumentTitleParts(song()?.title ?? "WORLD'S END楽曲", "WORLD'S END楽曲詳細")
  )

  return (
    <Show
      when={!isWorldsendSongDetailNotFound(displayIdSource(), songState()?.type)}
      fallback={<NotFoundPage />}
    >
      <Show when={!songLoadError()} fallback={<LoadError error={songLoadError()} />}>
        <SongDetailLayout
          song={song()}
          isSongLoading={songState.loading}
          title={titleMeta().title}
          artist={titleMeta().artist}
          wikiPageTitle={song()?.wiki_page_title}
          onBack={handleBack}
          renderInfoCard={(currentSong) => (
            <WorldsendSongInfoCard
              song={currentSong}
              versionName={songVersionName()}
              genres={masterData()?.genres ?? []}
              onUpdated={handleSongUpdated}
            />
          )}
          renderStats={(currentSong) => (
            <>
              <Show when={ownRecords.error} keyed>
                {(err) => <LoadError error={err} />}
              </Show>
              <Show when={authSession.status === 'authenticated' && !ownRecords.error}>
                <OwnScoreCard
                  displayId={currentSong.id}
                  items={ownScoreItems()}
                  loading={ownRecords.loading}
                />
              </Show>
              <SongStatsTabs
                difficulties={worldsendDifficulty}
                readonlyDifficulty={worldsendDifficulty[0].value}
                stats={stats.error ? undefined : stats()}
                statsError={stats.error}
                isStatsLoading={stats.loading}
                bestAverage={ownBestAverage()}
                ratingBands={masterData()?.rating_bands}
                ownScore={ownScore()}
              />
            </>
          )}
        />
      </Show>
    </Show>
  )
}

export default WorldsendSongDetail
