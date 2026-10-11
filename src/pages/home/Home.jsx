
import { Link } from 'react-router-dom'
import Upcoming from './upcoming/Upcoming'
import PageLayout from '../components/layout/PageLayout'
import QuickActions from '../components/quick-actions/QuickActions'
import RecentNotes from './home/recent-notes/RecentNotes'
import DiscussionPages from './home/discussion-pages/DiscussionPages'


const sectionHeadingClass = 'm-0 text-[13px] text-inherit min-[701px]:text-[16px]'
const sideSectionClass = 'rounded-[8px] bg-white p-0 min-[701px]:bg-[#f7f5ff] min-[701px]:p-[13px]'

function Home({ isAuthenticated = false, onLogout, quickActionProps = {}, recentNotesProps = {}, discussionPagesProps = {} }) {

  return (
    <PageLayout isAuthenticated={isAuthenticated} onLogout={onLogout} className="home-page">
      <section>
        <p className="m-0 mb-[7px] text-[8px] font-bold text-[#6246c5] min-[701px]:text-[10px]">YOUR STUDY SPACE</p>

        <h1 className="m-0 mb-[5px] max-w-[220px] text-[24px] leading-[1.15] font-bold text-inherit min-[701px]:max-w-none min-[701px]:text-[26px]">Welcome back, User1202</h1>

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
