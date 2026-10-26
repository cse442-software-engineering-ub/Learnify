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
    <div className={`flex min-h-svh w-full min-w-0 flex-col bg-white text-body text-[#111] [--header-height:3.75rem] [--bottom-nav-height:9rem] [--sidebar-width:9rem] min-[701px]:[--header-height:4.875rem] ${className}`}>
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
