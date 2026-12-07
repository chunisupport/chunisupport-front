import { TextField } from '@kobalte/core/text-field'
import { useMutation, useQuery, useQueryClient } from '@tanstack/solid-query'
import type { JSX } from 'solid-js'
import { createMemo, createSignal, For, Show } from 'solid-js'
import { updateSongBatchDatasource } from '../../api/songBatch'
import { Loading } from '../../components'
import { AppButton } from '../../components/common/AppButton'
import { AppSwitch } from '../../components/common/AppSwitch'
import { showSuccessToast } from '../../components/common/AppToast'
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
import { ADMIN_TEXT_INPUT_CLASS } from './adminPage.constants'

/** 取得先の最大文字数。API の上限に合わせる */
const LOCATION_MAX_LENGTH = 500

type DatasourceRowProps = {
  datasource: SongBatchDatasourceDTO
  saving: boolean
  onSave: (
    type: SongBatchDatasourceType,
    request: UpdateSongBatchDatasourceRequest
  ) => Promise<unknown>
}

/**
 * データソース1件の利用有無と取得先を編集し、保存ボタンで確定する。
 * 取得先の書き換え途中で保存されないよう、スイッチも含めて保存ボタンを押すまで送信しない。
 *
 * @param props - データソース設定、保存中かどうか、保存処理。
 * @returns データソース1件分の編集フォーム。
 */
const DatasourceRow = (props: DatasourceRowProps): JSX.Element => {
  // 保存すると query が更新された値に置き換わり、編集中の値と一致する
  const [enabled, setEnabled] = createSignal(props.datasource.enabled)
  const [location, setLocation] = createSignal(props.datasource.location ?? '')
  const [error, setError] = createSignal('')

  const name = () => SONG_BATCH_DATASOURCE_LABELS[props.datasource.type]
  const isChanged = createMemo(
    () =>
      enabled() !== props.datasource.enabled ||
      location().trim() !== (props.datasource.location ?? '')
  )

  /**
   * 編集中の内容を保存し、結果をトーストまたはエラー表示で知らせる。
   *
   * @param event - フォームの送信イベント。
   * @returns なし。
   */
  const handleSubmit = (event: SubmitEvent): void => {
    event.preventDefault()
    setError('')
    props.onSave(props.datasource.type, { enabled: enabled(), location: location().trim() }).then(
      () => showSuccessToast(COPY.saveSuccess(name())),
      (err: unknown) => setError(toUserFriendlyErrorMessage(err, COPY.saveFailure))
    )
  }

  return (
    <li class="py-4 first:pt-0 last:pb-0">
      <form class="flex flex-col gap-3" onSubmit={handleSubmit}>
        <div class="flex items-center justify-between gap-3">
          <div>
            <p class="font-medium text-text">{name()}</p>
            <p class="text-xs text-text-muted">
              {props.datasource.can_disable
                ? enabled()
                  ? COPY.enabled
                  : COPY.disabled
                : COPY.required}
            </p>
          </div>
          <AppSwitch
            label={COPY.switchLabel(name())}
            checked={enabled()}
            disabled={!props.datasource.can_disable || props.saving}
            onChange={setEnabled}
          />
        </div>

        <TextField required>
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
            required
            disabled={props.saving}
            onInput={(event) => setLocation(event.currentTarget.value)}
            class={ADMIN_TEXT_INPUT_CLASS}
          />
        </TextField>

        <Show when={props.datasource.location === null}>
          <p class="text-sm text-warning">{COPY.locationNotSet}</p>
        </Show>
        <Show when={error()}>
          <p class="text-sm text-danger" role="alert">
            {error()}
          </p>
        </Show>

        <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
          <span class="text-text-muted">
            {COPY.updatedAt}{' '}
            <time class="font-medium text-text" datetime={props.datasource.updated_at}>
              {formatJstDateTime(props.datasource.updated_at)}
            </time>
          </span>
          <AppButton
            type="submit"
            variant="primary"
            disabled={!isChanged() || location().trim() === '' || props.saving}
          >
            {props.saving ? COPY.saving : COPY.saveButton}
          </AppButton>
        </div>
      </form>
    </li>
  )
}

/**
 * ADMINが楽曲バッチのデータソースごとの利用有無と取得先を変更するパネルを表示する。
 *
 * @returns データソース設定の一覧と編集フォーム。
 */
const AdminSongBatchDatasourcePanel = (): JSX.Element => {
  const queryClient = useQueryClient()
  const datasourcesQuery = useQuery(() => songBatchDatasourcesQueryOptions())
  const updateMutation = useMutation(() => ({
    mutationFn: (variables: {
      type: SongBatchDatasourceType
      request: UpdateSongBatchDatasourceRequest
    }) => updateSongBatchDatasource(variables.type, variables.request),
    onSuccess: (updated) =>
      // queryOptions の key は値の型を持つため、更新関数の引数を型付きで受け取れる
      queryClient.setQueryData(songBatchDatasourcesQueryOptions().queryKey, (current) =>
        current?.map((datasource) => (datasource.type === updated.type ? updated : datasource))
      ),
  }))

  return (
    <section
      class="rounded-lg border border-border bg-surface p-4 sm:p-5"
      aria-labelledby="song-batch-datasource-heading"
      aria-busy={datasourcesQuery.isPending || updateMutation.isPending}
    >
      <h2 id="song-batch-datasource-heading" class="text-base font-semibold text-text">
        {COPY.heading}
      </h2>
      <p class="mt-1 text-sm text-text-muted">{COPY.description}</p>

      <Show
        when={datasourcesQuery.data}
        fallback={
          <Show
            when={datasourcesQuery.isError}
            fallback={
              <div class="mt-4 flex items-center justify-center">
                <Loading />
                <span class="sr-only">{COPY.loading}</span>
              </div>
            }
          >
            <p class="mt-4 text-sm text-danger" role="alert">
              {COPY.loadFailed}
            </p>
            <AppButton
              variant="surface"
              class="mt-3"
              onClick={() => void datasourcesQuery.refetch()}
            >
              {COPY.retryButton}
            </AppButton>
          </Show>
        }
      >
        {(datasources) => (
          <ul class="mt-4 divide-y divide-border">
            <For each={datasources()}>
              {(datasource) => (
                <DatasourceRow
                  datasource={datasource}
                  saving={updateMutation.isPending}
                  onSave={(type, request) => updateMutation.mutateAsync({ type, request })}
                />
              )}
            </For>
          </ul>
        )}
      </Show>
    </section>
  )
}

export default AdminSongBatchDatasourcePanel
