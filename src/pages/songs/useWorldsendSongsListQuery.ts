import { createMemo, createResource, createSignal, onMount } from 'solid-js'
import { fetchGenres, fetchVersions } from '../../queries/masterData'
import { fetchNameFolders } from '../../queries/nameFolders'
import { sortSongsByReleaseDescAndIdxDesc, useSongsData } from '../../stores/songsData'
import { buildSearchableItems, filterSearchableItems } from '../../utils/searchHelpers'
import { createSongFilters, filterSongs, type SongFilters } from './songFilters'

/**
 * WORLD'S END 楽曲一覧の検索・属性フィルタと、ソート前の絞り込み結果を共有する。
 *
 * @returns 読み込み状態、フィルタ状態、絞り込み済み楽曲。
 */
export const useWorldsendSongsListQuery = () => {
  const { worldsendSongsResponse, ensureWorldsendSongsLoaded, isWorldsendSongsLoading } =
    useSongsData()
  const [genres] = createResource(fetchGenres)
  const [versions] = createResource(fetchVersions)
  const [nameFolders] = createResource(fetchNameFolders)
  const [filters, setFilters] = createSignal<SongFilters>(createSongFilters())
  const [searchQuery, setSearchQuery] = createSignal('')

  onMount(() => {
    ensureWorldsendSongsLoaded()
  })

  const loadError = createMemo(() => worldsendSongsResponse.error ?? genres.error ?? versions.error)

  const defaultSortedSongs = createMemo(() => {
    const songs = worldsendSongsResponse()?.songs ?? []
    return sortSongsByReleaseDescAndIdxDesc(songs)
  })

  const searchableSongs = createMemo(() => buildSearchableItems(defaultSortedSongs()))

  const filteredSongs = createMemo(() => {
    const currentFilters = filters()
    return filterSongs(
      filterSearchableItems(searchableSongs(), searchQuery()),
      nameFolders.error ? { ...currentFilters, nameFolders: null } : currentFilters,
      versions()?.versions ?? []
    )
  })

  const genreFilterOptions = createMemo(() => [
    ...new Set(
      defaultSortedSongs()
        .map((song) => song.genre)
        .filter((genre) => genre !== null)
    ),
  ])

  const versionOptions = createMemo(() => versions()?.versions ?? [])
  const nameFolderOptions = createMemo(() => (nameFolders.error ? [] : (nameFolders() ?? [])))

  return {
    isWorldsendSongsLoading,
    loadError,
    genres,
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
