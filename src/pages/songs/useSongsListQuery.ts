import { createQuery } from '@tanstack/solid-query'
import { createMemo, createSignal, onMount } from 'solid-js'
import { genresQueryOptions, versionsQueryOptions } from '../../queries/masterData'
import { nameFoldersQueryOptions } from '../../queries/nameFolders'
import {
  type SongsQueryResource,
  sortSongsByReleaseDescAndIdxDesc,
  useSongsData,
} from '../../stores/songsData'
import type { SongDTO } from '../../types/api'
import { buildSearchableItems, filterSearchableItems } from '../../utils/searchHelpers'
import { createSongFilters, filterSongs, type SongFilters } from './songFilters'

/** 楽曲一覧で検索・絞り込みできる楽曲 */
type ListableSong = Pick<SongDTO, 'bpm' | 'release' | 'name_folder_code' | 'title' | 'artist'> & {
  genre: string | null
  official_idx?: string
  reading?: string | null
}

/** 楽曲一覧が参照する楽曲データの取得元 */
type SongsListSource<T extends ListableSong> = {
  songsResponse: SongsQueryResource<{ songs: T[] }>
  ensureLoaded: () => void
  isLoading: () => boolean
}

/**
 * 楽曲一覧の検索・属性フィルタと、ソート前の絞り込み結果を共有する。
 *
 * @param source - 楽曲データの取得元。
 * @returns 読み込み状態、フィルタ状態、絞り込み済み楽曲。
 */
const createSongsListQuery = <T extends ListableSong>(source: SongsListSource<T>) => {
  const genresQuery = createQuery(genresQueryOptions)
  const versionsQuery = createQuery(versionsQueryOptions)
  const nameFoldersQuery = createQuery(nameFoldersQueryOptions)
  const [filters, setFilters] = createSignal<SongFilters>(createSongFilters())
  const [searchQuery, setSearchQuery] = createSignal('')

  onMount(() => {
    source.ensureLoaded()
  })

  const loadError = createMemo(
    () =>
      (source.songsResponse.latest === undefined ? source.songsResponse.error : undefined) ??
      genresQuery.error ??
      versionsQuery.error ??
      undefined
  )

  const defaultSortedSongs = createMemo(() =>
    sortSongsByReleaseDescAndIdxDesc(source.songsResponse()?.songs ?? [])
  )

  const searchableSongs = createMemo(() => buildSearchableItems(defaultSortedSongs()))

  const filteredSongs = createMemo(() => {
    const currentFilters = filters()
    return filterSongs(
      filterSearchableItems(searchableSongs(), searchQuery()),
      nameFoldersQuery.isError ? { ...currentFilters, nameFolders: null } : currentFilters,
      versionsQuery.data?.versions ?? []
    )
  })

  const genreFilterOptions = createMemo(() => [
    ...new Set(
      defaultSortedSongs()
        .map((song) => song.genre)
        .filter((genre) => genre !== null)
    ),
  ])

  const versionOptions = createMemo(() => versionsQuery.data?.versions ?? [])
  const nameFolderOptions = createMemo(() => nameFoldersQuery.data ?? [])

  return {
    isLoading: () => source.songsResponse.latest === undefined && source.isLoading(),
    loadError,
    genres: () => genresQuery.data,
    versionOptions,
    nameFolderOptions,
    genreFilterOptions,
    filters,
    setFilters,
    searchQuery,
    setSearchQuery,
    filteredSongs,
  }
}

/**
 * 通常楽曲一覧の検索・属性フィルタと、ソート前の絞り込み結果を共有する。
 *
 * @returns 読み込み状態、フィルタ状態、絞り込み済み楽曲。
 */
export const useSongsListQuery = () => {
  const { songsResponse, ensureSongsLoaded, isSongsLoading } = useSongsData()
  return createSongsListQuery({
    songsResponse,
    ensureLoaded: ensureSongsLoaded,
    isLoading: isSongsLoading,
  })
}

/**
 * WORLD'S END 楽曲一覧の検索・属性フィルタと、ソート前の絞り込み結果を共有する。
 *
 * @returns 読み込み状態、フィルタ状態、絞り込み済み楽曲。
 */
export const useWorldsendSongsListQuery = () => {
  const { worldsendSongsResponse, ensureWorldsendSongsLoaded, isWorldsendSongsLoading } =
    useSongsData()
  return createSongsListQuery({
    songsResponse: worldsendSongsResponse,
    ensureLoaded: ensureWorldsendSongsLoaded,
    isLoading: isWorldsendSongsLoading,
  })
}
