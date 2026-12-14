import { TextField } from '@kobalte/core/text-field'
import Plus from 'lucide-solid/icons/plus'
import { createSignal, Index, Show } from 'solid-js'
import { Loading } from '../../../components'
import { AppButton } from '../../../components/common/AppButton'
import { AppConfirmDialog } from '../../../components/common/AppConfirmDialog'
import { NormalizedTextField } from '../../../components/common/NormalizedTextField'
import type { MasterItemDTO, NameFolderDTO, VersionSummaryDTO } from '../../../types/api'
import {
  normalizeNonNegativeDecimalInput,
  normalizeNonNegativeIntegerInput,
  toInputValue,
} from '../../../utils/rangeInput'
import {
  SONG_MANAGEMENT_FIELD_COPY as FIELD,
  formatUltimaDeleteTargetMessage,
  SONG_MANAGEMENT_ACTION_COPY,
  SONG_MANAGEMENT_DELETE_DIALOG_COPY,
  SONG_MANAGEMENT_SECTION_COPY,
} from '../constants'
import type { StandardSongManagement } from '../hooks/createStandardSongManagement'
import {
  formatUpdatedAt,
  hasNotesDesigner,
  toOptionalNumberInput,
  toOptionalTextInput,
} from '../utils/songDraftCommon'
import { hasUltimaChart } from '../utils/standardSongDraft'
import ManagedSongEditActions from './ManagedSongEditActions'
import ManagedSongListPanel from './ManagedSongListPanel'
import {
  MANAGEMENT_READONLY_INPUT_CLASS,
  ManagementCheckbox,
  ManagementTextField,
} from './ManagementFields'
import SongMetaFields from './SongMetaFields'

type StandardSongEditSectionProps = {
  /** 通常楽曲管理の状態と操作 */
  management: StandardSongManagement
  /** マスターデータの読み込み中か */
  masterDataLoading: boolean
  /** ジャンルマスタ */
  genres: MasterItemDTO[]
  /** バージョン一覧 */
  versions: readonly VersionSummaryDTO[]
  /** 楽曲名順フォルダ一覧 */
  nameFolders: readonly NameFolderDTO[]
  /** 削除操作を許可するか */
  canDelete: boolean
  /** 管理用の属性・欠落フィルターを表示するか */
  showAdvancedFilters: boolean
}

/**
 * 通常楽曲の一覧と、選択した楽曲の編集・削除・復活フォームを描画する。
 *
 * @param props 通常楽曲管理の状態、マスターデータ、権限
 * @returns 通常楽曲の編集セクション
 */
const StandardSongEditSection = (props: StandardSongEditSectionProps) => {
  const [ultimaDeleteTarget, setUltimaDeleteTarget] = createSignal<{ id: string; title: string }>()
  const [ultimaDeleteError, setUltimaDeleteError] = createSignal<string>()

  /**
   * 確認時の対象曲に対して削除を実行し、拒否理由はダイアログ内に表示する。
   *
   * @returns 削除処理の完了を表す Promise。
   */
  const confirmUltimaDelete = async (): Promise<void> => {
    const target = ultimaDeleteTarget()
    if (!target || props.management.deletingUltima()) return
    setUltimaDeleteError(undefined)
    const error = await props.management.removeUltima(target.id)
    if (error) {
      setUltimaDeleteError(error)
    } else {
      setUltimaDeleteTarget(undefined)
    }
  }

  return (
    <section class="rounded-lg border border-border bg-surface p-4">
      <h2 class="text-lg font-semibold">{SONG_MANAGEMENT_SECTION_COPY.standardEdit}</h2>

      <Show
        when={!props.masterDataLoading && props.management.songs().length > 0}
        fallback={
          <div class="mt-3 h-20">
            <Loading />
          </div>
        }
      >
        <div class="mt-3 grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          <div class="min-w-0">
            <ManagedSongListPanel
              idPrefix="managed-songs"
              songs={props.management.filteredSongs()}
              selectedSongId={props.management.selectedSongId()}
              onSelect={props.management.selectSong}
              searchQuery={props.management.searchQuery()}
              onSearchQueryChange={props.management.setSearchQuery}
              showAdvancedFilters={props.showAdvancedFilters}
              filters={props.management.filters()}
              onFiltersChange={props.management.setFilters}
              genres={props.genres.map((genre) => genre.name)}
              versions={props.versions}
              nameFolders={props.nameFolders}
            />
          </div>

          <div class="min-w-0">
            <Show when={props.management.draft()}>
              {(currentDraft) => (
                <div class="min-w-0 space-y-4">
                  <SongMetaFields
                    layout="edit"
                    genres={props.genres}
                    genrePlaceholder={FIELD.genreEditPlaceholder}
                    title={currentDraft().title}
                    reading={currentDraft().reading}
                    artist={currentDraft().artist}
                    wikiPageTitle={currentDraft().wiki_page_title}
                    genreId={currentDraft().genre_id}
                    bpm={currentDraft().bpm}
                    releasedAt={currentDraft().released_at}
                    jacket={currentDraft().jacket}
                    isNew={currentDraft().is_new}
                    unlockRequired={currentDraft().unlock_required}
                    onTitleChange={(value) => props.management.updateDraftField('title', value)}
                    onReadingChange={(value) => props.management.updateDraftField('reading', value)}
                    onArtistChange={(value) => props.management.updateDraftField('artist', value)}
                    onWikiPageTitleChange={(value) =>
                      props.management.updateDraftField('wiki_page_title', value)
                    }
                    onGenreIdChange={(value) =>
                      props.management.updateDraftField('genre_id', value)
                    }
                    onBpmChange={(value) => props.management.updateDraftField('bpm', value)}
                    onReleasedAtChange={(value) =>
                      props.management.updateDraftField('released_at', value)
                    }
                    onJacketChange={(value) => props.management.updateDraftField('jacket', value)}
                    onIsNewChange={(value) => props.management.updateDraftField('is_new', value)}
                    onUnlockRequiredChange={(value) =>
                      props.management.updateDraftField('unlock_required', value)
                    }
                    leading={
                      <ManagementTextField
                        class="col-span-2 text-sm"
                        label={FIELD.updatedAt}
                        value={formatUpdatedAt(currentDraft().updated_at)}
                        inputClass={MANAGEMENT_READONLY_INPUT_CLASS}
                        disabled
                      />
                    }
                  />

                  <Show
                    when={
                      !props.management.selectedSong()?.is_deleted &&
                      !hasUltimaChart(currentDraft())
                    }
                  >
                    <AppButton
                      size="sm"
                      leftIcon={<Plus size={16} aria-hidden="true" />}
                      disabled={props.management.saving() || props.management.deletingUltima()}
                      onClick={props.management.addUltimaChart}
                    >
                      {SONG_MANAGEMENT_ACTION_COPY.addUltimaChart}
                    </AppButton>
                  </Show>

                  <div class="overflow-x-auto rounded border border-border">
                    <table class="min-w-full text-sm">
                      <thead class="bg-surface-muted">
                        <tr>
                          <th class="whitespace-nowrap px-3 py-2 text-left">{FIELD.difficulty}</th>
                          <th class="whitespace-nowrap px-3 py-2 text-left">{FIELD.const}</th>
                          <th class="whitespace-nowrap px-3 py-2 text-left">
                            {FIELD.constUnknown}
                          </th>
                          <th class="whitespace-nowrap px-3 py-2 text-left">{FIELD.notes}</th>
                          <th class="whitespace-nowrap px-3 py-2 text-left">
                            {FIELD.notesDesigner}
                          </th>
                          <th class="whitespace-nowrap px-3 py-2 text-left">{FIELD.updatedAt}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <Index each={currentDraft().charts}>
                          {(chart) => (
                            <tr class="border-t border-border">
                              <td class="px-3 py-2">{chart().difficulty_name}</td>
                              <td class="px-3 py-2">
                                <NormalizedTextField
                                  label={`${chart().difficulty_name} ${FIELD.const}`}
                                  labelClass="sr-only"
                                  value={chart().const}
                                  inputMode="decimal"
                                  inputClass="w-20 rounded border border-border-strong px-2 py-1"
                                  normalizeInput={normalizeNonNegativeDecimalInput}
                                  onChange={(value) =>
                                    props.management.updateDraftChart(
                                      chart().difficulty_id,
                                      'const',
                                      value
                                    )
                                  }
                                />
                              </td>
                              <td class="px-3 py-2">
                                <ManagementCheckbox
                                  checked={chart().is_const_unknown}
                                  ariaLabel={`${chart().difficulty_name}の定数未確定`}
                                  onChange={(checked) =>
                                    props.management.updateDraftChart(
                                      chart().difficulty_id,
                                      'is_const_unknown',
                                      checked
                                    )
                                  }
                                />
                              </td>
                              <td class="px-3 py-2">
                                <NormalizedTextField
                                  label={`${chart().difficulty_name} ${FIELD.notes}`}
                                  labelClass="sr-only"
                                  value={toInputValue(chart().notes)}
                                  inputMode="numeric"
                                  inputClass="w-20 rounded border border-border-strong px-2 py-1"
                                  normalizeInput={normalizeNonNegativeIntegerInput}
                                  onChange={(value) =>
                                    props.management.updateDraftChart(
                                      chart().difficulty_id,
                                      'notes',
                                      toOptionalNumberInput(value)
                                    )
                                  }
                                />
                              </td>
                              <td class="px-3 py-2">
                                <TextField disabled={!hasNotesDesigner(chart().difficulty_name)}>
                                  <TextField.Input
                                    value={chart().notes_designer ?? ''}
                                    onInput={(event) =>
                                      props.management.updateDraftChart(
                                        chart().difficulty_id,
                                        'notes_designer',
                                        toOptionalTextInput(event.currentTarget.value)
                                      )
                                    }
                                    class="w-48 rounded border border-border-strong px-2 py-1 font-sans disabled:bg-surface-hover disabled:text-text-muted"
                                  />
                                </TextField>
                              </td>
                              <td class="px-3 py-2">
                                <TextField disabled>
                                  <TextField.Input
                                    value={formatUpdatedAt(chart().updated_at)}
                                    class="w-40 rounded border border-border-strong bg-surface-hover px-2 py-1 text-text-muted"
                                  />
                                </TextField>
                              </td>
                            </tr>
                          )}
                        </Index>
                      </tbody>
                    </table>
                  </div>

                  <Show when={props.canDelete && props.management.selectedSong()}>
                    {(song) => (
                      <Show when={!song().is_deleted && song().charts.ULTIMA}>
                        <AppButton
                          size="sm"
                          variant="danger"
                          disabled={props.management.saving() || props.management.deletingUltima()}
                          onClick={() => {
                            setUltimaDeleteError(undefined)
                            setUltimaDeleteTarget({ id: song().id, title: song().title })
                          }}
                        >
                          {SONG_MANAGEMENT_ACTION_COPY.deleteUltimaChart}
                        </AppButton>
                      </Show>
                    )}
                  </Show>

                  <ManagedSongEditActions
                    changed={props.management.changed()}
                    saving={props.management.saving() || props.management.deletingUltima()}
                    deleted={Boolean(props.management.selectedSong()?.is_deleted)}
                    canDelete={props.canDelete}
                    deleteDialogTitle={SONG_MANAGEMENT_DELETE_DIALOG_COPY.standardTitle}
                    deleteTargetTitle={
                      props.management.selectedSong()?.title ?? currentDraft().title
                    }
                    onSave={props.management.save}
                    onDelete={() => props.management.remove(currentDraft().id)}
                    onRestore={() => props.management.restore(currentDraft().id)}
                  />
                </div>
              )}
            </Show>
          </div>
        </div>
      </Show>
      <AppConfirmDialog
        open={Boolean(ultimaDeleteTarget())}
        onOpenChange={(open) => {
          if (!open) setUltimaDeleteTarget(undefined)
        }}
        title={SONG_MANAGEMENT_DELETE_DIALOG_COPY.ultimaTitle}
        description={formatUltimaDeleteTargetMessage(ultimaDeleteTarget()?.title ?? '')}
        cancelLabel={SONG_MANAGEMENT_DELETE_DIALOG_COPY.cancel}
        confirmLabel={
          props.management.deletingUltima()
            ? SONG_MANAGEMENT_DELETE_DIALOG_COPY.deleting
            : SONG_MANAGEMENT_DELETE_DIALOG_COPY.submit
        }
        confirmVariant="danger"
        pending={props.management.deletingUltima()}
        confirmDisabled={props.management.saving()}
        onConfirm={() => void confirmUltimaDelete()}
      >
        <Show when={ultimaDeleteError()}>
          <p class="mt-2 text-sm text-danger" role="alert">
            {ultimaDeleteError()}
          </p>
        </Show>
      </AppConfirmDialog>
    </section>
  )
}

export default StandardSongEditSection
