import { createQuery } from '@tanstack/solid-query'
import { type Accessor, createEffect, createMemo, createSignal, onMount } from 'solid-js'
import { chartScoresListQueryOptions } from '../queries/chartScores'
import { versionsQueryOptions } from '../queries/masterData'
import { nameFoldersQueryOptions } from '../queries/nameFolders'
import { ratingBandsQueryOptions } from '../queries/ratingBands'
import { userRatingQueryOptions } from '../queries/users'
import { authSession } from '../stores/authSession'
import { useSongsData } from '../stores/songsData'
import { buildChartStatsAttributesBySongId } from '../utils/chartStats'
import {
  ONLINE_WEAK_CHART_OP_TARGET_FILTER,
  type OnlineWeakChartDifficulty,
  resolveOnlineWeakChartScoreDifficulties,
} from '../utils/onlineWeakChartInspector'
import { ALL_RATING_BAND_LABEL, resolveInitialBestSlotRatingBand } from '../utils/ratingBand'
import { buildTheoreticalOverPowerTargetDifficultyBySongId } from '../utils/theoreticalOverPowerTarget'
import { sortVersionsNewestFirst } from '../utils/versionConverter'
import { createUserRecordQuery } from './createUserRecordQuery'

/** レート帯の選択肢 */
export type WeakChartRatingBandOption = { label: string; value: string }

/**
 * 苦手譜面インスペクター（Online・新バージョン）が共通で使うデータを取得し、選択肢や属性Mapを作る。
 * 比較するレート帯は、未選択なら本人のベスト枠平均から初期値を決める。
 *
 * @param options - 選択中の難易度と、楽曲属性での絞り込みがあるか。
 * @returns 取得済みデータ、選択肢、比較レート帯、読み込み状態とエラー。
 */
export const createWeakChartInspectorData = (options: {
  difficulties: Accessor<readonly OnlineWeakChartDifficulty[]>
  hasAttributeFilter: Accessor<boolean>
}) => {
  const bands = createQuery(() => ratingBandsQueryOptions())
  const versions = createQuery(() => versionsQueryOptions())
  const nameFolders = createQuery(() => nameFoldersQueryOptions())
  const { songsResponse, ensureSongsLoaded, isSongsLoading } = useSongsData()
  const username = () => authSession.user?.username ?? null
  const rating = createQuery(() => userRatingQueryOptions(username()))
  const records = createUserRecordQuery(username)
  // 譜面定数・ジャンルなどの変更で再取得しないよう、難易度だけを比べる。
  const difficulties = createMemo(() => [...options.difficulties()], undefined, {
    equals: (previous, next) => previous.join() === next.join(),
  })
  const snapshots = createQuery(() =>
    chartScoresListQueryOptions(resolveOnlineWeakChartScoreDifficulties(difficulties()))
  )
  const [selectedBand, setSelectedBand] = createSignal<WeakChartRatingBandOption | null>(null)

  onMount(() => ensureSongsLoaded())

  const bandOptions = createMemo(() =>
    ((bands.error ? undefined : bands.data) ?? [])
      .filter((band) => band.label !== ALL_RATING_BAND_LABEL)
      .sort((left, right) => right.sort_order - left.sort_order)
      .map((band) => ({ label: band.label, value: band.label }))
  )
  const genreOptions = createMemo(() =>
    [...new Set((songsResponse()?.songs ?? []).map((song) => song.genre))].sort((left, right) =>
      left.localeCompare(right, 'ja')
    )
  )
  const versionList = () => (versions.error ? undefined : versions.data?.versions)
  const versionNames = createMemo(() =>
    sortVersionsNewestFirst(versionList() ?? []).map((version) => version.name)
  )
  const nameFolderOptions = () => (nameFolders.error ? undefined : nameFolders.data) ?? []
  const attributesBySongId = createMemo(() => {
    const songs = songsResponse()?.songs
    const currentVersions = versionList()
    if (!songs || !currentVersions) return undefined
    return buildChartStatsAttributesBySongId(songs, currentVersions)
  })
  const targetDifficultyBySongId = createMemo(() =>
    buildTheoreticalOverPowerTargetDifficultyBySongId(songsResponse()?.songs ?? [])
  )
  const needsSongs = () =>
    difficulties().includes(ONLINE_WEAK_CHART_OP_TARGET_FILTER) || options.hasAttributeFilter()

  createEffect(() => {
    // キャッシュ済みの古いレーティングで決めないよう、再取得中も待つ。
    if (selectedBand() || bands.error || !bands.data || rating.isFetching) return
    const band = resolveInitialBestSlotRatingBand(
      bands.data,
      (rating.error ? undefined : rating.data)?.best_average
    )
    if (band) setSelectedBand({ label: band.label, value: band.label })
  })

  const isLoading = () =>
    bands.isLoading ||
    rating.isLoading ||
    records.isLoading ||
    snapshots.isLoading ||
    (needsSongs() && !songsResponse()?.songs && isSongsLoading()) ||
    (options.hasAttributeFilter() && versions.isLoading)
  const loadError = () =>
    bands.error ??
    rating.error ??
    records.error ??
    snapshots.error ??
    (needsSongs() && !songsResponse()?.songs ? songsResponse.error : undefined) ??
    (options.hasAttributeFilter() ? versions.error : undefined)

  return {
    difficulties,
    ownRecords: () => (records.error ? undefined : records.data?.standard) ?? [],
    snapshots: () => (snapshots.error ? undefined : snapshots.data) ?? [],
    selectedBand,
    setSelectedBand,
    bandOptions,
    genreOptions,
    versionNames,
    nameFolderOptions,
    attributesBySongId,
    targetDifficultyBySongId,
    isLoading,
    loadError,
  }
}
