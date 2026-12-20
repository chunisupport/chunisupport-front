import { useParams, useSearchParams } from '@solidjs/router'
import { createQuery } from '@tanstack/solid-query'
import { createEffect, createMemo, createSignal, on, Show, untrack } from 'solid-js'
import { LoadError } from '../../../components'
import { showErrorToast } from '../../../components/common/AppToast'
import { normalizePlayerDataDifficulty } from '../../../constants/difficulty'
import { joinDocumentTitleParts } from '../../../constants/site'
import { SONG_DATA_REFRESH_ERROR_MESSAGE } from '../../../constants/songMaster'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import {
  ownStandardSongRecordQueryOptions,
  songStatsQueryOptions,
  standardSongDetailQueryOptions,
} from '../../../queries/songDetail'
import { userRatingQueryOptions } from '../../../queries/users'
import { authSession } from '../../../stores/authSession'
import { useSongsData } from '../../../stores/songsData'
import type { PlayerRecordDTO, SongDTO } from '../../../types/api'
import { isNotFoundOrInvalidDisplayIdApiError } from '../../../utils/apiError'
import { normalizeDifficultyQueryValue } from '../../../utils/difficultyUtils'
import { toUserFriendlyErrorMessage } from '../../../utils/errorMessage'
import NotFoundPage from '../../NotFoundPage'
import SongDetailLayout from '../components/SongDetailLayout'
import { useSongDetailBase } from '../components/useSongDetailBase'
import OwnScoreCard, { type OwnScoreItem } from './components/OwnScoreCard'
import SongInfoCard from './components/SongInfoCard'
import SongStatsTabs from './components/SongStatsTabs'
import { OWN_SCORE_DIFFICULTIES, supportsScoreHistory } from './scoreHistory.constants'

/**
 * 楽曲に存在する全譜面の自己スコア表示項目を構築する。
 *
 * @param song - 表示対象の楽曲。
 * @param records - ログインユーザーの通常譜面レコード。
 * @returns 難易度ごとの自己スコアとランプの表示項目。
 */
const buildOwnScoreItems = (song: SongDTO, records: readonly PlayerRecordDTO[]): OwnScoreItem[] =>
  OWN_SCORE_DIFFICULTIES.filter((difficulty) => Boolean(song.charts[difficulty])).map(
    (difficulty) => {
      const record = records.find(
        (candidate) =>
          candidate.id === song.id && candidate.difficulty === difficulty && candidate.is_played
      )

      return {
        difficulty,
        score: record?.score,
        comboLamp: record?.combo_lamp,
        clearLamp: record?.clear_lamp,
        fullChain: record?.full_chain,
        supportsHistory: supportsScoreHistory(difficulty),
      }
    }
  )

const SongDetail = () => {
  const params = useParams<{ displayid: string }>()
  const [searchParams] = useSearchParams()

  const songsData = useSongsData()
  const songQuery = createQuery(() => standardSongDetailQueryOptions(params.displayid))
  /** @returns 取得済みの楽曲詳細。未取得の場合は undefined。 */
  const song = () => songQuery.data
  /** 存在しない・形式不正の表示IDは存在しない曲とみなして404表示にする */
  const isSongNotFound = createMemo(() => isNotFoundOrInvalidDisplayIdApiError(songQuery.error))
  const songLoadError = createMemo(() => (isSongNotFound() ? undefined : songQuery.error))
  const [selectedDifficulty, setSelectedDifficulty] = createSignal<string>('')
  const requestedDifficulty = createMemo(() => normalizeDifficultyQueryValue(searchParams.diff))
  const { masterData, songVersionName, handleBack } = useSongDetailBase(() => song())

  const availableDifficulties = createMemo(() => {
    const currentSong = song()
    if (!currentSong) return []

    const names = masterData()?.difficulties.map((difficulty) => difficulty.name)
    return (names ?? OWN_SCORE_DIFFICULTIES).flatMap((name) => {
      const difficulty = normalizePlayerDataDifficulty(name)
      if (!difficulty || !currentSong.charts[difficulty]) return []
      return [{ label: difficulty, value: difficulty }]
    })
  })

  createEffect(
    on([availableDifficulties, requestedDifficulty], ([options, requested]) => {
      if (options.length === 0) return

      const currentSelection = untrack(() => selectedDifficulty())
      if (!currentSelection || !options.some((option) => option.value === currentSelection)) {
        const defaultDifficulty =
          options.find((option) => option.value === 'MASTER')?.value ?? options[0].value
        const initialDifficulty =
          requested && options.some((option) => option.value === requested)
            ? requested
            : defaultDifficulty
        setSelectedDifficulty(initialDifficulty)
      }
    })
  )

  /** @returns ログイン中のユーザー名。未ログインの場合は null。 */
  const ownUsername = () =>
    authSession.status === 'authenticated' ? (authSession.user?.username ?? null) : null
  const stats = createQuery(() =>
    songStatsQueryOptions(params.displayid || null, selectedDifficulty() || null)
  )
  const ownRating = createQuery(() => userRatingQueryOptions(ownUsername()))
  const ownRecords = createQuery(() =>
    ownStandardSongRecordQueryOptions(ownUsername(), params.displayid)
  )
  const ownBestAverage = createMemo(() => ownRating.data?.best_average)
  /** 統計再取得中も直前の表示データを残し、画面高さの急変を防ぐ */
  const displayedStats = createMemo(() => (stats.isError ? undefined : stats.data))
  const ownScoreItems = createMemo(() => {
    const currentSong = song()
    if (!currentSong) return []
    return buildOwnScoreItems(currentSong, ownRecords.isError ? [] : (ownRecords.data ?? []))
  })
  /** 選択中の難易度に対応するログインユーザーのプレイ済みスコアを取得する */
  const selectedOwnScore = createMemo(() => {
    if (authSession.status !== 'authenticated') return undefined

    const difficulty = normalizePlayerDataDifficulty(selectedDifficulty())
    if (!difficulty) return undefined
    return ownScoreItems().find((item) => item.difficulty === difficulty)?.score
  })

  /**
   * 楽曲マスタ更新後に詳細と一覧キャッシュを再取得する。
   *
   * @returns 再取得完了後に解決される Promise。
   */
  const handleSongUpdated = async (): Promise<void> => {
    try {
      await Promise.all([songQuery.refetch(), songsData.refreshSongs()])
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, SONG_DATA_REFRESH_ERROR_MESSAGE))
    }
  }

  useDocumentTitle(() => joinDocumentTitleParts(song()?.title ?? '楽曲', '楽曲詳細'))

  return (
    <Show when={!isSongNotFound()} fallback={<NotFoundPage />}>
      <Show when={!songLoadError()} fallback={<LoadError error={songLoadError()} />}>
        <SongDetailLayout
          song={song()}
          isSongLoading={songQuery.isPending}
          favoriteSongId={song()?.id}
          hasUltima={Boolean(song()?.charts.ULTIMA)}
          title={song()?.title ?? '-'}
          artist={song()?.artist || '-'}
          wikiPageTitle={song()?.wiki_page_title}
          onBack={handleBack}
          renderInfoCard={(currentSong) => (
            <SongInfoCard
              song={currentSong}
              availableDifficulties={availableDifficulties()}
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
              <Show
                when={
                  authSession.status === 'authenticated' &&
                  !ownRecords.error &&
                  ownScoreItems().length > 0
                }
              >
                <OwnScoreCard
                  displayId={currentSong.id}
                  items={ownScoreItems()}
                  loading={ownRecords.isLoading}
                />
              </Show>
              <SongStatsTabs
                difficulties={availableDifficulties()}
                selectedDifficulty={selectedDifficulty()}
                onDifficultyChange={setSelectedDifficulty}
                stats={displayedStats()}
                statsError={stats.error}
                isStatsLoading={stats.isLoading || stats.isPlaceholderData}
                bestAverage={ownBestAverage()}
                ratingBands={masterData()?.rating_bands}
                ownScore={selectedOwnScore()}
              />
            </>
          )}
        />
      </Show>
    </Show>
  )
}

export default SongDetail
