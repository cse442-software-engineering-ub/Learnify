import { Link } from 'react-router-dom'
import PageLayout from '../components/layout/PageLayout'
import QuickActions from '../components/quick-actions/QuickActions'

const sectionHeadingClass = 'm-0 text-[13px] text-inherit min-[701px]:text-[16px]'
const noteCardClass = 'mb-[12px] rounded-[8px] border border-[#ddd] bg-white p-[12px] shadow-[0_2px_5px_rgba(0,0,0,0.04)] min-[701px]:mb-0 min-[701px]:min-h-[125px]'
const noteButtonClass = 'min-h-[23px] rounded-[5px] border border-[#ddd8fa] bg-white px-[9px] text-[8px] text-[#6245c4]'
const sideSectionClass = 'rounded-[8px] bg-white p-0 min-[701px]:bg-[#f7f5ff] min-[701px]:p-[13px]'
const folderButtonClass = 'h-[28px] rounded-[5px] border-0 bg-white px-[4px] text-[7px] text-[#6047c3] min-[701px]:px-0 min-[701px]:text-[8px]'

function Home({ isAuthenticated = false, onLogout, quickActionProps = {} }) {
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
        <section>
          <div className="mb-[10px] flex items-center justify-between">
            <h2 className={sectionHeadingClass}>Recent Notes</h2>
            <Link to="/notes" className="text-[9px] text-[#6047c3] no-underline">View all notes →</Link>
          </div>

          <div className="min-[701px]:grid min-[701px]:grid-cols-2 min-[701px]:gap-[12px]">
            <article className={noteCardClass}>
              <div className="flex items-center gap-[9px]">
                <div className="flex size-[28px] items-center justify-center rounded-[6px] bg-[#eeeaff] text-[#7657db]">▧</div>
                <div>
                  <h3 className="m-0 mb-[2px] text-[11px]">CSE-312 Notes</h3>
                  <span className="text-[8px] text-[#7356d8]">CSE 312</span>
                </div>
              </div>

              <p className="m-0 mt-[11px] mb-[9px] min-h-[24px] text-[9px] leading-[1.35] text-[#666]">Web development concepts and lecture notes.</p>

              <div className="flex items-center gap-[6px]">
                <button className={noteButtonClass}>View note</button>
                <button className={noteButtonClass}>Edit</button>
                <button className="min-h-[23px] rounded-[5px] border-0 bg-white px-[9px] text-[12px] text-[#111]">•••</button>
              </div>
            </article>

            <article className={noteCardClass}>
              <div className="flex items-center gap-[9px]">
                <div className="flex size-[28px] items-center justify-center rounded-[6px] bg-[#eeeaff] text-[#7657db]">▧</div>
                <div>
                  <h3 className="m-0 mb-[2px] text-[11px]">442 — How to Write</h3>
                  <span className="text-[8px] text-[#7356d8]">CSE 442</span>
                </div>
              </div>

              <p className="m-0 mt-[11px] mb-[9px] min-h-[24px] text-[9px] leading-[1.35] text-[#666]">A guide to clear project documentation.</p>

              <div className="flex items-center gap-[6px]">
                <button className={noteButtonClass}>View note</button>
                <button className={noteButtonClass}>Edit</button>
                <button className="min-h-[23px] rounded-[5px] border-0 bg-white px-[9px] text-[12px] text-[#111]">•••</button>
              </div>
            </article>

            <article className={noteCardClass}>
              <div className="flex items-center gap-[9px]">
                <div className="flex size-[28px] items-center justify-center rounded-[6px] bg-[#eeeaff] text-[#7657db]">▧</div>
                <div>
                  <h3 className="m-0 mb-[2px] text-[11px]">Writing a White Paper</h3>
                  <span className="text-[8px] text-[#7356d8]">EAS 360</span>
                </div>
              </div>

              <p className="m-0 mt-[11px] mb-[9px] min-h-[24px] text-[9px] leading-[1.35] text-[#666]">Structure, research, and persuasive writing.</p>

              <div className="flex items-center gap-[6px]">
                <button className={noteButtonClass}>View note</button>
                <button className={noteButtonClass}>Edit</button>
                <button className="min-h-[23px] rounded-[5px] border-0 bg-white px-[9px] text-[12px] text-[#111]">•••</button>
              </div>
            </article>

            <article className={`${noteCardClass} hidden min-[701px]:block`}>
              <div className="flex items-center gap-[9px]">
                <div className="flex size-[28px] items-center justify-center rounded-[6px] bg-[#eeeaff] text-[#7657db]">▧</div>
                <div>
                  <h3 className="m-0 mb-[2px] text-[11px]">STA-301 Practice</h3>
                  <span className="text-[8px] text-[#7356d8]">STA 301</span>
                </div>
              </div>

              <p className="m-0 mt-[11px] mb-[9px] min-h-[24px] text-[9px] leading-[1.35] text-[#666]">Practice problems and statistics review.</p>

              <div className="flex items-center gap-[6px]">
                <button className={noteButtonClass}>View note</button>
                <button className={noteButtonClass}>Edit</button>
                <button className="min-h-[23px] rounded-[5px] border-0 bg-white px-[9px] text-[12px] text-[#111]">•••</button>
              </div>
            </article>

            <article className={`${noteCardClass} hidden min-[701px]:block`}>
              <div className="flex items-center gap-[9px]">
                <div className="flex size-[28px] items-center justify-center rounded-[6px] bg-[#eeeaff] text-[#7657db]">▧</div>
                <div>
                  <h3 className="m-0 mb-[2px] text-[11px]">442 — Meeting Notes</h3>
                  <span className="text-[8px] text-[#7356d8]">CSE 442</span>
                </div>
              </div>

              <p className="m-0 mt-[11px] mb-[9px] min-h-[24px] text-[9px] leading-[1.35] text-[#666]">Team decisions and next steps.</p>

              <div className="flex items-center gap-[6px]">
                <button className={noteButtonClass}>View note</button>
                <button className={noteButtonClass}>Edit</button>
                <button className="min-h-[23px] rounded-[5px] border-0 bg-white px-[9px] text-[12px] text-[#111]">•••</button>
              </div>
            </article>

            <article className={`${noteCardClass} hidden min-[701px]:block`}>
              <div className="flex items-center gap-[9px]">
                <div className="flex size-[28px] items-center justify-center rounded-[6px] bg-[#eeeaff] text-[#7657db]">▧</div>
                <div>
                  <h3 className="m-0 mb-[2px] text-[11px]">EAS-360 Cover Letter</h3>
                  <span className="text-[8px] text-[#7356d8]">EAS 360</span>
                </div>
              </div>

              <p className="m-0 mt-[11px] mb-[9px] min-h-[24px] text-[9px] leading-[1.35] text-[#666]">Drafts and notes for your cover letter.</p>

              <div className="flex items-center gap-[6px]">
                <button className={noteButtonClass}>View note</button>
                <button className={noteButtonClass}>Edit</button>
                <button className="min-h-[23px] rounded-[5px] border-0 bg-white px-[9px] text-[12px] text-[#111]">•••</button>
              </div>
            </article>
          </div>
        </section>

        <aside className="mt-[15px] flex flex-col gap-[16px] min-[701px]:mt-0">
          <section className={sideSectionClass}>
            <h2 className={sectionHeadingClass}>Upcoming</h2>

            <div className="mt-[10px] grid grid-cols-[42px_1fr] items-center gap-[9px] min-[701px]:mt-[12px]">
              <div className="flex h-[46px] w-[42px] flex-col items-center justify-center rounded-[5px] bg-[#eeeaff]">
                <span className="text-[8px] font-bold text-[#6b4cd0]">SEP</span>
                <strong className="text-[15px] text-[#6b4cd0]">21</strong>
              </div>

              <div>
                <h3 className="m-0 mb-[3px] text-[10px]">442 Sprint 1 End</h3>
                <p className="m-0 text-[8px] text-[#666]">CSE 442 · All day</p>
              </div>
            </div>

            <div className="mt-[10px] grid grid-cols-[42px_1fr] items-center gap-[9px] min-[701px]:mt-[12px]">
              <div className="flex h-[46px] w-[42px] flex-col items-center justify-center rounded-[5px] bg-[#eeeaff]">
                <span className="text-[8px] font-bold text-[#6b4cd0]">SEP</span>
                <strong className="text-[15px] text-[#6b4cd0]">28</strong>
              </div>

              <div>
                <h3 className="m-0 mb-[3px] text-[10px]">CSE-312 A01</h3>
                <p className="m-0 text-[8px] text-[#666]">CSE 312 · All day</p>
              </div>
            </div>

            <div className="mt-[10px] grid grid-cols-[42px_1fr] items-center gap-[9px] min-[701px]:mt-[12px]">
              <div className="flex h-[46px] w-[42px] flex-col items-center justify-center rounded-[5px] bg-[#eeeaff]">
                <span className="text-[8px] font-bold text-[#6b4cd0]">NOV</span>
                <strong className="text-[15px] text-[#6b4cd0]">10</strong>
              </div>

              <div>
                <h3 className="m-0 mb-[3px] text-[10px]">STA-301 Exam</h3>
                <p className="m-0 text-[8px] text-[#666]">STA 301 · 2pm–4pm</p>
              </div>
            </div>

            <button className="mt-[12px] h-[27px] w-full rounded-[5px] border border-[#ddd8fa] bg-white text-[8px] text-[#6245c4]">
              View schedule →
            </button>
          </section>

          <section className={sideSectionClass}>
            <h2 className={sectionHeadingClass}>Pinned Folders</h2>

            <p className="m-0 mt-[4px] mb-[12px] text-[8px] text-[#777]">Your courses, close at hand.</p>

            <div className="grid grid-cols-4 gap-[5px] min-[701px]:grid-cols-2 min-[701px]:gap-[8px]">
              <button className={folderButtonClass}>/ CSE-312</button>
              <button className={folderButtonClass}>/ CSE-442</button>
              <button className={folderButtonClass}>/ EAS-360</button>
              <button className={folderButtonClass}>/ STA-301</button>
            </div>
          </section>
        </aside>
      </div>
    </PageLayout>
  )
}

export default Home
