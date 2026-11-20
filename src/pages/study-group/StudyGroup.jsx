import UserText from '../../components/UserText'
import { useEffect, useState } from 'react'
import { useAuth } from '../../AuthContext'
import DeleteStudyGroupPostButton from '../study-group-posts/DeleteStudyGroupPostButton'
import { Link, useLocation, useParams } from 'react-router-dom'
import PageLayout from '../../components/layout/PageLayout'
import StudyGroupInvite from './StudyGroupInvite'
import StudyGroupEditSize from './StudyGroupEditSize'
import { isGroupAdmin } from './study-group-invite-api'
import { formatMaxMembers } from '../../study-groups'
import { formatDiscussionDate } from '../discussion/board/discussion-list-api'
import {
  loadStudyGroupInfo,
  loadStudyGroupMembers,
  loadStudyGroupPosts,
} from './study-group-api'

const baseUrl = import.meta.env.BASE_URL
const backLinkClass = 'mb-section inline-flex min-h-[40px] max-w-full items-center justify-center gap-2 rounded-md border border-[#ddd8fa] bg-white px-control-x py-control-y text-center text-label text-[#6246c5] no-underline hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]'
const errorClass = 'rounded-md bg-red-50 p-content text-secondary text-red-800 wrap-anywhere'

function StudyGroupDetails({ groupId }) {
  const { user, expireSession } = useAuth()
  const location = useLocation()

  function handlePostDeleted(postId) {
    setState((current) => ({
      ...current,
      posts: {
        ...current.posts,
        data: current.posts.data.filter((post) => post.post_id !== postId),
      },
    }))
  }
  const [updateMessage, setUpdateMessage] = useState('')

  function handleSizeUpdated(maxMembers, message) {
    setState((current) => ({
      ...current,
      info: { ...current.info, data: { ...current.info.data, max_members: maxMembers } },
    }))
    setUpdateMessage(message)
  }

  const [state, setState] = useState({
    info: { data: null, loading: true, error: null },
    members: { data: [], loading: true, error: null },
    posts: { data: [], loading: true, error: null },
  })

  useEffect(() => {
    const controller = new AbortController()

    async function loadSection(section, loader) {
      try {
        const data = await loader({ groupId, baseUrl, signal: controller.signal })
        if (!controller.signal.aborted) {
          setState((current) => ({ ...current, [section]: { data, loading: false, error: null } }))
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          if (error.status === 401) {
            expireSession?.()
            return
          }
          setState((current) => ({ ...current, [section]: { ...current[section], loading: false, error: error.message } }))
        }
      }
    }

    void loadSection('info', loadStudyGroupInfo)
    void loadSection('members', loadStudyGroupMembers)
    void loadSection('posts', loadStudyGroupPosts)
    return () => controller.abort()
  }, [groupId, expireSession])

  const group = state.info.data
  const admin = isGroupAdmin(state.members.data, user?.user_id)
  const successMessage = updateMessage || location.state?.studyGroupMessage

  return (
    <PageLayout className="study-group-page">
      <Link to="/study-group-list" className={backLinkClass}>
        <span aria-hidden="true">←</span>
        Back to Study Groups
      </Link>

      {successMessage && (
        <p role="status" className="mb-section rounded-md border border-[#ddd8fa] bg-[#faf9ff] p-content text-secondary text-[#5037ad]">{successMessage}</p>
      )}

      {state.info.loading ? (
        <p role="status" className="text-secondary text-[#666]">Loading study group…</p>
      ) : state.info.error ? (
        <p role="alert" className={errorClass}>{state.info.error}</p>
      ) : group && (
        <>
          <header className="mb-section flex min-w-0 flex-wrap items-start justify-between gap-field">
            <div className="min-w-0 flex-[1_1_260px]">
              <h1 className="m-0 text-page leading-snug font-bold tracking-normal text-[#111] wrap-anywhere"><UserText>{group.name}</UserText></h1>
              <p className="mt-content text-secondary text-[#666]">Maximum members: {group.max_members == null ? 'Not specified' : formatMaxMembers(group.max_members)}</p>
              {group.description.trim() && (
                <p className="mt-content text-body leading-relaxed text-[#666] wrap-anywhere"><UserText>{group.description}</UserText></p>
              )}
            </div>
            <div className="flex max-w-full flex-wrap items-center gap-content">
              {admin && <StudyGroupInvite groupId={groupId} groupName={group.name} />}
              {admin && (
                <StudyGroupEditSize groupId={groupId} maxMembers={group.max_members}
                  memberCount={state.members.data.length} onUpdated={handleSizeUpdated} />
              )}
              {!state.members.loading && !state.members.error && (
                <p className="max-w-full rounded-md border border-[#ddd8fa] bg-[#faf9ff] px-control-x py-control-y text-secondary font-semibold text-[#6246c5]">
                  {state.members.data.length}{group.max_members !== null ? `/${formatMaxMembers(group.max_members)}` : ''} {group.max_members === null && state.members.data.length === 1 ? 'member' : 'members'}
                </p>
              )}
            </div>
          </header>

          <section aria-labelledby="study-group-members" className="mb-section min-w-0">
            <h2 id="study-group-members" className="mb-field text-section font-semibold text-[#111]">Members</h2>
            {state.members.loading ? (
              <p role="status" className="text-secondary text-[#666]">Loading members…</p>
            ) : state.members.error ? (
              <p role="alert" className={errorClass}>{state.members.error}</p>
            ) : state.members.data.length === 0 ? (
              <p className="text-secondary text-[#666]">No members yet.</p>
            ) : (
              <ul className="m-0 flex list-none flex-wrap gap-content p-0">
                {state.members.data.map((member) => (
                  <li key={member.user_id} className="min-w-0 max-w-full rounded-md border border-[#ddd8fa] bg-[#faf9ff] px-control-x py-control-y text-secondary text-[#5037ad] wrap-anywhere">
                    <UserText>{member.name}</UserText>
                    {member.is_admin && (
                      <span className="ml-2 inline-block rounded bg-[#6246c5] px-2 py-0.5 text-secondary font-semibold text-white">Admin</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="study-group-posts" className="min-w-0">
            <div className="mb-field flex flex-wrap items-start justify-between gap-content">
              <div className="flex min-w-0 flex-col gap-1">
                <h2 id="study-group-posts" className="m-0 text-section font-semibold text-[#111]">Posts</h2>
                {!state.posts.loading && !state.posts.error && (
                  <p className="m-0 text-secondary font-semibold">{state.posts.data.length} {state.posts.data.length === 1 ? 'post' : 'posts'}</p>
                )}
              </div>
              <div className="ml-auto flex max-w-full flex-col items-end gap-1">
                <Link
                  to={`/study-groups/${groupId}/create-post`}
                  className="inline-flex min-h-[40px] max-w-full items-center justify-center rounded-md border border-[#6246c5] bg-[#6246c5] px-control-x py-control-y text-center text-label font-semibold text-white no-underline hover:bg-[#5037ad]"
                >
                  Create Post
                </Link>

              </div>
            </div>
            {state.posts.loading ? (
              <p role="status" className="text-secondary text-[#666]">Loading posts…</p>
            ) : state.posts.error ? (
              <p role="alert" className={errorClass}>{state.posts.error}</p>
            ) : state.posts.data.length === 0 ? (
              <p className="rounded-lg border border-[#ddd] bg-[#faf9ff] px-card py-section text-center text-secondary leading-relaxed text-[#666]">No posts yet.</p>
            ) : (
              <div className="grid gap-field">
                {state.posts.data.map((post) => (
                  <article key={post.post_id} className="relative min-w-0 rounded-lg border border-[#ddd] bg-white p-card transition-colors hover:border-[#c4b5fd] hover:bg-[#faf9ff] focus-within:border-[#6246c5]">
                    <div className="flex min-w-0 items-start justify-between gap-content">
                      <h3 className="m-0 min-w-0 flex-1 text-body leading-relaxed font-semibold tracking-normal text-[#6246c5] wrap-anywhere">
                        <Link to={`/study_group_posts/${groupId}/${post.post_id}`} className="text-inherit no-underline after:absolute after:inset-0 after:rounded-lg focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]">
                          <UserText>{post.title}</UserText>
                        </Link>
                      </h3>
                      {(Number(user?.user_id) === Number(post.user_id) ||
                        user?.role?.toLowerCase() === 'admin') && (
                        <div className="relative z-10 shrink-0">
                          <DeleteStudyGroupPostButton
                            postId={post.post_id}
                            onDeleted={handlePostDeleted}
                          />
                        </div>
                      )}
                      {Number(user?.user_id) === Number(post.user_id) && (
                        <details name="study-group-post-options" className="relative z-10 shrink-0">
                          <summary
                            aria-label={`Options for ${post.title}`}
                            title="Post options"
                            className="flex size-[40px] cursor-pointer list-none items-center justify-center rounded-md border border-[#ddd8fa] bg-white text-[#6246c5] hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5] [&::-webkit-details-marker]:hidden"
                          >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                              <circle cx="5" cy="12" r="2" />
                              <circle cx="12" cy="12" r="2" />
                              <circle cx="19" cy="12" r="2" />
                            </svg>
                          </summary>
                          <div className="absolute top-full right-0 mt-1 w-40 max-w-[calc(100vw-64px)] rounded-lg border border-[#ddd8fa] bg-white p-1 shadow-lg">
                            <Link
                              to={`/study_group_posts/${groupId}/${post.post_id}/edit`}
                              className="block min-h-[40px] w-full rounded-md px-control-x py-control-y text-left text-label text-[#111] no-underline hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]"
                            >
                              Edit
                            </Link>
                          </div>
                        </details>
                      )}
                    </div>
                    <p className="mt-content line-clamp-3 text-secondary leading-relaxed text-[#666] wrap-anywhere"><UserText>{post.body}</UserText></p>
                    <p className="mt-content text-secondary leading-relaxed text-[#666] wrap-anywhere">
                      By <UserText>{post.authorName}</UserText> | Date posted: {formatDiscussionDate(post.created_at)} | Replies: {post.no_replies}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </PageLayout>
  )
}

export default function StudyGroup() {
  const { groupId } = useParams()
  // Remount on navigation so no content from the previous group can remain visible.
  return <StudyGroupDetails key={groupId} groupId={groupId} />
}
