import { createSignal, For, Show } from 'solid-js'
import { updateSongs } from '../../../../api/songs'
import { showSuccessToast } from '../../../../components/common/AppToast'
import { DifficultyBadge } from '../../../../components/common/DifficultyBadge'
import { authSession } from '../../../../stores/authSession'
import type {
  MasterItemDTO,
  PlayerDataDifficulty,
  SongDTO,
  UpdateChartRequestDTO,
} from '../../../../types/api'
import { formatChartConst } from '../../../../utils/chartConstFormat'
import { toUserFriendlyErrorMessage } from '../../../../utils/errorMessage'
import { canEditSongMaster } from '../../../../utils/songEditorRole'
import ChartMetaEditDialog from '../../components/ChartMetaEditDialog'
import SongMasterEditButton from '../../components/SongMasterEditButton'
import SongMetaCardLayout, { type SongMetaInfoItem } from '../../components/SongMetaCardLayout'
import SongMetaEditDialog from '../../components/SongMetaEditDialog'
import SongReportAction from '../../components/SongReportAction'
import SongReportCellValue from '../../components/SongReportCellValue'
import { SONG_EDIT_COPY } from '../../songEditConstants'
import {
  buildChartMetaUpdateRequest,
  buildSongMetaUpdateRequest,
  type SongMetaEditValues,
} from '../../utils/songMetaEdit'
import type { SongReportTarget } from '../../utils/songReport'

const fixedColumnClass = 'w-px whitespace-nowrap'
const fixedCellClass = 'px-3 py-2 text-text whitespace-nowrap'
/** 見出しに対して中央揃えにする数値列の見出し・セルのクラス */
const numericColumnClass = 'text-center'
/**
 * 譜面定数を等幅数字で表示する値ブロックのクラス。
 * 未確定マーカーを絶対配置するための基準にもなる。
 */
const constValueClass = 'relative inline-block tabular-nums'
/** ノーツ数を等幅数字で表示する値ブロックのクラス */
const notesValueClass = 'inline-block tabular-nums'

type DifficultyOption = {
  label: string
  value: string
}

type Props = {
  song: SongDTO
  availableDifficulties: DifficultyOption[]
  versionName: string
  genres: MasterItemDTO[]
  onUpdated: () => Promise<void>
}

/**
 * 通常楽曲の基本情報と譜面情報を表示し、EDITOR / ADMIN 向けの編集導線を提供する。
 *
 * @param props - 表示対象の楽曲、難易度、バージョン名、ジャンル候補、更新後処理。
 * @returns 楽曲情報カードUI。
 */
const SongInfoCard = (props: Props) => {
  const [songDialogOpen, setSongDialogOpen] = createSignal(false)
  const [chartDialogOpen, setChartDialogOpen] = createSignal(false)
  const [savingSong, setSavingSong] = createSignal(false)
  const [savingChart, setSavingChart] = createSignal(false)
  const [songFormError, setSongFormError] = createSignal('')
  const [chartFormError, setChartFormError] = createSignal('')
  const [reportTarget, setReportTarget] = createSignal<SongReportTarget | null>(null)

  const canEdit = () =>
    authSession.status === 'authenticated' && canEditSongMaster(authSession.user?.account_type)
  /** @returns ログイン済みで、データの誤りを報告できる場合は true。 */
  const canReport = () => authSession.status === 'authenticated'

  const getNotesDesignerLabel = (notesDesigner: string | null | undefined) => {
    const trimmed = notesDesigner?.trim()
    return trimmed ? trimmed : '-'
  }

  /**
   * 報告ダイアログで選べる譜面を、譜面が存在する難易度だけに絞って返す。
   *
   * @returns 報告対象にできる譜面の一覧。
   */
  const reportCharts = () =>
    props.availableDifficulties.flatMap((difficulty) => {
      const chart = props.song.charts[difficulty.label as keyof typeof props.song.charts]
      return chart
        ? [
            {
              difficulty: difficulty.label as PlayerDataDifficulty,
              notes: chart.notes,
              notesDesigner: chart.notes_designer ?? null,
            },
          ]
        : []
    })

  const songInfoItems = (): SongMetaInfoItem[] => [
    { label: 'GENRE', value: props.song.genre },
    { label: 'BPM', value: props.song.bpm ?? '-' },
    { label: 'RELEASE', value: props.song.release ?? '-' },
    { label: 'VERSION', value: props.versionName },
  ]

  /**
   * 楽曲情報の編集結果を保存する。
   *
   * @param values - 編集後のジャンル、BPM、リリース日、要解禁フラグ、Wikiページタイトル。
   * @returns なし。
   */
  const handleSongMetaSubmit = async (values: SongMetaEditValues): Promise<void> => {
    setSavingSong(true)
    setSongFormError('')
    try {
      await updateSongs([buildSongMetaUpdateRequest(props.song, values)])
      showSuccessToast(SONG_EDIT_COPY.songUpdateSuccess)
      setSongDialogOpen(false)
      await props.onUpdated()
    } catch (error) {
      setSongFormError(toUserFriendlyErrorMessage(error, SONG_EDIT_COPY.songUpdateError))
    } finally {
      setSavingSong(false)
    }
  }

  /**
   * 譜面情報の編集結果を保存する。
   *
   * @param charts - 編集後の譜面マップ。
   * @returns なし。
   */
  const handleChartMetaSubmit = async (
    charts: Record<string, UpdateChartRequestDTO>
  ): Promise<void> => {
    setSavingChart(true)
    setChartFormError('')
    try {
      await updateSongs([buildChartMetaUpdateRequest(props.song, charts)])
      showSuccessToast(SONG_EDIT_COPY.chartUpdateSuccess)
      setChartDialogOpen(false)
      await props.onUpdated()
    } catch (error) {
      setChartFormError(toUserFriendlyErrorMessage(error, SONG_EDIT_COPY.chartUpdateError))
    } finally {
      setSavingChart(false)
    }
  }

  return (
    <>
      <SongMetaCardLayout
        title={props.song.title}
        jacket={props.song.jacket}
        unlockRequired={props.song.unlock_required}
        infoItems={songInfoItems()}
        infoAction={
          canEdit() ? (
            <SongMasterEditButton
              ariaLabel={SONG_EDIT_COPY.editSongAriaLabel}
              onClick={() => {
                setSongFormError('')
                setSongDialogOpen(true)
              }}
            />
          ) : undefined
        }
      >
        <div class="min-w-0">
          <div class="relative rounded-md border border-border bg-surface p-4">
            <Show when={canEdit()}>
              <SongMasterEditButton
                ariaLabel={SONG_EDIT_COPY.editChartAriaLabel}
                onClick={() => {
                  setChartFormError('')
                  setChartDialogOpen(true)
                }}
              />
            </Show>
            <div class="overflow-x-auto">
              <table class="min-w-full table-auto text-sm">
                <thead class="bg-surface-muted text-left">
                  <tr>
                    <th class={`px-3 py-2 font-medium text-text-muted ${fixedColumnClass}`}></th>
                    <th
                      class={`px-3 py-2 font-medium text-text-muted ${fixedColumnClass} ${numericColumnClass}`}
                    >
                      CONST
                    </th>
                    <th
                      class={`px-3 py-2 font-medium text-text-muted ${fixedColumnClass} ${numericColumnClass}`}
                    >
                      NOTES
                    </th>
                    <th class="px-3 py-2 font-medium text-text-muted whitespace-nowrap">
                      NOTES DESIGNER
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <For each={props.availableDifficulties}>
                    {(difficulty) => {
                      const key = difficulty.label as keyof typeof props.song.charts
                      const chart = props.song.charts[key]
                      const reportChart = () =>
                        reportCharts().find((target) => target.difficulty === difficulty.label)
                      return (
                        <tr class="border-t border-border">
                          <td class={`${fixedCellClass} ${fixedColumnClass}`}>
                            <DifficultyBadge
                              difficulty={difficulty.label as keyof typeof props.song.charts}
                            />
                          </td>
                          <td class={`${fixedCellClass} ${fixedColumnClass} ${numericColumnClass}`}>
                            <span
                              class={`${constValueClass} ${chart?.is_const_unknown ? 'opacity-50' : ''}`}
                            >
                              {chart ? (
                                <>
                                  {formatChartConst(chart.const)}
                                  {chart.is_const_unknown ? (
                                    // 数値自体を中央に置くため、未確定マーカーは幅に含めず右外へ配置する。
                                    <sup class="absolute top-0 left-full text-[0.65em] leading-none">
                                      ?
                                    </sup>
                                  ) : null}
                                </>
                              ) : (
                                '-'
                              )}
                            </span>
                          </td>
                          <td class={`${fixedCellClass} ${fixedColumnClass} ${numericColumnClass}`}>
                            <SongReportCellValue
                              chart={reportChart()}
                              field="notes"
                              enabled={canReport()}
                              onReport={setReportTarget}
                            >
                              <span class={notesValueClass}>{chart?.notes ?? '-'}</span>
                            </SongReportCellValue>
                          </td>
                          <td class="px-3 py-2 text-text">
                            <SongReportCellValue
                              chart={reportChart()}
                              field="notes_designer"
                              enabled={canReport()}
                              onReport={setReportTarget}
                            >
                              <span class="font-sans block whitespace-nowrap">
                                {getNotesDesignerLabel(chart?.notes_designer)}
                              </span>
                            </SongReportCellValue>
                          </td>
                        </tr>
                      )
                    }}
                  </For>
                </tbody>
              </table>
            </div>
          </div>
          <Show when={canReport()}>
            <SongReportAction
              songId={props.song.id}
              isWorldsend={false}
              title={props.song.title}
              charts={reportCharts()}
              target={reportTarget()}
              onTargetChange={setReportTarget}
            />
          </Show>
        </div>
      </SongMetaCardLayout>

      <SongMetaEditDialog
        title={props.song.title}
        open={songDialogOpen()}
        genres={props.genres}
        initialGenre={props.song.genre}
        initialBpm={props.song.bpm}
        initialRelease={props.song.release}
        initialUnlockRequired={props.song.unlock_required}
        initialWikiPageTitle={props.song.wiki_page_title ?? null}
        requireGenre
        saving={savingSong()}
        apiErrorMessage={songFormError()}
        onOpenChange={setSongDialogOpen}
        onSubmit={handleSongMetaSubmit}
      />
      <ChartMetaEditDialog
        open={chartDialogOpen()}
        song={props.song}
        saving={savingChart()}
        apiErrorMessage={chartFormError()}
        onOpenChange={setChartDialogOpen}
        onSubmit={handleChartMetaSubmit}
      />
    </>
  )
}

export default SongInfoCard
