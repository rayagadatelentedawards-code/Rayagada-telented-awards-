import { Home, Trophy, Images, Vote, User } from 'lucide-react';

const TABS = [
  { key: 'home', label: 'Home', icon: Home },
  { key: 'seasons', label: 'Awards', icon: Trophy },
  { key: 'gallery', label: 'Gallery', icon: Images },
  { key: 'vote', label: 'Vote', icon: Vote },
  { key: 'voter-login', label: 'Profile', icon: User },
];

export default function AndroidBottomNav({ currentPage, onNavigate, voter, admin }) {
  return (
    <nav className="android-bottom-nav" aria-label="Android Mobile Navigation">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isProfileTab = tab.key === 'voter-login';
        const targetKey = isProfileTab && admin && !voter ? 'admin' : tab.key;
        const active =
          currentPage === tab.key ||
          (isProfileTab && (currentPage === 'voter-login' || currentPage === 'admin')) ||
          (tab.key === 'seasons' && (currentPage === 'register' || currentPage === 'seats'));

        return (
          <button
            key={tab.key}
            type="button"
            className={`android-bnav-btn ${active ? 'active' : ''}`}
            onClick={() => onNavigate(targetKey)}
          >
            <Icon size={19} />
            <span>{isProfileTab && admin && !voter ? 'Admin' : tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
