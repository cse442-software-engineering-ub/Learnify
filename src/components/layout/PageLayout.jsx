import Navbar from '../navbar/Navbar'
import Sidebar, { SidebarLayout } from '../sidebar/Sidebar'
import './PageLayout.css'

// Add each page's content as children. Navigation and authentication stay with the caller.
function PageLayout({
  children,
  isAuthenticated = false,
  onLogout,
  navbarProps = {},
  sidebarProps = {},
  className = '',
  mainClassName = '',
}) {
  return (
    <div className={`flex min-h-svh w-full flex-col bg-white text-[#111] [--header-height:60px] min-[701px]:[--header-height:78px] ${className}`}>
      <Navbar {...navbarProps} isAuthenticated={isAuthenticated} onLogout={onLogout} />
      <SidebarLayout className="flex-1">
        <Sidebar {...sidebarProps} />
        <main className={`mx-auto w-full min-w-0 px-[14px] pt-5 pb-8 min-[701px]:max-w-[980px] min-[701px]:px-7 min-[701px]:pt-[30px] min-[701px]:pb-[50px] ${mainClassName}`}>
          {children}
        </main>
      </SidebarLayout>
    </div>
  )
}

export default PageLayout
