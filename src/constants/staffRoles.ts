import type { AccountType } from '../types/api'

/**
 * 公開前の検証中機能を利用できるアカウント種別（EDITOR 以上）。
 */
export const STAFF_ROLES: AccountType[] = ['ADMIN', 'EDITOR']
