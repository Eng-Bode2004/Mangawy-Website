// Everything about one group: its link, settings and people.
import { BellOff, Camera, Copy, Crown, LogOut, MoreVertical, Pencil, RefreshCw, Share2, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { communityApi, type GroupDetail, type Member, type Person } from '@/api/community';
import { useCommunityText } from '@/i18n/community';
import { community, inviteLink } from '@/lib/community';
import { preparePicture } from '@/lib/images';
import { Spinner, useToast } from '@/components/ui/Feedback';
import { GroupForm } from './GroupForm';
import { Dialog, GroupIcon, PersonIcon, Switch, VisibilityTag, useChatError, useConfirm, useMembersText } from './parts';

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function GroupInfo({ group, meId, onClose, onChanged, reload, onLeft }: { group: GroupDetail; meId: string; onClose: () => void; onChanged: (g: GroupDetail) => void; reload: () => Promise<void>; onLeft: () => void }) {
  const t = useCommunityText();
  const members = useMembersText();
  const say = useChatError();
  const toast = useToast();
  const { ask, dialog } = useConfirm();
  const [editing, setEditing] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const [removed, setRemoved] = useState<Person[]>([]);
  const [menu, setMenu] = useState<string | null>(null);
  const leader = group.role !== 'MEMBER';
  const owner = group.role === 'OWNER';
  const link = inviteLink(group.inviteCode);

  useEffect(() => {
    if (leader) communityApi.removed(group.id).then(setRemoved, () => undefined);
  }, [leader, group.id, group.memberCount]);

  const run = async (job: () => Promise<unknown>, done?: string) => {
    setMenu(null);
    try {
      await job();
      if (done) toast(done);
    } catch (e) {
      toast(say(e));
    }
  };
  const changePhoto = async (f?: File) => {
    if (!f) return;
    setPhotoBusy(true);
    await run(async () => {
      onChanged(await communityApi.update(group.id, { photo: await preparePicture(f, 800) }));
      void community.load();
    }, t.toast.saved);
    setPhotoBusy(false);
  };
  const copy = async () => toast((await copyText(link)) ? t.toast.linkCopied : link);
  const share = async () => {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: group.name, text: t.info.shareText(group.name), url: link });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') void copy();
    }
  };
  const leave = async () => {
    const text = group.memberCount === 1 ? t.info.leaveLast : owner ? t.info.leaveOwner : t.info.leaveAsk;
    if (await ask(text, t.info.leave)) await run(async () => { await communityApi.leave(group.id); onLeft(); });
  };

  const actions = (m: Member) => {
    if (m.id === meId || m.role === 'OWNER' || !leader || (m.role === 'ADMIN' && !owner)) return [];
    const role = (r: Member['role']) => () => run(async () => { await communityApi.setRole(group.id, m.id, r); await reload(); });
    return [
      ...(owner
        ? [
            m.role === 'ADMIN' ? { label: t.info.dismissAdmin, go: role('MEMBER') } : { label: t.info.makeAdmin, go: role('ADMIN') },
            { label: t.info.makeOwner, go: async () => { setMenu(null); if (await ask(t.info.makeOwnerAsk(m.name), t.info.makeOwner)) await role('OWNER')(); } },
          ]
        : []),
      { label: t.info.remove, danger: true, go: async () => { setMenu(null); if (await ask(t.info.removeAsk(m.name), t.info.remove)) await run(async () => { await communityApi.removeMember(group.id, m.id); await reload(); }); } },
    ];
  };

  return (
    <Dialog title={t.info.title} onClose={onClose} side>
      <div className="flex flex-col items-center text-center">
        {leader ? (
          <button type="button" disabled={photoBusy} onClick={() => file.current?.click()} aria-label={group.photo ? t.form.changePhoto : t.form.photo} title={group.photo ? t.form.changePhoto : t.form.photo} className="group relative rounded-2xl" data-testid="group-photo">
            <GroupIcon group={group} size={104} />
            {photoBusy && <span className="absolute inset-0 grid place-items-center rounded-2xl bg-black/60"><Spinner className="h-7 w-7" /></span>}
            <span className="absolute -bottom-2 -end-2 grid h-10 w-10 place-items-center rounded-full border-4 border-deep bg-orange text-void transition group-hover:bg-plasma"><Camera className="h-4 w-4" /></span>
          </button>
        ) : <GroupIcon group={group} size={104} />}
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void changePhoto(e.target.files?.[0]); e.target.value = ''; }} />
        <h3 dir="auto" className="mt-3 max-w-full break-words text-xl font-black">{group.name}</h3>
        <p className="mt-1 flex items-center gap-3 text-sm text-ink-muted"><VisibilityTag group={group} /> {members(group.memberCount)}</p>
        {group.description && <p dir="auto" className="mt-3 max-w-full whitespace-pre-wrap break-words text-ink-muted">{group.description}</p>}
        {leader && <button type="button" className="chip mt-4" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> {t.info.edit}</button>}
      </div>

      <section className="mt-6 rounded-2xl border border-cyan/25 bg-cyan/[0.05] p-4">
        <h4 className="font-extrabold">{t.info.link}</h4>
        <p className="text-sm text-ink-muted">{t.info.linkCopy}</p>
        <p dir="ltr" className="mt-3 truncate rounded-lg bg-void/60 px-3 py-2 text-start text-sm text-cyan-200" data-testid="invite-link">{link}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="chip" onClick={() => void copy()}><Copy className="h-4 w-4" /> {t.info.copy}</button>
          <button type="button" className="chip" onClick={() => void share()}><Share2 className="h-4 w-4" /> {t.info.share}</button>
          {leader && (
            <button type="button" className="chip" onClick={async () => { if (await ask(t.info.resetAsk, t.info.reset)) await run(async () => { await communityApi.resetInvite(group.id); await reload(); }, t.toast.linkReset); }}>
              <RefreshCw className="h-4 w-4" /> {t.info.reset}
            </button>
          )}
        </div>
      </section>

      <section className="mt-4 divide-y divide-white/[0.06] rounded-2xl border border-white/10 px-4 py-2">
        <Switch label={t.info.mute} hint={t.info.muteCopy} checked={group.muted} onChange={(muted) => void run(async () => { await communityApi.mute(group.id, muted); await Promise.all([reload(), community.load()]); })} />
        {leader && <Switch label={t.info.adminsOnly} checked={group.sendPolicy === 'ADMINS'} onChange={(on) => void run(async () => onChanged(await communityApi.update(group.id, { sendPolicy: on ? 'ADMINS' : 'ALL' })))} />}
      </section>

      <section className="mt-6">
        <h4 className="mb-2 font-extrabold">{members(group.memberCount)}</h4>
        <ul className="space-y-1">
          {group.members.map((m) => {
            const can = actions(m);
            return (
              <li key={m.id} className="rounded-xl px-2 py-2 hover:bg-white/[0.04]">
                <div className="flex items-center gap-3">
                  <PersonIcon person={m} size={40} online={m.online} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold"><bdi>{m.id === meId ? t.chat.you : m.name}</bdi></span>
                    <span dir="ltr" className="block truncate text-start text-xs text-ink-muted rtl:text-end">@{m.username}</span>
                  </span>
                  {m.role !== 'MEMBER' && (
                    <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-extrabold ${m.role === 'OWNER' ? 'bg-orange/15 text-plasma' : 'bg-cyan/10 text-cyan'}`}>
                      {m.role === 'OWNER' ? <Crown className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />} {m.role === 'OWNER' ? t.info.owner : t.info.admin}
                    </span>
                  )}
                  {!!can.length && (
                    <button type="button" aria-expanded={menu === m.id} aria-label={t.info.options(m.name)} onClick={() => setMenu(menu === m.id ? null : m.id)} className="grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:bg-white/10 hover:text-ink">
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {menu === m.id && (
                  <div className="mt-2 flex flex-wrap gap-2 ps-12">
                    {can.map((a) => <button key={a.label} type="button" onClick={() => void a.go()} className={`chip ${'danger' in a && a.danger ? '!text-magenta hover:!border-magenta/50' : ''}`}>{a.label}</button>)}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {leader && !!removed.length && (
        <section className="mt-6">
          <h4 className="mb-2 font-extrabold">{t.info.removed}</h4>
          <ul className="space-y-1">
            {removed.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-2 py-2">
                <PersonIcon person={p} size={36} />
                <span className="min-w-0 flex-1 truncate font-bold"><bdi>{p.name}</bdi></span>
                <button type="button" className="chip" onClick={() => void run(async () => { await communityApi.allowBack(group.id, p.id); setRemoved((rs) => rs.filter((r) => r.id !== p.id)); }, t.toast.allowed)}>{t.info.allow}</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8 space-y-2">
        <button type="button" onClick={() => void leave()} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 font-bold text-magenta hover:bg-magenta/10"><LogOut className="h-5 w-5 rtl:-scale-x-100" /> {t.info.leave}</button>
        {owner && (
          <button type="button" onClick={async () => { if (await ask(t.info.deleteAsk, t.info.remove_group)) await run(async () => { await communityApi.remove(group.id); onLeft(); }); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 font-bold text-magenta hover:bg-magenta/10">
            <Trash2 className="h-5 w-5" /> {t.info.remove_group}
          </button>
        )}
      </div>
      {group.muted && <p className="mt-2 flex items-center gap-2 px-3 text-xs text-ink-muted"><BellOff className="h-3.5 w-3.5" /> {t.info.muteCopy}</p>}

      {editing && <GroupForm group={group} onClose={() => setEditing(false)} onSaved={(g) => { onChanged(g); setEditing(false); toast(t.toast.saved); }} />}
      {dialog}
    </Dialog>
  );
}
