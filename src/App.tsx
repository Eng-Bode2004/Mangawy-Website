import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import type { Role } from '@/api';
import { useSession, homeFor, nextPage, welcomeNext, withNext } from '@/lib/session';
import { ProgressProvider } from '@/lib/progress';
import { PageLoader } from '@/components/ui/Feedback';
import { AppShell } from '@/components/app/AppShell';
import Landing from '@/pages/Landing';
import { ForgotPasswordPage, LoginPage, SignupPage } from '@/pages/Auth';

const Home = lazy(() => import('@/pages/app/Home'));
const Manga = lazy(() => import('@/pages/app/Manga').then((m) => ({ default: m.MangaList })));
const MangaDetail = lazy(() => import('@/pages/app/Manga').then((m) => ({ default: m.MangaDetail })));
const MangaReader = lazy(() => import('@/pages/app/MangaReader').then((m) => ({ default: m.MangaReader })));
const Series = lazy(() => import('@/pages/app/Titles').then((m) => ({ default: () => <m.TitleBrowse kind="series" /> })));
const Movies = lazy(() => import('@/pages/app/Titles').then((m) => ({ default: () => <m.TitleBrowse kind="movie" /> })));
const Discover = lazy(() => import('@/pages/app/Titles').then((m) => ({ default: m.DiscoverPage })));
const History = lazy(() => import('@/pages/app/History').then((m) => ({ default: m.HistoryPage })));
const Arena = lazy(() => import('@/pages/app/Arena').then((m) => ({ default: m.ArenaPage })));
const Duel = lazy(() => import('@/pages/app/Arena').then((m) => ({ default: m.DuelPage })));
const Chats = lazy(() => import('@/pages/app/Chats').then((m) => ({ default: m.ChatsPage })));
const Invite = lazy(() => import('@/pages/app/Chats').then((m) => ({ default: m.InvitePage })));
const Shops = lazy(() => import('@/pages/app/Shops').then((m) => ({ default: m.ShopsPage })));
const ShopPage = lazy(() => import('@/pages/app/Shops').then((m) => ({ default: m.ShopPage })));
const ItemPage = lazy(() => import('@/pages/app/Shops').then((m) => ({ default: m.ItemPage })));
const Creators = lazy(() => import('@/pages/app/Creators').then((m) => ({ default: m.CreatorsPage })));
const Creator = lazy(() => import('@/pages/app/Creators').then((m) => ({ default: m.CreatorPage })));
const Orders = lazy(() => import('@/pages/app/Orders').then((m) => ({ default: m.OrdersPage })));
const StreamTitle = lazy(() => import('@/pages/app/Watch').then((m) => ({ default: m.StreamTitle })));
const StreamWatch = lazy(() => import('@/pages/app/Watch').then((m) => ({ default: m.StreamWatch })));
const Profile = lazy(() => import('@/pages/app/Profile').then((m) => ({ default: m.Profile })));
const MerchantShell = lazy(() => import('@/pages/merchant/Merchant').then((m) => ({ default: m.MerchantShell })));
const MerchantHome = lazy(() => import('@/pages/merchant/Merchant').then((m) => ({ default: m.MerchantHome })));
const ItemEditor = lazy(() => import('@/pages/merchant/Merchant').then((m) => ({ default: m.ItemEditor })));
const ShopSettings = lazy(() => import('@/pages/merchant/Merchant').then((m) => ({ default: m.ShopSettings })));
const StudioShell = lazy(() => import('@/pages/studio/Studio').then((m) => ({ default: m.StudioShell })));
const StudioHome = lazy(() => import('@/pages/studio/Studio').then((m) => ({ default: m.StudioHome })));
const StudioTitles = lazy(() => import('@/pages/studio/Studio').then((m) => ({ default: m.StudioTitles })));
const StudioProfile = lazy(() => import('@/pages/studio/Studio').then((m) => ({ default: m.StudioProfilePage })));
const NewTitle = lazy(() => import('@/pages/studio/Workshop').then((m) => ({ default: m.NewTitle })));
const Workshop = lazy(() => import('@/pages/studio/Workshop').then((m) => ({ default: m.Workshop })));
const ProfileSetup = lazy(() => import('@/pages/ProfileSetup'));

/** /app/stream/:animeId[/:episodeId] moved to /app/title/… */
function StreamRedirect() {
  const location = useLocation();
  return <Navigate to={location.pathname.replace('/app/stream/', '/app/title/')} replace />;
}

/** Signed-in only, optionally for some account types. */
function Guard({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { account } = useSession();
  const location = useLocation();
  if (account === undefined) return <PageLoader />;
  if (!account) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (roles && !roles.includes(account.role)) return <Navigate to={homeFor(account)} replace />;
  return <>{children}</>;
}

/** Signed-out only: a signed-in visitor goes to the page they came for, else to their area. */
function GuestOnly({ children }: { children: ReactNode }) {
  const { account } = useSession();
  const [params] = useSearchParams();
  if (account) return <Navigate to={welcomeNext.pending && account.role === 'user' ? withNext('/welcome', params) : nextPage(params) ?? homeFor(account)} replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
          <Route path="/forgot-password" element={<GuestOnly><ForgotPasswordPage /></GuestOnly>} />
          <Route path="/reset-password" element={<ForgotPasswordPage />} />
          <Route path="/signup" element={<GuestOnly><SignupPage /></GuestOnly>} />
          <Route path="/welcome" element={<ProfileSetup />} />
          <Route
            path="/app"
            element={
              <Guard>
                <ProgressProvider>
                  <AppShell />
                </ProgressProvider>
              </Guard>
            }
          >
            <Route index element={<Home />} />
            <Route path="manga" element={<Manga />} />
            <Route path="manga/:id" element={<MangaDetail />} />
            <Route path="manga/:id/read/:ch" element={<MangaReader />} />
            <Route path="series" element={<Series />} />
            <Route path="movies" element={<Movies />} />
            <Route path="discover" element={<Discover />} />
            <Route path="title/:animeId" element={<StreamTitle />} />
            <Route path="title/:animeId/:episodeId" element={<StreamWatch />} />
            {/* Older addresses */}
            <Route path="anime/*" element={<Navigate to="/app/series" replace />} />
            <Route path="watch/*" element={<Navigate to="/app/series" replace />} />
            <Route path="stream" element={<Navigate to="/app/series" replace />} />
            <Route path="stream/:animeId/*" element={<StreamRedirect />} />
            <Route path="history" element={<History />} />
            <Route path="arena" element={<Arena />} />
            <Route path="arena/duel/:duelId" element={<Duel />} />
            <Route path="community" element={<Chats />} />
            <Route path="community/join/:code" element={<Invite />} />
            <Route path="community/:groupId" element={<Chats />} />
            <Route path="shops" element={<Shops />} />
            <Route path="shops/:id" element={<ShopPage />} />
            <Route path="items/:id" element={<ItemPage />} />
            <Route path="creators" element={<Creators />} />
            <Route path="creators/:handle" element={<Creator />} />
            <Route path="orders" element={<Orders />} />
            <Route path="profile" element={<Profile />} />
          </Route>
          <Route path="/merchant" element={<Guard roles={['merchant']}><MerchantShell /></Guard>}>
            <Route index element={<MerchantHome />} />
            <Route path="items/new" element={<ItemEditor />} />
            <Route path="items/:id" element={<ItemEditor />} />
            <Route path="shop" element={<ShopSettings />} />
          </Route>
          {/* Any account may open a studio: the shell asks first. */}
          <Route path="/studio" element={<Guard><StudioShell /></Guard>}>
            <Route index element={<StudioHome />} />
            <Route path="titles" element={<StudioTitles />} />
            <Route path="titles/new" element={<NewTitle />} />
            <Route path="titles/:id" element={<Workshop />} />
            <Route path="profile" element={<StudioProfile />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
