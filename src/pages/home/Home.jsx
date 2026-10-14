import Upcoming from './upcoming/Upcoming'
import PageLayout from '../../components/layout/PageLayout'
import QuickActions from './quick-actions/QuickActions'
import RecentNotes from './recent-notes/RecentNotes'
import DiscussionPages from '../discussion/overview/DiscussionPages'
import { getWelcomeText } from './welcome-text'
import { useAuth } from '../../AuthContext'

function Home({ isAuthenticated, onLogout, quickActionProps = {}, recentNotesProps = {}, discussionPagesProps = {}, upcomingProps = {} }) {
  const auth = useAuth()
  const welcomeText = getWelcomeText({ user_info: auth?.user })

  return (
    <PageLayout isAuthenticated={isAuthenticated} onLogout={onLogout} className="home-page">
      <section>
        <p className="m-0 mb-[7px] text-[8px] font-bold text-[#6246c5] min-[701px]:text-[10px]">YOUR STUDY SPACE</p>

        <h1 className="m-0 mb-[5px] max-w-[220px] text-[24px] leading-[1.15] font-bold text-inherit min-[701px]:max-w-none min-[701px]:text-[26px]">{welcomeText}</h1>

        <p className="m-0 hidden text-[11px] text-[#777] min-[701px]:block">
          Pick up where you left off and make room for what's next.
        </p>
      </section>

      <QuickActions {...quickActionProps} />

      <div className="mt-[18px] min-[701px]:mt-[20px] min-[701px]:grid min-[701px]:grid-cols-[1fr_230px] min-[701px]:gap-[18px]">
        <RecentNotes {...recentNotesProps} />

        <aside className="mt-[15px] flex flex-col gap-[16px] min-[701px]:mt-0">
          <Upcoming {...upcomingProps} />

          <DiscussionPages {...discussionPagesProps} />
        </aside>
      </div>
    </PageLayout>
  )
}

export default Home
