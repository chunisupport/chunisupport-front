import { Dialog } from '@kobalte/core/dialog'
import { createQuery, useQueryClient } from '@tanstack/solid-query'
import { createMemo, createSignal, For, onCleanup, Show } from 'solid-js'
import { addMyLockedSong, deleteMyLockedSong } from '../../api/users'
import { AppButton, getAppButtonClass } from '../../components/common/AppButton'
import { AppDialog } from '../../components/common/AppDialog'
import { LockedSongsOpComparison } from '../../components/common/LockedSongsOpComparison'
import { LockedSongToggle } from '../../components/common/LockedSongToggle'
import { RecordDifficultyBadge } from '../../components/common/record/RecordBadges'
import { RecordLampDots } from '../../components/common/record/RecordDisplayParts'
import Loading from '../../components/Loading/Loading'
import { waitForQueryNotifications } from '../../lib/queryClient'
import { userLockedSongsQueryOptions, userProfileSummaryQueryOptions } from '../../queries/users'
import type { PlayerRecordDTO, SongDTO, VersionSummaryDTO } from '../../types/api'
import {
  createLockedSongKey,
  toLockedSongRequests,
} from '../../usecases/overpower/lockedSongsBatch'
import { buildLockedSongsOpComparison } from '../../usecases/overpower/lockedSongsOpComparison'
import { toUserFriendlyErrorMessage } from '../../utils/errorMessage'
import type { LockedSongDiscoveryCandidate } from '../../utils/lockedSongDiscovery'
import { formatInteger, formatTruncatedFixed } from '../../utils/numberFormat'
import {
  LOCKED_SONG_CANDIDATES_COPY as COPY,
  LOCKED_SONG_DISCOVERY_COPY,
} from './lockedSongDiscovery.constants'

/**
 * 通常楽曲とULTIMAの候補を、OP対象レコード付きの横長の選択行で表示する。
 *
 * @param props - ログインユーザー、候補曲、全楽曲・全レコードとその取得状態・バージョン、開閉処理。
 * @returns 本文だけをスクロールする候補楽曲ダイアログ。
 */
export const LockedSongCandidatesDialog = (props: {
  username: string
  candidates: LockedSongDiscoveryCandidate[]
  songs: SongDTO[]
  records: PlayerRecordDTO[]
  /** レコードを取得中なら true。取得中の候補は空でも「候補なし」と表示しない。 */
  recordsLoading: boolean
  /** レコードの取得エラー。 */
  recordsError: unknown
  recordsComplete: boolean
  versions: VersionSummaryDTO[]
  onClose: () => void
}) => {
  const candidateSongCount = createMemo(
    () => new Set(props.candidates.map((candidate) => candidate.song.id)).size
  )
  const queryClient = useQueryClient()
  /**
   * 本人の未解禁楽曲一覧のquery optionsを返す。
   *
   * @returns 閲覧者を本人とした未解禁楽曲のquery options。
   */
  const lockedSongsQueryOptions = () => userLockedSongsQueryOptions(props.username, props.username)
  // 保存結果を反映した一覧を、フォーカス復帰時の再取得で読み込み表示や保存前の値へ戻さない。
  const lockedSongs = createQuery(() => ({
    ...lockedSongsQueryOptions(),
    refetchOnWindowFocus: false,
  }))
  const lockedKeys = createMemo(() => {
    const response = lockedSongs.data
    return response
      ? new Set(response.items.map((item) => createLockedSongKey(item.id, item.is_ultima)))
      : undefined
  })
  const profile = createQuery(() => userProfileSummaryQueryOptions(props.username))
  const opComparison = createMemo(() => {
    if (!props.recordsComplete || profile.isError || lockedSongs.isError) return undefined
    const player = profile.data?.player
    const keys = lockedKeys()
    if (!player || !keys) return undefined
    return buildLockedSongsOpComparison({
      songs: props.songs,
      records: props.records,
      versions: props.versions,
      lockedSongs: toLockedSongRequests([...keys]),
      officialOverPower: player.official_overpower,
      officialOverPowerPercent: player.official_overpower_percent,
    })
  })
  const [savingKey, setSavingKey] = createSignal<string>()
  const [saveError, setSaveError] = createSignal<{ key: string; message: string }>()
  let active = true
  onCleanup(() => {
    active = false
  })

  /**
   * 1件の未解禁状態を保存し、成功時だけ一覧の状態を更新する。
   *
   * @param candidate - 更新する候補曲。
   * @returns 保存処理の完了を表すPromise。
   */
  const toggleLocked = async (candidate: LockedSongDiscoveryCandidate): Promise<void> => {
    const current = lockedKeys()
    if (!current || lockedSongs.isFetching || lockedSongs.isError || savingKey()) return
    const username = props.username
    const key = createLockedSongKey(candidate.song.id, candidate.isUltima)
    const locked = current.has(key)
    setSavingKey(key)
    setSaveError(undefined)
    try {
      const request = { id: candidate.song.id, is_ultima: candidate.isUltima }
      if (locked) await deleteMyLockedSong(request)
      else await addMyLockedSong(request)
      if (active && username === props.username) {
        // 保存前に始まった取得の応答で、保存結果が上書きされないようにする。
        await queryClient.cancelQueries({
          queryKey: lockedSongsQueryOptions().queryKey,
          exact: true,
        })
        queryClient.setQueryData(lockedSongsQueryOptions().queryKey, (previous) =>
          previous
            ? {
                items: locked
                  ? previous.items.filter(
                      (item) => createLockedSongKey(item.id, item.is_ultima) !== key
                    )
                  : [...previous.items, { ...request, title: candidate.song.title }],
              }
            : previous
        )
        await waitForQueryNotifications()
      }
    } catch (error) {
      if (active && username === props.username) {
        setSaveError({
          key,
          message: toUserFriendlyErrorMessage(error, COPY.saveError),
        })
      }
    } finally {
      if (active) setSavingKey(undefined)
    }
  }

  return (
    <AppDialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
      pending={Boolean(savingKey())}
      placement="viewport"
      size="2xl"
      height="viewportFill"
      scroll="fill"
      bodyClass="overscroll-contain rounded border border-border bg-surface"
      footer={
        <div class="mt-4 flex justify-end">
          <Dialog.CloseButton disabled={Boolean(savingKey())} class={getAppButtonClass({})}>
            {COPY.close}
          </Dialog.CloseButton>
        </div>
      }
      header={
        <div class="mb-4 shrink-0 font-sans">
          <Dialog.Title class="text-lg font-bold">{COPY.title}</Dialog.Title>
          <Dialog.Description class="sr-only">{COPY.description}</Dialog.Description>
          <p class="mt-1 text-sm text-text-muted">
            {candidateSongCount()}
            {COPY.songCountUnit}
          </p>
          <Show when={!props.recordsComplete && !props.recordsLoading && !props.recordsError}>
            <p class="mt-2 text-sm text-danger" role="alert">
              {LOCKED_SONG_DISCOVERY_COPY.recordIncomplete}
            </p>
          </Show>
          <Show when={profile.isFetching}>
            <div class="flex justify-center py-2">
              <Loading size="inline" />
            </div>
          </Show>
          <Show when={profile.isError && !profile.isFetching}>
            <div class="mt-2 space-y-2">
              <p class="text-sm text-danger" role="alert">
                {toUserFriendlyErrorMessage(profile.error, COPY.comparisonLoadError)}
              </p>
              <AppButton onClick={() => void profile.refetch()}>{COPY.retry}</AppButton>
            </div>
          </Show>
          <Show when={opComparison()}>
            {(comparison) => (
              <LockedSongsOpComparison comparison={comparison} showGuidance={false} />
            )}
          </Show>
        </div>
      }
    >
      <Show
        when={!props.recordsError}
        fallback={
          <p class="p-4 font-sans text-sm text-danger" role="alert">
            {toUserFriendlyErrorMessage(props.recordsError, COPY.recordLoadError)}
          </p>
        }
      >
        <Show
          when={!lockedSongs.isPending && !props.recordsLoading}
          fallback={
            <div class="flex justify-center p-8">
              <Loading />
            </div>
          }
        >
          <Show
            when={!lockedSongs.isError}
            fallback={
              <div class="space-y-3 p-4">
                <p class="font-sans text-sm text-danger" role="alert">
                  {toUserFriendlyErrorMessage(lockedSongs.error, COPY.loadError)}
                </p>
                <AppButton
                  class="focus-visible:ring-inset"
                  onClick={() => void lockedSongs.refetch()}
                >
                  {COPY.retry}
                </AppButton>
              </div>
            }
          >
            <ul class="divide-y divide-border">
              <For
                each={props.candidates}
                fallback={<li class="p-4 font-sans text-sm text-text-muted">{COPY.empty}</li>}
              >
                {(candidate) => {
                  const key = createLockedSongKey(candidate.song.id, candidate.isUltima)
                  const error = () => (saveError()?.key === key ? saveError()?.message : undefined)
                  const opRecord = createMemo(() => candidate.opTarget?.record ?? undefined)
                  return (
                    <li>
                      <LockedSongToggle
                        songTitle={candidate.song.title}
                        isUltima={candidate.isUltima}
                        locked={lockedKeys()?.has(key) ?? false}
                        disabled={
                          Boolean(savingKey()) || lockedSongs.isFetching || lockedSongs.isError
                        }
                        busy={savingKey() === key}
                        onClick={() => void toggleLocked(candidate)}
                      >
                        <span class="min-w-0 flex-1">
                          <span class="flex min-w-0 items-center gap-1.5">
                            <span class="truncate text-sm font-medium" title={candidate.song.title}>
                              {candidate.song.title}
                            </span>
                            <Show when={candidate.isUltima}>
                              <span class="shrink-0 rounded bg-danger-bg px-1 py-0.5 font-oswald text-xs text-danger">
                                {COPY.ultima}
                              </span>
                            </Show>
                          </span>
                          <span class="block truncate text-xs opacity-70">
                            {candidate.song.artist}
                          </span>
                        </span>
                        <Show
                          when={opRecord()}
                          fallback={
                            <span class="shrink-0 text-xs opacity-70">{COPY.unplayed}</span>
                          }
                        >
                          {(record) => (
                            <div class="shrink-0 space-y-1">
                              <div class="flex items-center justify-end gap-1.5">
                                <RecordDifficultyBadge difficulty={record().difficulty} />
                                <span class="whitespace-nowrap font-oswald text-sm">
                                  <span class="sr-only">
                                    {!candidate.isUltima && COPY.opTarget} {COPY.score}{' '}
                                  </span>
                                  {formatInteger(record().score)}
                                </span>
                                <RecordLampDots record={record()} />
                              </div>
                              <span class="flex items-baseline justify-end gap-1 whitespace-nowrap text-xs">
                                <span class="opacity-70">{COPY.op}</span>
                                <span class="font-oswald">
                                  {formatTruncatedFixed(record().overpower, 2)}
                                </span>
                                <span class="opacity-70" aria-hidden="true">
                                  /
                                </span>
                                <span class="sr-only">{COPY.percent} </span>
                                <span class="font-oswald">
                                  {formatTruncatedFixed(record().overpower_percent, 2)}%
                                </span>
                              </span>
                            </div>
                          )}
                        </Show>
                      </LockedSongToggle>
                      <Show when={error()}>
                        {(message) => (
                          <p class="px-3 pb-2 font-sans text-sm text-danger" role="alert">
                            {message()}
                          </p>
                        )}
                      </Show>
                    </li>
                  )
                }}
              </For>
            </ul>
          </Show>
        </Show>
      </Show>
    </AppDialog>
  )
}
