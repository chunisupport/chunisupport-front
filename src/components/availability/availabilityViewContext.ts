import { type Accessor, createContext, useContext } from 'solid-js'
import type { AvailabilityView } from './availabilityView'

/**
 * ゲートの外で参照した場合の表示種別。
 *
 * @returns 常にアプリ本体。
 */
const applicationView: Accessor<AvailabilityView> = () => 'application'

/** 可用性ゲートが解決した表示種別を、ゲート内の route へ渡すコンテキスト。 */
export const AvailabilityViewContext = createContext<Accessor<AvailabilityView>>(applicationView)

/**
 * 可用性ゲートが解決した現在の表示種別を参照する。
 * ゲートの外では常にアプリ本体として扱う。
 *
 * @returns 現在の表示種別を返すアクセサ。
 */
export const useAvailabilityView = (): Accessor<AvailabilityView> =>
  useContext(AvailabilityViewContext)
