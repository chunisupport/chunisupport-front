import { createQuery, useQueryClient } from '@tanstack/solid-query'
import type { Accessor } from 'solid-js'
import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import {
  createWorldsendSong,
  deleteWorldsendSongByDisplayId,
  restoreWorldsendSongByDisplayId,
  updateWorldsendSongs,
} from '../../../api/songs'
import { showErrorToast, showSuccessToast } from '../../../components/common/AppToast'
import { SONG_DATA_REFRESH_ERROR_MESSAGE } from '../../../constants/songMaster'
import { managedWorldsendSongsQueryOptions } from '../../../queries/songManagement'
import { useSongsData } from '../../../stores/songsData'
import type { ManagedWorldsendSongDTO, MasterDataDTO, VersionSummaryDTO } from '../../../types/api'
import { toUserFriendlyErrorMessage } from '../../../utils/errorMessage'
import { buildSearchableItems, filterSearchableItems } from '../../../utils/searchHelpers'
import { SONG_MANAGEMENT_MESSAGES } from '../constants'
import { createSongManagementFilters, filterManagedWorldsendSongs } from '../songManagementFilters'
import { patchManagedSongResponse } from '../utils/patchManagedSongResponse'
import { sortByReleaseDateDescWithMissingFirst } from '../utils/releaseDateSorting'
import {
  applyWorldsendDraftToManagedSong,
  buildCreateWorldsendDraft,
  buildCreateWorldsendSongRequest,
  buildUpdateWorldsendSongRequest,
  type CreateWorldsendDraft,
  hasWorldsendDraftChanges,
  toWorldsendDraft,
  type WorldsendDraft,
} from '../utils/worldsendSongDraft'

/**
 * 楽曲管理画面の WORLD'S END 楽曲について、一覧・選択・編集・追加・削除・復活の状態と操作をまとめる。
 * 保存・削除・復活では管理一覧のqueryデータを該当楽曲だけ差し替え、一覧全体の再取得を避ける。
 *
 * @param masterData ジャンルを含むマスターデータ
 * @param versions 個別APIから取得したバージョン一覧
 * @returns WORLD'S END 楽曲管理の状態と操作
 */
export const createWorldsendSongManagement = (
  masterData: Accessor<Pick<MasterDataDTO, 'genres'> | undefined>,
  versions: Accessor<readonly VersionSummaryDTO[]>
) => {
  const songsData = useSongsData()
  const queryClient = useQueryClient()
  const songsQuery = createQuery(managedWorldsendSongsQueryOptions)

  const [selectedSongId, setSelectedSongId] = createSignal<string>('')
  const [draft, setDraft] = createSignal<WorldsendDraft | null>(null)
  const [initialDraft, setInitialDraft] = createSignal<WorldsendDraft | null>(null)
  const [saving, setSaving] = createSignal(false)
  const [creating, setCreating] = createSignal(false)
  const [createDraft, setCreateDraft] = createSignal<CreateWorldsendDraft>(
    buildCreateWorldsendDraft()
  )
  const [searchQuery, setSearchQuery] = createSignal('')
  const [filters, setFilters] = createSignal(createSongManagementFilters())

  const songs = createMemo<ManagedWorldsendSongDTO[]>(() =>
    sortByReleaseDateDescWithMissingFirst(songsQuery.data?.songs ?? [])
  )
  const searchableSongs = createMemo(() => buildSearchableItems(songs()))
  const filteredSongs = createMemo(() =>
    filterManagedWorldsendSongs(
      filterSearchableItems(searchableSongs(), searchQuery()),
      filters(),
      versions()
    )
  )
  const selectedSong = createMemo(() => {
    const selected = selectedSongId()
    if (!selected) return null
    return songs().find((item) => item.id === selected) ?? null
  })
  const changed = createMemo(() => hasWorldsendDraftChanges(draft(), initialDraft()))

  createEffect(() => {
    const selectedId = selectedSongId()
    const md = masterData()
    if (!selectedId || !md) {
      setDraft(null)
      setInitialDraft(null)
      return
    }

    const song = untrack(() => songs().find((item) => item.id === selectedId) ?? null)
    if (!song) {
      setDraft(null)
      setInitialDraft(null)
      return
    }

    const nextDraft = toWorldsendDraft(song, md.genres)
    setInitialDraft(nextDraft)
    setDraft(nextDraft)
  })

  /**
   * 編集ドラフトの楽曲・譜面項目を更新する。
   *
   * @param key 更新する項目
   * @param value 新しい値
   * @returns なし
   */
  const updateDraftField = <K extends keyof WorldsendDraft>(
    key: K,
    value: WorldsendDraft[K]
  ): void => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev))
  }

  /**
   * 追加フォームの楽曲・譜面項目を更新する。
   *
   * @param key 更新する項目
   * @param value 新しい値
   * @returns なし
   */
  const updateCreateDraftField = <K extends keyof CreateWorldsendDraft>(
    key: K,
    value: CreateWorldsendDraft[K]
  ): void => {
    setCreateDraft((prev) => ({ ...prev, [key]: value }))
  }

  /**
   * WORLD'S END 楽曲の公開キャッシュを無効化する。管理一覧は再取得せず、画面の再マウントを避ける。
   *
   * @returns なし。
   */
  const invalidatePublicSongs = (): void => {
    void songsData.refreshWorldsendSongs().catch((error: unknown) => {
      showErrorToast(toUserFriendlyErrorMessage(error, SONG_DATA_REFRESH_ERROR_MESSAGE))
    })
  }

  /**
   * WORLD'S END 楽曲追加後に公開キャッシュを無効化し、管理一覧を差し替える。
   * 管理一覧の再取得に失敗しても公開側へ追加を反映するため、結果を待たずに先に無効化する。
   * 再取得中も取得済みの一覧を表示し続ける。
   * 追加前に始まった初回取得の結果を採用しないよう、進行中の取得を取り消してから取り直す。
   *
   * @returns 再取得処理完了後に解決される Promise。
   */
  const refreshSongData = async (): Promise<void> => {
    invalidatePublicSongs()

    try {
      await queryClient.cancelQueries({
        queryKey: managedWorldsendSongsQueryOptions().queryKey,
        exact: true,
      })
      await queryClient.refetchQueries(
        { queryKey: managedWorldsendSongsQueryOptions().queryKey, exact: true },
        { throwOnError: true }
      )
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, SONG_DATA_REFRESH_ERROR_MESSAGE))
    }
  }

  /**
   * 編集中のWORLD'S END楽曲を検証して保存する。保存中の二重送信は無視する。
   *
   * @returns 処理完了後に解決されるPromise。
   */
  const save = async (): Promise<void> => {
    const current = draft()
    if (!current || !changed() || saving()) return

    const md = masterData()
    if (!md) {
      showErrorToast(SONG_MANAGEMENT_MESSAGES.masterDataMissingForUpdate)
      return
    }

    const result = buildUpdateWorldsendSongRequest(current, md.genres)
    if (!result.ok) {
      showErrorToast(result.message)
      return
    }
    const { request } = result

    setSaving(true)
    try {
      await updateWorldsendSongs([request])
      queryClient.setQueryData(managedWorldsendSongsQueryOptions().queryKey, (response) =>
        patchManagedSongResponse(response, current.id, (song) =>
          applyWorldsendDraftToManagedSong(song, current, request.genre)
        )
      )
      showSuccessToast(SONG_MANAGEMENT_MESSAGES.worldsendUpdated)
      if (selectedSongId() === current.id) setInitialDraft(current)
      invalidatePublicSongs()
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, SONG_MANAGEMENT_MESSAGES.updateError))
    } finally {
      setSaving(false)
    }
  }

  /**
   * 入力中のWORLD'S END楽曲を検証して追加する。
   *
   * 作成中の二重送信は無視する。
   *
   * @returns 処理完了後に解決されるPromise。
   */
  const create = async (): Promise<void> => {
    if (creating()) return

    const current = createDraft()

    const md = masterData()
    if (!md) {
      showErrorToast(SONG_MANAGEMENT_MESSAGES.masterDataMissingForCreate)
      return
    }

    const result = buildCreateWorldsendSongRequest(current, md.genres)
    if (!result.ok) {
      showErrorToast(result.message)
      return
    }

    setCreating(true)
    try {
      await createWorldsendSong(result.request)
      showSuccessToast(SONG_MANAGEMENT_MESSAGES.worldsendCreated)
      setCreateDraft(buildCreateWorldsendDraft())
      await refreshSongData()
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, SONG_MANAGEMENT_MESSAGES.createError))
    } finally {
      setCreating(false)
    }
  }

  /**
   * 指定されたWORLD'S END楽曲を削除する。削除前の確認は呼び出し側の確認ダイアログで行う。
   *
   * @param displayId - 削除対象の楽曲表示ID。
   * @returns 処理完了後に解決されるPromise。
   */
  const remove = async (displayId: string): Promise<void> => {
    try {
      await deleteWorldsendSongByDisplayId(displayId)
      queryClient.setQueryData(managedWorldsendSongsQueryOptions().queryKey, (current) =>
        patchManagedSongResponse(current, displayId, (song) => ({ ...song, is_deleted: true }))
      )
      showSuccessToast(SONG_MANAGEMENT_MESSAGES.worldsendDeleted)
      invalidatePublicSongs()
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, SONG_MANAGEMENT_MESSAGES.deleteError))
    }
  }

  /**
   * 指定されたWORLD'S END楽曲を復活する。
   *
   * @param displayId - 復活対象の楽曲表示ID。
   * @returns 処理完了後に解決されるPromise。
   */
  const restore = async (displayId: string): Promise<void> => {
    try {
      await restoreWorldsendSongByDisplayId(displayId)
      queryClient.setQueryData(managedWorldsendSongsQueryOptions().queryKey, (current) =>
        patchManagedSongResponse(current, displayId, (song) => ({ ...song, is_deleted: false }))
      )
      showSuccessToast(SONG_MANAGEMENT_MESSAGES.worldsendRestored)
      invalidatePublicSongs()
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, SONG_MANAGEMENT_MESSAGES.restoreError))
    }
  }

  return {
    songs,
    /** 管理一覧を一度でも取得済みか。未取得の間は空表示を出さない */
    loaded: () => songsQuery.data !== undefined,
    filteredSongs,
    searchQuery,
    setSearchQuery,
    filters,
    setFilters,
    selectedSongId,
    selectSong: setSelectedSongId,
    selectedSong,
    draft,
    changed,
    saving,
    updateDraftField,
    save,
    remove,
    restore,
    createDraft,
    updateCreateDraftField,
    creating,
    create,
  }
}

/** WORLD'S END 楽曲管理の状態と操作 */
export type WorldsendSongManagement = ReturnType<typeof createWorldsendSongManagement>
