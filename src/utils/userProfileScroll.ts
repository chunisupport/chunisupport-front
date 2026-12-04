/**
 * ユーザープロフィール画面の先頭へスクロールする。
 *
 * @param behavior - スクロール時の動作。
 * @returns なし。
 */
export const scrollToUserProfileContent = (behavior: ScrollBehavior = 'auto'): void => {
  const scrollTarget = document.getElementById('app-main')
  if (!scrollTarget || scrollTarget.scrollTop <= 0) return

  scrollTarget.scrollTo({
    top: 0,
    behavior,
  })
}

/**
 * プロフィールのタブ切替時、固定表示中のタブ一覧が固定され始める位置まで戻す。
 * タブ一覧が固定されていない場合は現在位置を維持する。
 *
 * @param tabsAnchor - タブ一覧の本来の上端に置いた目印要素。
 * @returns 切替後の縦スクロール位置。スクロール対象がなければ 0。
 */
export const scrollToUserProfileTabsStickyStart = (tabsAnchor: HTMLElement): number => {
  const scrollTarget = document.getElementById('app-main')
  if (!scrollTarget) return 0

  const stickyStart =
    tabsAnchor.getBoundingClientRect().top -
    scrollTarget.getBoundingClientRect().top +
    scrollTarget.scrollTop
  if (scrollTarget.scrollTop <= stickyStart) return scrollTarget.scrollTop

  scrollTarget.scrollTo({ top: stickyStart, behavior: 'auto' })
  return stickyStart
}
