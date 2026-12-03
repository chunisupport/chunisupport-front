/**
 * localStorage から値を読み取る。プライベートモードなどで読み取れない場合も例外を投げない。
 *
 * @param key - 読み取るキー。
 * @returns 保存済みの値。未保存・読み取り失敗時は null。
 */
export const readLocalStorage = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

/**
 * localStorage へ値を保存する。保存できない環境では何もしない（画面上の状態はそのまま維持する）。
 *
 * @param key - 保存先のキー。
 * @param value - 保存する値。
 * @returns なし。
 */
export const writeLocalStorage = (key: string, value: string): void => {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // 容量超過やストレージ無効の環境でも、呼び出し元の操作は継続する。
  }
}
