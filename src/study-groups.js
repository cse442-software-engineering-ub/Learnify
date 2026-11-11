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

  if (!Number.isInteger(groupSize) || groupSize < 2 || groupSize > 100) {
    errors.group_size = 'Group size must be a whole number between 2 and 100.'
  }

  if (description.length > 150) {
    errors.description = 'Description must be 150 characters or fewer.'
  }

  return errors
}

export async function createStudyGroup(form) {
  const validationErrors = validateGroup(form)

  if (Object.keys(validationErrors).length > 0) {
    const error = new Error(Object.values(validationErrors)[0])
    error.validationErrors = validationErrors
    throw error
  }

  const params = new URLSearchParams({
    name: form.group_name.trim(),
    max_members: String(Number(form.group_size)),
    description: form.description.trim(),
  })

  let response

  try {
    const apiBase = import.meta.env.BASE_URL.replace(/\/$/, '')
    response = await fetch(`${apiBase}/api/post_study_group.php?${params.toString()}`, {
      method: 'POST',
      credentials: 'include',
    })
  } catch {
    throw new Error('Could not connect to the study group service.')
  }

  if (response.status === 401) {
    const error = new Error('Please log in before creating a study group.')
    error.status = response.status
    throw error
  }

  let data

  try {
    data = await response.json()
  } catch {
    throw new Error('The study group service returned an invalid response.')
  }

  if (!response.ok || data?.error) {
    throw new Error(data?.error || 'Study group creation failed.')
  }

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
