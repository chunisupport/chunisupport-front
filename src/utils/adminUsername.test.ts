import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveExactAdminUsername } from './adminUsername'

test('管理者一覧からユーザー名の完全一致を1件に絞ること', () => {
  // Given: 前方一致で複数件返り、1件だけユーザー名が一致する。
  const users = [
    { username: 'alice', player_name: 'アリス' },
    { username: 'alice2', player_name: 'アリス２' },
  ]

  // When: ユーザー名で完全一致を解決する。
  const username = resolveExactAdminUsername(users, 'alice')

  // Then: 一致したユーザー名を返す。
  assert.equal(username, 'alice')
})

test('管理者一覧からプレイヤー名の完全一致を1件に絞ること', () => {
  // Given: プレイヤー名が1件だけ完全一致する。
  const users = [
    { username: 'bob', player_name: 'ボブ名前です' },
    { username: 'carol', player_name: 'キャロル' },
  ]

  // When: プレイヤー名で完全一致を解決する。
  const username = resolveExactAdminUsername(users, 'ボブ名前です')

  // Then: そのユーザー名を返す。
  assert.equal(username, 'bob')
})

test('管理者一覧で完全一致が複数ならmultipleを返すこと', () => {
  // Given: 同じプレイヤー名を持つユーザーが2件ある。
  const users = [
    { username: 'user1', player_name: '同名八文字です' },
    { username: 'user2', player_name: '同名八文字です' },
  ]

  // When: プレイヤー名で完全一致を解決する。
  const username = resolveExactAdminUsername(users, '同名八文字です')

  // Then: 複数件として扱う。
  assert.equal(username, 'multiple')
})

test('管理者一覧に完全一致がなければnoneを返すこと', () => {
  // Given: 前方一致候補だけがある。
  const users = [{ username: 'alice', player_name: 'アリス' }]

  // When: 一致しない検索語で解決する。
  const username = resolveExactAdminUsername(users, 'ali')

  // Then: 該当なし。
  assert.equal(username, 'none')
})
