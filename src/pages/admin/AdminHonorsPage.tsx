import { Link } from '@kobalte/core/link'
import { TextField } from '@kobalte/core/text-field'
import { createQuery } from '@tanstack/solid-query'
import ExternalLink from 'lucide-solid/icons/external-link'
import Pencil from 'lucide-solid/icons/pencil'
import Plus from 'lucide-solid/icons/plus'
import type { Component } from 'solid-js'
import { createEffect, createMemo, createSignal, For, Show } from 'solid-js'
import { unwrap } from 'solid-js/store'
import { createHonor, updateHonor } from '../../api/honors'
import { LoadError, Loading } from '../../components'
import { AppButton, AppIconButton } from '../../components/common/AppButton'
import { AppDialog } from '../../components/common/AppDialog'
import { AppSelect, FormSelect } from '../../components/common/AppSelect'
import { showSuccessToast } from '../../components/common/AppToast'
import { createWindowVirtualTable } from '../../components/common/createWindowVirtualTable'
import { SearchTextField } from '../../components/common/SearchTextField'
import { SortableTableHeaderCell } from '../../components/common/SortableTableHeader'
import { getHonorTypeClassName } from '../../constants/honors'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { adminHonorsQueryOptions, adminHonorTypesQueryOptions } from '../../queries/admin'
import type { AdminHonorDTO, HonorRequestDTO, MasterItemDTO } from '../../types/api'
import {
  type AdminHonorSort,
  type AdminHonorSortKey,
  buildAdminHonorImageHref,
  filterAndSortAdminHonors,
  formatAdminHonorCreatedAt,
  getAdminHonorImageName,
  nextAdminHonorSort,
} from '../../utils/adminHonorsList'
import { toUserFriendlyErrorMessage } from '../../utils/errorMessage'
import {
  ADMIN_HONORS_ALL_TYPE_VALUE,
  ADMIN_HONORS_COPY,
  ADMIN_HONORS_GRID_TEMPLATE_COLUMNS,
  ADMIN_HONORS_ROW_HEIGHT,
  HONOR_INPUT_LIMITS,
} from './AdminHonorsPage.constants'

type HonorFormDialogProps = {
  open: boolean
  mode: 'create' | 'edit'
  honor: AdminHonorDTO | null
  honorTypes: MasterItemDTO[]
  saving: boolean
  apiErrorMessage: string
  onOpenChange: (open: boolean) => void
  onSubmit: (request: HonorRequestDTO) => void
}

type HonorTypeFilterOption = { value: string; label: string }

/**
 * 称号フォーム内の入力系コントロールに適用する共通スタイル。
 */
const HONOR_EDIT_FIELD_FOCUS_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring'
const HONOR_EDIT_TEXT_INPUT_CLASS = `w-full rounded border border-border-strong bg-surface px-3 py-2 hover:border-input-border-hover ${HONOR_EDIT_FIELD_FOCUS_CLASS}`

/**
 * 称号一覧のセルに共通適用するスタイル。
 * 仮想スクロールの行の高さを揃えるため、内容を行の中央に1行で表示し、列幅からはみ出た部分は隠す。
 */
const HONOR_TABLE_CELL_CLASS =
  'flex items-center justify-center overflow-hidden px-3 whitespace-nowrap'

/**
 * 称号編集フォームの初期値を作成する。
 *
 * @param honor - 編集対象の称号。
 * @returns 称号編集リクエスト。
 */
const buildHonorRequest = (honor: AdminHonorDTO | null): HonorRequestDTO => ({
  name: honor?.name ?? '',
  type_name: honor?.type_name ?? '',
  image_url: honor?.image_url ?? '',
})

/**
 * 管理者向け称号の追加・編集ダイアログを描画する。
 *
 * @param props - ダイアログ状態、編集対象、称号タイプ候補、保存ハンドラ。
 * @returns 称号フォームダイアログ。
 */
const HonorFormDialog: Component<HonorFormDialogProps> = (props) => {
  const [request, setRequest] = createSignal<HonorRequestDTO>(buildHonorRequest(props.honor))
  const selectedHonorType = createMemo(
    () => props.honorTypes.find((type) => type.name === request().type_name) ?? null
  )

  createEffect(() => {
    if (props.open) {
      setRequest(buildHonorRequest(props.honor))
    }
  })

  /**
   * 称号編集フォームの値を更新する。
   *
   * @param key - 更新対象フィールド。
   * @param value - 更新後の値。
   * @returns なし。
   */
  const updateRequestField = <K extends keyof HonorRequestDTO>(
    key: K,
    value: HonorRequestDTO[K]
  ): void => {
    setRequest((current) => ({ ...current, [key]: value }))
  }

  /**
   * 称号編集フォームを送信する。
   *
   * @param event - フォーム送信イベント。
   * @returns なし。
   */
  const handleSubmit = (event: SubmitEvent): void => {
    event.preventDefault()
    const current = request()
    props.onSubmit({
      name: current.name.trim(),
      type_name: current.type_name.trim(),
      image_url: current.image_url.trim(),
    })
  }

  return (
    <AppDialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      preventScroll={false}
      pending={props.saving}
      size="lg"
      height="max90"
      title={
        props.mode === 'create'
          ? ADMIN_HONORS_COPY.createDialogTitle
          : ADMIN_HONORS_COPY.editDialogTitle
      }
      description={ADMIN_HONORS_COPY.formDescription}
    >
      <form class="mt-5 flex min-h-0 flex-col" onSubmit={handleSubmit}>
        <div class="min-h-0 flex-1 space-y-4 overflow-y-auto">
          <TextField>
            <TextField.Label class="mb-1 block text-sm text-text-muted">
              {ADMIN_HONORS_COPY.honorLabel}
            </TextField.Label>
            <TextField.Input
              value={request().name}
              maxLength={HONOR_INPUT_LIMITS.name}
              required
              onInput={(event) => updateRequestField('name', event.currentTarget.value)}
              class={`${HONOR_EDIT_TEXT_INPUT_CLASS} font-sans`}
            />
          </TextField>

          <FormSelect<MasterItemDTO>
            label={ADMIN_HONORS_COPY.typeLabel}
            options={props.honorTypes}
            optionValue="name"
            optionTextValue="name"
            value={selectedHonorType()}
            onChange={(type: MasterItemDTO | null) =>
              updateRequestField('type_name', type?.name ?? '')
            }
            placeholder={ADMIN_HONORS_COPY.selectPlaceholder}
            contentZIndexClass="z-60"
            formatLabel={(type) => type.name}
          />

          <TextField>
            <TextField.Label class="mb-1 block text-sm text-text-muted">
              {ADMIN_HONORS_COPY.imageUrlLabel}
            </TextField.Label>
            <TextField.Input
              value={request().image_url}
              maxLength={HONOR_INPUT_LIMITS.imageUrl}
              onInput={(event) => updateRequestField('image_url', event.currentTarget.value)}
              class={`${HONOR_EDIT_TEXT_INPUT_CLASS} font-mono text-xs`}
            />
          </TextField>

          <Show when={props.apiErrorMessage}>
            <p class="rounded border border-danger-border bg-danger-bg px-3 py-2 text-sm text-danger">
              {props.apiErrorMessage}
            </p>
          </Show>
        </div>

        <div class="mt-5 flex shrink-0 justify-end gap-2">
          <AppButton onClick={() => props.onOpenChange(false)} disabled={props.saving}>
            {ADMIN_HONORS_COPY.cancelButton}
          </AppButton>
          <AppButton
            type="submit"
            variant="primary"
            disabled={props.saving || !request().name.trim() || !request().type_name.trim()}
          >
            {props.saving
              ? ADMIN_HONORS_COPY.savingButton
              : props.mode === 'create'
                ? ADMIN_HONORS_COPY.createButtonLabel
                : ADMIN_HONORS_COPY.saveButton}
          </AppButton>
        </div>
      </form>
    </AppDialog>
  )
}

/**
 * 管理者向けの称号一覧画面を描画する。
 *
 * @returns 称号管理UI。
 */
const AdminHonorsPage = () => {
  useDocumentTitle(ADMIN_HONORS_COPY.pageTitle)

  const [dialogMode, setDialogMode] = createSignal<'create' | 'edit' | null>(null)
  const [editingHonor, setEditingHonor] = createSignal<AdminHonorDTO | null>(null)
  const [saving, setSaving] = createSignal(false)
  const [formErrorMessage, setFormErrorMessage] = createSignal('')
  const [searchQuery, setSearchQuery] = createSignal('')
  const [selectedType, setSelectedType] = createSignal(ADMIN_HONORS_ALL_TYPE_VALUE)
  const [sort, setSort] = createSignal<AdminHonorSort>('created-at-desc')

  const honorsResponse = createQuery(adminHonorsQueryOptions)
  const honorTypesResponse = createQuery(adminHonorTypesQueryOptions)
  /**
   * 称号一覧を返す。
   * 数千件の称号をstoreのプロキシ越しに絞り込み・並べ替えると重いため、追跡しない素のオブジェクトで読む。
   *
   * @returns プロキシを解除した称号一覧。未取得の場合は空配列。
   */
  const honors = createMemo(() => unwrap(honorsResponse.data)?.honors ?? [])
  const honorTypes = createMemo(() => honorTypesResponse.data?.honor_types ?? [])
  /** @returns 称号一覧または称号種別の取得失敗。失敗していない場合は null。 */
  const loadError = () => honorsResponse.error ?? honorTypesResponse.error
  const typeFilterOptions = createMemo<HonorTypeFilterOption[]>(() => [
    { value: ADMIN_HONORS_ALL_TYPE_VALUE, label: ADMIN_HONORS_COPY.allTypes },
    ...honorTypes().map((type) => ({ value: type.name, label: type.name })),
  ])
  const selectedTypeOption = createMemo(
    () => typeFilterOptions().find((option) => option.value === selectedType()) ?? null
  )
  const filteredHonors = createMemo(() =>
    filterAndSortAdminHonors(
      honors(),
      searchQuery(),
      selectedType() === ADMIN_HONORS_ALL_TYPE_VALUE ? null : selectedType(),
      sort()
    )
  )
  /** 数千件の行を一度に描画すると重いため、表示範囲付近の行だけを描画する仮想スクロール。 */
  const virtualizedTable = createWindowVirtualTable<HTMLDivElement, HTMLTableSectionElement>({
    rowCount: () => filteredHonors().length,
    rowHeight: ADMIN_HONORS_ROW_HEIGHT,
  })

  /**
   * 称号名検索を更新する。
   *
   * @param value - 検索文字列。
   * @returns なし。
   */
  const handleSearchChange = (value: string): void => {
    setSearchQuery(value)
  }

  /**
   * クラス絞り込みを更新する。
   *
   * @param value - 選択したクラス。
   * @returns なし。
   */
  const handleTypeChange = (value: HonorTypeFilterOption | null): void => {
    setSelectedType(value?.value ?? ADMIN_HONORS_ALL_TYPE_VALUE)
  }

  /**
   * 選択した列の並べ替え方向を切り替える。
   *
   * @param key - 並べ替える列。
   * @returns なし。
   */
  const handleSortChange = (key: AdminHonorSortKey): void => {
    setSort((current) => nextAdminHonorSort(current, key))
  }

  /**
   * 指定した列が現在の並べ替え対象か判定する。
   *
   * @param key - 判定する列。
   * @returns 現在の並べ替え対象ならtrue。
   */
  const isSortActive = (key: AdminHonorSortKey): boolean =>
    sort() === `${key}-asc` || sort() === `${key}-desc`

  /**
   * 称号一覧を再取得する。
   *
   * @returns なし。
   */
  const refresh = (): void => {
    void honorsResponse.refetch()
  }

  /**
   * 指定した称号の編集ダイアログを開く。
   *
   * @param honor - 編集対象の称号。
   * @returns なし。
   */
  const openEditDialog = (honor: AdminHonorDTO): void => {
    setEditingHonor(honor)
    setFormErrorMessage('')
    setDialogMode('edit')
  }

  /**
   * 称号追加ダイアログを開く。
   *
   * @returns なし。
   */
  const openCreateDialog = (): void => {
    setEditingHonor(null)
    setFormErrorMessage('')
    setDialogMode('create')
  }

  /**
   * 編集ダイアログの開閉状態を更新する。
   *
   * @param open - 次の開閉状態。
   * @returns なし。
   */
  const handleDialogOpenChange = (open: boolean): void => {
    if (!open) {
      setDialogMode(null)
      setEditingHonor(null)
      setFormErrorMessage('')
    }
  }

  /**
   * 称号を新規作成する。
   *
   * @param request - 作成する称号の内容。
   * @returns なし。
   */
  const handleSubmitCreate = async (request: HonorRequestDTO): Promise<void> => {
    setFormErrorMessage('')
    setSaving(true)

    try {
      await createHonor(request)
      showSuccessToast(ADMIN_HONORS_COPY.createSuccess)
      handleDialogOpenChange(false)
      refresh()
    } catch (error) {
      setFormErrorMessage(toUserFriendlyErrorMessage(error, ADMIN_HONORS_COPY.createError))
    } finally {
      setSaving(false)
    }
  }

  /**
   * 称号編集内容を保存する。
   *
   * @param request - 称号更新リクエスト。
   * @returns なし。
   */
  const handleSubmitEdit = async (request: HonorRequestDTO): Promise<void> => {
    const honor = editingHonor()
    if (!honor) return

    setFormErrorMessage('')
    setSaving(true)

    try {
      await updateHonor(honor.id, request)
      showSuccessToast(ADMIN_HONORS_COPY.editSuccess)
      handleDialogOpenChange(false)
      refresh()
    } catch (error) {
      setFormErrorMessage(toUserFriendlyErrorMessage(error, ADMIN_HONORS_COPY.editError))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div class="mx-auto w-full max-w-6xl space-y-4 p-4">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h1 class="text-2xl font-semibold">{ADMIN_HONORS_COPY.pageTitle}</h1>
          <p class="mt-1 text-sm text-text-muted">{ADMIN_HONORS_COPY.pageDescription}</p>
        </div>
        <AppButton
          variant="primary"
          leftIcon={<Plus class="h-4 w-4" aria-hidden="true" />}
          onClick={openCreateDialog}
        >
          {ADMIN_HONORS_COPY.createButton}
        </AppButton>
      </div>

      <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,12rem)] sm:items-end">
        <SearchTextField
          ariaLabel={ADMIN_HONORS_COPY.searchLabel}
          label={ADMIN_HONORS_COPY.searchLabel}
          value={searchQuery()}
          placeholder={ADMIN_HONORS_COPY.searchPlaceholder}
          active={searchQuery().trim().length > 0}
          onChange={handleSearchChange}
        />
        <AppSelect<HonorTypeFilterOption>
          label={ADMIN_HONORS_COPY.typeLabel}
          options={typeFilterOptions()}
          optionValue="value"
          optionTextValue="label"
          value={selectedTypeOption()}
          onChange={handleTypeChange}
          formatLabel={(type) => type.label}
        />
      </div>

      <Show when={!loadError()} fallback={<LoadError error={loadError()} />}>
        <Show when={!honorsResponse.isPending} fallback={<Loading />}>
          <p class="text-sm text-text-muted" aria-live="polite">
            {ADMIN_HONORS_COPY.resultCount(filteredHonors().length, honors().length)}
          </p>
          <div
            ref={virtualizedTable.setTableContainerRef}
            class="overflow-x-auto overflow-y-hidden rounded-lg border border-border bg-surface"
          >
            {/* min-w-244(61rem) は列幅の最小値の合計。狭い画面では横スクロールにする */}
            <table
              class="block min-w-244 text-center text-sm"
              aria-rowcount={filteredHonors().length + 1}
            >
              <thead class="block bg-surface-muted">
                <tr
                  class="grid"
                  style={{ 'grid-template-columns': ADMIN_HONORS_GRID_TEMPLATE_COLUMNS }}
                  aria-rowindex={1}
                >
                  <SortableTableHeaderCell
                    label={ADMIN_HONORS_COPY.idColumn}
                    active={isSortActive('id')}
                    direction={sort().endsWith('-asc') ? 'asc' : 'desc'}
                    onClick={() => handleSortChange('id')}
                    thClass="flex"
                    buttonClass="justify-center px-3 py-2"
                  />
                  <SortableTableHeaderCell
                    label={ADMIN_HONORS_COPY.honorLabel}
                    active={isSortActive('name')}
                    direction={sort().endsWith('-asc') ? 'asc' : 'desc'}
                    onClick={() => handleSortChange('name')}
                    thClass="flex"
                    buttonClass="justify-center px-3 py-2"
                  />
                  <SortableTableHeaderCell
                    label={ADMIN_HONORS_COPY.typeLabel}
                    active={isSortActive('type')}
                    direction={sort().endsWith('-asc') ? 'asc' : 'desc'}
                    onClick={() => handleSortChange('type')}
                    thClass="flex"
                    buttonClass="justify-center px-3 py-2"
                  />
                  <SortableTableHeaderCell
                    label={ADMIN_HONORS_COPY.createdAtColumn}
                    active={isSortActive('created-at')}
                    direction={sort().endsWith('-asc') ? 'asc' : 'desc'}
                    onClick={() => handleSortChange('created-at')}
                    thClass="flex"
                    buttonClass="justify-center px-3 py-2"
                  />
                  <SortableTableHeaderCell
                    label={ADMIN_HONORS_COPY.imageUrlLabel}
                    active={isSortActive('image-url')}
                    direction={sort().endsWith('-asc') ? 'asc' : 'desc'}
                    onClick={() => handleSortChange('image-url')}
                    thClass="flex"
                    buttonClass="justify-center px-3 py-2"
                  />
                  <th scope="col" class="whitespace-nowrap px-3 py-2 text-center">
                    {ADMIN_HONORS_COPY.actionColumn}
                  </th>
                </tr>
              </thead>
              <tbody
                ref={virtualizedTable.setTableBodyRef}
                class="relative block"
                style={{ height: `${virtualizedTable.getTotalSize()}px` }}
              >
                <For each={virtualizedTable.virtualRows()}>
                  {(virtualRow) => (
                    <Show when={filteredHonors()[virtualRow.index]} keyed>
                      {(honor) => (
                        <tr
                          class="absolute left-0 top-0 grid min-w-full border-t border-border"
                          style={{
                            height: `${ADMIN_HONORS_ROW_HEIGHT}px`,
                            'grid-template-columns': ADMIN_HONORS_GRID_TEMPLATE_COLUMNS,
                            transform: `translateY(${virtualRow.start - virtualizedTable.scrollMargin()}px)`,
                          }}
                          aria-rowindex={virtualRow.index + 2}
                        >
                          <td class={`${HONOR_TABLE_CELL_CLASS} font-jost tabular-nums`}>
                            {honor.id}
                          </td>
                          <td class={HONOR_TABLE_CELL_CLASS}>
                            <span
                              class={`user-honor-title mx-auto my-0 ${getHonorTypeClassName(honor.type_name)}`}
                              title={honor.name}
                            >
                              <span class="user-honor-title__text truncate">{honor.name}</span>
                            </span>
                          </td>
                          <td class={HONOR_TABLE_CELL_CLASS}>{honor.type_name}</td>
                          <td class={`${HONOR_TABLE_CELL_CLASS} font-jost tabular-nums`}>
                            <time datetime={honor.created_at ?? undefined}>
                              {formatAdminHonorCreatedAt(honor.created_at)}
                            </time>
                          </td>
                          <td class={`${HONOR_TABLE_CELL_CLASS} font-mono text-xs`}>
                            <Show when={honor.image_url} fallback="-">
                              {(imageUrl) => (
                                // リンクを作れない不正な値は、編集で直せるよう文字列のまま表示する。
                                <Show
                                  when={buildAdminHonorImageHref(imageUrl())}
                                  fallback={
                                    <span class="truncate" title={imageUrl()}>
                                      {imageUrl()}
                                    </span>
                                  }
                                >
                                  {(href) => (
                                    <Link
                                      href={href()}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      aria-label={ADMIN_HONORS_COPY.imageLinkAriaLabel(imageUrl())}
                                      title={imageUrl()}
                                      class="flex min-w-0 items-center text-action-primary underline underline-offset-2 hover:text-action-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring"
                                    >
                                      <span class="truncate">
                                        {getAdminHonorImageName(imageUrl())}
                                      </span>
                                      <ExternalLink
                                        class="ml-1 h-3.5 w-3.5 shrink-0"
                                        aria-hidden="true"
                                      />
                                    </Link>
                                  )}
                                </Show>
                              )}
                            </Show>
                          </td>
                          <td class={HONOR_TABLE_CELL_CLASS}>
                            <AppIconButton
                              aria-label={ADMIN_HONORS_COPY.editAriaLabel(honor.name)}
                              title={ADMIN_HONORS_COPY.editAction}
                              onClick={() => openEditDialog(honor)}
                            >
                              <Pencil class="h-4 w-4" aria-hidden="true" />
                            </AppIconButton>
                          </td>
                        </tr>
                      )}
                    </Show>
                  )}
                </For>
              </tbody>
            </table>
          </div>

          <Show when={filteredHonors().length === 0}>
            <p class="text-sm text-text-subtle">
              {honors().length === 0 ? ADMIN_HONORS_COPY.emptyState : ADMIN_HONORS_COPY.noResults}
            </p>
          </Show>
        </Show>
      </Show>

      <HonorFormDialog
        open={dialogMode() !== null}
        mode={dialogMode() ?? 'create'}
        honor={editingHonor()}
        honorTypes={honorTypes()}
        saving={saving()}
        apiErrorMessage={formErrorMessage()}
        onOpenChange={handleDialogOpenChange}
        onSubmit={(request) =>
          dialogMode() === 'create' ? handleSubmitCreate(request) : handleSubmitEdit(request)
        }
      />
    </div>
  )
}

export default AdminHonorsPage
