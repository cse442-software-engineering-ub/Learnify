import { useState } from 'react'
import DeleteStudyGroupPostDialog from './DeleteStudyGroupPostDialog'
import { deleteStudyGroupPost } from './delete-study-group-post-api'

export default function DeleteStudyGroupPostButton({
  postId,
  onDeleted,
}) {
  const [showDialog, setShowDialog] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  async function handleDelete() {
    if (deleting) return

    setDeleting(true)
    setError('')

    try {
      await deleteStudyGroupPost(postId)
      setShowDialog(false)
      onDeleted?.(postId)
    } catch (err) {
      setError(err instanceof TypeError || err?.name === 'NetworkError' ? 'Failed to delete post' : (err.message || 'Failed to delete post'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError('')
          setShowDialog(true)
        }}
        className="min-h-[40px] rounded-md border border-red-600 bg-transparent px-control-x py-control-y text-label font-semibold text-red-700 hover:bg-red-50"
      >
        Delete
      </button>

      <DeleteStudyGroupPostDialog
        open={showDialog}
        loading={deleting}
        error={error}
        onCancel={() => {
          if (!deleting) setShowDialog(false)
        }}
        onDelete={handleDelete}
      />
    </>
  )
}
