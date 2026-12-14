import { TextField } from '@kobalte/core/text-field'
import type { Component } from 'solid-js'
import { createSignal, For, Show } from 'solid-js'
import { applyChunirecDateCorrection, previewChunirecDateCorrection } from '../../api/settings'
import { Loading } from '../../components'
import { AppButton } from '../../components/common/AppButton'
import type { ChunirecDateCorrectionPreviewResponse } from '../../types/api'
import { formatJstDateTime } from '../../utils/jstDateTime'
import {
  CHUNIREC_USER_NAME_MAX_LENGTH,
  CHUNIREC_DATE_CORRECTION_COPY as COPY,
} from './ChunirecDateCorrectionSettings.constants'
import { resolveChunirecDateCorrectionErrorMessage } from './chunirecDateCorrectionError'
import { SETTINGS_SUBSECTION_CLASS, SETTINGS_SUBSECTION_TITLE_CLASS } from './settingsStyles'

/** 日時をJST固定の秒単位表記へ変換する。 */
const formatDateTime = (value: string | null): string => {
  const formatted = formatJstDateTime(value)
  return formatted ? `${formatted} ${COPY.dateTimeTimezone}` : '—'
}

type PreviewProps = {
  preview: ChunirecDateCorrectionPreviewResponse
  applying: boolean
  onApply: () => void
}

type ChunirecDateCorrectionSettingsSectionProps = {
  /** 確定後に本人のレコード関連キャッシュを更新する処理。 */
  onApplied: () => Promise<void>
}

/** 補正対象の変更前後を一覧表示する。 */
const Preview: Component<PreviewProps> = (props) => (
  <div class="mt-5 rounded-xl border border-border bg-surface-muted p-4">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <h4 class="font-semibold text-text">{COPY.previewTitle}</h4>
      <dl class="grid grid-cols-2 gap-x-4 gap-y-1 text-right text-sm sm:flex sm:gap-4">
        <div>
          <dt class="text-text-subtle">{COPY.changeCountLabel}</dt>
          <dd class="font-semibold text-text">
            {props.preview.changes.length.toLocaleString('ja-JP')}件
          </dd>
        </div>
        <div>
          <dt class="text-text-subtle">{COPY.unknownDateLabel}</dt>
          <dd class="font-semibold text-text">
            {props.preview.unknown_date_count.toLocaleString('ja-JP')}件
          </dd>
        </div>
      </dl>
    </div>
    <p class="mt-3 text-sm text-text-muted">
      {COPY.initialSyncLabel}：{formatDateTime(props.preview.initial_sync_at)}
    </p>
    <Show
      when={props.preview.changes.length > 0}
      fallback={<p class="mt-4 text-sm text-text-muted">{COPY.emptyPreview}</p>}
    >
      <div class="mt-4 max-h-[32rem] overflow-auto rounded-lg border border-border bg-surface">
        <table class="w-full min-w-[46rem] border-collapse text-left text-sm">
          <thead class="sticky top-0 bg-surface-muted text-xs text-text-muted">
            <tr>
              <th scope="col" class="px-3 py-2">
                {COPY.songLabel}
              </th>
              <th scope="col" class="px-3 py-2 text-right">
                {COPY.scoreLabel}
              </th>
              <th scope="col" class="px-3 py-2">
                {COPY.beforeLabel}
              </th>
              <th scope="col" class="px-3 py-2">
                {COPY.afterLabel}
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <For each={props.preview.changes}>
              {(change) => (
                <tr>
                  <td class="px-3 py-2 font-sans text-text">
                    <div>{change.title}</div>
                    <div class="text-xs text-text-subtle">
                      {change.difficulty}
                      <Show when={change.attribute}> [{change.attribute}]</Show>
                    </div>
                  </td>
                  <td class="px-3 py-2 text-right font-jost tabular-nums text-text">
                    {change.score.toLocaleString('ja-JP')}
                  </td>
                  <td class="px-3 py-2 whitespace-nowrap font-sans text-text-muted">
                    {formatDateTime(change.before)}
                  </td>
                  <td class="px-3 py-2 whitespace-nowrap font-sans font-semibold text-text">
                    {formatDateTime(change.after)}
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <AppButton
        variant="primary"
        class="mt-4"
        onClick={props.onApply}
        disabled={props.applying}
        aria-busy={props.applying}
        leftIcon={props.applying ? <Loading size="inline" ariaHidden /> : undefined}
      >
        {props.applying ? COPY.applyingButton : COPY.applyButton}
      </AppButton>
    </Show>
  </div>
)

/** chunirec APIを利用した初回同期日時補正を表示する。 */
export const ChunirecDateCorrectionSettingsSection: Component<
  ChunirecDateCorrectionSettingsSectionProps
> = (props) => {
  const [userName, setUserName] = createSignal('')
  const [preview, setPreview] = createSignal<ChunirecDateCorrectionPreviewResponse>()
  const [previewing, setPreviewing] = createSignal(false)
  const [applying, setApplying] = createSignal(false)
  const [error, setError] = createSignal('')
  const [success, setSuccess] = createSignal('')
  let previewRequestId = 0
  /** APIへ送る前後の空白を除いたユーザー名。 */
  const trimmedUserName = () => userName().trim()
  /** APIと同じくコードポイント数で上限を超えたかを判定する。 */
  const userNameTooLong = () => [...trimmedUserName()].length > CHUNIREC_USER_NAME_MAX_LENGTH
  const canSubmitUserName = () => trimmedUserName() !== '' && !userNameTooLong()

  const handlePreview = async (): Promise<void> => {
    const requestUserName = trimmedUserName()
    if (!canSubmitUserName()) return
    const requestId = ++previewRequestId
    setError('')
    setSuccess('')
    setPreview(undefined)
    setPreviewing(true)
    try {
      const result = await previewChunirecDateCorrection(requestUserName)
      if (requestId === previewRequestId) setPreview(result)
    } catch (cause) {
      if (requestId === previewRequestId) {
        setError(resolveChunirecDateCorrectionErrorMessage(cause, COPY.previewFailure))
      }
    } finally {
      if (requestId === previewRequestId) setPreviewing(false)
    }
  }

  const handleUserNameChange = (value: string): void => {
    previewRequestId += 1
    setUserName(value)
    setPreview(undefined)
    setPreviewing(false)
    setError('')
    setSuccess('')
  }

  const handleApply = async (): Promise<void> => {
    const currentPreview = preview()
    if (!currentPreview || !canSubmitUserName()) return
    setError('')
    setSuccess('')
    setApplying(true)
    try {
      const result = await applyChunirecDateCorrection(trimmedUserName(), currentPreview.preview_id)
      setSuccess(`${result.updated.toLocaleString('ja-JP')}${COPY.success}`)
      setPreview(undefined)
      setUserName('')
      await props.onApplied()
    } catch (cause) {
      const errorWithStatus = cause as Error & { status?: number }
      if (errorWithStatus.status === 409) {
        setPreview(undefined)
        setError(COPY.stalePreview)
      } else {
        setError(resolveChunirecDateCorrectionErrorMessage(cause, COPY.applyFailure))
      }
    } finally {
      setApplying(false)
    }
  }

  return (
    <section id="chunirec-date-correction" class={SETTINGS_SUBSECTION_CLASS}>
      <h3 class={SETTINGS_SUBSECTION_TITLE_CLASS}>{COPY.title}</h3>
      <p class="mt-1 text-sm text-text-muted">{COPY.description}</p>
      <form
        class="mt-4 max-w-3xl"
        onSubmit={(event) => {
          event.preventDefault()
          void handlePreview()
        }}
      >
        <TextField
          value={userName()}
          onChange={handleUserNameChange}
          disabled={applying()}
          validationState={userNameTooLong() ? 'invalid' : 'valid'}
        >
          <TextField.Label class="block text-sm font-semibold text-text">
            {COPY.userNameLabel}
          </TextField.Label>
          <TextField.Input
            type="text"
            autocomplete="off"
            autocapitalize="none"
            required
            spellcheck={false}
            placeholder={COPY.userNamePlaceholder}
            class="mt-2 w-full rounded border border-border-strong bg-surface px-3 py-2 font-sans text-text placeholder:text-text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          />
          <TextField.Description class="mt-2 text-xs text-text-subtle">
            {COPY.userNameDescription}
          </TextField.Description>
          <TextField.ErrorMessage class="mt-1 block text-sm text-danger">
            {COPY.userNameTooLong}
          </TextField.ErrorMessage>
        </TextField>
        <AppButton
          type="submit"
          class="mt-4"
          disabled={!canSubmitUserName() || previewing() || applying()}
          aria-busy={previewing()}
          leftIcon={previewing() ? <Loading size="inline" ariaHidden /> : undefined}
        >
          {previewing() ? COPY.previewingButton : COPY.previewButton}
        </AppButton>
      </form>
      <Show when={preview()}>
        {(currentPreview) => (
          <Preview
            preview={currentPreview()}
            applying={applying()}
            onApply={() => void handleApply()}
          />
        )}
      </Show>
      <p class="mt-3 text-sm text-danger empty:hidden" role="alert">
        {error()}
      </p>
      <p class="mt-3 text-sm text-action-primary empty:hidden" role="status">
        {success()}
      </p>
    </section>
  )
}
