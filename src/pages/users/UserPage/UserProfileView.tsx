import { A, type NavigateOptions, useLocation, useNavigate } from '@solidjs/router'
import ImageOff from 'lucide-solid/icons/image-off'
import History from 'lucide-solid/icons/rotate-ccw-clock'
import type { Accessor, Component } from 'solid-js'
import { createEffect, createMemo, createSignal, For, lazy, on, Show, Suspense } from 'solid-js'
import { LoadError, Loading } from '../../../components'
import { AppIconButton, getAppIconButtonClass } from '../../../components/common/AppButton'
import { AppTabContent, SegmentedTabs, UnderlineTabs } from '../../../components/common/AppTabs'
import { UserNameplate } from '../../../components/common/profile/UserNameplate'
import { UserRecordCard } from '../../../components/common/record/UserRecordCard'
import { PLAY_HISTORY_LABEL, PLAY_HISTORY_ROLES } from '../../../constants/playHistory'
import { RATING_SLOT_COUNT } from '../../../constants/rating'
import {
  createAppMainScrollOffsetRestoreEffect,
  useAppMainScrollRestoration,
} from '../../../hooks/useAppMainScrollRestoration'
import { isFeatureEnabled } from '../../../lib/featureFlags'
import { authSession } from '../../../stores/authSession'
import type { HonorDTO, PlayerDTO, PlayerRecordDTO } from '../../../types/api'
import {
  getAppMainScrollTop,
  saveAppMainScrollOffset,
} from '../../../utils/appMainScrollRestoration'
import {
  calculateCandidateScoreDifference,
  calculateCandidateTargetRating,
} from '../../../utils/candidateScoreDifference'
import { loadChunkWithFrontendReload } from '../../../utils/frontendVersion'
import {
  buildUserOverPowerPagePath,
  buildUserPlayHistoryPagePath,
  buildUserProfilePagePath,
  buildUserStatsPagePath,
  type OverPowerSubPage,
  type ProfilePageQuery,
} from '../../../utils/userProfileRoute'
import { scrollToUserProfileTabsStickyStart } from '../../../utils/userProfileScroll'
import { ProfileAppAnnouncements } from './components/ProfileAppAnnouncements'
import { ProfileComment } from './components/ProfileComment'
import { ProfileFriendAction } from './components/ProfileFriendAction'
import { RatingImagePreviewDialog } from './components/RatingImagePreviewDialog'
import {
  readRatingJacketsVisible,
  saveRatingJacketsVisible,
} from './components/ratingImageOptionsStorage'
import { UserRecordPlaceholderCard } from './components/UserRecordPlaceholderCard'
import type {
  UserPageCourseRecordProfile,
  UserPageRatingProfile,
  UserPageRecordProfile,
} from './UserPage'

const UserRecord = lazy(() => loadChunkWithFrontendReload(() => import('../UserRecord')))
const UserOverPower = lazy(() =>
  loadChunkWithFrontendReload(() => import('../UserOverPower/UserOverPower'))
)
const WorldsendRecord = lazy(() => loadChunkWithFrontendReload(() => import('../WorldsendRecord')))
const CourseRecord = lazy(() => loadChunkWithFrontendReload(() => import('../CourseRecord')))

type Props = {
  profile: UserPageRatingProfile
  recordProfile: Accessor<UserPageRecordProfile | undefined>
  courseRecordProfile: Accessor<UserPageCourseRecordProfile | undefined>
  /** コースレコードの取得失敗。失敗していなければ null または undefined */
  courseRecordError: Accessor<unknown>
  selectedOverPowerSubPage: OverPowerSubPage
  selectedPage: ProfilePageQuery
  username: string
  /** 未解禁曲設定を保存したユーザーのプロフィールを更新する */
  onLockedSongsSaved: (username: string) => Promise<void>
}

const BEST_CANDIDATE_HEADING = 'ベスト枠候補'
const NEW_CANDIDATE_HEADING = '新曲枠候補'
const JACKET_VISIBILITY_LABEL = 'ジャケット画像を非表示'
const HIDE_JACKETS_LABEL = 'ジャケット画像を非表示'
const SHOW_JACKETS_LABEL = 'ジャケット画像を表示'
const PAGE_TAB_OPTIONS = [
  { value: 'rating', label: 'レーティング' },
  { value: 'records', label: 'レコード' },
  { value: 'overpower', label: 'OVER POWER' },
] as const
const RATING_TAB_OPTIONS = [
  { value: 'best', label: 'ベスト枠' },
  { value: 'new', label: '新曲枠' },
] as const
const RECORD_TAB_OPTIONS = [
  { value: 'standard', label: 'STANDARD' },
  { value: 'worldsend', label: "WORLD'S END" },
  { value: 'course', label: 'COURSE' },
] as const

/**
 * レーティングカードのジャケット画像表示を切り替える。
 *
 * @param props - ジャケット画像の表示状態と切り替え処理。
 * @returns ジャケット画像表示を切り替える丸形アイコンボタン。
 */
const JacketVisibilityToggle: Component<{
  showJackets: boolean
  onToggle: () => void
}> = (props) => {
  const actionLabel = () => (props.showJackets ? HIDE_JACKETS_LABEL : SHOW_JACKETS_LABEL)

  return (
    <AppIconButton
      class="rounded-full data-[jackets-hidden=true]:border-action-primary data-[jackets-hidden=true]:bg-action-primary data-[jackets-hidden=true]:text-text-inverse data-[jackets-hidden=true]:hover:bg-action-primary-hover"
      aria-label={JACKET_VISIBILITY_LABEL}
      aria-pressed={!props.showJackets}
      data-jackets-hidden={!props.showJackets}
      title={actionLabel()}
      onClick={props.onToggle}
    >
      <ImageOff class="h-5 w-5" aria-hidden="true" />
    </AppIconButton>
  )
}

/**
 * レーティング対象レコードと候補レコードを一覧表示する。
 *
 * @param props - レーティング対象・候補レコード、候補見出し、候補の目標レーティング。
 * @returns レコードカードの一覧。
 */
const RecordList: Component<{
  records: PlayerRecordDTO[]
  candidates?: PlayerRecordDTO[]
  candidateHeading: string
  candidateTargetRating?: number
  showJackets: boolean
  /** レーティング対象として表示する規定枠数 */
  slotCount: number
}> = (props) => {
  /**
   * 実レコードの後ろに表示する空き枠のインデックスを返す。
   *
   * @returns 実レコード件数から規定枠数までの0始まりインデックス。
   */
  const emptySlotIndexes = (): number[] =>
    Array.from(
      { length: Math.max(props.slotCount - props.records.length, 0) },
      (_, index) => props.records.length + index
    )

  return (
    <div class="mx-4 flex flex-col gap-2">
      <For each={props.records}>
        {(record, i) => (
          <UserRecordCard record={record} index={i()} showJackets={props.showJackets} />
        )}
      </For>
      <For each={emptySlotIndexes()}>{(index) => <UserRecordPlaceholderCard index={index} />}</For>
      <Show when={(props.candidates?.length ?? 0) > 0}>
        <h3 class="mt-4 border-t-2 border-border-strong pt-4 text-base font-bold text-text">
          {props.candidateHeading}
        </h3>
        <For each={props.candidates}>
          {(record, i) => (
            <UserRecordCard
              record={record}
              index={i()}
              showJackets={props.showJackets}
              scoreDifference={
                props.candidateTargetRating === undefined
                  ? undefined
                  : calculateCandidateScoreDifference(
                      record.score,
                      record.const,
                      props.candidateTargetRating
                    )
              }
              useDefaultIndexColor
            />
          )}
        </For>
      </Show>
    </div>
  )
}

/**
 * ユーザープロフィールとレーティング・レコード・OVER POWERの各タブを表示する。
 *
 * @param props - プロフィール表示と各タブの取得状態・選択状態。
 * @returns ユーザープロフィール画面。
 */
export const UserProfileView: Component<Props> = (props) => {
  const [showJackets, setShowJackets] = createSignal(readRatingJacketsVisible())
  /** @returns レコードのプレイ履歴を閲覧できる場合は true。 */
  const canViewPlayHistory = () =>
    authSession.status === 'authenticated' &&
    authSession.user !== null &&
    PLAY_HISTORY_ROLES.includes(authSession.user.account_type)
  const playerInfo = (): PlayerDTO => props.profile.player
  const honors = (): HonorDTO[] => playerInfo().honors
  const bestRecords = (): PlayerRecordDTO[] => props.profile.rating.best
  const bestCandidateRecords = (): PlayerRecordDTO[] => props.profile.rating.best_candidate
  const newRecords = (): PlayerRecordDTO[] => props.profile.rating.new
  const newCandidateRecords = (): PlayerRecordDTO[] => props.profile.rating.new_candidate
  const bestCandidateTargetRating = createMemo(() =>
    calculateCandidateTargetRating(bestRecords().map((record) => record.rating))
  )
  const newCandidateTargetRating = createMemo(() =>
    calculateCandidateTargetRating(newRecords().map((record) => record.rating))
  )
  const recordProfile = () => props.recordProfile()
  /**
   * 現在表示中のユーザーに一致するコースレコードだけを返す。
   *
   * @returns 表示対象ユーザーのコースレコード。取得前または別ユーザーの値ならundefined。
   */
  const courseRecordProfile = () => {
    const profile = props.courseRecordProfile()
    return profile?.username === props.username ? profile : undefined
  }
  const navigate = useNavigate()
  const location = useLocation()
  const [standardReady, setStandardReady] = createSignal(false)
  const [worldsendReady, setWorldsendReady] = createSignal(false)
  const [courseReady, setCourseReady] = createSignal(false)
  const [overPowerReady, setOverPowerReady] = createSignal(false)
  const [pendingSubTabScrollOffset, setPendingSubTabScrollOffset] = createSignal<number>()
  /** タブ一覧の本来の上端。固定表示が始まるスクロール位置の算出に使う */
  let tabsAnchor!: HTMLDivElement
  /**
   * 表示中タブのコンテンツがスクロール復元可能かを返す。
   * レコードは非同期設定の復元と仮想テーブルの描画完了、OVER POWERは集計の表示を待つ。
   *
   * @returns 表示中タブの描画が完了していれば true。
   */
  const isSelectedTabReady = () => {
    switch (props.selectedPage) {
      case 'rating_best':
      case 'rating_new':
        return true
      case 'record_normal':
        return standardReady()
      case 'record_we':
        return worldsendReady()
      case 'record_course':
        return courseReady()
      case 'overpower':
        return overPowerReady()
    }
  }
  useAppMainScrollRestoration(isSelectedTabReady)
  createAppMainScrollOffsetRestoreEffect(
    () => location.pathname,
    isSelectedTabReady,
    pendingSubTabScrollOffset,
    () => setPendingSubTabScrollOffset(undefined)
  )
  /**
   * タブ操作直後の遷移先。
   * ルーター遷移は transition 内で実行され、遅延読み込みするタブの読み込みが終わるまで
   * `props.selectedPage` が更新されないため、タブの選択表示だけ先に切り替える。
   */
  const [pendingPage, setPendingPage] = createSignal<ProfilePageQuery>()
  createEffect(
    on(
      () => props.selectedPage,
      () => setPendingPage(undefined),
      { defer: true }
    )
  )
  /**
   * タブの選択表示に使うページ。
   *
   * @returns 遷移待ちのページ、なければ現在のページ。
   */
  const displayedPage = () => pendingPage() ?? props.selectedPage
  const selectedPageTab = createMemo<'rating' | 'records' | 'overpower'>(() => {
    const page = displayedPage()
    if (page === 'record_normal' || page === 'record_we' || page === 'record_course') {
      return 'records'
    }

    if (page === 'overpower') {
      return 'overpower'
    }

    return 'rating'
  })
  const selectedRatingTab = createMemo<'best' | 'new'>(() =>
    displayedPage() === 'rating_new' ? 'new' : 'best'
  )
  const selectedRecordTab = createMemo<'standard' | 'worldsend' | 'course'>(() => {
    if (displayedPage() === 'record_we') return 'worldsend'
    if (displayedPage() === 'record_course') return 'course'
    return 'standard'
  })

  const forceMountedTabContentClass = 'hidden data-selected:block'
  const [visitedPages, setVisitedPages] = createSignal<ReadonlySet<ProfilePageQuery>>(
    new Set([props.selectedPage])
  )
  /** 一度開いたタブだけを描画し、以後は非表示でも状態を保持する */
  createEffect(() => {
    const page = props.selectedPage
    setVisitedPages((prev) => (prev.has(page) ? prev : new Set(prev).add(page)))
  })
  /**
   * 指定タブを一度でも開いたかを返す。
   *
   * @param page - 判定するタブ。
   * @returns 開いたことがあれば true。
   */
  const hasVisited = (page: ProfilePageQuery): boolean =>
    page === props.selectedPage || visitedPages().has(page)

  /**
   * タブの選択表示を先に切り替えてからプロフィール内のページへ遷移する。
   * 確定済みの現在地と同じURLへの遷移はルーターに無視され、読み込み中の別タブへの遷移が
   * 取り消されないため、その場合は state を変えて最後の選択を確実に反映させる。
   *
   * @param page - 遷移先のページ。
   * @param to - 遷移先のパス。
   * @param options - ルーターへ渡す遷移オプション。
   * @returns なし。
   */
  const navigateToPage = (
    page: ProfilePageQuery,
    to: string,
    options?: Partial<NavigateOptions>
  ) => {
    setPendingPage(page)
    navigate(to, page === props.selectedPage ? { ...options, replace: true, state: {} } : options)
  }

  const buildProfileNavigationTarget = (page: ProfilePageQuery) => {
    const normalizedPath = buildUserProfilePagePath(props.username, page)
    const queryParams = new URLSearchParams(location.search)
    queryParams.delete('page')
    const queryString = queryParams.toString()
    return `${normalizedPath}${queryString ? `?${queryString}` : ''}${location.hash}`
  }

  const buildOverPowerNavigationTarget = (subPage: OverPowerSubPage) => {
    const normalizedPath = buildUserOverPowerPagePath(props.username, subPage)
    const queryParams = new URLSearchParams(location.search)
    queryParams.delete('page')
    const queryString = queryParams.toString()
    return `${normalizedPath}${queryString ? `?${queryString}` : ''}${location.hash}`
  }

  /**
   * タブ切替前の `#app-main` スクロール位置を現在のパスへ保存する。
   * 同一マウント内のタブ遷移では `useBeforeLeave` が発火しない場合があるため、明示的に保存する。
   *
   * @returns なし。
   */
  const saveCurrentProfileScrollPosition = (): void => {
    saveAppMainScrollOffset(location.pathname, getAppMainScrollTop())
  }

  /**
   * 上位タブを切り替え、タブ一覧が固定表示中なら固定され始める位置まで戻す。
   *
   * @param value - 切り替え先の上位タブ。
   * @returns なし。
   */
  const handlePageTabChange = (value: string) => {
    if (value !== 'rating' && value !== 'records' && value !== 'overpower') return

    setPendingSubTabScrollOffset(undefined)
    saveCurrentProfileScrollPosition()
    if (value === 'overpower') {
      navigateToPage('overpower', buildOverPowerNavigationTarget(props.selectedOverPowerSubPage))
    } else {
      // 遷移先のサブタブは選択表示（遷移待ちを含む）ではなく確定済みのページから決める
      const current = props.selectedPage
      const page: ProfilePageQuery =
        value === 'rating'
          ? current === 'rating_new'
            ? 'rating_new'
            : 'rating_best'
          : current === 'record_we' || current === 'record_course'
            ? current
            : 'record_normal'
      navigateToPage(page, buildProfileNavigationTarget(page))
    }

    scrollToUserProfileTabsStickyStart(tabsAnchor)
  }

  /**
   * サブタブへ遷移し、タブ一覧が固定表示中なら固定され始める位置まで戻す。
   *
   * @param page - 遷移先のページ。
   * @returns なし。
   */
  const navigateToSubTab = (page: ProfilePageQuery) => {
    saveCurrentProfileScrollPosition()
    navigateToPage(page, buildProfileNavigationTarget(page), { scroll: false })
    setPendingSubTabScrollOffset(scrollToUserProfileTabsStickyStart(tabsAnchor))
  }

  /**
   * レーティング枠を切り替える。
   *
   * @param value - 切り替え先のレーティング枠。
   * @returns なし。
   */
  const handleRatingTabChange = (value: string) => {
    if (value !== 'best' && value !== 'new') return
    navigateToSubTab(value === 'new' ? 'rating_new' : 'rating_best')
  }

  /**
   * レーティングカードと画像化のジャケット画像表示を変更し、次回以降も同じ状態になるよう保存する。
   *
   * @param visible - ジャケット画像を表示する場合は true。
   * @returns なし。
   */
  const handleShowJacketsChange = (visible: boolean): void => {
    setShowJackets(visible)
    saveRatingJacketsVisible(visible)
  }

  /**
   * レコード種別を切り替える。
   *
   * @param value - 切り替え先のレコード種別。
   * @returns なし。
   */
  const handleRecordTabChange = (value: string) => {
    if (value !== 'standard' && value !== 'worldsend' && value !== 'course') return
    navigateToSubTab(
      value === 'worldsend' ? 'record_we' : value === 'course' ? 'record_course' : 'record_normal'
    )
  }

  return (
    <div class="mb-4 mx-auto w-full max-w-3xl">
      {/* stickyなタブ一覧との兼ね合いで、上下の余白を外枠のmy-4にまとめず、外枠のmb-4とネームプレート側のmt-4に分ける */}
      <div class="mt-4">
        <ProfileAppAnnouncements username={props.username} />
        {/* ネームプレート */}
        <UserNameplate
          playerInfo={playerInfo()}
          honors={honors()}
          rating={props.profile.rating}
          ratingRankUsername={props.username}
          historyHref={buildUserStatsPagePath(props.username)}
          showDisplaySettings={
            authSession.status === 'authenticated' && authSession.user?.username === props.username
          }
          records={recordProfile()?.record.standard}
          footer={
            <Show when={isFeatureEnabled('profile_comment')}>
              <ProfileComment username={props.username} />
            </Show>
          }
        />
        <ProfileFriendAction username={props.username} playerName={playerInfo().name} />
      </div>

      <div ref={tabsAnchor} />
      {/* 切り替え先の読み込み中にページが縮み、スクロール位置が上へずれないよう画面1つ分の高さを確保する */}
      <UnderlineTabs
        value={selectedPageTab()}
        class="mb-4 min-h-dvh"
        onChange={handlePageTabChange}
        options={PAGE_TAB_OPTIONS}
        listClass="sticky top-0 z-10 mb-4 bg-page-pattern px-4 pt-2"
        triggerClass="data-selected:bg-transparent!"
        listAfter={<div class="flex-1" />}
      >
        <AppTabContent value="rating" forceMount class={forceMountedTabContentClass}>
          <SegmentedTabs
            value={selectedRatingTab()}
            onChange={handleRatingTabChange}
            options={RATING_TAB_OPTIONS}
            listClass="rounded-xl"
            listWrapperClass="mx-4 mb-4 flex flex-wrap items-center justify-between gap-3"
            listAside={
              <div class="flex items-center gap-2">
                <JacketVisibilityToggle
                  showJackets={showJackets()}
                  onToggle={() => handleShowJacketsChange(!showJackets())}
                />
                <RatingImagePreviewDialog
                  username={props.username}
                  playerInfo={playerInfo()}
                  honors={honors()}
                  rating={props.profile.rating}
                  showJackets={showJackets()}
                  onShowJacketsChange={handleShowJacketsChange}
                />
              </div>
            }
            triggerClass="p-2"
          >
            <AppTabContent value="best">
              <RecordList
                records={bestRecords()}
                candidates={bestCandidateRecords()}
                candidateHeading={BEST_CANDIDATE_HEADING}
                candidateTargetRating={bestCandidateTargetRating()}
                showJackets={showJackets()}
                slotCount={RATING_SLOT_COUNT.best}
              />
            </AppTabContent>
            <AppTabContent value="new">
              <RecordList
                records={newRecords()}
                candidates={newCandidateRecords()}
                candidateHeading={NEW_CANDIDATE_HEADING}
                candidateTargetRating={newCandidateTargetRating()}
                showJackets={showJackets()}
                slotCount={RATING_SLOT_COUNT.new}
              />
            </AppTabContent>
          </SegmentedTabs>
        </AppTabContent>

        <AppTabContent value="records" forceMount class={forceMountedTabContentClass}>
          <SegmentedTabs
            value={selectedRecordTab()}
            onChange={handleRecordTabChange}
            options={RECORD_TAB_OPTIONS}
            listClass="rounded-xl"
            listWrapperClass="mx-4 mb-4 flex flex-wrap items-center gap-1"
            listAside={
              <Show when={canViewPlayHistory()}>
                <A
                  href={buildUserPlayHistoryPagePath(props.username)}
                  class={getAppIconButtonClass({ size: 'xs', class: 'shrink-0' })}
                  aria-label={PLAY_HISTORY_LABEL}
                  title={PLAY_HISTORY_LABEL}
                >
                  <History class="size-4" aria-hidden="true" />
                </A>
              </Show>
            }
            triggerClass="p-2"
          >
            <AppTabContent value="standard" forceMount class={forceMountedTabContentClass}>
              <Suspense fallback={<Loading />}>
                {/* 遷移中の transition で変わる hasVisited と、子へ渡す値の条件を分ける（Stale read 回避） */}
                <Show when={hasVisited('record_normal')} fallback={<Loading />}>
                  <Show when={recordProfile()} fallback={<Loading />}>
                    {(profile) => (
                      <UserRecord
                        username={profile().username}
                        record={profile().record}
                        active={props.selectedPage === 'record_normal'}
                        onReadyChange={setStandardReady}
                      />
                    )}
                  </Show>
                </Show>
              </Suspense>
            </AppTabContent>
            <AppTabContent value="worldsend" forceMount class={forceMountedTabContentClass}>
              <Suspense fallback={<Loading />}>
                <Show when={hasVisited('record_we')} fallback={<Loading />}>
                  <Show when={recordProfile()} fallback={<Loading />}>
                    {(profile) => (
                      <WorldsendRecord
                        username={profile().username}
                        records={profile().record.worldsend ?? []}
                        active={props.selectedPage === 'record_we'}
                        onReadyChange={setWorldsendReady}
                      />
                    )}
                  </Show>
                </Show>
              </Suspense>
            </AppTabContent>
            <AppTabContent value="course">
              <Suspense fallback={<Loading />}>
                <Show
                  when={!props.courseRecordError()}
                  fallback={<LoadError error={props.courseRecordError()} />}
                >
                  <Show when={courseRecordProfile()} fallback={<Loading />}>
                    {(profile) => (
                      <CourseRecord
                        username={profile().username}
                        records={profile().records.courses}
                        active={props.selectedPage === 'record_course'}
                        onReadyChange={setCourseReady}
                      />
                    )}
                  </Show>
                </Show>
              </Suspense>
            </AppTabContent>
          </SegmentedTabs>
        </AppTabContent>

        <AppTabContent value="overpower" forceMount class={forceMountedTabContentClass}>
          <Suspense fallback={<Loading />}>
            <Show when={hasVisited('overpower')} fallback={<Loading />}>
              <Show when={recordProfile()} fallback={<Loading />}>
                {(profile) => (
                  <UserOverPower
                    record={profile().record}
                    player={playerInfo()}
                    selectedSubPage={props.selectedOverPowerSubPage}
                    username={props.username}
                    onReadyChange={setOverPowerReady}
                    onLockedSongsSaved={props.onLockedSongsSaved}
                  />
                )}
              </Show>
            </Show>
          </Suspense>
        </AppTabContent>
      </UnderlineTabs>
    </div>
  )
}
