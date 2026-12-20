/** 称号管理画面で使用する表示文言 */
export const ADMIN_HONORS_COPY = {
  pageTitle: '称号管理',
  pageDescription: '称号、クラス、image_url を一覧で確認します。',
  createButton: '称号を追加',
  createDialogTitle: '称号を追加',
  editDialogTitle: '称号を編集',
  formDescription: '称号名、クラス、画像URLを入力します。',
  honorLabel: '称号',
  typeLabel: 'クラス',
  imageUrlLabel: 'image_url',
  imageLinkAriaLabel: (imageName: string) => `${imageName}を新しいタブで開く`,
  selectPlaceholder: '選択してください',
  cancelButton: 'キャンセル',
  createButtonLabel: '追加',
  saveButton: '保存',
  savingButton: '保存中...',
  createSuccess: '称号を追加しました。',
  createError: '称号の追加に失敗しました。',
  editSuccess: '称号を更新しました。',
  editError: '称号の更新に失敗しました。',
  editAction: '編集',
  editAriaLabel: (honorName: string) => `${honorName}を編集`,
  emptyState: '登録されている称号がありません。',
  noResults: '条件に一致する称号がありません。',
  searchLabel: '称号名を検索',
  searchPlaceholder: '称号名を検索',
  allTypes: 'すべて',
  idColumn: 'ID',
  createdAtColumn: '登録日時',
  actionColumn: '操作',
  resultCount: (filtered: number, total: number) =>
    filtered === total
      ? `${total.toLocaleString()}件`
      : `${filtered.toLocaleString()}件 / 全${total.toLocaleString()}件`,
} as const

/** クラス絞り込みの「すべて」に対応する選択値 */
export const ADMIN_HONORS_ALL_TYPE_VALUE = '__all__'

/**
 * 称号一覧の列幅（ID、称号、クラス、登録日時、image_url、操作の順）。
 * 仮想スクロールで描画する行が入れ替わっても列幅が変わらないよう、内容によらず固定する。
 * 最小幅の合計（61rem）は一覧の table の最小幅と揃える。
 */
export const ADMIN_HONORS_GRID_TEMPLATE_COLUMNS = '6rem minmax(20rem, 1fr) 7rem 10rem 14rem 4rem'

/** 称号一覧の1行の高さ(px)。編集ボタン(36px)の上下の余白8pxずつと、行の上罫線1pxを含める */
export const ADMIN_HONORS_ROW_HEIGHT = 53

/** 称号フォームの入力上限 */
export const HONOR_INPUT_LIMITS = {
  name: 500,
  imageUrl: 255,
} as const
