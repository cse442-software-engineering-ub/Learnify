import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../../components/layout/navbar/Navbar'

export const recoveryInputClassName = 'block h-[44px] w-full rounded-[2px] border border-[#c9c9c9] bg-white px-[12px] py-0 text-[16px] text-inherit [font-family:inherit] outline-none placeholder:text-[#737373] focus:border-[#6266f1] focus:ring-2 focus:ring-[#6266f1]/20 aria-invalid:border-[#b42318] aria-invalid:focus:border-[#b42318] aria-invalid:focus:ring-[#b42318]/20 disabled:cursor-wait disabled:opacity-65'
export const recoveryButtonClassName = 'min-h-[44px] w-full cursor-pointer rounded-[2px] border-0 bg-[#6266f1] px-[12px] py-[10px] text-[16px] leading-[1.4] font-bold text-white [font-family:inherit] hover:bg-[#565be7] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6266f1] disabled:cursor-wait disabled:opacity-65'
export const recoveryErrorClassName = 'm-0 mt-[8px] text-[13px] leading-[1.4] text-[#b42318]'
export const recoveryLinkClassName = 'text-[#4f57ff] underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6266f1]'

export default function PasswordRecoveryLayout({ title, description, children }) {
  const headingRef = useRef(null)

  useEffect(() => {
    const previousTitle = document.title
    document.title = `${title} | Learnify`
    headingRef.current?.focus({ preventScroll: true })
    return () => { document.title = previousTitle }
  }, [title])

  return (
    <div className="m-0 flex min-h-svh w-full flex-col bg-white font-[Arial,Helvetica,sans-serif] text-[#111] [color-scheme:light]">
      <Navbar />
      <main className="mx-auto grid w-full max-w-[460px] flex-1 grid-cols-1 items-center justify-center gap-[40px] px-[20px] py-[28px] min-[901px]:max-w-[940px] min-[901px]:grid-cols-[minmax(0,430px)_380px] min-[901px]:py-[48px]">
        <aside aria-label="About Learnify" className="hidden w-full min-w-0 text-left min-[901px]:block">
          <p className="m-0 mb-[8px] text-[15px] font-bold text-[#6246c5]">JOIN LEARNIFY</p>
          <h2 className="m-0 mb-[14px] text-[36px] leading-[1.1] font-bold tracking-[-0.5px] text-inherit [font-family:inherit]">Start learning<br />smarter today</h2>
          <p className="m-0 mb-[24px] text-[16px] leading-[1.4] text-[#333]">Create an account to save your notes,<br />create quizzes and stay organized.</p>
          <ul className="m-0 flex list-none flex-col gap-[18px] p-0">
            {[
              ['Folder.svg', 'Take notes', 'Keep all your notes in one place.'],
              ['Quizzes.svg', 'Create quizzes', 'Turn your notes into practice questions.'],
              ['Calendar.svg', 'Stay organized', 'Manage your classes and schedule.'],
            ].map(([icon, label, text]) => (
              <li key={label} className="grid grid-cols-[42px_minmax(0,1fr)] items-center gap-x-[14px]">
                <span className="flex size-[42px] items-center justify-center rounded-[10px] bg-[#e7e1ff]" aria-hidden="true"><img src={`${import.meta.env.BASE_URL}assets/${icon}`} alt="" className="size-[24px]" /></span>
                <div><h3 className="m-0 mb-[2px] text-[18px] leading-[1.15] font-bold">{label}</h3><p className="m-0 text-[13px] leading-[1.4] text-[#444]">{text}</p></div>
              </li>
            ))}
          </ul>
        </aside>
        <section className="w-full max-w-[380px] min-w-0 justify-self-center rounded-[10px] border border-[#dedede] bg-white p-[20px] text-left shadow-[0_3px_10px_rgba(0,0,0,0.12)] min-[601px]:p-[24px]" aria-labelledby="recovery-heading">
          <h1 id="recovery-heading" ref={headingRef} tabIndex={-1} className="m-0 mb-[6px] text-[26px] leading-[1.15] font-bold tracking-[-0.5px] text-inherit outline-none [font-family:inherit] min-[601px]:text-[30px]">{title}</h1>
          <p className="m-0 mb-[24px] text-[14px] leading-[1.4] text-[#444]">{description}</p>
          {children}
          <p className="m-0 mt-[18px] text-center text-[13px] leading-[1.4] text-[#333]">Remember your password? <Link to="/login" className={recoveryLinkClassName}>Log in</Link></p>
        </section>
      </main>
    </div>
  )
}
