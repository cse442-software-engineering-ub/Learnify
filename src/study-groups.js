// Group size limits enforced by post_study_group.php and update_study_group.php.
// MAX_GROUP_SIZE is the value the "Max" buttons fill in.
export const MIN_GROUP_SIZE = 2
export const MAX_GROUP_SIZE = 999
export const GROUP_SIZE_ERROR = `Group size must be a whole number between ${MIN_GROUP_SIZE} and ${MAX_GROUP_SIZE}.`

export const EMPTY_GROUP = {
  group_name: '',
  group_size: '5',
  description: '',
}

export function validateGroup(form) {
  const errors = {}

  const groupName = form.group_name.trim()
  const description = form.description.trim()
  const groupSize = Number(form.group_size)

  if (!groupName) {
    errors.group_name = 'Group name is required.'
  } else if (groupName.length > 100) {
    errors.group_name = 'Group name must be 100 characters or fewer.'
  }

  if (!/^\d+$/.test(form.group_size.trim()) || groupSize < MIN_GROUP_SIZE || groupSize > MAX_GROUP_SIZE) {
    errors.group_size = GROUP_SIZE_ERROR
  }

  if (description.length > 150) {
    errors.description = 'Description must be 150 characters or fewer.'
  }

  return errors
}

async function readGroupResponse(response, fallback) {
  let data
  try {
    data = await response.json()
  } catch {
    throw Object.assign(new Error(fallback), { status: response.status })
  }
  if (!response.ok || !data || typeof data !== 'object' || Array.isArray(data) || Object.hasOwn(data, 'error')) {
    throw Object.assign(new Error(
      typeof data?.error === 'string' && data.error.trim() ? data.error : fallback
    ), { status: response.status })
  }
  return data
}

export async function createStudyGroup(form, { signal, baseUrl = import.meta.env.BASE_URL } = {}) {
  const validationErrors = validateGroup(form)

  if (Object.keys(validationErrors).length > 0) {
    const error = new Error(Object.values(validationErrors)[0])
    error.validationErrors = validationErrors
    throw error
  }

  const body = JSON.stringify({
    name: form.group_name.trim(),
    max_members: Number(form.group_size),
    description: form.description.trim(),
  })

  let response

  try {
    const apiBase = baseUrl.replace(/\/$/, '')
    response = await fetch(`${apiBase}/api/post_study_group.php`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal,
    })
  } catch (error) {
    if (signal?.aborted || error?.name === 'AbortError') throw error
    throw new Error('Could not connect to the study group service.')
  }

  if (response.status === 401) {
    const error = new Error('Please log in before creating a study group.')
    error.status = response.status
    throw error
  }

  const data = await readGroupResponse(response, 'Study group creation failed. Please try again.')

  const groupId = Number(data?.group_id)
  if (!/^[0-9]+$/.test(String(data?.group_id)) || !Number.isSafeInteger(groupId) || groupId <= 0) {
    throw new Error('The server did not confirm study group creation.')
  }

  return {
    group_id: groupId,
    group_name: form.group_name.trim(),
    group_size: Number(form.group_size),
    description: form.description.trim(),
  }
}
