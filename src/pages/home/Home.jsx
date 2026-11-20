import Upcoming from './upcoming/Upcoming'
import PageLayout from '../../components/layout/PageLayout'
import QuickActions from './quick-actions/QuickActions'
import RecentNotes from './recent-notes/RecentNotes'
import DiscussionPages from '../discussion/overview/DiscussionPages'
import { getWelcomeText } from './welcome-text'
import { useAuth } from '../../AuthContext'
import UserText from '../../components/UserText'

function Home({ isAuthenticated, onLogout, quickActionProps = {}, recentNotesProps = {}, discussionPagesProps = {}, upcomingProps = {} }) {
  const auth = useAuth()
  const welcomeText = getWelcomeText({ user_info: auth?.user })

  return (
    <PageLayout isAuthenticated={isAuthenticated} onLogout={onLogout} className="home-page">
      <section aria-labelledby="home-welcome-heading">
        <p className="m-0 mb-1 text-secondary leading-[1.3] font-bold text-[#6246c5]">YOUR STUDY SPACE</p>

        <h1 id="home-welcome-heading" className="m-0 mb-1 text-welcome leading-[1.2] font-bold text-inherit wrap-anywhere"><UserText>{welcomeText}</UserText></h1>

        <p className="m-0 hidden text-body leading-[1.35] text-[#777] min-[701px]:block">
          Pick up where you left off and make room for what's next.
        </p>
      </section>

      <QuickActions {...quickActionProps} />

      <div className="mt-4 min-[701px]:mt-section min-[1100px]:grid min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(240px,0.45fr)] min-[1100px]:gap-section">
        <RecentNotes {...recentNotesProps} />

        <aside className="mt-4 flex min-w-0 flex-col gap-4 min-[701px]:mt-section min-[701px]:gap-section min-[1100px]:mt-0">
          <Upcoming {...upcomingProps} />

          <DiscussionPages {...discussionPagesProps} />
        </aside>
      </div>
    </PageLayout>
  )
}

export default Home
