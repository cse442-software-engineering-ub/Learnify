import { createPortal } from 'react-dom'

function DeleteStudyGroupPostDialog({
  open,
  loading,
  error,
  onCancel,
  onDelete,
}) {
  if (!open) return null

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-study-group-post-title"
        className="w-full max-w-md rounded-lg bg-white p-6 text-[#111] shadow-lg"
      >
        <h2
          id="delete-study-group-post-title"
          className="text-xl font-bold"
        >
          Are you sure you'd like to delete this post?
        </h2>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-md border border-[#6246c5] bg-transparent px-4 py-2 font-semibold text-[#6246c5] disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onDelete}
            disabled={loading}
            className="rounded-md bg-red-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
          >
            {loading ? 'Deleting...' : 'Delete'}
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-4 text-sm text-red-700">
            Error: {error}
          </p>
        )}
      </section>
    </div>,
    document.body,
  )
}

export default DeleteStudyGroupPostDialog
