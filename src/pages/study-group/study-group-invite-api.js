export const JOIN_SUCCESS = 'Successfully Joined a Study Group'
export const JOIN_ERROR = 'Unable to join the study group. Please try again.'
export const INVALID_CODE = 'Invalid Study Group Link'
export const GENERATE_SUCCESS = 'Invite code generated successfully'
const GENERATE_ERROR = 'Unable to generate an invite code. Please try again.'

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

async function postInvite(endpoint, body, { baseUrl = '/', signal } = {}, fallback) {
  let response
  let data
  try {
    const prefix = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
    response = await fetch(`${prefix}api/${endpoint}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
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

export async function joinStudyGroupByCode(inviteCode, options) {
  if (!isInviteCode(inviteCode)) throw new Error(INVALID_CODE)
  const data = await postInvite('join_study_group_code.php', { invite_code: inviteCode }, options, JOIN_ERROR)
  const groupId = groupIdNumber(data.group_id)
  if (groupId === null || data.message !== JOIN_SUCCESS || typeof data.group_name !== 'string' || !data.group_name.trim()) {
    throw new Error('The server did not confirm study group membership. Please try again.')
  }
  return { ...data, group_id: groupId }
}
