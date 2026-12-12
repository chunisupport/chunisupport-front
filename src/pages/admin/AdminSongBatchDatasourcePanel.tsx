import { Collapsible } from '@kobalte/core/collapsible'
import { TextField } from '@kobalte/core/text-field'
import { useMutation, useQuery, useQueryClient } from '@tanstack/solid-query'
import Database from 'lucide-solid/icons/database'
import Pencil from 'lucide-solid/icons/pencil'
import type { JSX } from 'solid-js'
import { createMemo, createSignal, For, Show } from 'solid-js'
import { updateSongBatchDatasource } from '../../api/songBatch'
import { Loading } from '../../components'
import { AppButton } from '../../components/common/AppButton'
import { AppDialog } from '../../components/common/AppDialog'
import { AppDisclosureTrigger } from '../../components/common/AppDisclosureTrigger'
import { AppSwitch } from '../../components/common/AppSwitch'
import { showSuccessToast } from '../../components/common/AppToast'
import { waitForQueryNotifications } from '../../lib/queryClient'
import { songBatchDatasourcesQueryOptions } from '../../queries/songBatch'
import type {
  SongBatchDatasourceDTO,
  SongBatchDatasourceType,
  UpdateSongBatchDatasourceRequest,
} from '../../types/api'
import { toUserFriendlyErrorMessage } from '../../utils/errorMessage'
import { formatJstDateTime } from '../../utils/jstDateTime'
import {
  SONG_BATCH_DATASOURCE_COPY as COPY,
  SONG_BATCH_DATASOURCE_LABELS,
  SONG_BATCH_DATASOURCE_LOCATION_LABELS,
} from './adminBatch.constants'
import { canSetDatasourceEnabled } from './adminBatchDatasource'
import { ADMIN_TEXT_INPUT_CLASS } from './adminPage.constants'

/** 取得先の最大文字数。API の上限に合わせる */
const LOCATION_MAX_LENGTH = 500

type DatasourceEditFormProps = {
  datasource: SongBatchDatasourceDTO
  saving: boolean
  onCancel: () => void
  onSave: (
    type: SongBatchDatasourceType,
    request: UpdateSongBatchDatasourceRequest
  ) => Promise<unknown>
}

/**
 * データソース1件の設定をダイアログ内で編集するフォーム。
 *
 * @param props - 編集対象のデータソース、保存中状態、キャンセル・保存ハンドラー。
 * @returns 有効切り替えスイッチ（任意データソースのみ）と取得先入力欄を含むフォーム。
 */
const DatasourceEditForm = (props: DatasourceEditFormProps): JSX.Element => {
  const [enabled, setEnabled] = createSignal(props.datasource.enabled)
  const [location, setLocation] = createSignal(props.datasource.location ?? '')
  const [error, setError] = createSignal('')

  const name = () => SONG_BATCH_DATASOURCE_LABELS[props.datasource.type]
  const isLocationRequired = () =>
    props.datasource.location !== null || !canSetDatasourceEnabled(props.datasource, enabled())
  const isChanged = createMemo(
    () =>
      enabled() !== props.datasource.enabled ||
      location().trim() !== (props.datasource.location ?? '')
  )

  /**
   * 編集中の設定を保存し、成功時はトーストを表示してダイアログを閉じる。
   *
   * @param event - フォームの送信イベント。
   * @returns なし。
   */
  const handleSubmit = (event: SubmitEvent): void => {
    event.preventDefault()
    setError('')
    props.onSave(props.datasource.type, { enabled: enabled(), location: location().trim() }).then(
      () => {
        showSuccessToast(COPY.saveSuccess(name()))
        props.onCancel()
      },
      (err: unknown) => setError(toUserFriendlyErrorMessage(err, COPY.saveFailure))
    )
  }

  return (
    <form class="mt-4 flex flex-col gap-4" onSubmit={handleSubmit}>
      <Show when={props.datasource.location_invalid}>
        <p
          class="rounded-md border border-warning-border bg-warning-bg px-3 py-2 text-sm text-warning"
          role="status"
        >
          {COPY.locationInvalidDescription}
        </p>
      </Show>
      <Show when={props.datasource.can_disable}>
        <div class="flex items-center justify-between gap-3 rounded-md border border-border bg-surface-muted px-3 py-2.5">
          <span class="text-sm font-medium text-text">{COPY.switchLabel}</span>
          <AppSwitch
            label={COPY.switchLabel}
            checked={enabled()}
            disabled={props.saving}
            onChange={setEnabled}
          />
        </div>
      </Show>

      <TextField required={isLocationRequired()}>
        <TextField.Label class="mb-1 block text-sm font-medium text-text-muted">
          {SONG_BATCH_DATASOURCE_LOCATION_LABELS[props.datasource.location_kind]}
        </TextField.Label>
        <TextField.Input
          name={`song-batch-datasource-${props.datasource.type}`}
          type={props.datasource.location_kind === 'URL' ? 'url' : 'text'}
          value={location()}
          maxLength={LOCATION_MAX_LENGTH}
          // スプレッドシートIDはAPIと同じく英数字・-・_ だけを受け付ける
          pattern={
            props.datasource.location_kind === 'SHEET_ID' ? '(?:[A-Za-z0-9_]|-)+' : undefined
          }
          required={isLocationRequired()}
          disabled={props.saving}
          onInput={(event) => setLocation(event.currentTarget.value)}
          class={ADMIN_TEXT_INPUT_CLASS}
        />
      </TextField>

      <p class="text-xs text-text-muted tabular-nums">
        {COPY.updatedAt}{' '}
        <time datetime={props.datasource.updated_at}>
          {formatJstDateTime(props.datasource.updated_at)}
        </time>
      </p>

      <Show when={error()}>
        <p class="text-sm text-danger" role="alert">
          {error()}
        </p>
      </Show>

      <div class="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <AppButton variant="secondary" disabled={props.saving} onClick={props.onCancel}>
          {COPY.cancelButton}
        </AppButton>
        <AppButton
          type="submit"
          variant="primary"
          disabled={
            !isChanged() || (isLocationRequired() && location().trim() === '') || props.saving
          }
        >
          {props.saving ? COPY.saving : COPY.saveButton}
        </AppButton>
      </div>
    </form>
  )
}

/**
 * データソース1件のステータスバッジを表示する。
 *
 * @param props.datasource - 対象のデータソース。
 * @returns 必須・有効・無効および未設定の状態バッジ。
 */
const DatasourceStatusBadges = (props: { datasource: SongBatchDatasourceDTO }): JSX.Element => (
  <>
    <Show
      when={props.datasource.can_disable}
      fallback={
        <span class="inline-flex items-center rounded-full border border-info-border bg-info-bg px-2 py-0.5 text-xs font-medium text-info">
          {COPY.required}
        </span>
      }
    >
      <span
        class={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
          props.datasource.enabled
            ? 'border-success-border bg-success-bg text-success'
            : 'border-border bg-surface-muted text-text-muted'
        }`}
      >
        {props.datasource.enabled ? COPY.enabled : COPY.disabled}
      </span>
    </Show>
    <Show when={props.datasource.location_invalid}>
      <span class="inline-flex items-center rounded-full border border-warning-border bg-warning-bg px-2 py-0.5 text-xs font-medium text-warning">
        {COPY.locationInvalid}
      </span>
    </Show>
    <Show when={!props.datasource.location_invalid && props.datasource.location === null}>
      <span class="inline-flex items-center rounded-full border border-warning-border bg-warning-bg px-2 py-0.5 text-xs font-medium text-warning">
        {COPY.locationNotSet}
      </span>
    </Show>
  </>
)

/**
 * ADMINが楽曲バッチのデータソース設定を確認・編集する折りたたみパネルを表示する。
 * 展開すると任意データソースの利用有無を直接切り替えられる。
 *
 * @returns データソース設定の折りたたみ一覧と編集ダイアログ。
 */
const AdminSongBatchDatasourcePanel = (): JSX.Element => {
  const queryClient = useQueryClient()
  const datasourcesQuery = useQuery(() => songBatchDatasourcesQueryOptions())
  const updateMutation = useMutation(() => ({
    mutationFn: async (
      variables: { type: SongBatchDatasourceType } & (
        | { request: UpdateSongBatchDatasourceRequest }
        | { enabled: boolean }
      )
    ) => {
      const { type } = variables
      if ('request' in variables) return updateSongBatchDatasource(type, variables.request)

      // PUTは取得先も上書きするため、一覧に表示中の値ではなく切り替え直前の値を使う。
      const datasources = await queryClient.query(songBatchDatasourcesQueryOptions())
      const datasource = datasources.find((item) => item.type === type)
      if (!datasource || !canSetDatasourceEnabled(datasource, variables.enabled)) {
        throw new Error(COPY.saveFailure)
      }
      return updateSongBatchDatasource(type, {
        enabled: variables.enabled,
        location: datasource.location ?? '',
      })
    },
    onSuccess: async (updated) => {
      const { queryKey } = songBatchDatasourcesQueryOptions()
      await queryClient.cancelQueries({ queryKey, exact: true })
      queryClient.setQueryData(queryKey, (current) =>
        current?.map((datasource) => (datasource.type === updated.type ? updated : datasource))
      )
      await waitForQueryNotifications()
    },
  }))

  const [editingType, setEditingType] = createSignal<SongBatchDatasourceType | null>(null)
  const [toggleError, setToggleError] = createSignal<{
    type: SongBatchDatasourceType
    message: string
  } | null>(null)

  /**
   * 一覧からデータソースの利用有無を保存し、失敗時は対象行にエラーを表示する。
   *
   * @param datasource - 切り替えるデータソース。
   * @param enabled - 保存する利用有無。
   * @returns なし。
   */
  const handleToggle = (datasource: SongBatchDatasourceDTO, enabled: boolean): void => {
    const { type } = datasource
    if (updateMutation.isPending || !canSetDatasourceEnabled(datasource, enabled)) return

    setToggleError(null)
    updateMutation.mutateAsync({ type, enabled }).then(
      () => showSuccessToast(COPY.saveSuccess(SONG_BATCH_DATASOURCE_LABELS[type])),
      (error: unknown) =>
        setToggleError({ type, message: toUserFriendlyErrorMessage(error, COPY.saveFailure) })
    )
  }

  const editingDatasource = createMemo(
    () => datasourcesQuery.data?.find((item) => item.type === editingType()) ?? null
  )
  const editingDialogTitle = createMemo(() => {
    const target = editingDatasource()
    return target ? COPY.dialogTitle(SONG_BATCH_DATASOURCE_LABELS[target.type]) : ''
  })
  const enabledCount = createMemo(
    () => datasourcesQuery.data?.filter((item) => item.enabled).length ?? 0
  )
  const hasMissingLocation = createMemo(
    () =>
      datasourcesQuery.data?.some((item) => !item.location_invalid && item.location === null) ??
      false
  )
  const hasInvalidLocation = createMemo(
    () => datasourcesQuery.data?.some((item) => item.location_invalid) ?? false
  )

  return (
    <div aria-busy={datasourcesQuery.isPending || updateMutation.isPending}>
      <Collapsible>
        <AppDisclosureTrigger
          class="px-4 py-3.5 transition-colors hover:bg-surface-hover focus-visible:ring-inset sm:px-5"
          label={
            <span class="inline-flex items-center gap-2 font-semibold text-text">
              <Database class="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
              <span>{COPY.heading}</span>
            </span>
          }
          summary={
            <Show
              when={datasourcesQuery.data}
              fallback={
                <Show when={!datasourcesQuery.isError}>
                  <Loading size="inline" ariaLabel={COPY.loading} />
                </Show>
              }
            >
              {(datasources) => (
                <span class="inline-flex items-center gap-2">
                  <Show when={hasMissingLocation()}>
                    <span class="rounded-full border border-warning-border bg-warning-bg px-2 py-0.5 text-xs font-medium text-warning">
                      {COPY.missingLocationSummary}
                    </span>
                  </Show>
                  <Show when={hasInvalidLocation()}>
                    <span class="rounded-full border border-warning-border bg-warning-bg px-2 py-0.5 text-xs font-medium text-warning">
                      {COPY.invalidLocationSummary}
                    </span>
                  </Show>
                  <span class="tabular-nums">
                    {COPY.summary(enabledCount(), datasources().length)}
                  </span>
                </span>
              )}
            </Show>
          }
        />

        <Collapsible.Content class="border-t border-border px-4 py-2 sm:px-5">
          <Show
            when={datasourcesQuery.data}
            fallback={
              <Show
                when={datasourcesQuery.isError}
                fallback={
                  <div class="flex items-center justify-center py-4">
                    <Loading size="inline" ariaLabel={COPY.loading} />
                  </div>
                }
              >
                <div class="flex flex-wrap items-center justify-between gap-2 py-2">
                  <p class="text-xs text-danger" role="alert">
                    {COPY.loadFailed}
                  </p>
                  <AppButton
                    variant="surface"
                    size="xs"
                    onClick={() => void datasourcesQuery.refetch()}
                  >
                    {COPY.retryButton}
                  </AppButton>
                </div>
              </Show>
            }
          >
            {(datasources) => (
              <ul class="divide-y divide-border">
                <For each={datasources()}>
                  {(datasource) => {
                    const name = () => SONG_BATCH_DATASOURCE_LABELS[datasource.type]
                    return (
                      <li class="py-2.5">
                        <div class="flex items-center justify-between gap-3">
                          <div class="min-w-0 flex-1">
                            <div class="flex flex-wrap items-center gap-1.5">
                              <span class="text-sm font-medium text-text">{name()}</span>
                              <DatasourceStatusBadges datasource={datasource} />
                            </div>
                            <p
                              class="mt-0.5 truncate font-sans text-xs text-text-muted"
                              title={datasource.location ?? undefined}
                            >
                              {datasource.location ?? '—'}
                            </p>
                            <Show when={datasource.location_invalid}>
                              <p class="mt-1 text-xs text-warning" role="status">
                                {COPY.locationInvalidDescription}
                              </p>
                            </Show>
                          </div>
                          <div class="flex shrink-0 items-center gap-2">
                            <Show when={datasource.can_disable}>
                              <AppSwitch
                                class="inline-flex rounded-full has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus-ring data-readonly:opacity-60"
                                label={COPY.rowSwitchLabel(name())}
                                checked={datasource.enabled}
                                disabled={!canSetDatasourceEnabled(datasource, !datasource.enabled)}
                                readOnly={updateMutation.isPending}
                                onChange={(enabled) => handleToggle(datasource, enabled)}
                              />
                            </Show>
                            <AppButton
                              variant="surface"
                              size="xs"
                              leftIcon={<Pencil class="h-3.5 w-3.5" aria-hidden="true" />}
                              aria-label={
                                datasource.location_invalid
                                  ? COPY.repairAriaLabel(name())
                                  : COPY.editAriaLabel(name())
                              }
                              disabled={updateMutation.isPending}
                              onClick={() => {
                                if (toggleError()?.type === datasource.type) setToggleError(null)
                                setEditingType(datasource.type)
                              }}
                            >
                              {datasource.location_invalid ? COPY.repairButton : COPY.editButton}
                            </AppButton>
                          </div>
                        </div>
                        <Show
                          when={toggleError()?.type === datasource.type && toggleError()?.message}
                        >
                          {(message) => (
                            <p class="mt-2 text-xs text-danger" role="alert">
                              {message()}
                            </p>
                          )}
                        </Show>
                      </li>
                    )
                  }}
                </For>
              </ul>
            )}
          </Show>
        </Collapsible.Content>
      </Collapsible>

      <AppDialog
        open={editingDatasource() !== null}
        onOpenChange={(open) => {
          if (!open) setEditingType(null)
        }}
        title={editingDialogTitle()}
        closeLabel={COPY.closeLabel}
        pending={updateMutation.isPending}
        size="md"
        fontSans
      >
        <Show when={editingDatasource()} keyed>
          {(datasource) => (
            <DatasourceEditForm
              datasource={datasource}
              saving={updateMutation.isPending}
              onCancel={() => setEditingType(null)}
              onSave={(type, request) => updateMutation.mutateAsync({ type, request })}
            />
          )}
        </Show>
      </AppDialog>
    </div>
  )
}

export default AdminSongBatchDatasourcePanel
