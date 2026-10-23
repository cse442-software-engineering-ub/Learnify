import Navbar from './navbar/Navbar'
import Sidebar, { SidebarLayout } from './sidebar/Sidebar'
import './PageLayout.css'

// Pages can override navigation; Navbar otherwise reads the shared authentication state.
function PageLayout({
  children,
  isAuthenticated,
  onLogout,
  navbarProps = {},
  sidebarProps = {},
  className = '',
  mainClassName = '',
}) {
  return (
    <div className={`flex min-h-svh w-full flex-col bg-white text-body text-[#111] [--header-height:60px] [--bottom-nav-height:64px] [--sidebar-width:144px] min-[701px]:[--header-height:78px] ${className}`}>
      <Navbar {...navbarProps} isAuthenticated={isAuthenticated} onLogout={onLogout} />
      <SidebarLayout className="flex-1">
        <Sidebar {...sidebarProps} />
        <main className={`mx-auto w-full min-w-0 max-w-[1100px] px-page-gutter py-page-block ${mainClassName}`}>
          {children}
        </main>
      </SidebarLayout>
    </div>
  )
}

export default PageLayout
