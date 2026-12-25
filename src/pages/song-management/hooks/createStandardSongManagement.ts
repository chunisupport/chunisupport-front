import { createQuery, useQueryClient } from '@tanstack/solid-query'
import type { Accessor } from 'solid-js'
import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import {
  createSong,
  deleteSongByDisplayId,
  deleteUltimaChart,
  restoreSongByDisplayId,
  updateSongs,
} from '../../../api/songs'
import { showErrorToast, showSuccessToast } from '../../../components/common/AppToast'
import { normalizePlayerDataDifficulty } from '../../../constants/difficulty'
import { SONG_DATA_REFRESH_ERROR_MESSAGE } from '../../../constants/songMaster'
import { managedSongsQueryOptions } from '../../../queries/songManagement'
import { useSongsData } from '../../../stores/songsData'
import type { ManagedSongDTO, MasterDataDTO, VersionSummaryDTO } from '../../../types/api'
import { toUserFriendlyErrorMessage } from '../../../utils/errorMessage'
import { buildSearchableItems, filterSearchableItems } from '../../../utils/searchHelpers'
import { SONG_MANAGEMENT_MESSAGES } from '../constants'
import { createSongManagementFilters, filterManagedSongs } from '../songManagementFilters'
import { patchManagedSongResponse } from '../utils/patchManagedSongResponse'
import { sortByReleaseDateDescWithMissingFirst } from '../utils/releaseDateSorting'
import {
  addUltimaChartToDraft,
  applySongDraftToManagedSong,
  buildCreateSongDraft,
  buildCreateSongRequest,
  buildUpdateSongRequest,
  type CreateSongChartDraftField,
  type CreateSongDraft,
  type EditableChartDraftField,
  hasSongDraftChanges,
  hasUltimaChart,
  type SongDraft,
  toSongDraft,
  withoutUltima,
} from '../utils/standardSongDraft'

/**
 * 楽曲管理画面の通常楽曲について、一覧・選択・編集・追加・削除・復活の状態と操作をまとめる。
 * 保存・削除・復活では管理一覧のqueryデータを該当楽曲だけ差し替え、一覧全体の再取得を避ける。
 *
 * @param masterData ジャンル・難易度を含むマスターデータ
 * @param versions 個別APIから取得したバージョン一覧
 * @returns 通常楽曲管理の状態と操作
 */
export const createStandardSongManagement = (
  masterData: Accessor<Pick<MasterDataDTO, 'genres' | 'difficulties'> | undefined>,
  versions: Accessor<readonly VersionSummaryDTO[]>
) => {
  const songsData = useSongsData()
  const queryClient = useQueryClient()
  const songsQuery = createQuery(managedSongsQueryOptions)

  const [selectedSongId, setSelectedSongId] = createSignal<string>('')
  const [draft, setDraft] = createSignal<SongDraft | null>(null)
  const [initialDraft, setInitialDraft] = createSignal<SongDraft | null>(null)
  const [saving, setSaving] = createSignal(false)
  const [deletingUltima, setDeletingUltima] = createSignal(false)
  const [creating, setCreating] = createSignal(false)
  const [createDraft, setCreateDraft] = createSignal<CreateSongDraft>(buildCreateSongDraft())
  const [searchQuery, setSearchQuery] = createSignal('')
  const [filters, setFilters] = createSignal(createSongManagementFilters())

  const songs = createMemo<ManagedSongDTO[]>(() =>
    sortByReleaseDateDescWithMissingFirst(songsQuery.data?.songs ?? [])
  )
  const searchableSongs = createMemo(() => buildSearchableItems(songs()))
  const filteredSongs = createMemo(() =>
    filterManagedSongs(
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
  const changed = createMemo(() => hasSongDraftChanges(draft(), initialDraft()))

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

    const nextDraft = toSongDraft(song, md.genres, md.difficulties)
    setInitialDraft(nextDraft)
    setDraft(nextDraft)
  })

  /**
   * 編集ドラフトの楽曲項目を更新する。
   *
   * @param key 更新する項目
   * @param value 新しい値
   * @returns なし
   */
  const updateDraftField = <K extends keyof SongDraft>(key: K, value: SongDraft[K]): void => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev))
  }

  /**
   * 編集ドラフトの指定難易度の譜面項目を更新する。
   *
   * @param difficultyId 更新する譜面の難易度マスタID
   * @param key 更新する項目
   * @param value 新しい値
   * @returns なし
   */
  const updateDraftChart = (
    difficultyId: number,
    key: EditableChartDraftField,
    value: number | boolean | string | null
  ): void => {
    setDraft((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        charts: prev.charts.map((chart) =>
          chart.difficulty_id === difficultyId ? { ...chart, [key]: value } : chart
        ),
      }
    })
  }

  /**
   * 選択中の通常楽曲ドラフトへ ULTIMA 譜面の入力行を追加する。
   *
   * @returns なし
   */
  const addUltimaChart = (): void => {
    const md = masterData()
    if (!md) {
      showErrorToast(SONG_MANAGEMENT_MESSAGES.masterDataMissingForUltima)
      return
    }

    const ultimaDifficulty = md.difficulties.find(
      (difficulty) => normalizePlayerDataDifficulty(difficulty.name) === 'ULTIMA'
    )
    if (!ultimaDifficulty) {
      showErrorToast(SONG_MANAGEMENT_MESSAGES.ultimaDifficultyMissing)
      return
    }

    setDraft((prev) => (prev ? addUltimaChartToDraft(prev, ultimaDifficulty.id) : prev))
  }

  /**
   * 追加フォームの楽曲項目を更新する。
   *
   * @param key 更新する項目
   * @param value 新しい値
   * @returns なし
   */
  const updateCreateDraftField = <K extends keyof CreateSongDraft>(
    key: K,
    value: CreateSongDraft[K]
  ): void => {
    setCreateDraft((prev) => ({ ...prev, [key]: value }))
  }

  /**
   * 追加フォームの指定行の譜面項目を更新する。
   *
   * @param chartIndex 更新する譜面行の位置
   * @param key 更新する項目
   * @param value 新しい値
   * @returns なし
   */
  const updateCreateChart = (
    chartIndex: number,
    key: CreateSongChartDraftField,
    value: boolean | number | string | null
  ): void => {
    setCreateDraft((prev) => ({
      ...prev,
      charts: prev.charts.map((chart, index) =>
        index === chartIndex ? { ...chart, [key]: value } : chart
      ),
    }))
  }

  /**
   * 通常楽曲の公開キャッシュを無効化する。管理一覧は再取得せず、画面の再マウントを避ける。
   *
   * @returns なし。
   */
  const invalidatePublicSongs = (): void => {
    void songsData.refreshSongs().catch((error: unknown) => {
      showErrorToast(toUserFriendlyErrorMessage(error, SONG_DATA_REFRESH_ERROR_MESSAGE))
    })
  }

  /**
   * 通常楽曲追加後に公開キャッシュを無効化し、管理一覧を差し替える。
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
        queryKey: managedSongsQueryOptions().queryKey,
        exact: true,
      })
      await queryClient.refetchQueries(
        { queryKey: managedSongsQueryOptions().queryKey, exact: true },
        { throwOnError: true }
      )
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, SONG_DATA_REFRESH_ERROR_MESSAGE))
    }
  }

  /**
   * 編集中の通常楽曲を検証して保存する。保存中の二重送信は無視する。
   *
   * @returns 処理完了後に解決されるPromise。
   */
  const save = async (): Promise<void> => {
    const current = draft()
    if (!current || !changed() || saving() || deletingUltima()) return

    const md = masterData()
    if (!md) {
      showErrorToast(SONG_MANAGEMENT_MESSAGES.masterDataMissingForUpdate)
      return
    }

    const result = buildUpdateSongRequest(current, md.genres)
    if (!result.ok) {
      showErrorToast(result.message)
      return
    }
    const { request } = result

    setSaving(true)
    try {
      const initial = initialDraft()
      const createUltima = initial && !hasUltimaChart(initial) && hasUltimaChart(current)
      await updateSongs([createUltima ? { ...request, create_ultima: true } : request])
      queryClient.setQueryData(managedSongsQueryOptions().queryKey, (response) =>
        patchManagedSongResponse(response, current.id, (song) =>
          applySongDraftToManagedSong(song, current, request.genre)
        )
      )
      showSuccessToast(SONG_MANAGEMENT_MESSAGES.standardUpdated)
      if (selectedSongId() === current.id) setInitialDraft(current)
      invalidatePublicSongs()
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, SONG_MANAGEMENT_MESSAGES.updateError))
    } finally {
      setSaving(false)
    }
  }

  /**
   * 入力中の通常楽曲を検証して追加する。作成中の二重送信は無視する。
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

    const result = buildCreateSongRequest(current, md.genres)
    if (!result.ok) {
      showErrorToast(result.message)
      return
    }

    setCreating(true)
    try {
      await createSong(result.request)
      showSuccessToast(SONG_MANAGEMENT_MESSAGES.standardCreated)
      setCreateDraft(buildCreateSongDraft())
      await refreshSongData()
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, SONG_MANAGEMENT_MESSAGES.createError))
    } finally {
      setCreating(false)
    }
  }

  /**
   * 指定された通常楽曲を削除する。削除前の確認は呼び出し側の確認ダイアログで行う。
   *
   * @param displayId - 削除対象の楽曲表示ID。
   * @returns 処理完了後に解決されるPromise。
   */
  const remove = async (displayId: string): Promise<void> => {
    try {
      await deleteSongByDisplayId(displayId)
      queryClient.setQueryData(managedSongsQueryOptions().queryKey, (current) =>
        patchManagedSongResponse(current, displayId, (song) => ({ ...song, is_deleted: true }))
      )
      showSuccessToast(SONG_MANAGEMENT_MESSAGES.standardDeleted)
      invalidatePublicSongs()
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, SONG_MANAGEMENT_MESSAGES.deleteError))
    }
  }

  /**
   * 保存済み ULTIMA 譜面を削除し、他の入力を保持したまま編集画面へ反映する。
   *
   * @param id - 対象楽曲の表示用ID。
   * @returns 削除が失敗した場合は表示用のエラー文言。
   */
  const removeUltima = async (id: string): Promise<string | undefined> => {
    if (saving() || deletingUltima()) return SONG_MANAGEMENT_MESSAGES.ultimaDeleteError

    setDeletingUltima(true)
    try {
      await deleteUltimaChart(id)
      const { queryKey } = managedSongsQueryOptions()
      // 削除前に開始した一覧取得が、削除後のキャッシュを上書きしないようにする。
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData(queryKey, (response) =>
        patchManagedSongResponse(response, id, (song) => {
          const charts = { ...song.charts }
          delete charts.ULTIMA
          return { ...song, charts }
        })
      )
      if (selectedSongId() === id) {
        setDraft(withoutUltima)
        setInitialDraft(withoutUltima)
      }
      showSuccessToast(SONG_MANAGEMENT_MESSAGES.ultimaDeleted)
      invalidatePublicSongs()
      // 再取得が終わるまで保存を止め、削除直後の応答で再追加結果を上書きさせない。
      await queryClient.invalidateQueries({ queryKey })
    } catch (error) {
      return toUserFriendlyErrorMessage(error, SONG_MANAGEMENT_MESSAGES.ultimaDeleteError)
    } finally {
      setDeletingUltima(false)
    }
  }

  /**
   * 指定された通常楽曲を復活する。
   *
   * @param displayId - 復活対象の楽曲表示ID。
   * @returns 処理完了後に解決されるPromise。
   */
  const restore = async (displayId: string): Promise<void> => {
    try {
      await restoreSongByDisplayId(displayId)
      queryClient.setQueryData(managedSongsQueryOptions().queryKey, (current) =>
        patchManagedSongResponse(current, displayId, (song) => ({ ...song, is_deleted: false }))
      )
      showSuccessToast(SONG_MANAGEMENT_MESSAGES.standardRestored)
      invalidatePublicSongs()
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, SONG_MANAGEMENT_MESSAGES.restoreError))
    }
  }

  return {
    songs,
    /** 管理一覧の取得中か。WORLD'S END の取り込みボタン制御に使う */
    songsLoading: () => songsQuery.isPending,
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
    updateDraftChart,
    addUltimaChart,
    deletingUltima,
    removeUltima,
    save,
    remove,
    restore,
    createDraft,
    updateCreateDraftField,
    updateCreateChart,
    creating,
    create,
  }
}

/** 通常楽曲管理の状態と操作 */
export type StandardSongManagement = ReturnType<typeof createStandardSongManagement>
