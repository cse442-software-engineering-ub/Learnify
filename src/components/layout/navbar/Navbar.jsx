import learnifyLogo from '../../../assets/Learnify_Logo.png'

// The page supplies verified authentication state and its logout handler.
// Destination props let other pages use their existing routes.
function Navbar({
  isAuthenticated = false,
  onLogout,
  homeHref = '/',
  loginHref = '/login',
  signupHref = '/signup',
  settingsHref = '/settings',
}) {
  const linkClassName = 'rounded-sm text-inherit no-underline hover:text-[#c4b5fd] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c4b5fd]'

  return (
    <header className="flex min-h-[var(--header-height,60px)] w-full flex-wrap items-center justify-between gap-3 bg-black px-[14px] py-2 font-[Arial,Helvetica,sans-serif] min-[701px]:min-h-[var(--header-height,78px)] min-[701px]:px-[34px]">
      <a href={homeHref} aria-label="Learnify home" className={linkClassName}>
        <img
          src={learnifyLogo}
          alt="Learnify"
          className="block h-auto w-[112px] min-[701px]:w-[140px]"
        />
      </a>

      <nav aria-label="Account navigation" className="flex items-center gap-2 text-[11px] font-semibold leading-normal text-white min-[701px]:gap-3 min-[701px]:text-[12px]">
        {isAuthenticated ? (
          <>
            <a href={settingsHref} className={linkClassName}>Account Settings</a>
            <span aria-hidden="true">/</span>
            <button type="button" onClick={onLogout} className={`${linkClassName} cursor-pointer border-0 bg-transparent p-0 [font:inherit]`}>Logout</button>
          </>
        ) : (
          <>
            <a href={loginHref} className={linkClassName}>Login</a>
            <span aria-hidden="true">/</span>
            <a href={signupHref} className={linkClassName}>Create Account</a>
          </>
        )}
      </nav>
    </header>
  )
}

export default Navbar
