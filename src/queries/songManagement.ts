import { queryOptions } from '@tanstack/solid-query'
import { fetchManagedSongs, fetchManagedWorldsendSongs } from '../api/songs'

/** 楽曲管理画面queryのkey factory。 */
export const songManagementQueryKeys = {
  all: ['song-management'] as const,
  /** @returns 通常楽曲の管理一覧のqueryキー。 */
  standard: () => [...songManagementQueryKeys.all, 'standard'] as const,
  /** @returns WORLD'S END楽曲の管理一覧のqueryキー。 */
  worldsend: () => [...songManagementQueryKeys.all, 'worldsend'] as const,
}

/**
 * 通常楽曲の管理一覧のquery optionsを生成する。
 * 編集中の差し替えを避けるため、フォーカス復帰時は再取得しない。
 *
 * @returns 削除済みを含む通常楽曲の管理一覧のquery options。
 */
export const managedSongsQueryOptions = () =>
  queryOptions({
    queryKey: songManagementQueryKeys.standard(),
    queryFn: fetchManagedSongs,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })

/**
 * WORLD'S END楽曲の管理一覧のquery optionsを生成する。
 * 編集中の差し替えを避けるため、フォーカス復帰時は再取得しない。
 *
 * @returns 削除済みを含むWORLD'S END楽曲の管理一覧のquery options。
 */
export const managedWorldsendSongsQueryOptions = () =>
  queryOptions({
    queryKey: songManagementQueryKeys.worldsend(),
    queryFn: fetchManagedWorldsendSongs,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
