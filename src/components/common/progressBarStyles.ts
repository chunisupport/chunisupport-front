/**
 * `<progress>` 要素に適用する共通の進捗バークラス。
 * 未達成部分を action-secondary、達成部分を action-primary で塗り、角丸を揃える。
 * 高さと幅は利用箇所で指定する。
 */
export const PROGRESS_BAR_CLASS =
  'appearance-none overflow-hidden rounded bg-action-secondary [&::-moz-progress-bar]:rounded [&::-moz-progress-bar]:bg-action-primary [&::-webkit-progress-bar]:rounded [&::-webkit-progress-bar]:bg-action-secondary [&::-webkit-progress-value]:rounded [&::-webkit-progress-value]:bg-action-primary'
