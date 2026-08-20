import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Avatar from './ui/Avatar';
import Button from './ui/Button';

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-white/4 backdrop-blur-xl">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/dashboard" className="flex items-center gap-2 font-extrabold tracking-tight text-white">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-linear-to-br from-brand-400 to-fuchsia-500 text-sm">
            💸
          </span>
          <span className="hidden sm:inline">Splitwise</span>
        </Link>

        {user && (
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <Avatar name={user.name} size="sm" />
              <span className="text-sm text-white/70">{user.name}</span>
            </div>
            <Button variant="secondary" size="sm" onClick={logout}>
              Logout
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}
