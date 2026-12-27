import { A, useSearchParams } from '@solidjs/router'
import { useQuery } from '@tanstack/solid-query'
import Swords from 'lucide-solid/icons/swords'
import type { JSX } from 'solid-js'
import { createEffect, createMemo, createSignal, on, onCleanup, Show } from 'solid-js'
import { AppButton } from '../../components/common/AppButton'
import { AppSelect } from '../../components/common/AppSelect'
import { CardTableViewToggle } from '../../components/common/CardTableViewToggle'
import { ChartAttributeFilterPanel } from '../../components/common/ChartAttributeFilterPanel'
import { CheckboxField } from '../../components/common/CheckboxField'
import { SearchTextField } from '../../components/common/SearchTextField'
import { Loading } from '../../components/Loading'
import { FRIEND_VS_PATH, FRIENDS_PATH } from '../../constants/routes'
import { STAFF_ROLES } from '../../constants/staffRoles'
import { getToolLink } from '../../constants/tools'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { friendComparisonQueryOptions } from '../../queries/friendComparisons'
import { friendsQueryOptions } from '../../queries/friends'
import { versionsQueryOptions } from '../../queries/masterData'
import { nameFoldersQueryOptions } from '../../queries/nameFolders'
import { authSession } from '../../stores/authSession'
import { useSongsData } from '../../stores/songsData'
import type { FriendComparisonDifficulty } from '../../types/api'
import {
  getAppMainScrollTop,
  restoreAppMainScrollOffset,
} from '../../utils/appMainScrollRestoration'
import { buildChartStatsAttributesBySongId } from '../../utils/chartStats'
import { toUserFriendlyErrorMessage } from '../../utils/errorMessage'
import type { FriendVsFilter, FriendVsSortKey } from '../../utils/friendVs'
import {
  createDefaultFriendVsFilter,
  filterFriendVsItems,
  isFriendVsFilterActive,
  sortFriendVsItems,
} from '../../utils/friendVs'
import { formatInteger } from '../../utils/numberFormat'
import type { SortDirection } from '../../utils/sortingQuery'
import { FriendVsCardList } from './FriendVsCardList'
import { FriendVsFilterFields } from './FriendVsFilterFields'
import { FriendVsSummary } from './FriendVsSummary'
import { FriendVsTable } from './FriendVsTable'
import {
  FRIEND_VS_COPY,
  FRIEND_VS_DEFAULT_DIFFICULTY,
  FRIEND_VS_DIFFICULTY_OPTIONS,
  FRIEND_VS_RESULT_OPTIONS,
} from './friendVs.constants'

/**
 * 承認済みフレンドとの難易度別スコア比較画面を表示する。
 *
 * @returns フレンド選択と比較結果のツール画面。
 */
const FriendVsPage = (): JSX.Element => {
  const tool = getToolLink(FRIEND_VS_PATH)
  useDocumentTitle(tool.title)
  const [searchParams, setSearchParams] = useSearchParams<{ friend?: string }>()
  const username = () => authSession.user?.username ?? null
  const friends = useQuery(() => friendsQueryOptions(username()))
  const selectedFriend = createMemo(
    () => friends.data?.find((friend) => friend.username === searchParams.friend) ?? null
  )
  const [difficulty, setDifficulty] = createSignal<FriendComparisonDifficulty>(
    FRIEND_VS_DEFAULT_DIFFICULTY
  )
  const [searchQuery, setSearchQuery] = createSignal('')
  const [filter, setFilter] = createSignal<FriendVsFilter>(createDefaultFriendVsFilter())
  const { songsResponse, worldsendSongsResponse, ensureSongsLoaded, ensureWorldsendSongsLoaded } =
    useSongsData()
  /** 公開前の楽曲検索と詳細フィルターを利用できるか */
  const canUseDetailedFilter = createMemo(
    () => authSession.user !== null && STAFF_ROLES.includes(authSession.user.account_type)
  )
  const versionsQuery = useQuery(() => ({
    ...versionsQueryOptions(),
    enabled: canUseDetailedFilter(),
  }))
  const nameFoldersQuery = useQuery(() => ({
    ...nameFoldersQueryOptions(),
    enabled: canUseDetailedFilter(),
  }))
  createEffect(
    on(canUseDetailedFilter, (enabled) => {
      if (!enabled) return
      ensureSongsLoaded()
      ensureWorldsendSongsLoaded()
    })
  )
  const [viewMode, setViewMode] = createSignal<'card' | 'table'>('card')
  const [initialScrollOffset, setInitialScrollOffset] = createSignal(0)
  let restoreFrameId: number | undefined
  let restoreSequence = 0
  const [sortKey, setSortKey] = createSignal<FriendVsSortKey | null>(null)
  const [sortDirection, setSortDirection] = createSignal<SortDirection | null>(null)
  const comparison = useQuery(() =>
    friendComparisonQueryOptions(username(), selectedFriend()?.username ?? null, difficulty())
  )
  const targetSongs = createMemo(
    () => (difficulty() === "WORLD'S END" ? worldsendSongsResponse() : songsResponse())?.songs
  )
  const attributesBySongId = createMemo(() => {
    const songs = targetSongs()
    const versions = versionsQuery.data?.versions
    return songs && versions && buildChartStatsAttributesBySongId(songs, versions)
  })
  const genreOptions = createMemo(() =>
    [
      ...new Set((targetSongs() ?? []).map((song) => song.genre).filter((genre) => genre !== null)),
    ].sort((left, right) => left.localeCompare(right, 'ja'))
  )
  const items = createMemo(() =>
    filterFriendVsItems(comparison.data?.items ?? [], filter(), searchQuery(), attributesBySongId())
  )
  const sortedItems = createMemo(() => sortFriendVsItems(items(), sortKey(), sortDirection()))
  const resetKey = createMemo(
    () =>
      `${selectedFriend()?.username ?? ''}|${difficulty()}|${searchQuery()}|${JSON.stringify(filter())}|${sortKey() ?? ''}|${sortDirection() ?? ''}`
  )

  /**
   * カードと表で共通の並び替え状態を変更する。
   *
   * @param key - 並び替える項目。null はデフォルトの並び。
   * @param direction - 昇順または降順。null はデフォルトの並び。
   * @returns なし。
   */
  const handleSortChange = (key: FriendVsSortKey | null, direction: SortDirection | null): void => {
    setSortKey(key)
    setSortDirection(direction)
  }

  /**
   * カードと表の切り替え前後で画面のスクロール位置を保つ。
   *
   * @returns なし。
   */
  const handleViewModeToggle = (): void => {
    restoreSequence += 1
    const currentSequence = restoreSequence
    if (restoreFrameId !== undefined) cancelAnimationFrame(restoreFrameId)
    const scrollTop = getAppMainScrollTop()

    setInitialScrollOffset(scrollTop)
    setViewMode(viewMode() === 'card' ? 'table' : 'card')

    queueMicrotask(() => {
      if (currentSequence !== restoreSequence) return
      restoreAppMainScrollOffset(scrollTop)
      restoreFrameId = requestAnimationFrame(() => {
        if (currentSequence !== restoreSequence) return
        restoreAppMainScrollOffset(scrollTop)
        restoreFrameId = undefined
      })
    })
  }

  onCleanup(() => {
    restoreSequence += 1
    if (restoreFrameId !== undefined) cancelAnimationFrame(restoreFrameId)
  })

  return (
    <div class="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4">
      <header class="flex items-start gap-3">
        <span class="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-muted">
          <Swords class="h-5 w-5 text-action-primary" aria-hidden="true" />
        </span>
        <div>
          <h1 class="text-2xl font-semibold">{tool.title}</h1>
          <p class="mt-1 font-sans text-sm text-text-muted">{tool.description}</p>
        </div>
      </header>

      <Show
        when={!friends.isLoading}
        fallback={
          <div class="h-24">
            <Loading ariaLabel={FRIEND_VS_COPY.loadingFriends} />
          </div>
        }
      >
        <Show
          when={!friends.isError}
          fallback={
            <div class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger-border bg-danger-bg p-4 text-sm text-danger">
              <span class="min-w-0">{toUserFriendlyErrorMessage(friends.error)}</span>
              <AppButton size="sm" onClick={() => friends.refetch()}>
                {FRIEND_VS_COPY.reload}
              </AppButton>
            </div>
          }
        >
          <Show
            when={(friends.data?.length ?? 0) > 0}
            fallback={
              <p class="rounded-lg border border-border bg-surface p-6 text-sm text-text-muted">
                {FRIEND_VS_COPY.noFriends}{' '}
                <A href={FRIENDS_PATH} class="text-link underline">
                  {FRIEND_VS_COPY.openFriends}
                </A>
              </p>
            }
          >
            <div class="grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2">
              <AppSelect
                options={friends.data ?? []}
                optionValue="username"
                optionTextValue="username"
                value={selectedFriend()}
                onChange={(friend) => setSearchParams({ friend: friend?.username })}
                label={FRIEND_VS_COPY.selectFriend}
                formatLabel={(friend) => friend.player_name || `@${friend.username}`}
                formatItemDescription={(friend) => friend.player_name && `@${friend.username}`}
                placeholder={FRIEND_VS_COPY.selectPrompt}
                rootClass="font-sans"
                contentClass="font-sans"
              />
              <AppSelect<FriendComparisonDifficulty>
                options={[...FRIEND_VS_DIFFICULTY_OPTIONS]}
                value={difficulty()}
                onChange={(value) => value && setDifficulty(value)}
                label={FRIEND_VS_COPY.selectDifficulty}
              />
            </div>

            <Show
              when={selectedFriend()}
              fallback={
                <p class="rounded-lg border border-border bg-surface p-6 text-sm text-text-muted">
                  {FRIEND_VS_COPY.selectPrompt}
                </p>
              }
            >
              <Show
                when={!comparison.isLoading}
                fallback={
                  <div class="h-40">
                    <Loading ariaLabel={FRIEND_VS_COPY.loadingComparison} />
                  </div>
                }
              >
                <Show
                  when={!comparison.isError}
                  fallback={
                    <div class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger-border bg-danger-bg p-4 text-sm text-danger">
                      <span class="min-w-0">{toUserFriendlyErrorMessage(comparison.error)}</span>
                      <AppButton size="sm" onClick={() => comparison.refetch()}>
                        {FRIEND_VS_COPY.reload}
                      </AppButton>
                    </div>
                  }
                >
                  <Show when={comparison.data}>
                    {(data) => (
                      <>
                        <FriendVsSummary comparison={data()} />
                        <div class="flex flex-wrap items-end justify-between gap-3">
                          <h2 class="text-lg font-semibold">
                            {FRIEND_VS_COPY.scoreTable}{' '}
                            <span class="font-jost text-sm text-text-muted">
                              {formatInteger(items().length)}
                            </span>
                          </h2>
                          <div
                            class={
                              canUseDetailedFilter()
                                ? 'flex w-full min-w-0 items-end gap-2 sm:w-auto sm:flex-1 sm:max-w-md'
                                : 'flex flex-wrap items-end gap-2'
                            }
                          >
                            <Show
                              when={canUseDetailedFilter()}
                              fallback={
                                <>
                                  <CheckboxField
                                    id="friend-vs-exclude-unplayed"
                                    class="h-[38px]"
                                    checked={filter().excludeUnplayed}
                                    onChange={(excludeUnplayed) =>
                                      setFilter((current) => ({ ...current, excludeUnplayed }))
                                    }
                                    label={FRIEND_VS_COPY.excludeUnplayed}
                                  />
                                  <AppSelect
                                    options={[...FRIEND_VS_RESULT_OPTIONS]}
                                    optionValue="value"
                                    optionTextValue="label"
                                    value={FRIEND_VS_RESULT_OPTIONS.find(
                                      (option) => option.value === filter().result
                                    )}
                                    onChange={(option) =>
                                      option &&
                                      setFilter((current) => ({ ...current, result: option.value }))
                                    }
                                    label={FRIEND_VS_COPY.selectResult}
                                    rootClass="w-28"
                                    formatLabel={(option) => option.label}
                                  />
                                </>
                              }
                            >
                              <div class="flex min-w-0 flex-1 items-end">
                                <SearchTextField
                                  id="friend-vs-search"
                                  class="min-w-0 flex-1"
                                  frameClass="rounded-l border-r-0"
                                  ariaLabel={FRIEND_VS_COPY.searchLabel}
                                  value={searchQuery()}
                                  placeholder={FRIEND_VS_COPY.searchPlaceholder}
                                  active={searchQuery().length > 0}
                                  onChange={setSearchQuery}
                                />
                                <ChartAttributeFilterPanel
                                  idPrefix="friend-vs"
                                  filters={filter()}
                                  onChange={setFilter}
                                  createDefault={createDefaultFriendVsFilter}
                                  isActive={isFriendVsFilterActive}
                                  genres={genreOptions()}
                                  versions={versionsQuery.data?.versions ?? []}
                                  nameFolders={nameFoldersQuery.data ?? []}
                                  showConstFilter={difficulty() !== "WORLD'S END"}
                                >
                                  {(draft, update) => (
                                    <FriendVsFilterFields filter={draft()} onChange={update} />
                                  )}
                                </ChartAttributeFilterPanel>
                              </div>
                            </Show>
                            <CardTableViewToggle
                              viewMode={viewMode()}
                              onClick={handleViewModeToggle}
                            />
                          </div>
                        </div>
                        <Show
                          when={items().length > 0}
                          fallback={
                            <p class="rounded-lg border border-border bg-surface p-6 text-center text-sm text-text-muted">
                              {FRIEND_VS_COPY.emptyCharts}
                            </p>
                          }
                        >
                          <Show
                            when={viewMode() === 'card'}
                            fallback={
                              <FriendVsTable
                                items={sortedItems()}
                                difficulty={difficulty()}
                                resetKey={resetKey()}
                                initialScrollOffset={initialScrollOffset}
                                sortKey={sortKey()}
                                sortDirection={sortDirection()}
                                onSortChange={handleSortChange}
                              />
                            }
                          >
                            <FriendVsCardList
                              items={sortedItems()}
                              difficulty={difficulty()}
                              resetKey={resetKey()}
                              initialScrollOffset={initialScrollOffset}
                              sortKey={sortKey()}
                              sortDirection={sortDirection()}
                              onSortChange={handleSortChange}
                            />
                          </Show>
                        </Show>
                      </>
                    )}
                  </Show>
                </Show>
              </Show>
            </Show>
          </Show>
        </Show>
      </Show>
    </div>
  )
}

export default FriendVsPage
