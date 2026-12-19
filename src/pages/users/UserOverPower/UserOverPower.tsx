import { useLocation, useNavigate } from '@solidjs/router'
import { createQuery, useQueryClient } from '@tanstack/solid-query'
import ChartBarBig from 'lucide-solid/icons/chart-bar-big'
import ImageDown from 'lucide-solid/icons/image-down'
import LockKeyhole from 'lucide-solid/icons/lock-keyhole'
import Table2 from 'lucide-solid/icons/table-2'
import type { Component } from 'solid-js'
import { createMemo, createSignal, ErrorBoundary, onMount, Show } from 'solid-js'
import { updateMyLockedSongsBatch } from '../../../api/users'
import { LoadError, Loading } from '../../../components'
import { AppButton, getAppButtonClass } from '../../../components/common/AppButton'
import { AppSelect } from '../../../components/common/AppSelect'
import { CheckboxField } from '../../../components/common/CheckboxField'
import LockedSongsDialog from '../../../components/common/lockedSongs/LockedSongsDialog'
import { SingleImagePreviewDialog } from '../../../components/common/SingleImagePreviewDialog'
import { LOCKED_SONG_CALCULATION_EXCLUSION_LABEL } from '../../../constants/lockedSongs'
import { genresQueryOptions, versionsQueryOptions } from '../../../queries/masterData'
import { nameFoldersQueryOptions } from '../../../queries/nameFolders'
import { userLockedSongsQueryOptions, userQueryKeys } from '../../../queries/users'
import { saveStandardRecordFilterSetting } from '../../../repositories/viewSettingsRepository'
import { authSession } from '../../../stores/authSession'
import { useSongsData } from '../../../stores/songsData'
import { publishStandardRecordFilter } from '../../../stores/standardRecordNavigation'
import type {
  PlayerDTO,
  PlayerLockedSongRequest,
  PlayerLockedSongResponseItem,
  UserRecordDTO,
} from '../../../types/api'
import {
  buildOverPowerChartEntries,
  selectOverPowerChartEntries,
  selectOverPowerSongEntries,
} from '../../../usecases/overpower/aggregation'
import { OVER_POWER_THEORETICAL_TARGET } from '../../../usecases/overpower/constants'
import { buildLockedSongsBatchPayload } from '../../../usecases/overpower/lockedSongsBatch'
import {
  buildOverPowerSummaryFromChartEntries,
  buildOverPowerSummaryFromSongEntries,
} from '../../../usecases/overpower/overpowerSummary'
import { buildOverPowerRecordFilter } from '../../../usecases/overpower/recordNavigation'
import type {
  OverPowerAggregationTarget,
  OverPowerSummaryRow,
} from '../../../usecases/overpower/types'
import { toUserFriendlyErrorMessage } from '../../../utils/errorMessage'
import { captureOffscreenRenderedImage } from '../../../utils/offscreenImageCapture'
import { buildDefaultFilter } from '../../../utils/recordFilterDefaults'
import {
  buildUserOverPowerPagePath,
  buildUserProfilePagePath,
  type OverPowerSubPage,
} from '../../../utils/userProfileRoute'
import { scrollToUserProfileContent } from '../../../utils/userProfileScroll'
import LowLevelRowsToggle from './components/LowLevelRowsToggle'
import { OverPowerImageSheet } from './components/OverPowerImageSheet'
import { OverPowerSummaryGraph } from './components/OverPowerSummaryGraph'
import { OverPowerSummaryTable } from './components/OverPowerSummaryTable'
import {
  DEFAULT_OVER_POWER_SUMMARY_VIEW_MODE,
  OVER_POWER_AGGREGATION_TARGET_OPTIONS,
  OVER_POWER_CONTROL_LABELS,
  OVER_POWER_IMAGE_COPY,
  OVER_POWER_IMAGE_PIXEL_RATIO,
  OVER_POWER_IMAGE_WIDTH,
  OVER_POWER_RECORD_NAVIGATION_ERROR_MESSAGE,
  OVER_POWER_SUMMARY_OPTIONS,
  overPowerRecordFilterDimensionBySummaryTab,
  overPowerSubPageBySummaryTab,
  overPowerSummaryTabBySubPage,
} from './constants'
import type {
  OverPowerAggregationTargetOption,
  OverPowerGraphRow,
  OverPowerSummaryOption,
  OverPowerSummaryTab,
  OverPowerSummaryViewMode,
} from './types'
import {
  buildChartRecordsBySummaryTab,
  buildGraphRows,
  type RecordsBySummaryTab,
} from './utils/graphRows'
import { formatOverPowerImageFilename } from './utils/overPowerImageFilename'

type Props = {
  record: UserRecordDTO
  /** 公式OP/OP%を含むプレイヤー情報 */
  player: PlayerDTO
  selectedSubPage: OverPowerSubPage
  username: string
  /** 保存したユーザーのプロフィールカードを最新のOP・OP%へ更新する */
  onLockedSongsSaved: (username: string) => Promise<void>
}

/**
 * ユーザーのOVERPOWERサマリーと分布グラフを表示する。
 *
 * @param props - レコード、プレイヤー情報、選択中サブページ、表示対象ユーザー名。
 * @returns OVER POWER タブの表示要素。
 */
const UserOverPower: Component<Props> = (props) => {
  const { songsResponse: allSongs, ensureSongsLoaded } = useSongsData()
  const genresQuery = createQuery(genresQueryOptions)
  /** @returns 取得済みのジャンル一覧。未取得の場合は undefined。 */
  const genres = () => genresQuery.data
  const versionDataQuery = createQuery(versionsQueryOptions)
  /** @returns 取得済みのバージョン一覧。未取得の場合は undefined。 */
  const versionData = () => versionDataQuery.data
  const nameFoldersQuery = createQuery(nameFoldersQueryOptions)
  /** @returns 取得済みの名前フォルダ一覧。未取得の場合は undefined。 */
  const nameFolders = () => nameFoldersQuery.data
  const [summaryViewMode, setSummaryViewMode] = createSignal<OverPowerSummaryViewMode>(
    DEFAULT_OVER_POWER_SUMMARY_VIEW_MODE
  )
  const [lowLevelRowsExpanded, setLowLevelRowsExpanded] = createSignal(false)
  const selectedSummaryTab = createMemo<OverPowerSummaryTab>(
    () => overPowerSummaryTabBySubPage[props.selectedSubPage]
  )
  const [aggregationTarget, setAggregationTarget] =
    createSignal<OverPowerAggregationTarget>('OP_TARGET')
  const [excludeLockedSongs, setExcludeLockedSongs] = createSignal(true)
  const canManageLockedSongs = createMemo(
    () => authSession.status === 'authenticated' && authSession.user?.username === props.username
  )
  const queryClient = useQueryClient()
  const lockedSongs = createQuery(() =>
    userLockedSongsQueryOptions(props.username, authSession.user?.username ?? null)
  )
  const [lockedSongsEdit, setLockedSongsEdit] = createSignal<{
    username: string
    base: PlayerLockedSongResponseItem[]
  }>()
  const isLockedSongsDialogOpen = () =>
    canManageLockedSongs() && lockedSongsEdit()?.username === props.username
  const [recordNavigationError, setRecordNavigationError] = createSignal('')
  const navigate = useNavigate()
  const location = useLocation()

  onMount(() => {
    ensureSongsLoaded()
  })

  const allChartEntries = createMemo(() => {
    const songs = allSongs()
    const versions = versionData()
    const currentLockedSongs = lockedSongs.data
    if (!songs || !versions || !currentLockedSongs) return []
    return buildOverPowerChartEntries(
      songs.songs,
      props.record.standard,
      versions.versions,
      excludeLockedSongs() ? currentLockedSongs.items : []
    )
  })

  const filteredSongEntries = createMemo(() =>
    aggregationTarget() === 'OP_TARGET' ? selectOverPowerSongEntries(allChartEntries()) : null
  )
  const filteredChartEntries = createMemo(() => {
    const target = aggregationTarget()
    return target === 'OP_TARGET'
      ? (filteredSongEntries() ?? []).map((entry) => entry.currentChart)
      : selectOverPowerChartEntries(allChartEntries(), target)
  })

  const summary = createMemo(() => {
    const songs = allSongs()
    const genreItems = genres()
    const versions = versionData()
    if (!songs || !genreItems || !versions || !lockedSongs.data) return undefined
    const songEntries = filteredSongEntries()
    return songEntries
      ? buildOverPowerSummaryFromSongEntries(
          songEntries,
          filteredChartEntries(),
          versions.versions,
          genreItems
        )
      : buildOverPowerSummaryFromChartEntries(filteredChartEntries(), versions.versions, genreItems)
  })

  const highLevelRows = createMemo(() => summary()?.levels.filter((row) => !row.isLowLevel) ?? [])
  const lowLevelRows = createMemo(() => summary()?.levels.filter((row) => row.isLowLevel) ?? [])
  const displayedLevelRows = createMemo(() =>
    lowLevelRowsExpanded() ? (summary()?.levels ?? []) : highLevelRows()
  )
  const lowLevelChartCount = createMemo(() =>
    lowLevelRows().reduce((sum, row) => sum + row.count, 0)
  )
  const graphRecordsByTab = createMemo<RecordsBySummaryTab | undefined>(() => {
    return buildChartRecordsBySummaryTab(filteredChartEntries())
  })
  const allGraphRows = createMemo<OverPowerGraphRow[]>(() => {
    const currentSummary = summary()
    const recordGroups = graphRecordsByTab()
    if (!currentSummary || !recordGroups) return []
    return buildGraphRows([currentSummary.all], recordGroups.all)
  })
  const genreGraphRows = createMemo<OverPowerGraphRow[]>(() => {
    const currentSummary = summary()
    const recordGroups = graphRecordsByTab()
    if (!currentSummary || !recordGroups) return []
    return buildGraphRows(currentSummary.genres, recordGroups.genres)
  })
  const levelGraphRows = createMemo<OverPowerGraphRow[]>(() => {
    const recordGroups = graphRecordsByTab()
    if (!recordGroups) return []
    return buildGraphRows(displayedLevelRows(), recordGroups.levels)
  })
  const versionGraphRows = createMemo<OverPowerGraphRow[]>(() => {
    const currentSummary = summary()
    const recordGroups = graphRecordsByTab()
    if (!currentSummary || !recordGroups) return []
    return buildGraphRows(currentSummary.versions, recordGroups.versions)
  })
  /** 画面に表示中のカードの集計行。全体カードの後に選択中の表示軸のカードを並べる */
  const displayedGraphRows = createMemo<OverPowerGraphRow[]>(() => {
    const tabRows: Record<OverPowerSummaryTab, OverPowerGraphRow[]> = {
      genres: genreGraphRows(),
      levels: levelGraphRows(),
      versions: versionGraphRows(),
    }
    return [...allGraphRows(), ...tabRows[selectedSummaryTab()]]
  })
  const selectedSummaryOption = createMemo(
    () =>
      OVER_POWER_SUMMARY_OPTIONS.find((option) => option.value === selectedSummaryTab()) ??
      OVER_POWER_SUMMARY_OPTIONS[0]
  )
  const selectedAggregationTargetOption = createMemo(
    () =>
      OVER_POWER_AGGREGATION_TARGET_OPTIONS.find(
        (option) => option.value === aggregationTarget()
      ) ?? OVER_POWER_AGGREGATION_TARGET_OPTIONS[0]
  )
  const countLabel = createMemo(() =>
    aggregationTarget() === 'OP_TARGET' || aggregationTarget() === OVER_POWER_THEORETICAL_TARGET
      ? OVER_POWER_CONTROL_LABELS.songCount
      : OVER_POWER_CONTROL_LABELS.chartCount
  )
  const lockedSongsButtonDisabled = createMemo(
    () => !canManageLockedSongs() || !allSongs() || lockedSongs.isPending || lockedSongs.isError
  )
  const nextSummaryViewMode = createMemo<OverPowerSummaryViewMode>(() =>
    summaryViewMode() === 'table' ? 'graph' : 'table'
  )

  /**
   * 表示中のカードを横3枚ずつ並べた固定幅のシートを一時的に描画し、PNGへ変換する。
   *
   * @returns 生成したPNG画像。
   */
  const captureOverPowerImage = (): Promise<Blob> =>
    captureOffscreenRenderedImage(
      OVER_POWER_IMAGE_WIDTH,
      () => <OverPowerImageSheet playerName={props.player.name} rows={displayedGraphRows()} />,
      { format: 'png', pixelRatio: OVER_POWER_IMAGE_PIXEL_RATIO }
    )

  /**
   * 現在の表示条件と日時からOVER POWER画像のファイル名を生成する。
   *
   * @returns ユーザー名・表示軸・集計対象・日時を含むPNGファイル名。
   */
  const createOverPowerImageFilename = (): string =>
    formatOverPowerImageFilename({
      username: props.username,
      subPage: props.selectedSubPage,
      aggregationTarget: aggregationTarget(),
    })

  /** OVERPOWERサマリーの表示形式をテーブルとグラフの間で切り替える */
  const handleToggleSummaryViewMode = () => {
    setSummaryViewMode(nextSummaryViewMode())
  }

  /** レベル別集計の低レベル帯表示を切り替える */
  const handleToggleLowLevelRows = () => {
    setLowLevelRowsExpanded((expanded) => !expanded)
  }

  /**
   * 表示軸を更新し、対応するOVER POWERサブページへ遷移する。
   *
   * @param option - 選択された表示軸。選択解除時はnull。
   * @returns なし。
   */
  const handleSummaryTabChange = (option: OverPowerSummaryOption | null): void => {
    if (!option) return

    const queryParams = new URLSearchParams(location.search)
    queryParams.delete('page')
    const queryString = queryParams.toString()
    const path = buildUserOverPowerPagePath(
      props.username,
      overPowerSubPageBySummaryTab[option.value]
    )
    navigate(`${path}${queryString ? `?${queryString}` : ''}${location.hash}`)
  }

  /**
   * OVER POWERの集計対象を更新する。
   *
   * @param option - 選択された集計対象。選択解除時はnull。
   * @returns なし。
   */
  const handleAggregationTargetChange = (option: OverPowerAggregationTargetOption | null): void => {
    if (option) setAggregationTarget(option.value)
  }

  /**
   * OVER POWERの表示条件を通常レコードフィルターへ保存して遷移する。
   *
   * @param row - 遷移元のサマリー行。
   * @param useCurrentSummaryTab - 現在の表示軸を分類条件として引き継ぐか。
   * @returns 保存と遷移処理の完了時に解決されるPromise。
   */
  const handleOpenRecords = async (
    row: OverPowerSummaryRow,
    useCurrentSummaryTab: boolean
  ): Promise<void> => {
    const genreItems = genres()
    const versions = versionData()?.versions
    if (!genreItems || !versions) return

    setRecordNavigationError('')
    try {
      const filter = buildOverPowerRecordFilter({
        defaultFilter: buildDefaultFilter(genreItems, versions),
        dimension: useCurrentSummaryTab
          ? overPowerRecordFilterDimensionBySummaryTab[selectedSummaryTab()]
          : 'all',
        rowLabel: row.label,
        aggregationTarget: aggregationTarget(),
        excludeLockedSongs: excludeLockedSongs(),
      })
      await saveStandardRecordFilterSetting(filter)
      publishStandardRecordFilter(props.username, filter)
      navigate(
        `${buildUserProfilePagePath(props.username, 'record_normal')}?sortcol=overpower&sortorder=desc`
      )
      scrollToUserProfileContent()
    } catch (error) {
      setRecordNavigationError(
        toUserFriendlyErrorMessage(error, OVER_POWER_RECORD_NAVIGATION_ERROR_MESSAGE)
      )
    }
  }

  /**
   * ダイアログの開閉を反映する。編集中の再取得で、他の画面の変更を保存差分に含めない。
   *
   * @param open - ダイアログを開く場合は true。
   * @returns なし。
   */
  const handleLockedSongsDialogOpenChange = (open: boolean): void => {
    if (!open) {
      setLockedSongsEdit(undefined)
      return
    }
    const data = lockedSongs.data
    if (!data || !canManageLockedSongs()) return
    setLockedSongsEdit({ username: props.username, base: data.items.map((item) => ({ ...item })) })
  }

  /**
   * 未解禁楽曲設定の差分を保存し、設定とプロフィールカードを更新する。
   *
   * @param nextLockedSongs - 次に保存する未解禁楽曲設定一覧。
   * @returns 保存処理の完了を表すPromise。
   */
  const handleSaveLockedSongs = async (
    nextLockedSongs: PlayerLockedSongRequest[]
  ): Promise<void> => {
    const edit = lockedSongsEdit()
    if (!edit || edit.username !== props.username || !canManageLockedSongs()) return

    const payload = buildLockedSongsBatchPayload(edit.base, nextLockedSongs)
    if (!payload.add && !payload.delete) return

    const { username } = edit
    await updateMyLockedSongsBatch(payload)
    await queryClient.invalidateQueries({ queryKey: userQueryKeys.lockedSongs(username) })
    // 設定は保存済みのため、プロフィールカードの更新失敗を保存エラーとして扱わない。
    await props.onLockedSongsSaved(username).catch(() => undefined)
  }

  return (
    <ErrorBoundary fallback={(err) => <LoadError error={err} />}>
      <Show
        when={
          !allSongs.error &&
          !genresQuery.error &&
          !versionDataQuery.error &&
          (!lockedSongs.error || (isLockedSongsDialogOpen() && lockedSongs.data))
        }
        fallback={
          <LoadError
            error={
              allSongs.error ?? genresQuery.error ?? versionDataQuery.error ?? lockedSongs.error
            }
          />
        }
      >
        <Show when={summary()} fallback={<Loading />}>
          {(currentSummary) => (
            <div class="mx-4 flex flex-col 0 text-sm">
              <div class="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-2">
                <div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0">
                  <AppSelect<OverPowerSummaryOption>
                    options={OVER_POWER_SUMMARY_OPTIONS}
                    optionValue="value"
                    optionTextValue="label"
                    value={selectedSummaryOption()}
                    onChange={handleSummaryTabChange}
                    placeholder="ジャンル"
                    rootClass="w-full sm:w-28"
                    triggerClass="h-10 text-text-muted"
                    contentZIndexClass="z-50"
                    formatLabel={(option) => option.label}
                  />
                  <AppSelect<OverPowerAggregationTargetOption>
                    options={OVER_POWER_AGGREGATION_TARGET_OPTIONS}
                    optionValue="value"
                    optionTextValue="label"
                    value={selectedAggregationTargetOption()}
                    onChange={handleAggregationTargetChange}
                    placeholder={OVER_POWER_CONTROL_LABELS.aggregationTarget}
                    rootClass="w-full sm:w-44"
                    triggerClass="h-10 text-text-muted"
                    triggerId="over-power-aggregation-target"
                    contentZIndexClass="z-50"
                    formatLabel={(option) => option.label}
                  />
                </div>

                <div class="ml-auto flex w-full items-center justify-between gap-1 sm:w-auto sm:justify-start">
                  <div class="flex items-center gap-1">
                    <AppButton
                      variant="surface"
                      size="sm"
                      shape="pill"
                      class="h-10 w-10 shrink-0 focus-visible:ring-offset-2"
                      aria-label={`${
                        nextSummaryViewMode() === 'graph'
                          ? OVER_POWER_CONTROL_LABELS.graph
                          : OVER_POWER_CONTROL_LABELS.table
                      }表示に切り替え`}
                      title={`${
                        nextSummaryViewMode() === 'graph'
                          ? OVER_POWER_CONTROL_LABELS.graph
                          : OVER_POWER_CONTROL_LABELS.table
                      }表示に切り替え`}
                      onClick={handleToggleSummaryViewMode}
                    >
                      <Show
                        when={nextSummaryViewMode() === 'graph'}
                        fallback={<Table2 class="h-5 w-5 shrink-0" aria-hidden="true" />}
                      >
                        <ChartBarBig class="h-5 w-5 shrink-0" aria-hidden="true" />
                      </Show>
                    </AppButton>

                    <SingleImagePreviewDialog
                      captureImage={captureOverPowerImage}
                      createFilename={createOverPowerImageFilename}
                      disabled={summaryViewMode() === 'table' || displayedGraphRows().length === 0}
                      triggerClass={getAppButtonClass({
                        variant: 'surface',
                        size: 'sm',
                        shape: 'pill',
                        class: 'h-10 shrink-0 whitespace-nowrap focus-visible:ring-offset-2',
                      })}
                      triggerIcon={<ImageDown class="h-5 w-5" aria-hidden="true" />}
                      triggerLabel={OVER_POWER_IMAGE_COPY.triggerLabel}
                      title={OVER_POWER_IMAGE_COPY.previewTitle}
                      imageAlt={OVER_POWER_IMAGE_COPY.previewAlt}
                    />
                  </div>

                  <AppButton
                    variant="surface"
                    size="sm"
                    shape="pill"
                    class="h-10 shrink-0 whitespace-nowrap focus-visible:ring-offset-2"
                    aria-label={OVER_POWER_CONTROL_LABELS.lockedSongsSettings}
                    title={OVER_POWER_CONTROL_LABELS.lockedSongsSettings}
                    disabled={lockedSongsButtonDisabled()}
                    onClick={() => handleLockedSongsDialogOpenChange(true)}
                    rightIcon={<LockKeyhole class="h-5 w-5" aria-hidden="true" />}
                  >
                    <span>{OVER_POWER_CONTROL_LABELS.lockedSongs}</span>
                  </AppButton>
                </div>
              </div>

              <CheckboxField
                id="over-power-exclude-locked-songs"
                class="mt-3 self-end"
                checked={excludeLockedSongs()}
                onChange={setExcludeLockedSongs}
                label={LOCKED_SONG_CALCULATION_EXCLUSION_LABEL}
              />

              <Show when={recordNavigationError()}>
                {(message) => (
                  <p class="mt-2 text-sm text-danger" role="alert">
                    {message()}
                  </p>
                )}
              </Show>

              <div class="mt-4">
                <Show
                  when={summaryViewMode() === 'graph'}
                  fallback={
                    <OverPowerSummaryTable
                      rows={[currentSummary().all]}
                      countLabel={countLabel()}
                      onOpenRecords={(row) => void handleOpenRecords(row, false)}
                    />
                  }
                >
                  <OverPowerSummaryGraph
                    rows={allGraphRows()}
                    onOpenRecords={(row) => void handleOpenRecords(row, false)}
                  />
                </Show>
              </div>

              <Show when={selectedSummaryTab() === 'genres'}>
                <div class="mt-4">
                  <Show
                    when={summaryViewMode() === 'graph'}
                    fallback={
                      <OverPowerSummaryTable
                        rows={currentSummary().genres}
                        countLabel={countLabel()}
                        onOpenRecords={(row) => void handleOpenRecords(row, true)}
                      />
                    }
                  >
                    <OverPowerSummaryGraph
                      rows={genreGraphRows()}
                      onOpenRecords={(row) => void handleOpenRecords(row, true)}
                    />
                  </Show>
                </div>
              </Show>

              <Show when={selectedSummaryTab() === 'levels'}>
                <div class="mt-4">
                  <Show when={lowLevelRows().length > 0}>
                    <div class="mb-4">
                      <LowLevelRowsToggle
                        expanded={lowLevelRowsExpanded()}
                        chartCount={lowLevelChartCount()}
                        onClick={handleToggleLowLevelRows}
                      />
                    </div>
                  </Show>
                  <Show
                    when={summaryViewMode() === 'graph'}
                    fallback={
                      <div id="over-power-low-level-summary">
                        <OverPowerSummaryTable
                          rows={displayedLevelRows()}
                          countLabel={countLabel()}
                          onOpenRecords={(row) => void handleOpenRecords(row, true)}
                        />
                      </div>
                    }
                  >
                    <div id="over-power-low-level-summary">
                      <OverPowerSummaryGraph
                        rows={levelGraphRows()}
                        onOpenRecords={(row) => void handleOpenRecords(row, true)}
                      />
                    </div>
                  </Show>
                </div>
              </Show>

              <Show when={selectedSummaryTab() === 'versions'}>
                <div class="mt-4">
                  <Show
                    when={summaryViewMode() === 'graph'}
                    fallback={
                      <OverPowerSummaryTable
                        rows={currentSummary().versions}
                        countLabel={countLabel()}
                        onOpenRecords={(row) => void handleOpenRecords(row, true)}
                      />
                    }
                  >
                    <OverPowerSummaryGraph
                      rows={versionGraphRows()}
                      onOpenRecords={(row) => void handleOpenRecords(row, true)}
                    />
                  </Show>
                </div>
              </Show>

              <Show when={canManageLockedSongs() && allSongs() && lockedSongs.data}>
                <LockedSongsDialog
                  open={isLockedSongsDialogOpen()}
                  songs={allSongs()?.songs ?? []}
                  records={props.record.standard}
                  genres={genres() ?? []}
                  versions={versionData()?.versions ?? []}
                  nameFolders={nameFolders() ?? []}
                  lockedSongs={lockedSongsEdit()?.base ?? []}
                  officialOverPower={props.player.official_overpower}
                  officialOverPowerPercent={props.player.official_overpower_percent}
                  onOpenChange={handleLockedSongsDialogOpenChange}
                  onSaveLockedSongs={handleSaveLockedSongs}
                />
              </Show>
            </div>
          )}
        </Show>
      </Show>
    </ErrorBoundary>
  )
}

export default UserOverPower
