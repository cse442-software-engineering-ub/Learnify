import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../AuthContext";
import PageLayout from "../../components/layout/PageLayout";
import StudyGroupReplies from "./StudyGroupReplies";
import UserText from "../../components/UserText";
import StudyGroupCommentBox from "./StudyGroupCommentBox";
import DeleteStudyGroupPostDialog from "./DeleteStudyGroupPostDialog";
import { deleteStudyGroupPost } from "./delete-study-group-post-api";
import { backButtonClass } from '../../components/navigation/backButtonStyle'
import {
  getStudyGroupPost,
  getStudyGroupPostAuthor,
} from "./study-group-post-api";

function formatDate(value) {
  const date = new Date(value.replace(" ", "T"));

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function StudyGroupPost() {
  const { groupId, postId } = useParams();
  const navigate = useNavigate();
  const { user, expireSession } = useAuth() ?? {};

  const [post, setPost] = useState(null);
  const [authorName, setAuthorName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [repliesVersion, setRepliesVersion] = useState(0);

  const retry = useCallback(() => {
    setRetryCount((count) => count + 1);
  }, []);
  function openDeleteDialog() {
    setDeleteError("");
    setShowDeleteDialog(true);
  }

  function cancelDelete() {
    if (deleting) return;

    setShowDeleteDialog(false);
    setDeleteError("");
  }
  async function handleDelete() {
    if (deleting || !post || (Number(user?.user_id) !== Number(post.userId) && user?.role?.toLowerCase() !== 'admin')) return;

    setDeleting(true);
    setDeleteError("");

    try {
      await deleteStudyGroupPost(post.postId);

      setShowDeleteDialog(false);
      navigate(`/study-groups/${groupId}`, { replace: true });
    } catch (error) {
      if (error.status === 401) {
        expireSession?.();
        return;
      }

      setDeleteError("Failed to delete post");
    } finally {
      setDeleting(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadPost() {
      setLoading(true);
      setError("");
      setPost(null);
      setAuthorName("");

      try {
        const result = await getStudyGroupPost(postId, controller.signal);

        if (Number(result.groupId) !== Number(groupId)) {
          throw new Error(
            "This post does not belong to the selected study group.",
          );
        }

        if (!active) return;

        setPost(result);

        try {
          const name = await getStudyGroupPostAuthor(
            result.userId,
            controller.signal,
          );

          if (active) setAuthorName(name);
        } catch (authorError) {
          if (authorError.name === "AbortError") return;

          if (authorError.status === 401) {
            expireSession?.();
            return;
          }

          if (active) setAuthorName(`User ${result.userId}`);
        }
      } catch (requestError) {
        if (requestError.name === "AbortError" || !active) return;

        if (requestError.status === 401) {
          expireSession?.();
          return;
        }

        setError(requestError.message || "Post failed to load");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPost();

    return () => {
      active = false;
      controller.abort();
    };
  }, [postId, groupId, retryCount, expireSession]);

  return (
    <PageLayout>
      <section className="mb-section">
        <Link
          to={`/study-groups/${groupId}`}
          className={backButtonClass}
        >
          ← Back to study group
        </Link>
      </section>

      {loading && (
        <p role="status" className="text-body">
          Loading post...
        </p>
      )}

      {!loading && error && (
        <section className="rounded-lg border border-red-200 bg-red-50 p-card">
          <p role="alert" className="font-semibold text-red-700">
            Error: {error}
          </p>

          <button
            type="button"
            onClick={retry}
            className="mt-4 rounded-md bg-[#6246c5] px-4 py-2 font-semibold text-white"
          >
            Try again
          </button>
        </section>
      )}

      {!loading && post && !error && (
        <article className="min-w-0 wrap-anywhere rounded-lg border border-[#ddd] bg-white p-card">
          <h1 className="m-0 text-page font-bold"><UserText>{post.title}</UserText></h1>

          <p className="mt-3 text-secondary text-[#666]">
            Posted by <strong><UserText>{authorName || `User ${post.userId}`}</UserText></strong> on{" "}
            {formatDate(post.createdAt)}
          </p>

          <hr className="my-5 border-[#ddd]" />

          {post.body ? (
            <p className="whitespace-pre-wrap text-body">
              <UserText>{post.body}</UserText>
            </p>
          ) : (
            <p className="italic text-[#777]">
              [This post was published with an empty body]
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
            {post.isEdited && (
              <span className="text-secondary text-[#777]">(Edited)</span>
            )}

            {user?.user_id === post.userId && (
              <Link
                to={`/study_group_posts/${groupId}/${postId}/edit`}
                className="rounded-md bg-[#6246c5] px-4 py-2 font-semibold text-white"
              >
                Edit
              </Link>
            )}

            {(Number(user?.user_id) === Number(post.userId) || user?.role?.toLowerCase() === 'admin') && (
              <button
                type="button"
                onClick={openDeleteDialog}
                className="rounded-md border border-red-600 bg-transparent px-4 py-2 font-semibold text-red-600 hover:bg-red-50"
              >
                Delete
              </button>
            )}
          </div>
        </article>
      )}

      {!loading && post && !error && (
        <>
          <StudyGroupReplies postId={post.postId} refreshKey={repliesVersion} />
          <StudyGroupCommentBox
            postId={post.postId}
            onReplyPosted={() => setRepliesVersion((version) => version + 1)}
          />
        </>
      )}
      <DeleteStudyGroupPostDialog
        open={showDeleteDialog}
        loading={deleting}
        error={deleteError}
        onCancel={cancelDelete}
        onDelete={handleDelete}
      />
    </PageLayout>
  );
}

export default StudyGroupPost;
