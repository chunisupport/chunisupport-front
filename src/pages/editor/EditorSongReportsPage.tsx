import { A } from '@solidjs/router'
import { createQuery } from '@tanstack/solid-query'
import Check from 'lucide-solid/icons/check'
import Trash from 'lucide-solid/icons/trash'
import { createSignal, For, Show } from 'solid-js'
import { unwrap } from 'solid-js/store'
import { LoadError, Loading } from '../../components'
import { AppConfirmDialog } from '../../components/common/AppConfirmDialog'
import { showSuccessToast } from '../../components/common/AppToast'
import { AppTooltipIconButton } from '../../components/common/AppTooltipIconButton'
import { CourseChartDifficultyBadge } from '../../components/common/course/CourseChartDifficultyBadge'
import { buildSongDetailPath, buildWorldsendSongDetailPath } from '../../constants/routes'
import { SONG_REPORT_FIELD_LABELS } from '../../constants/songReport'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import {
  acceptSongReport,
  rejectSongReport,
  songReportsQueryOptions,
} from '../../queries/songReports'
import type { SongReportDTO } from '../../types/api'
import { toUserFriendlyErrorMessage } from '../../utils/errorMessage'
import { formatJstDateTimeMinute } from '../../utils/jstDateTime'
import {
  EDITOR_SONG_REPORTS_COPY,
  formatRejectTargetMessage,
} from './EditorSongReportsPage.constants'

/** 審査テーブルのセル共通クラス */
const cellClass = 'px-3 py-2 whitespace-nowrap'

/**
 * 未処理の楽曲データ報告を一覧し、採用・却下する審査画面。EDITOR以上。
 * 報告時の値と現在の値が異なる行は、報告後に別経路で値が変わったことを示すため強調する。
 *
 * @returns 報告の審査画面。
 */
const EditorSongReportsPage = () => {
  useDocumentTitle(EDITOR_SONG_REPORTS_COPY.pageTitle)

  const reports = createQuery(songReportsQueryOptions)
  const [busyId, setBusyId] = createSignal<string | null>(null)
  const [rowError, setRowError] = createSignal<{ id: string; message: string } | null>(null)
  const [rejectTarget, setRejectTarget] = createSignal<SongReportDTO | null>(null)

  /**
   * 報告を採用または却下する。失敗した場合は対象行にエラーを表示する。
   *
   * @param report - 対象の報告。
   * @param accept - true で採用、false で却下。
   * @returns なし。
   */
  const handleAction = async (report: SongReportDTO, accept: boolean): Promise<void> => {
    setBusyId(report.id)
    setRowError(null)
    try {
      if (accept) {
        await acceptSongReport(report)
        showSuccessToast(EDITOR_SONG_REPORTS_COPY.acceptSuccess)
      } else {
        await rejectSongReport(report.id)
        showSuccessToast(EDITOR_SONG_REPORTS_COPY.rejectSuccess)
      }
    } catch (error) {
      setRowError({
        id: report.id,
        message: toUserFriendlyErrorMessage(error, EDITOR_SONG_REPORTS_COPY.actionError),
      })
    } finally {
      setBusyId(null)
    }
  }

  /**
   * 確認ダイアログの対象を却下し、成否にかかわらずダイアログを閉じる。
   *
   * @returns なし。
   */
  const confirmReject = async (): Promise<void> => {
    const target = rejectTarget()
    if (!target) return
    await handleAction(target, false)
    setRejectTarget(null)
  }

  return (
    <main class="mx-auto w-full max-w-6xl space-y-4 p-4">
      <h1 class="text-2xl font-semibold">{EDITOR_SONG_REPORTS_COPY.pageTitle}</h1>
      <Show when={!reports.isPending} fallback={<Loading />}>
        <Show when={!reports.isError} fallback={<LoadError error={reports.error} />}>
          <Show
            when={(reports.data ?? []).length > 0}
            fallback={<p class="text-sm text-text-muted">{EDITOR_SONG_REPORTS_COPY.empty}</p>}
          >
            <div class="overflow-x-auto rounded-lg border border-border bg-surface">
              <table class="min-w-full text-sm">
                <thead class="bg-surface-muted text-left">
                  <tr>
                    <th class={cellClass}>{EDITOR_SONG_REPORTS_COPY.songHeading}</th>
                    <th class={cellClass}>{EDITOR_SONG_REPORTS_COPY.difficultyHeading}</th>
                    <th class={cellClass}>{EDITOR_SONG_REPORTS_COPY.fieldHeading}</th>
                    <th class={cellClass}>{EDITOR_SONG_REPORTS_COPY.reportedValueHeading}</th>
                    <th class={cellClass}>{EDITOR_SONG_REPORTS_COPY.currentValueHeading}</th>
                    <th class={cellClass}>{EDITOR_SONG_REPORTS_COPY.proposedValueHeading}</th>
                    <th class={cellClass}>{EDITOR_SONG_REPORTS_COPY.reporterHeading}</th>
                    <th class={cellClass}>{EDITOR_SONG_REPORTS_COPY.createdAtHeading}</th>
                    <th class={cellClass}>{EDITOR_SONG_REPORTS_COPY.actionsHeading}</th>
                  </tr>
                </thead>
                <tbody>
                  <For each={reports.data}>
                    {(report) => {
                      const stale = () => report.reported_value !== report.current_value
                      return (
                        <tr
                          class={`border-t border-border ${stale() ? 'bg-warning-bg' : ''}`}
                          title={stale() ? EDITOR_SONG_REPORTS_COPY.staleTitle : undefined}
                        >
                          <td class={`${cellClass} font-sans`}>
                            <A
                              class="text-action-primary hover:underline"
                              href={
                                report.song.is_worldsend
                                  ? buildWorldsendSongDetailPath(report.song.id)
                                  : buildSongDetailPath(report.song.id)
                              }
                            >
                              {report.song.title}
                            </A>
                          </td>
                          <td class={cellClass}>
                            <Show
                              when={report.difficulty}
                              fallback={EDITOR_SONG_REPORTS_COPY.emptyValue}
                            >
                              {(difficulty) => (
                                <CourseChartDifficultyBadge difficulty={difficulty()} />
                              )}
                            </Show>
                          </td>
                          <td class={cellClass}>{SONG_REPORT_FIELD_LABELS[report.field]}</td>
                          <td class={`${cellClass} font-sans`}>
                            {report.reported_value ?? EDITOR_SONG_REPORTS_COPY.emptyValue}
                          </td>
                          <td class={`${cellClass} font-sans`}>
                            {report.current_value ?? EDITOR_SONG_REPORTS_COPY.emptyValue}
                          </td>
                          <td class={`${cellClass} font-sans font-semibold`}>
                            {report.proposed_value}
                          </td>
                          <td class={cellClass}>
                            {report.reporter_username ?? EDITOR_SONG_REPORTS_COPY.systemReporter}
                          </td>
                          <td class={cellClass}>{formatJstDateTimeMinute(report.created_at)}</td>
                          <td class={cellClass}>
                            <div class="flex gap-2">
                              <AppTooltipIconButton
                                tone="primary"
                                label={EDITOR_SONG_REPORTS_COPY.acceptButton}
                                disabled={busyId() !== null}
                                onClick={() => handleAction(report, true)}
                              >
                                <Check class="h-4 w-4" aria-hidden="true" />
                              </AppTooltipIconButton>
                              <AppTooltipIconButton
                                tone="danger"
                                label={EDITOR_SONG_REPORTS_COPY.rejectButton}
                                disabled={busyId() !== null}
                                // 確認中の再取得で対象が別の報告に変わらないよう、複製を保持する。
                                onClick={() => setRejectTarget(structuredClone(unwrap(report)))}
                              >
                                <Trash class="h-4 w-4" aria-hidden="true" />
                              </AppTooltipIconButton>
                            </div>
                            <Show when={rowError()?.id === report.id}>
                              <p class="mt-1 text-xs text-danger" role="alert">
                                {rowError()?.message}
                              </p>
                            </Show>
                          </td>
                        </tr>
                      )
                    }}
                  </For>
                </tbody>
              </table>
            </div>
          </Show>
        </Show>
      </Show>
      <AppConfirmDialog
        open={rejectTarget() !== null}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null)
        }}
        title={EDITOR_SONG_REPORTS_COPY.rejectDialogTitle}
        description={
          <Show when={rejectTarget()}>{(target) => formatRejectTargetMessage(target())}</Show>
        }
        cancelLabel={EDITOR_SONG_REPORTS_COPY.rejectDialogCancel}
        confirmLabel={
          busyId() !== null
            ? EDITOR_SONG_REPORTS_COPY.rejecting
            : EDITOR_SONG_REPORTS_COPY.rejectButton
        }
        confirmVariant="danger"
        pending={busyId() !== null}
        class="font-sans"
        onConfirm={() => void confirmReject()}
      />
    </main>
  )
}

export default EditorSongReportsPage
