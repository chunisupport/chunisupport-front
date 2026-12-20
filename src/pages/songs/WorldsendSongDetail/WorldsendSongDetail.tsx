import { useParams } from '@solidjs/router'
import { createQuery } from '@tanstack/solid-query'
import { createMemo, Show } from 'solid-js'
import { LoadError } from '../../../components'
import { showErrorToast } from '../../../components/common/AppToast'
import { joinDocumentTitleParts } from '../../../constants/site'
import { SONG_DATA_REFRESH_ERROR_MESSAGE } from '../../../constants/songMaster'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import {
  ownWorldsendSongRecordQueryOptions,
  songStatsQueryOptions,
  worldsendSongDetailQueryOptions,
} from '../../../queries/songDetail'
import { userRatingQueryOptions } from '../../../queries/users'
import { authSession } from '../../../stores/authSession'
import { useSongsData } from '../../../stores/songsData'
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

/**
 * WORLD'S END楽曲詳細を表示する。
 * 不正な表示IDはAPIを呼ばず、Not Found を表示する。
 *
 * @returns WORLD'S END楽曲詳細、または Not Found。
 */
const WorldsendSongDetail = () => {
  const params = useParams<{ displayid: string }>()

  const displayIdSource = () => getWorldsendDisplayIdSource(params.displayid)
  /** APIに渡す表示ID。不正な表示IDの場合は null。 */
  const displayId = () => displayIdSource() || null

  const songsData = useSongsData()
  const songQuery = createQuery(() => worldsendSongDetailQueryOptions(displayId()))
  /** @returns 取得済みの楽曲詳細。未取得の場合は undefined。 */
  const song = () => songQuery.data
  /** 存在しない・形式不正の表示IDは存在しない曲とみなして404表示にする */
  const isSongNotFound = createMemo(() => isNotFoundOrInvalidDisplayIdApiError(songQuery.error))
  const songLoadError = createMemo(() => (isSongNotFound() ? undefined : songQuery.error))
  const { masterData, songVersionName, handleBack } = useSongDetailBase(() => song())
  /** @returns ログイン中のユーザー名。未ログインの場合は null。 */
  const ownUsername = () =>
    authSession.status === 'authenticated' ? (authSession.user?.username ?? null) : null
  const stats = createQuery(() =>
    songStatsQueryOptions(displayId(), displayId() ? worldsendDifficulty[0].value : null)
  )
  const ownRating = createQuery(() => userRatingQueryOptions(ownUsername()))
  const ownRecords = createQuery(() =>
    ownWorldsendSongRecordQueryOptions(ownUsername(), displayId())
  )
  const ownBestAverage = createMemo(() => ownRating.data?.best_average)
  /** 表示中の楽曲に対応するログインユーザーの WORLD'S END レコードを取得する */
  const ownRecord = createMemo(() => (ownRecords.isError ? undefined : ownRecords.data))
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
      await Promise.all([songQuery.refetch(), songsData.refreshWorldsendSongs()])
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, SONG_DATA_REFRESH_ERROR_MESSAGE))
    }
  }

  useDocumentTitle(() =>
    joinDocumentTitleParts(song()?.title ?? "WORLD'S END楽曲", "WORLD'S END楽曲詳細")
  )

  return (
    <Show
      when={!isWorldsendSongDetailNotFound(displayIdSource(), isSongNotFound())}
      fallback={<NotFoundPage />}
    >
      <Show when={!songLoadError()} fallback={<LoadError error={songLoadError()} />}>
        <SongDetailLayout
          song={song()}
          isSongLoading={songQuery.isPending}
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
                  loading={ownRecords.isLoading}
                />
              </Show>
              <SongStatsTabs
                difficulties={worldsendDifficulty}
                readonlyDifficulty={worldsendDifficulty[0].value}
                stats={stats.isError ? undefined : stats.data}
                statsError={stats.error}
                isStatsLoading={stats.isLoading || stats.isPlaceholderData}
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
