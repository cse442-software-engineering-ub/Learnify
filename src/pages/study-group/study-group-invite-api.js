import { UNLIMITED_MEMBERS, isUnlimitedMembers } from '../../study-groups'

export const JOIN_SUCCESS = 'Successfully Joined a Study Group'
export const JOIN_ERROR = 'Unable to join the study group. Please try again.'
export const INVALID_CODE = 'Invalid Study Group Link'
export const GENERATE_SUCCESS = 'Invite code generated successfully'
const GENERATE_ERROR = 'Unable to generate an invite code. Please try again.'
const FETCH_ERROR = 'Unable to load the invite code. Please try again.'
const NO_INVITE_CODE = 'No invite code found'

export function isInviteCode(value) {
  return typeof value === 'string' && /^[0-9]{6}$/.test(value)
}

function groupIdNumber(value) {
  if ((typeof value !== 'number' && typeof value !== 'string') || !/^[0-9]+$/.test(String(value))) return null
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

// Only group-specific metadata can grant invitation controls. Account roles
// do not describe a user's permissions within a particular study group.
export function isGroupAdmin(members, userId) {
  const id = groupIdNumber(userId)
  if (id === null || !Array.isArray(members)) return false
  const currentMember = members.find((member) => groupIdNumber(member?.user_id) === id)
  const flag = currentMember?.is_admin
  return flag === true || flag === 1 || flag === '1'
}

async function requestInvite(endpoint, init, { baseUrl = '/', signal } = {}, fallback) {
  let response
  let data
  try {
    const prefix = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
    response = await fetch(`${prefix}api/${endpoint}`, { credentials: 'include', ...init, signal })
    data = await response.json()
  } catch (error) {
    if (signal?.aborted || error?.name === 'AbortError') throw error
    throw Object.assign(new Error(fallback), { status: response?.status ?? 0 })
  }
  if (!response.ok || !data || typeof data !== 'object' || Array.isArray(data) || Object.hasOwn(data, 'error')) {
    throw Object.assign(new Error(
      typeof data?.error === 'string' && data.error.trim() ? data.error : fallback
    ), { status: response.status })
  }
  return data
}

function postInvite(endpoint, body, options, fallback) {
  return requestInvite(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }, options, fallback)
}

// Resolves to the group's current invite code, or null when none exists yet.
export async function getStudyGroupInvite(groupId, options) {
  const id = groupIdNumber(groupId)
  if (id === null) throw new Error('Invalid study group ID.')
  let data
  try {
    data = await requestInvite(`get_study_group_invite_code.php?group_id=${id}`, { method: 'GET' }, options, FETCH_ERROR)
  } catch (error) {
    if (error?.status === 404 && error.message === NO_INVITE_CODE) return null
    throw error
  }
  if (groupIdNumber(data.group_id) !== id || !isInviteCode(data.invite_code)) {
    throw new Error('The response does not contain a valid six-digit code for this study group.')
  }
  return data.invite_code
}

export async function generateStudyGroupInvite(groupId, options) {
  const id = groupIdNumber(groupId)
  if (id === null) throw new Error('Invalid study group ID.')
  const data = await postInvite('generate_invite_code.php', { group_id: id }, options, GENERATE_ERROR)
  if (groupIdNumber(data.group_id) !== id || !isInviteCode(data.invite_code)
    || data.message !== GENERATE_SUCCESS) {
    throw new Error('The response does not contain a valid six-digit code for this study group.')
  }
  return data.invite_code
}

export const UPDATE_SUCCESS = 'Study group updated successfully'
export const MIN_GROUP_SIZE = 2
export const MAX_GROUP_SIZE = 100

export async function updateStudyGroupSize(groupId, maxMembers, options) {
  const id = groupIdNumber(groupId)
  if (id === null) throw new Error('Invalid study group ID.')
  const unlimited = isUnlimitedMembers(maxMembers)
  const size = unlimited ? UNLIMITED_MEMBERS : groupIdNumber(maxMembers)
  if (!unlimited && (size === null || size < MIN_GROUP_SIZE || size > MAX_GROUP_SIZE)) {
    throw new Error(`Maximum members must be a whole number from ${MIN_GROUP_SIZE} to ${MAX_GROUP_SIZE}.`)
  }
  const data = await postInvite('update_study_group.php', { group_id: id, max_members: size }, options,
    'Unable to update the study group. Please try again.')
  const confirmed = unlimited ? isUnlimitedMembers(data.max_members) : groupIdNumber(data.max_members) === size
  if (groupIdNumber(data.group_id) !== id || !confirmed || data.message !== UPDATE_SUCCESS) {
    throw new Error('The server did not confirm the new group size. Please try again.')
  }
  return size
}

export async function joinStudyGroupByCode(inviteCode, options) {
  if (!isInviteCode(inviteCode)) throw new Error(INVALID_CODE)
  const data = await postInvite('join_study_group_code.php', { invite_code: inviteCode }, options, JOIN_ERROR)
  const groupId = groupIdNumber(data.group_id)
  if (groupId === null || data.message !== JOIN_SUCCESS || typeof data.group_name !== 'string' || !data.group_name.trim()) {
    throw new Error('The server did not confirm study group membership. Please try again.')
  }
  return { ...data, group_id: groupId }
}
