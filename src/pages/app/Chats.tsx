// Community: the person's groups, public groups to join, and conversations.
import { BellOff, Compass, MessagesSquare, Plus, Search, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { communityApi, isGone, type GroupCard, type MyGroup } from '@/api/community';
import { live } from '@/api/live';
import { useCommunityText } from '@/i18n/community';
import { useI18n } from '@/i18n/I18nProvider';
import { community, useGroups } from '@/lib/community';
import { Conversation, isolate, useEventText } from '@/components/chat/Conversation';
import { GroupForm } from '@/components/chat/GroupForm';
import { GroupIcon, VisibilityTag, useChatError, useMembersText } from '@/components/chat/parts';
import { LoadError, NeedsAccount } from '@/components/shop/common';
import { Empty, PageLoader, Spinner, useToast } from '@/components/ui/Feedback';

export function ChatsPage() {
  const { groupId } = useParams();
  const t = useCommunityText();
  return (
    <NeedsAccount>
      <div className="md:grid md:h-[calc(100dvh-10.5rem)] md:min-h-[480px] md:grid-cols-[270px_1fr] xl:grid-cols-[340px_1fr] md:gap-5 lg:h-[calc(100dvh-5.5rem)]">
        <Sidebar active={groupId} />
        {groupId ? (
          // On a phone the conversation takes the whole screen.
          <section className="fixed inset-0 z-[47] h-dvh overflow-hidden bg-[#070911] md:relative md:inset-auto md:z-auto md:h-full md:rounded-2xl md:border md:border-white/[0.09] md:bg-deep/60" data-testid="conversation">
            <Conversation key={groupId} groupId={groupId} />
          </section>
        ) : (
          <section className="hidden place-items-center rounded-2xl border border-white/[0.09] bg-deep/40 p-8 text-center md:grid">
            <div>
              <MessagesSquare className="mx-auto h-14 w-14 text-orange/70" />
              <h2 className="mt-4 text-xl font-black">{t.pick.title}</h2>
              <p className="mt-1 text-ink-muted">{t.pick.copy}</p>
            </div>
          </section>
        )}
      </div>
    </NeedsAccount>
  );
}

function Sidebar({ active }: { active?: string }) {
  const t = useCommunityText();
  const navigate = useNavigate();
  const { groups, failed } = useGroups();
  const [tab, setTab] = useState<'mine' | 'discover'>('mine');
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const mine = groups?.filter((g) => g.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="hud-label">{t.kicker}</p>
          <h1 className="mt-1 font-display text-3xl font-black">{t.title}</h1>
        </div>
        <button type="button" onClick={() => setCreating(true)} className="btn-primary shrink-0 whitespace-nowrap !px-3.5 !py-2.5 !text-xs !tracking-wide"><Plus className="h-4 w-4" /> {t.create}</button>
      </div>
      <div className="mt-5 grid grid-cols-2 rounded-2xl border border-edge bg-deep p-1" role="tablist">
        {(['mine', 'discover'] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setQ(''); }} className={`rounded-xl px-3 py-2 text-sm font-extrabold transition ${tab === k ? 'bg-orange text-void' : 'text-ink-muted hover:text-ink'}`}>
            {t[k]}
          </button>
        ))}
      </div>
      <div className="relative mt-3">
        <Search className="pointer-events-none absolute start-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input type="search" dir="auto" value={q} maxLength={80} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'mine' ? t.search : t.searchPublic} aria-label={tab === 'mine' ? t.search : t.searchPublic} className="field !py-2.5 !ps-10" />
      </div>
      <div className="mt-3 min-h-0 flex-1 slim-scroll overflow-y-auto md:pe-1">
        {tab === 'discover' ? (
          <Discover search={q.trim()} />
        ) : failed ? (
          <LoadError retry={community.load} />
        ) : !mine ? (
          <PageLoader />
        ) : !groups!.length ? (
          <Empty icon={<Users />} title={t.noGroups.title} copy={t.noGroups.copy} action={<button type="button" className="btn-ghost" onClick={() => setTab('discover')}><Compass className="h-4 w-4" /> {t.discover}</button>} />
        ) : !mine.length ? (
          <p className="p-4 text-ink-muted">{t.noMatch}</p>
        ) : (
          <ul className="space-y-1" data-testid="my-groups">{mine.map((g) => <li key={g.id}><Row group={g} active={g.id === active} /></li>)}</ul>
        )}
      </div>
      {creating && <GroupForm onClose={() => setCreating(false)} onSaved={(g) => { setCreating(false); void community.load(); navigate(`/app/community/${g.id}`); }} />}
    </div>
  );
}

function Row({ group, active }: { group: MyGroup; active: boolean }) {
  const t = useCommunityText();
  const eventText = useEventText();
  const { num, lang } = useI18n();
  const meId = live.me?.user.id ?? '';
  const m = group.lastMessage;
  const at = new Date(group.lastMessageAt);
  const today = at.toDateString() === new Date().toDateString();
  const when = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', today ? { hour: 'numeric', minute: '2-digit', hour12: true } : { day: 'numeric', month: 'short' }).format(at);
  const preview = !m ? group.description : m.kind === 'SYSTEM' ? eventText(m, meId) : `${isolate(m.sender?.id === meId ? t.chat.you : (m.sender?.name ?? t.chat.deletedUser))}: ${m.deleted ? t.chat.deleted : isolate(`${m.imageId ? '📷 ' : ''}${m.text || t.chat.photo}`)}`;
  return (
    <Link to={`/app/community/${group.id}`} aria-current={active ? 'page' : undefined} className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition ${active ? 'border-orange/40 bg-orange/10' : 'border-transparent hover:bg-white/[0.05]'}`}>
      <GroupIcon group={group} size={50} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate font-extrabold"><bdi>{group.name}</bdi></span>
          <span className={`shrink-0 text-xs ${group.unread && !group.muted ? 'font-bold text-orange' : 'text-ink-muted'}`}>{when}</span>
        </span>
        <span className="mt-0.5 flex items-center justify-between gap-2">
          <span className="truncate text-sm text-ink-muted">{preview}</span>
          <span className="flex shrink-0 items-center gap-1.5">
            {group.muted && <BellOff className="h-3.5 w-3.5 text-ink-muted" />}
            {!!group.unread && <span data-testid="unread" className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-xs font-black ${group.muted ? 'bg-white/20' : 'bg-orange text-void'}`}>{group.unread > 99 ? '99+' : num(group.unread)}</span>}
          </span>
        </span>
      </span>
    </Link>
  );
}

function Discover({ search }: { search: string }) {
  const t = useCommunityText();
  const [groups, setGroups] = useState<GroupCard[] | null | 'failed'>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let on = true;
    const id = window.setTimeout(() => void communityApi.discover(search).then((g) => on && setGroups(g), () => on && setGroups('failed')), search ? 300 : 0);
    return () => {
      on = false;
      window.clearTimeout(id);
    };
  }, [search, tries]);
  if (groups === 'failed') return <LoadError retry={() => { setGroups(null); setTries(tries + 1); }} />;
  if (!groups) return <PageLoader />;
  if (!groups.length) return search ? <p className="p-4 text-ink-muted">{t.noMatch}</p> : <Empty icon={<Compass />} title={t.noPublic.title} copy={t.noPublic.copy} />;
  return <ul className="space-y-2">{groups.map((g) => <li key={g.id}><DiscoverCard group={g} /></li>)}</ul>;
}

function DiscoverCard({ group }: { group: GroupCard }) {
  const t = useCommunityText();
  const members = useMembersText();
  const say = useChatError();
  const toast = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      if (!group.joined) {
        await communityApi.join(group.id);
        void community.load();
      }
      navigate(`/app/community/${group.id}`);
    } catch (e) {
      toast(say(e));
    }
    setBusy(false);
  };
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3">
      <GroupIcon group={group} size={50} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-extrabold"><bdi>{group.name}</bdi></span>
        {group.description && <span dir="auto" className="line-clamp-2 break-words text-sm text-ink-muted">{group.description}</span>}
        <span className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted"><Users className="h-3 w-3" /> {members(group.memberCount)}</span>
      </span>
      <button type="button" disabled={busy} onClick={() => void go()} className={`chip shrink-0 !px-4 ${group.joined ? '' : 'chip-on'}`}>{busy ? <Spinner className="!h-4 !w-4" /> : group.joined ? t.open : t.join}</button>
    </div>
  );
}

/** /app/community/join/<code>: someone opened an invite link. */
export function InvitePage() {
  return <NeedsAccount><Invite /></NeedsAccount>;
}

function Invite() {
  const { code = '' } = useParams();
  const t = useCommunityText();
  const members = useMembersText();
  const say = useChatError();
  const toast = useToast();
  const navigate = useNavigate();
  const [group, setGroup] = useState<GroupCard | null | 'gone' | 'failed'>(null);
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let on = true;
    setGroup(null);
    communityApi.invite(code).then(
      (g) => {
        if (!on) return;
        if (g.joined) navigate(`/app/community/${g.id}`, { replace: true });
        else setGroup(g);
      },
      (e) => on && setGroup(isGone(e) || (e as { status?: number }).status === 400 ? 'gone' : 'failed'),
    );
    return () => {
      on = false;
    };
  }, [code, tries, navigate]);

  const join = async () => {
    setBusy(true);
    try {
      const g = await communityApi.joinInvite(code);
      void community.load();
      navigate(`/app/community/${g.id}`, { replace: true });
    } catch (e) {
      toast(say(e));
      setBusy(false);
    }
  };

  if (!group) return <PageLoader />;
  if (group === 'failed') return <LoadError retry={() => setTries(tries + 1)} />;
  if (group === 'gone') return <Empty icon={<Users />} title={t.invite.gone.title} copy={t.invite.gone.copy} action={<Link to="/app/community" className="btn-ghost">{t.gone.button}</Link>} />;
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="glass-edge flex w-full max-w-md flex-col items-center px-6 py-10 text-center">
        <p className="hud-label">{t.invite.title}</p>
        <div className="mt-5"><GroupIcon group={group} size={104} /></div>
        <h1 dir="auto" className="mt-4 max-w-full break-words text-2xl font-black">{group.name}</h1>
        <p className="mt-1 flex items-center gap-3 text-sm text-ink-muted"><VisibilityTag group={group} /> {members(group.memberCount)}</p>
        {group.description && <p dir="auto" className="mt-3 max-w-full whitespace-pre-wrap break-words text-ink-muted">{group.description}</p>}
        <button type="button" disabled={busy} onClick={() => void join()} className="btn-primary mt-7 w-full">{busy ? <Spinner className="!text-void" /> : t.invite.join}</button>
      </div>
    </div>
  );
}
