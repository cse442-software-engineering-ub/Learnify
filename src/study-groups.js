export const COURSES = [
  { code: 'CSE115', name: 'Introduction to Computer Science I' },
  { code: 'CSE116', name: 'Introduction to Computer Science II' },
  { code: 'CSE191', name: 'Discrete Structures' },
  { code: 'CSE220', name: 'Systems Programming' },
  { code: 'CSE250', name: 'Data Structures' },
  { code: 'CSE312', name: 'Web Applications' },
  { code: 'CSE331', name: 'Algorithms and Complexity' },
  { code: 'CSE341', name: 'Computer Organization' },
  { code: 'CSE421', name: 'Introduction to Operating Systems' },
  { code: 'CSE442', name: 'Software Engineering' },
]

export const EMPTY_GROUP = {
  group_name: '',
  course_code: '',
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

  if (!form.course_code) {
    errors.course_code = 'Please select a valid class.'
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

  if (!response.ok) {
    throw new Error(data.error || 'Study group creation failed.')
  }

  if (!data.group_id) {
    throw new Error('The server did not confirm study group creation.')
  }

  return {
    group_id: data.group_id,
    group_name: form.group_name.trim(),
    course_code: form.course_code,
    group_size: Number(form.group_size),
    description: form.description.trim(),
  }
}
