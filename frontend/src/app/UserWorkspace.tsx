import WorkspaceLayout from '../components/layout/WorkspaceLayout'
import type { ThemeMode } from '../components/ui/ThemeToggle'
import MyTicketsPage from '../features/bookings/MyTicketsPage'
import DiscoverPage from '../features/events/DiscoverPage'
import { useEventFilters } from '../features/events/useEventFilters'
import UserProfilePage from '../features/profile/UserProfilePage'
import {
  followAppLink,
  navigate,
  routePath,
  USER_TICKETS,
  useLocation,
  userSection,
} from './navigation'

interface UserWorkspaceProps {
  theme: ThemeMode
  onToggleTheme: () => void
  onLogout: () => void
}

export default function UserWorkspace(props: UserWorkspaceProps) {
  const location = useLocation()
  const section = userSection(routePath(location))
  const search = useEventFilters()

  return (
    <WorkspaceLayout {...props} role="user">
      {section === 'tickets' ? (
        <MyTicketsPage />
      ) : section === 'profile' ? (
        <UserProfilePage onBackToEvents={followAppLink} onLogout={props.onLogout} />
      ) : (
        <DiscoverPage onOpenTickets={() => navigate(USER_TICKETS)} search={search} />
      )}
    </WorkspaceLayout>
  )
}
