import { useNavigate } from '@solidjs/router'
import { createQuery } from '@tanstack/solid-query'
import type { Component } from 'solid-js'
import { createEffect, createMemo, createSignal, ErrorBoundary, Show } from 'solid-js'
import { unwrap } from 'solid-js/store'
import { LoadError, Loading, PlayerDataEmptyState } from '../../../components'
import { showErrorToast } from '../../../components/common/AppToast'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { goalsListQueryOptions } from '../../../queries/goalsList'
import type {
  GoalCreateRequest,
  GoalDTO,
  GoalGroupDTO,
  GoalUpdateRequest,
} from '../../../types/api'
import { toUserFriendlyErrorMessage } from '../../../utils/errorMessage'
import { GoalGroupsManageDialog } from './components/list/GoalGroupsManageDialog'
import { GoalsListContent } from './components/list/GoalsListContent'
import { GoalsListDialogs } from './components/list/GoalsListDialogs'
import {
  buildGoalReorderAnnouncement,
  GOAL_COPY_ERROR_MESSAGE,
  GOAL_DELETE_ERROR_MESSAGE,
  GOAL_GROUP_COPY,
  GOAL_REORDER_ERROR_MESSAGE,
  GOALS_LIMIT,
  type GoalGroupDisplayMode,
  RECORD_NAVIGATION_ERROR_MESSAGE,
} from './constants'
import {
  buildGoalGroupViews,
  moveDeletedGroupGoalsToUngrouped,
  moveGoalGroup,
  orderGoalsByPersistedGroupOrder,
  resolveCyclicGoalGroupId,
  UNGROUPED_GOALS_LABEL,
} from './goalGroupsModel'
import { moveGoal } from './goalOrder'
import { saveGoalRecordFilterAndBuildPath } from './goalsListNavigation'
import {
  buildGoalsWithProgress,
  resolveDraftGoalProgress as resolveDraftGoalProgressFromData,
  resolveGoalAllCount,
  resolveGoalOverPowerChartMax,
} from './goalsListProgress'
import {
  copyGoalRequest,
  createGoalGroupRequest,
  deleteGoalGroupRequest,
  deleteGoalRequest,
  reorderGoalGroupsRequest,
  reorderGoalsRequest,
  saveGoalRequest,
  updateGoalGroupRequest,
} from './goalsListResource'

const GoalsList: Component = () => {
  const navigate = useNavigate()
  const [formOpen, setFormOpen] = createSignal(false)
  const [groupsManageOpen, setGroupsManageOpen] = createSignal(false)
  const [deleteOpen, setDeleteOpen] = createSignal(false)
  const [editingGoal, setEditingGoal] = createSignal<GoalDTO | undefined>(undefined)
  const [deletingGoal, setDeletingGoal] = createSignal<GoalDTO | undefined>(undefined)
  const [isSaving, setIsSaving] = createSignal(false)
  const [isDeleting, setIsDeleting] = createSignal(false)
  const [copyingGoal, setCopyingGoal] = createSignal<GoalDTO | undefined>(undefined)
  const [isReordering, setIsReordering] = createSignal(false)
  const [isGroupMutating, setIsGroupMutating] = createSignal(false)
  const [reorderAnnouncement, setReorderAnnouncement] = createSignal('')
  const [formError, setFormError] = createSignal('')
  const [groupError, setGroupError] = createSignal('')
  const [selectedGroupId, setSelectedGroupId] = createSignal<number | null>(null)
  const [groupDisplayMode, setGroupDisplayMode] = createSignal<GoalGroupDisplayMode>('horizontal')

  const goalsListQuery = createQuery(() =>
    goalsListQueryOptions(() => navigate('/login', { replace: true }))
  )
  /**
   * 目標一覧画面の表示データを返す。
   * queryのデータはstoreのプロキシになるため、大量の楽曲・レコードは追跡しない素のオブジェクトで読む。
   *
   * @returns 取得済みの表示データ。未取得の場合は undefined。
   */
  const resource = () => unwrap(goalsListQuery.data)

  const goalWithProgress = createMemo(() => buildGoalsWithProgress(resource()))
  const [orderedGoals, setOrderedGoals] = createSignal(goalWithProgress())
  const [orderedGroups, setOrderedGroups] = createSignal<GoalGroupDTO[]>([])
  let hasInitializedGroupSelection = false

  /**
   * 目標のコピーAPIが処理中か判定する。
   *
   * @returns コピー処理中ならtrue。
   */
  const isCopying = (): boolean => copyingGoal() !== undefined

  createEffect(() => {
    setOrderedGoals(orderGoalsByPersistedGroupOrder(goalWithProgress()))
  })

  createEffect(() => {
    const groups = resource()?.groups
    if (!groups) return
    setOrderedGroups([...groups].sort((left, right) => left.sort_order - right.sort_order))
  })

  const groupViews = createMemo(() => buildGoalGroupViews(orderedGroups(), orderedGoals()))
  const currentGroupView = createMemo(() => {
    const views = groupViews()
    return (
      views.find(({ groupId }) => groupId === selectedGroupId()) ??
      views[0] ?? { groupId: null, name: UNGROUPED_GOALS_LABEL, goals: [] }
    )
  })

  createEffect(() => {
    const data = resource()
    if (!data) return
    const views = groupViews()
    if (!hasInitializedGroupSelection) {
      const firstGroup = [...data.groups].sort(
        (left, right) => left.sort_order - right.sort_order
      )[0]
      setSelectedGroupId(firstGroup?.id ?? null)
      hasInitializedGroupSelection = true
      return
    }
    if (!views.some(({ groupId }) => groupId === selectedGroupId())) {
      setSelectedGroupId(views[0]?.groupId ?? null)
    }
  })

  /**
   * 現在の対象条件に一致する譜面数または楽曲数を取得する。
   *
   * @param attributes - 件数を確認する対象条件。
   * @param achievementType - 集約単位を決める目標種別。
   * @param achievementParams - 到達可能譜面数の解決に使う成果パラメータ。
   * @returns 条件に一致する譜面数または楽曲数。
   */
  const resolveAllCount = (
    attributes: GoalCreateRequest['attributes'],
    achievementType?: GoalCreateRequest['achievement_type'],
    achievementParams?: GoalCreateRequest['achievement_params']
  ) => {
    return resolveGoalAllCount(resource(), attributes, achievementType, achievementParams)
  }

  /**
   * 現在の対象譜面条件で到達可能なOVER POWER合計最大値を取得する。
   *
   * @param attributes - 最大値を確認する対象条件。
   * @returns 譜面ごとの最大OVER POWER合計値。
   */
  const resolveOverPowerChartMax = (attributes: GoalCreateRequest['attributes']) => {
    return resolveGoalOverPowerChartMax(resource(), attributes)
  }

  /**
   * 目標フォームの下書き内容から現在のプレイヤーレコードに基づく進捗を算出する。
   *
   * @param draftGoal - フォーム入力中の目標内容。
   * @returns 実際の目標カードと同じ計算で作った進捗情報。
   */
  const resolveDraftGoalProgress = (draftGoal: GoalCreateRequest) => {
    return resolveDraftGoalProgressFromData(resource(), draftGoal)
  }

  useDocumentTitle('目標')

  const openCreateDialog = () => {
    setEditingGoal(undefined)
    setFormError('')
    setFormOpen(true)
  }

  /**
   * 指定方向へ目標グループを循環切替する。
   *
   * @param offset - 前後どちらへ切り替えるか。
   * @returns なし。
   */
  const changeSelectedGroup = (offset: -1 | 1): void => {
    setSelectedGroupId(resolveCyclicGoalGroupId(groupViews(), selectedGroupId(), offset))
  }

  const handleEdit = (goal: GoalDTO) => {
    setEditingGoal(goal)
    setFormError('')
    setFormOpen(true)
  }

  /**
   * 指定した目標を同じグループへ複製する。
   *
   * @param goal - 複製元の目標。
   * @returns 複製完了後に解決されるPromise。
   */
  const handleCopy = async (goal: GoalDTO): Promise<void> => {
    if (isCopying() || (resource()?.goals.length ?? 0) >= GOALS_LIMIT) return

    setCopyingGoal(goal)
    try {
      await copyGoalRequest(goal)
      // 通信待ちで保存中表示が残らないよう、再取得の完了は待たない。
      void goalsListQuery.refetch()
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, GOAL_COPY_ERROR_MESSAGE))
    } finally {
      setCopyingGoal(undefined)
    }
  }

  const handleDeleteAsk = (goal: GoalDTO) => {
    setDeletingGoal(goal)
    setDeleteOpen(true)
  }

  /**
   * 目標の未達成条件を保存し、ログインユーザーの通常レコード画面へ遷移する。
   *
   * @param goal - フィルターへ変換する目標。
   * @returns 保存と遷移の完了後に解決される Promise。
   */
  const handleOpenUnachievedRecords = async (goal: GoalDTO): Promise<void> => {
    const data = resource()
    if (!data) return

    try {
      const path = await saveGoalRecordFilterAndBuildPath(data, goal)
      navigate(path)
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, RECORD_NAVIGATION_ERROR_MESSAGE))
    }
  }

  /**
   * 目標フォームダイアログの開閉状態を更新する。
   *
   * @param open - 次のダイアログ表示状態。
   * @returns なし。
   */
  const handleFormOpenChange = (open: boolean): void => {
    if (!open) {
      setFormError('')
    }
    setFormOpen(open)
  }

  const handleSave = async (payload: GoalCreateRequest | GoalUpdateRequest) => {
    setFormError('')
    setIsSaving(true)
    try {
      const goal = editingGoal()
      await saveGoalRequest(goal, payload)
      // 通信待ちで保存中表示が残らないよう、再取得の完了は待たない。
      void goalsListQuery.refetch()
      setFormOpen(false)
      setEditingGoal(undefined)
    } catch (error) {
      setFormError(toUserFriendlyErrorMessage(error, '保存に失敗しました。'))
    } finally {
      setIsSaving(false)
    }
  }

  /** 確認中の目標を削除する。失敗時はダイアログから再試行できる。
   * @returns 削除処理の終了時に解決する Promise。
   */
  const handleDelete = async (): Promise<void> => {
    const goal = deletingGoal()
    if (!goal) return

    setIsDeleting(true)
    try {
      await deleteGoalRequest(goal)
      // 通信待ちで保存中表示が残らないよう、再取得の完了は待たない。
      void goalsListQuery.refetch()
      setDeleteOpen(false)
      setDeletingGoal(undefined)
    } catch (error) {
      showErrorToast(toUserFriendlyErrorMessage(error, GOAL_DELETE_ERROR_MESSAGE))
    } finally {
      setIsDeleting(false)
    }
  }

  /**
   * 目標カードを画面上で即時に並び替え、APIへ表示順を保存する。
   *
   * @param groupId - 並び替える目標が属するグループID。
   * @param activeId - 移動する目標ID。
   * @param overId - 移動先の目標ID。
   * @returns なし。
   */
  const handleReorder = (groupId: number | null, activeId: number, overId: number): void => {
    if (isReordering() || isCopying() || isGroupMutating() || activeId === overId) return

    const groupView = groupViews().find((view) => view.groupId === groupId)
    if (!groupView) return

    const previousGoals = orderedGoals()
    const previousGroupGoals = groupView.goals
    const nextGroupGoals = moveGoal(previousGroupGoals, activeId, overId)
    if (nextGroupGoals.every(({ goal }, index) => goal.id === previousGroupGoals[index]?.goal.id)) {
      return
    }
    let nextGroupIndex = 0
    const nextGoals = previousGoals.map((item) =>
      item.goal.group_id === groupId ? nextGroupGoals[nextGroupIndex++] : item
    )

    setOrderedGoals(nextGoals)
    const movedIndex = nextGroupGoals.findIndex(({ goal }) => goal.id === activeId)
    const movedGoal = nextGroupGoals[movedIndex]?.goal
    if (movedGoal) {
      setReorderAnnouncement(
        buildGoalReorderAnnouncement(movedGoal.title, movedIndex + 1, nextGroupGoals.length)
      )
    }
    setIsReordering(true)

    void reorderGoalsRequest(
      groupId,
      nextGroupGoals.map(({ goal }) => goal)
    )
      .catch((error: unknown) => {
        setOrderedGoals(previousGoals)
        showErrorToast(toUserFriendlyErrorMessage(error, GOAL_REORDER_ERROR_MESSAGE))
      })
      .finally(() => {
        setIsReordering(false)
      })
  }

  /**
   * 目標グループを作成し、作成したグループへ表示を切り替える。
   *
   * @param name - 作成するグループ名。
   * @returns 作成完了後に解決されるPromise。
   */
  const handleCreateGroup = async (name: string): Promise<void> => {
    setGroupError('')
    setIsGroupMutating(true)
    try {
      const group = await createGoalGroupRequest(name)
      setOrderedGroups((groups) => [...groups, group])
      setSelectedGroupId(group.id)
    } catch (error) {
      setGroupError(toUserFriendlyErrorMessage(error, GOAL_GROUP_COPY.createError))
      throw error
    } finally {
      setIsGroupMutating(false)
    }
  }

  /**
   * 目標グループ名を更新する。
   *
   * @param group - 更新対象のグループ。
   * @param name - 更新後のグループ名。
   * @returns 更新完了後に解決されるPromise。
   */
  const handleUpdateGroup = async (group: GoalGroupDTO, name: string): Promise<void> => {
    setGroupError('')
    setIsGroupMutating(true)
    try {
      const updated = await updateGoalGroupRequest(group, name)
      setOrderedGroups((groups) => groups.map((item) => (item.id === updated.id ? updated : item)))
    } catch (error) {
      setGroupError(toUserFriendlyErrorMessage(error, GOAL_GROUP_COPY.updateError))
      throw error
    } finally {
      setIsGroupMutating(false)
    }
  }

  /**
   * 目標グループを削除し、所属目標を未分類へ移動する。
   *
   * @param group - 削除するグループ。
   * @returns 削除完了後に解決されるPromise。
   */
  const handleDeleteGroup = async (group: GoalGroupDTO): Promise<void> => {
    setGroupError('')
    setIsGroupMutating(true)
    try {
      await deleteGoalGroupRequest(group)
      setOrderedGroups((groups) => groups.filter(({ id }) => id !== group.id))
      setOrderedGoals((goals) => moveDeletedGroupGoalsToUngrouped(goals, group.id))
      if (selectedGroupId() === group.id) setSelectedGroupId(null)
    } catch (error) {
      setGroupError(toUserFriendlyErrorMessage(error, GOAL_GROUP_COPY.deleteError))
      throw error
    } finally {
      setIsGroupMutating(false)
    }
  }

  /**
   * グループを画面上で即時に並び替え、APIへ保存する。
   *
   * @param activeId - 移動するグループID。
   * @param overId - 移動先のグループID。
   * @returns なし。
   */
  const handleReorderGroups = (activeId: number, overId: number): void => {
    if (isGroupMutating() || activeId === overId) return
    const previousGroups = orderedGroups()
    const nextGroups = moveGoalGroup(previousGroups, activeId, overId)
    if (nextGroups.every(({ id }, index) => id === previousGroups[index]?.id)) return

    setGroupError('')
    setOrderedGroups(nextGroups)
    setIsGroupMutating(true)
    void reorderGoalGroupsRequest(nextGroups)
      .catch((error: unknown) => {
        setOrderedGroups(previousGroups)
        setGroupError(toUserFriendlyErrorMessage(error, GOAL_GROUP_COPY.reorderError))
      })
      .finally(() => setIsGroupMutating(false))
  }

  return (
    <ErrorBoundary fallback={(err) => <LoadError error={err} />}>
      <Show when={!goalsListQuery.isError} fallback={<LoadError error={goalsListQuery.error} />}>
        <Show when={!goalsListQuery.isPending} fallback={<Loading />}>
          <Show when={!resource()?.noPlayerData} fallback={<PlayerDataEmptyState />}>
            <GoalsListContent
              goalsCount={resource()?.goals.length ?? 0}
              groupView={currentGroupView()}
              groupViews={groupViews()}
              groupDisplayMode={groupDisplayMode()}
              isReordering={isReordering()}
              isCopying={isCopying()}
              copyingGroupId={copyingGoal()?.group_id}
              reorderAnnouncement={reorderAnnouncement()}
              onCreate={openCreateDialog}
              onManageGroups={() => {
                setGroupError('')
                setGroupsManageOpen(true)
              }}
              onPreviousGroup={() => changeSelectedGroup(-1)}
              onNextGroup={() => changeSelectedGroup(1)}
              onGroupDisplayModeChange={setGroupDisplayMode}
              onEdit={handleEdit}
              onCopy={(selectedGoal) => {
                void handleCopy(selectedGoal)
              }}
              onDelete={handleDeleteAsk}
              onOpenRecords={(selectedGoal) => {
                void handleOpenUnachievedRecords(selectedGoal)
              }}
              onReorder={handleReorder}
            />

            <GoalsListDialogs
              data={resource()}
              formOpen={formOpen()}
              initialGroupId={selectedGroupId()}
              groups={orderedGroups()}
              deleteOpen={deleteOpen()}
              editingGoal={editingGoal()}
              deletingGoal={deletingGoal()}
              isSaving={isSaving()}
              isDeleting={isDeleting()}
              formError={formError()}
              onFormOpenChange={handleFormOpenChange}
              onDeleteOpenChange={setDeleteOpen}
              onSave={handleSave}
              onDeleteConfirm={() => {
                void handleDelete()
              }}
              resolveAllCount={resolveAllCount}
              resolveOverPowerChartMax={resolveOverPowerChartMax}
              resolveDraftGoalProgress={resolveDraftGoalProgress}
            />

            <GoalGroupsManageDialog
              open={groupsManageOpen()}
              groups={orderedGroups()}
              isMutating={isGroupMutating()}
              errorMessage={groupError()}
              onOpenChange={setGroupsManageOpen}
              onCreate={handleCreateGroup}
              onUpdate={handleUpdateGroup}
              onDelete={handleDeleteGroup}
              onReorder={handleReorderGroups}
            />
          </Show>
        </Show>
      </Show>
    </ErrorBoundary>
  )
}

export default GoalsList
