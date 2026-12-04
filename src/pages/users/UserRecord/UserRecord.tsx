import { useSearchParams } from '@solidjs/router'
import { createQuery } from '@tanstack/solid-query'
import type { Component } from 'solid-js'
import {
  createEffect,
  createMemo,
  createSignal,
  ErrorBoundary,
  onMount,
  Show,
  Suspense,
} from 'solid-js'
import { addMyFavoriteSong, deleteMyFavoriteSong } from '../../../api/users'
import { LoadError, Loading } from '../../../components'
import { createRecordViewState } from '../../../hooks/createRecordViewState'
import { masterDataQueryOptions, versionsQueryOptions } from '../../../queries/masterData'
import { nameFoldersQueryOptions } from '../../../queries/nameFolders'
import {
  invalidateOwnFavoriteSongsQuery,
  userFavoriteSongsQueryOptions,
  userLockedSongsQueryOptions,
} from '../../../queries/users'
import {
  readStandardRecordColumnsSetting,
  readStandardRecordFilterSetting,
  saveStandardRecordColumnsSetting,
  saveStandardRecordFilterSetting,
} from '../../../repositories/viewSettingsRepository'
import { authSession } from '../../../stores/authSession'
import { useSongsData } from '../../../stores/songsData'
import {
  consumeStandardRecordFilter,
  pendingStandardRecordFilter,
} from '../../../stores/standardRecordNavigation'
import type { MasterDataDTO, UserRecordDTO, VersionSummaryDTO } from '../../../types/api'
import type { FilterState, RecordColumnId, RecordSortKey } from '../../../types/recordFilter'
import { createLockedSongKey } from '../../../usecases/overpower/lockedSongsBatch'
import { normalizeVersionFilterSelection } from '../../../utils/filterSelection'
import {
  buildDefaultFilter,
  DEFAULT_FILTER,
  normalizeFilterState,
} from '../../../utils/recordFilterDefaults'
import { getReleasedVersionShortNames } from '../../../utils/versionConverter'
import FilterStats from '../components/FilterStats'
import FilterToolbar from '../components/FilterToolbar'
import RecordDataTable from '../components/RecordDataTable'
import { isValidSavedStandardFilter } from '../components/savedRecordFilters'
import { getRecordRangePlaceholders } from '../utils/recordRangePlaceholders'
import ColumnSettingsDialog from './components/ColumnSettingsDialog'
import FavoriteSongsDialog from './components/FavoriteSongsDialog'
import FilterDialog from './components/FilterDialog'
import SortDialog from './components/SortDialog'
import { getRecordColumnRenderer } from './utils/columnRenderers'
import {
  getDefaultVisibleColumnIds,
  getVisibleColumns,
  sanitizeVisibleColumnIds,
} from './utils/columns'
import {
  isRecordDifficultyFilterOnlyChanged,
  isRecordFilterOptionsChanged,
} from './utils/filterDialog'
import { useUserRecordPageModel } from './utils/pageModel'
import { DEFAULT_RECORD_SORT_CONDITIONS, parseSortParams } from './utils/sorting'

type Props = {
  username: string
  record: UserRecordDTO
  active: boolean
  onReadyChange: (ready: boolean) => void
}

/** 通常レコードフィルターの復元に必要なデータ */
type StandardFilterRestoreSource = {
  masterData: MasterDataDTO
  versions: VersionSummaryDTO[]
}

const useStandardRecordViewState = createRecordViewState<
  FilterState,
  RecordColumnId,
  RecordSortKey,
  StandardFilterRestoreSource
>()

/**
 * 通常レコードの初期フィルターを保存済み設定、または既定値から決定する。
 *
 * @param masterData - フィルター既定値の構築に使うマスターデータ。
 * @param versions - フィルター既定値の構築に使うバージョン一覧。
 * @returns 初回表示に適用するフィルター状態。保存済みの全バージョン選択は未指定へ揃える。
 */
const restoreInitialStandardRecordFilter = async (
  masterData: MasterDataDTO,
  versions: VersionSummaryDTO[]
): Promise<FilterState> => {
  const defaultFilter = buildDefaultFilter(masterData.genres, versions)
  const releasedVersionNames = getReleasedVersionShortNames(versions)

  try {
    const savedFilter = await readStandardRecordFilterSetting()
    const restored = isValidSavedStandardFilter(savedFilter)
      ? normalizeFilterState(savedFilter)
      : defaultFilter
    return {
      ...restored,
      versions: normalizeVersionFilterSelection(restored.versions, releasedVersionNames),
    }
  } catch {
    return defaultFilter
  }
}

/**
 * 一括更新の全リクエストが完了するまで待つ。
 * @param requests - 同時に送信した追加または削除のリクエスト。
 * @returns 全件成功で解決し、失敗があれば最初のエラーで拒否するPromise。
 */
const saveFavoriteSongChanges = async (requests: readonly Promise<unknown>[]): Promise<void> => {
  const results = await Promise.allSettled(requests)
  const failure = results.find((result) => result.status === 'rejected')
  if (failure) throw failure.reason
}

/**
 * 通常レコード一覧とフィルター操作 UI を表示する。
 *
 * @param props - 表示対象ユーザー名と通常レコードを含むレスポンス。
 * @returns 通常レコードタブの表示要素。
 */
const UserRecord: Component<Props> = (props) => {
  const { songsResponse: allSongs, ensureSongsLoaded, isSongsLoading } = useSongsData()
  const masterDataQuery = createQuery(masterDataQueryOptions)
  /** @returns 取得済みのマスターデータ。未取得の場合は undefined。 */
  const masterData = () => masterDataQuery.data
  const versionDataQuery = createQuery(versionsQueryOptions)
  /** @returns 取得済みのバージョン一覧。未取得の場合は undefined。 */
  const versionData = () => versionDataQuery.data
  const nameFoldersQuery = createQuery(nameFoldersQueryOptions)
  /** @returns 取得済みの名前フォルダ一覧。未取得の場合は undefined。 */
  const nameFolders = () => nameFoldersQuery.data

  // フィルターダイアログの開閉状態
  const [filterOpen, setFilterOpen] = createSignal(false)
  const [sortSettingsOpen, setSortSettingsOpen] = createSignal(false)
  const [columnSettingsOpen, setColumnSettingsOpen] = createSignal(false)
  const [favoriteSongsOpen, setFavoriteSongsOpen] = createSignal(false)
  const canManageFavoriteSongs = createMemo(
    () => authSession.status === 'authenticated' && authSession.user?.username === props.username
  )
  const favoriteSongs = createQuery(() =>
    userFavoriteSongsQueryOptions(
      authSession.status === 'unknown' ? null : props.username,
      authSession.user?.username ?? null
    )
  )
  const favoriteSongItems = () => (favoriteSongs.isError ? undefined : favoriteSongs.data?.items)
  const lockedSongs = createQuery(() =>
    userLockedSongsQueryOptions(props.username, authSession.user?.username ?? null)
  )

  const [searchParams, setSearchParams] = useSearchParams()

  const defaultFilter = createMemo(() => {
    const md = masterData()
    const vs = versionData()?.versions
    return md && vs ? buildDefaultFilter(md.genres, vs) : DEFAULT_FILTER
  })

  const {
    filters,
    setFilters,
    applyFilters,
    overrideFilter,
    visibleColumnIds,
    applyVisibleColumns,
    sortConditions,
    setSortConditions,
    primarySort,
    handleSortChange,
    resetFiltersAndSort,
    filterStatsOpen,
    setFilterStatsOpen,
    ready,
  } = useStandardRecordViewState({
    key: () => props.username,
    initialFilter: { ...DEFAULT_FILTER },
    filterRestoreSource: () => {
      const md = masterData()
      const versions = versionData()
      return md && versions ? { masterData: md, versions: versions.versions } : undefined
    },
    restoreFilter: ({ masterData: md, versions }) =>
      restoreInitialStandardRecordFilter(md, versions),
    defaultFilter,
    saveFilter: saveStandardRecordFilterSetting,
    defaultColumnIds: getDefaultVisibleColumnIds(),
    sanitizeColumnIds: sanitizeVisibleColumnIds,
    readColumns: readStandardRecordColumnsSetting,
    saveColumns: saveStandardRecordColumnsSetting,
    defaultSortConditions: DEFAULT_RECORD_SORT_CONDITIONS,
    parseSortParams,
    searchParams,
    setSearchParams,
  })

  const visibleColumns = createMemo(() => getVisibleColumns(visibleColumnIds()))
  const favoriteSongIds = createMemo<ReadonlySet<string>>(
    () => new Set(favoriteSongItems()?.map((item) => item.id) ?? [])
  )
  const lockedSongKeys = createMemo<ReadonlySet<string>>(
    () =>
      new Set(
        lockedSongs.data?.items.map((item) => createLockedSongKey(item.id, item.is_ultima)) ?? []
      )
  )

  const hasTitleFilterChanges = createMemo(() => filters().title !== defaultFilter().title)
  const hasFilterOptionChanges = createMemo(() =>
    isRecordFilterOptionsChanged(filters(), defaultFilter())
  )
  const filterButtonTone = createMemo(() =>
    isRecordDifficultyFilterOnlyChanged(filters(), defaultFilter()) ? 'difficulty-only' : undefined
  )

  onMount(() => {
    ensureSongsLoaded()
  })

  // forceMount済みの通常レコードへOVER POWER画面から渡されたフィルターを反映する。
  createEffect(() => {
    const pendingFilter = pendingStandardRecordFilter()
    if (!pendingFilter || pendingFilter.username !== props.username) return

    overrideFilter(normalizeFilterState(pendingFilter.filter))
    consumeStandardRecordFilter(pendingFilter)
  })

  createEffect(() => {
    if (!favoriteSongs.isError || !filters().favoriteSongsOnly) return
    setFilters((current) => ({ ...current, favoriteSongsOnly: false }))
  })

  createEffect(() => {
    if (!lockedSongs.isError || !filters().excludeLockedSongs) return
    setFilters((current) => ({ ...current, excludeLockedSongs: false }))
  })

  const { recordsWithSongMeta, sortedRecords, totalCount, filteredCount, stats } =
    useUserRecordPageModel({
      songs: allSongs,
      versions: versionData,
      sourceRecords: () => props.record.standard,
      filters,
      favoriteSongIds,
      lockedSongKeys,
      sortConditions,
    })

  const rangePlaceholders = createMemo(() =>
    filterOpen() ? getRecordRangePlaceholders(recordsWithSongMeta()) : undefined
  )

  /**
   * お気に入り楽曲の差分を解除、追加の順に保存する。
   *
   * @param nextDisplayIds - 保存後のお気に入り楽曲ID。
   * @returns 保存と再取得の完了時に解決されるPromise。
   */
  const handleSaveFavoriteSongs = async (nextDisplayIds: string[]): Promise<void> => {
    const username = props.username
    const currentItems = favoriteSongItems()
    if (!currentItems) {
      throw new Error('お気に入り楽曲の読み込みが完了していません。')
    }

    const currentIds = new Set(currentItems.map((item) => item.id))
    const nextIds = new Set(nextDisplayIds)
    const deletedIds = [...currentIds].filter((id) => !nextIds.has(id))
    const addedIds = [...nextIds].filter((id) => !currentIds.has(id))

    try {
      await saveFavoriteSongChanges(deletedIds.map(deleteMyFavoriteSong))
      await saveFavoriteSongChanges(addedIds.map((id) => addMyFavoriteSong({ id })))
    } finally {
      await invalidateOwnFavoriteSongsQuery(username)
    }
  }

  return (
    <Suspense fallback={<Loading />}>
      <ErrorBoundary fallback={(err) => <LoadError error={err} />}>
        <Show
          when={!allSongs.error && !masterDataQuery.error && !versionDataQuery.error}
          fallback={
            <LoadError error={allSongs.error ?? masterDataQuery.error ?? versionDataQuery.error} />
          }
        >
          <Show
            when={
              !isSongsLoading() &&
              masterData() &&
              versionData() &&
              ready() &&
              (!filters().favoriteSongsOnly || Boolean(favoriteSongItems())) &&
              (!filters().excludeLockedSongs || Boolean(lockedSongs.data))
            }
            fallback={<Loading />}
          >
            <div class="mx-2 text-sm">
              {/* フィルター関連UI */}
              <FilterToolbar
                title={filters().title}
                onTitleChange={(value) => applyFilters({ ...filters(), title: value })}
                onOpenFilter={() => setFilterOpen(true)}
                onResetFilter={resetFiltersAndSort}
                onOpenSortSettings={() => setSortSettingsOpen(true)}
                onOpenColumnSettings={() => setColumnSettingsOpen(true)}
                titleActive={hasTitleFilterChanges()}
                filterActive={hasFilterOptionChanges()}
                filterButtonTone={filterButtonTone()}
              />

              {/* フィルター統計 */}
              {filteredCount() > 0 && (
                <FilterStats
                  stats={stats()}
                  open={filterStatsOpen()}
                  onOpenChange={setFilterStatsOpen}
                />
              )}

              <p class="mb-2 text-sm text-text-muted">
                全 {totalCount()} 件中 {filteredCount()} 件を表示
              </p>

              {/* レコード一覧 */}
              <RecordDataTable
                records={sortedRecords()}
                active={props.active}
                onReadyChange={props.onReadyChange}
                columns={visibleColumns()}
                sortKey={primarySort()?.key ?? null}
                sortDirection={primarySort()?.direction ?? null}
                emptyMessage="データがありません"
                resetDeps={filterStatsOpen()}
                getColumnRenderer={getRecordColumnRenderer}
                onSortChange={handleSortChange}
              />

              {/* フィルターダイアログ */}
              <FilterDialog
                rangePlaceholders={rangePlaceholders()}
                open={filterOpen()}
                onOpenChange={setFilterOpen}
                filters={filters()}
                onChange={applyFilters}
                masterData={masterData()}
                versions={versionData()?.versions}
                nameFolders={nameFolders()}
                defaultFilter={defaultFilter()}
                onOpenFavoriteSongs={() => setFavoriteSongsOpen(true)}
                favoriteSongsDisabled={
                  !canManageFavoriteSongs() || favoriteSongs.isPending || favoriteSongs.isError
                }
                lockedSongsDisabled={lockedSongs.isPending || lockedSongs.isError}
              />

              <SortDialog
                open={sortSettingsOpen()}
                onOpenChange={setSortSettingsOpen}
                sortConditions={sortConditions()}
                onApply={setSortConditions}
              />

              <ColumnSettingsDialog
                open={columnSettingsOpen()}
                onOpenChange={setColumnSettingsOpen}
                visibleColumnIds={visibleColumnIds()}
                onApply={applyVisibleColumns}
              />

              <Show when={canManageFavoriteSongs() && allSongs() && favoriteSongItems()}>
                <FavoriteSongsDialog
                  open={favoriteSongsOpen()}
                  songs={allSongs()?.songs ?? []}
                  genres={masterData()?.genres ?? []}
                  versions={versionData()?.versions ?? []}
                  nameFolders={nameFolders() ?? []}
                  favoriteSongs={favoriteSongItems() ?? []}
                  onOpenChange={setFavoriteSongsOpen}
                  onSave={handleSaveFavoriteSongs}
                />
              </Show>
            </div>
          </Show>
        </Show>
      </ErrorBoundary>
    </Suspense>
  )
}

export default UserRecord
