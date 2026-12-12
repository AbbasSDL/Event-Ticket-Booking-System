import ThemeToggle, { type ThemeMode } from '../../components/ui/ThemeToggle'
import Button from '../../components/ui/Button'
import ProfileForm from './ProfileForm'

interface AdminProfileSetupProps {
  theme: ThemeMode
  onToggleTheme: () => void
  onCompleted: () => void
  onLogout: () => void
}

export default function AdminProfileSetup({
  theme,
  onToggleTheme,
  onCompleted,
  onLogout,
}: AdminProfileSetupProps) {
  return (
    <main className="relative flex min-h-screen items-center bg-canvas px-5 py-10 pt-20 text-ink sm:pt-16">
      <div className="absolute right-5 top-5 flex items-center gap-3">
        <ThemeToggle onToggle={onToggleTheme} theme={theme} />
        <Button className="glass-pill px-4 py-2 text-sm" onClick={onLogout}>
          Sign out
        </Button>
      </div>
      <section
        aria-labelledby="admin-profile-heading"
        className="glass-card mx-auto w-full max-w-xl rounded-[2rem] p-7 sm:p-10"
      >
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-tier-vip">
          Organizer profile
        </p>
        <h1 className="text-3xl font-semibold tracking-tight" id="admin-profile-heading">
          Complete your profile
        </h1>
        <p className="mt-3 text-sm leading-6 text-ink-muted">
          Add your name to continue. Phone, gender, and address are optional.
        </p>
        <ProfileForm onSaved={onCompleted} />
      </section>
    </main>
  )
}
