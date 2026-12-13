import { lazy, Suspense, useLayoutEffect } from 'react'
import WorkspaceLayout from '../components/layout/WorkspaceLayout'
import StatusPanel from '../components/ui/StatusPanel'
import LoginScreen from '../features/auth/LoginScreen'
import { readSession } from '../services/session'
import {
  ADMIN_HOME,
  ADMIN_PROFILE,
  isUserPage,
  loginPath,
  navigate,
  portalForPath,
  routePath,
  USER_HOME,
  useLocation,
} from './navigation'
import { useApplicationSession } from './useApplicationSession'
import { useTheme } from './useTheme'

const AdminEventsPage = lazy(() => import('../features/admin/AdminEventsPage'))
const AdminProfileSetup = lazy(() => import('../features/profile/AdminProfileSetup'))
const UserWorkspace = lazy(() => import('./UserWorkspace'))

export default function App() {
  const location = useLocation()
  const path = routePath(location)
  const { theme, toggleTheme } = useTheme()
  const { session, message, signIn, signOut, finishAdminProfile } = useApplicationSession()
  const sessionId = session?.id
  const adminDestination = session?.profileComplete ? ADMIN_HOME : ADMIN_PROFILE
  const redirect =
    session?.role === 'admin' && path !== adminDestination
      ? adminDestination
      : session?.role === 'user' && !isUserPage(path)
        ? USER_HOME
        : null

  useLayoutEffect(() => {
    if (redirect && readSession()?.id === sessionId) navigate(redirect, true)
  }, [redirect, sessionId])

  if (!session) {
    return (
      <LoginScreen
        initialMessage={message}
        key={message}
        onAuthenticated={signIn}
        onSelectPortal={(role) => navigate(loginPath(role))}
        onToggleTheme={toggleTheme}
        role={portalForPath(path)}
        theme={theme}
      />
    )
  }

  const workspaceProps = { theme, onToggleTheme: toggleTheme, onLogout: signOut }
  return (
    <Suspense
      fallback={
        <main>
          <StatusPanel message="Loading your workspace…" type="loading" />
        </main>
      }
      key={session.id}
    >
      {session.role === 'user' ? (
        <UserWorkspace {...workspaceProps} />
      ) : session.profileComplete ? (
        <WorkspaceLayout {...workspaceProps} role="admin">
          <AdminEventsPage />
        </WorkspaceLayout>
      ) : (
        <AdminProfileSetup {...workspaceProps} onCompleted={finishAdminProfile} />
      )}
    </Suspense>
  )
}
