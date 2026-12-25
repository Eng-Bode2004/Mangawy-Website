// One title in the studio: its details, its episodes with their videos, and
// sending it out. /studio/titles/new and /studio/titles/:id.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarClock, CheckCircle2, Circle, CloudUpload, Eye, EyeOff, ExternalLink, FileVideo, Pencil, Play, Plus, RefreshCw, Rocket, Trash2, TriangleAlert, Upload, X } from 'lucide-react';
import { RIGHTS, studioApi, type EpisodeInput, type Rights, type StudioEpisode, type StudioTitle } from '@/api/creators';
import { useI18n } from '@/i18n/I18nProvider';
import { useCreatorsText } from '@/i18n/creators';
import { SUB_EXT, VIDEO_EXT, isSubtitle, isVideo, planEpisodes, studioUploads, useStudioUploads } from '@/lib/studioUploads';
import { useCreatorError } from '@/components/creators/parts';
import { Chip, StatusChip } from '@/components/studio/StatusChip';
import { TitleForm } from '@/components/studio/TitleForm';
import { Dialog, PicturePicker, fromTime, toTime, useBytes } from '@/components/studio/common';
import { LoadError } from '@/components/shop/common';
import { Field, TextArea, TextInput } from '@/components/ui/Field';
import { Alert, PageLoader, Spinner, useToast } from '@/components/ui/Feedback';
import { StudioNotice, useStudio } from './Studio';

const ACCEPT = [...VIDEO_EXT, ...SUB_EXT].map((x) => `.${x}`).join(',');
/** The whole file arrived and its qualities are being made. */
const working = (e: StudioEpisode) => e.video === 'PROCESSING' && e.upload?.status !== 'UPLOADING';
/** Only a part of the file ever arrived (or is arriving). */
const partial = (e: StudioEpisode) => e.video === 'PROCESSING' && e.upload?.status === 'UPLOADING';

function BackLink() {
  const t = useCreatorsText().workshop;
  const { dir } = useI18n();
  const Back = dir === 'rtl' ? ArrowRight : ArrowLeft;
  return <Link to="/studio/titles" className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-ink-muted hover:text-ink"><Back className="h-4 w-4" /> {t.back}</Link>;
}

export function NewTitle() {
  const t = useCreatorsText().form;
  const { genres } = useStudio();
  const navigate = useNavigate();
  return (
    <div>
      <BackLink />
      <h1 className="mb-6 font-display text-3xl font-black">{t.newTitle}</h1>
      <div className="panel p-5 sm:p-8"><TitleForm genres={genres} onSaved={(x) => navigate(`/studio/titles/${x.id}`, { replace: true })} /></div>
    </div>
  );
}

export function Workshop() {
  const { id = '' } = useParams();
  const all = useCreatorsText();
  const t = all.workshop;
  const { num } = useI18n();
  const { profile, genres } = useStudio();
  const navigate = useNavigate();
  const toast = useToast();
  const errorOf = useCreatorError();
  const uploads = useStudioUploads();
  const [title, setTitle] = useState<StudioTitle | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  const [window_, setWindow] = useState<'edit' | 'send' | 'delete' | null>(null);
  const [season, setSeason] = useState(1);
  const [busy, setBusy] = useState(false);

  const load = () => studioApi.title(id).then((x) => { setTitle(x); setFailed(null); }, (e) => setFailed(e));
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const episodes = title?.seasons.flatMap((s) => s.episodes) ?? [];
  // While videos are being sent or prepared, look again every few seconds.
  const moving = episodes.some(working) || uploads.some((u) => u.state === 'sent' && episodes.some((e) => e.id === u.episodeId && e.video !== 'READY' && e.video !== 'FAILED'));
  useEffect(() => {
    if (!moving) return;
    const timer = window.setInterval(() => document.visibilityState === 'visible' && void load(), 4000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moving, id]);
  // A file that has just arrived: show what the server says about it.
  const arrived = uploads.filter((u) => u.state === 'sent').length;
  useEffect(() => {
    if (arrived) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrived]);

  if (!title) return failed ? <LoadError retry={load} /> : <PageLoader />;
  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      return true;
    } catch (e) {
      toast(errorOf(e).text);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const isSeries = title.kind === 'series';
  const ready = episodes.filter((e) => (e.status === 'draft' || e.status === 'rejected') && (e.video === 'READY' || working(e)));
  const suspended = profile.status === 'suspended';
  const approved = profile.status === 'approved';
  const known = title.status === 'approved' || title.status === 'review';
  const canSend = approved && title.status !== 'removed' && !!title.coverUrl && (ready.length > 0 || (!known && episodes.some((e) => e.status === 'review' || e.status === 'approved')));
  const checks: [string, boolean][] = [
    [t.checks.approved, approved],
    [t.checks.cover, !!title.coverUrl],
    [t.checks.video, episodes.some((e) => e.video === 'READY' || working(e))],
    [t.checks.banner, !!title.bannerUrl],
    [t.checks.arabic, !!title.titleAr || /[؀-ۿ]/.test(title.title)],
  ];
  const sendLabel = known && isSeries && ready.length ? (profile.trusted ? t.publishNew : t.sendNew)(num(ready.length)) : profile.trusted ? t.publish : t.send;

  return (
    <div data-testid="workshop">
      <BackLink />
      <StudioNotice />
      <section className="panel relative isolate overflow-hidden rounded-3xl p-5 sm:p-7">
        {title.bannerUrl && <><img src={title.bannerUrl} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-30" /><div className="absolute inset-0 -z-10 bg-gradient-to-t from-panel to-panel/40" /></>}
        <div className="flex flex-col gap-5 sm:flex-row">
          <div className="aspect-[2/3] w-32 shrink-0 overflow-hidden rounded-2xl bg-white/5 ring-1 ring-white/15 sm:w-40">{title.coverUrl && <img src={title.coverUrl} alt="" className="h-full w-full object-cover" />}</div>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted"><StatusChip title={title} /> {all.kinds[title.kind]}</p>
            <h1 className="mt-2 break-words font-display text-2xl font-black sm:text-3xl"><bdi>{title.title}</bdi></h1>
            {title.titleAr && <p dir="rtl" className="text-start text-ink-muted ltr:text-end">{title.titleAr}</p>}
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label={t.checklist}>
              {checks.map(([label, ok]) => <li key={label} className={`flex items-center gap-1.5 ${ok ? 'text-mint' : 'text-ink-muted'}`}>{ok ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />} {label}</li>)}
            </ul>
            <div className="mt-5 flex flex-wrap gap-2">
              {title.status !== 'removed' && !suspended && (canSend || !known) && <button type="button" disabled={!canSend || busy} onClick={() => setWindow('send')} className="btn-primary px-5 py-2.5 text-xs"><Rocket className="h-4 w-4" /> {sendLabel}</button>}
              {title.live && <Link to={`/app/title/${title.id}`} className="btn-ghost px-4 py-2.5 text-xs"><ExternalLink className="h-4 w-4" /> {t.open}</Link>}
              {!suspended && <button type="button" onClick={() => setWindow('edit')} className="btn-ghost px-4 py-2.5 text-xs"><Pencil className="h-4 w-4" /> {t.edit}</button>}
              {!suspended && title.status === 'approved' && <button type="button" disabled={busy} onClick={() => void act(async () => setTitle(await studioApi.pause(id, !title.paused)))} className="btn-ghost px-4 py-2.5 text-xs">{title.paused ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />} {title.paused ? t.resume : t.pause}</button>}
              {!suspended && <button type="button" onClick={() => setWindow('delete')} className="btn-danger px-4 py-2.5 text-xs"><Trash2 className="h-4 w-4" /> {t.remove}</button>}
            </div>
          </div>
        </div>
      </section>

      <div className="mt-4 space-y-3">
        {title.status === 'review' && <Alert kind="info">{t.inReview}</Alert>}
        {title.status === 'removed' && <Alert>{t.removed} <bdi>{title.reason}</bdi></Alert>}
        {title.status === 'rejected' && <Alert>{t.changes} <bdi className="whitespace-pre-line">{title.reason}</bdi></Alert>}
      </div>

      {title.status !== 'removed' && !suspended && <Episodes title={title} season={season} setSeason={setSeason} reload={load} setTitle={setTitle} />}

      {window_ === 'edit' && <Dialog title={all.form.editTitle} onClose={() => setWindow(null)}><TitleForm title={title} genres={genres} onSaved={(x) => { setTitle(x); setWindow(null); toast(all.studio.saved); }} /></Dialog>}
      {window_ === 'send' && <SendDialog title={title} label={sendLabel} onClose={() => setWindow(null)} onSent={(x, published) => { setTitle(x); setWindow(null); toast(published ? t.published : t.sent); }} />}
      {window_ === 'delete' && (
        <Ask title={t.removeAsk(title.title)} action={t.remove} onClose={() => setWindow(null)} run={async () => {
          for (const e of episodes) await studioUploads.cancel(e.id);
          await studioApi.deleteTitle(id);
          navigate('/studio/titles', { replace: true });
        }} />
      )}
    </div>
  );
}

function Ask({ title, action, run, onClose }: { title: string; action: string; run: () => Promise<unknown>; onClose: () => void }) {
  const t = useCreatorsText().workshop;
  const errorOf = useCreatorError();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const go = async () => {
    setBusy(true);
    try {
      await run();
    } catch (e) {
      setError(errorOf(e).text);
      setBusy(false);
    }
  };
  return (
    <Dialog title={title} onClose={onClose}>
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={busy} onClick={() => void go()} className="btn-danger">{busy ? <Spinner /> : action}</button>
        <button type="button" onClick={onClose} className="btn-ghost">{t.keep}</button>
      </div>
    </Dialog>
  );
}

/** The creator's word that they may publish it, then off it goes. */
function SendDialog({ title, label, onClose, onSent }: { title: StudioTitle; label: string; onClose: () => void; onSent: (t: StudioTitle, published: boolean) => void }) {
  const all = useCreatorsText();
  const t = all.workshop;
  const errorOf = useCreatorError();
  const [kind, setKind] = useState<Rights>(title.rights?.kind ?? 'original');
  const [note, setNote] = useState(title.rights?.note ?? '');
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (kind !== 'original' && note.trim().length < 5) return setError(all.form.errors.note);
    setBusy(true);
    setError(undefined);
    try {
      const r = await studioApi.submit(title.id, kind, note.trim());
      onSent(r.title, r.published);
    } catch (err) {
      setError(errorOf(err).text);
      setBusy(false);
    }
  };
  return (
    <Dialog title={t.rightsTitle} onClose={onClose}>
      <form onSubmit={(e) => void send(e)} className="space-y-5">
        <fieldset>
          <legend className="mb-3 text-ink-muted">{t.rightsCopy}</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">{RIGHTS.map((r) => <button key={r} type="button" aria-pressed={kind === r} onClick={() => setKind(r)} className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${kind === r ? 'border-orange bg-orange/10' : 'border-edge text-ink-muted hover:text-ink'}`}>{t.rights[r]}</button>)}</div>
        </fieldset>
        {kind !== 'original' && <Field label={t.note}><TextArea value={note} maxLength={500} dir="auto" onChange={(e) => setNote(e.target.value)} /></Field>}
        <label className="flex items-start gap-3 rounded-xl border border-edge p-4 font-semibold"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-orange" /> {t.confirm}</label>
        {error && <Alert>{error}</Alert>}
        <button type="submit" disabled={!sure || busy} className="btn-primary w-full py-4">{busy ? <Spinner className="text-void" /> : <><Rocket className="h-4 w-4" /> {label}</>}</button>
      </form>
    </Dialog>
  );
}

// ── Episodes ─────────────────────────────────────────────────────────────

function Episodes({ title, season, setSeason, setTitle, reload }: { title: StudioTitle; season: number; setSeason: (n: number) => void; setTitle: (t: StudioTitle) => void; reload: () => Promise<void> }) {
  const all = useCreatorsText();
  const t = all.workshop;
  const { num, lang } = useI18n();
  const { profile, maxFileBytes } = useStudio();
  const toast = useToast();
  const errorOf = useCreatorError();
  const bytes = useBytes();
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<string[]>([]);
  const isSeries = title.kind === 'series';
  const numbers = title.seasons.map((s) => s.number);
  const seasons = numbers.includes(season) ? numbers : [...numbers, season];
  const shown = title.seasons.find((s) => s.number === season)?.episodes ?? [];
  const names = (l: string[]) => l.slice(0, 6).join(lang === 'ar' ? '، ' : ', ') + (l.length > 6 ? '…' : '');

  const take = async (files: File[]) => {
    const fits = files.filter((f) => !isVideo(f) || f.size <= maxFileBytes);
    const big = files.filter((f) => !fits.includes(f)).map((f) => f.name);
    const { plan, has, ignored } = planEpisodes(fits, shown.map((e) => ({ number: e.number, video: partial(e) || e.video === 'FAILED' ? 'MISSING_VIDEO' : e.video })));
    setNotes([...(has.length ? [t.had(names(has))] : []), ...(ignored.length ? [t.ignored(names(ignored))] : []), ...(big.length ? [t.tooBig(names(big))] : [])]);
    if (!plan.length) return;
    setBusy(true);
    let sent = 0;
    try {
      for (const p of plan) {
        const here = isSeries ? shown.find((e) => e.number === p.number) : shown[0];
        const episodeId = here?.id ?? (await studioApi.addEpisode(title.id, { seasonNumber: season, number: p.number })).episodeId;
        studioUploads.add(episodeId, p.file, p.subtitles);
        sent++;
        if (!isSeries) break;
      }
    } catch (e) {
      setNotes((n) => [...n, errorOf(e).text]);
    } finally {
      setBusy(false);
      if (sent && isSeries) toast(t.added(num(sent)));
      await reload();
    }
  };
  const add = async () => {
    setBusy(true);
    try {
      setTitle((await studioApi.addEpisode(title.id, { seasonNumber: season })).title);
    } catch (e) {
      toast(errorOf(e).text);
    } finally {
      setBusy(false);
    }
  };
  const wantsVideo = isSeries || (!!shown[0] && !working(shown[0]) && shown[0].video !== 'READY');
  return (
    <section className="mt-8">
      {isSeries && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {seasons.map((n) => <button key={n} type="button" aria-pressed={season === n} onClick={() => { setSeason(n); setNotes([]); }} className={`chip ${season === n ? 'chip-on' : ''}`}>{t.season(num(n))}</button>)}
          {/* The next season exists once the last one has something in it. */}
          {seasons.length === numbers.length && !!title.seasons.at(-1)?.episodes.length && <button type="button" onClick={() => setSeason(Math.max(...numbers) + 1)} className="chip"><Plus className="h-4 w-4" /> {t.addSeason}</button>}
          <button type="button" disabled={busy} onClick={() => void add()} className="btn-ghost ms-auto px-4 py-2 text-xs"><Plus className="h-4 w-4" /> {t.addEpisode}</button>
        </div>
      )}
      {profile.status !== 'approved' ? (
        <Alert kind="info">{t.notYet}</Alert>
      ) : wantsVideo && (
        <DropZone busy={busy} many={isSeries} onFiles={(f) => void take(f)} title={isSeries ? t.dropTitle : t.dropOne} copy={`${isSeries ? t.dropCopy : t.dropOneCopy} ${t.limit(bytes(maxFileBytes))}`} pick={t.pick} />
      )}
      {!!notes.length && <div className="mt-3 space-y-1 text-sm font-semibold text-plasma">{notes.map((n) => <p key={n}><bdi>{n}</bdi></p>)}</div>}
      <ul className="mt-4 space-y-3">{shown.map((e) => <EpisodeRow key={e.id} episode={e} title={title} reload={reload} />)}</ul>
    </section>
  );
}

function DropZone({ busy, many, title, copy, pick, onFiles }: { busy: boolean; many: boolean; title: string; copy: string; pick: string; onFiles: (f: File[]) => void }) {
  const [over, setOver] = useState(false);
  return (
    <label
      data-testid="dropzone"
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) onFiles([...e.dataTransfer.files]); }}
      className={`relative flex cursor-pointer flex-col items-center gap-3 overflow-hidden rounded-3xl border-2 border-dashed p-8 text-center transition focus-within:border-cyan ${over ? 'border-cyan bg-cyan/10 shadow-neon-cyan' : 'border-white/15 bg-white/[0.03] hover:border-orange/60'}`}
    >
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-orange/15 text-orange">{busy ? <Spinner className="h-7 w-7" /> : <CloudUpload className={`h-8 w-8 ${over ? 'animate-bounce' : ''}`} />}</span>
      <span className="font-display text-xl font-black">{title}</span>
      <span className="max-w-xl text-sm text-ink-muted">{copy}</span>
      <span className="btn-ghost pointer-events-none px-5 py-2 text-xs">{pick}</span>
      <input type="file" className="sr-only" accept={ACCEPT} multiple disabled={busy} aria-label={many ? pick : title} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) onFiles(f); }} />
    </label>
  );
}

function EpisodeRow({ episode: e, title, reload }: { episode: StudioEpisode; title: StudioTitle; reload: () => Promise<void> }) {
  const all = useCreatorsText();
  const t = all.workshop;
  const { num, lang } = useI18n();
  const { profile, maxFileBytes } = useStudio();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState<'video' | 'episode' | null>(null);
  const [replacing, setReplacing] = useState<File[] | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const uploads = useStudioUploads();
  const up = uploads.find((u) => u.episodeId === e.id);
  const sending = !!up && up.state !== 'sent';
  const isSeries = title.kind === 'series';
  const soon = e.publishAt && Date.parse(e.publishAt) > Date.now() ? e.publishAt : null;
  const when = (iso: string) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(Date.parse(iso));
  const start = (files: File[]) => {
    const video = files.find(isVideo);
    if (!video) return toast(t.ignored(files.map((f) => f.name).join(', ')));
    if (video.size > maxFileBytes) return toast(t.tooBig(video.name));
    studioUploads.add(e.id, video, files.filter(isSubtitle));
  };
  const hasVideo = e.video === 'READY';
  const canUpload = profile.status === 'approved' && !sending && !working(e);
  return (
    <li className="panel p-3 sm:p-4" data-testid="studio-episode">
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative grid aspect-video w-32 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/5 text-ink-dim sm:w-40">
          {e.thumbnailUrl ? <img src={e.thumbnailUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" /> : <FileVideo className="h-7 w-7" />}
          {e.durationSeconds ? <span dir="ltr" className="absolute bottom-1 end-1 rounded bg-void/80 px-1.5 text-[11px] font-bold">{toTime(Math.round(e.durationSeconds))}</span> : null}
        </div>
        <div className="min-w-0 flex-1 basis-52">
          <p className="flex flex-wrap items-center gap-2">
            {isSeries && <span className="font-display font-black text-orange">{t.episode(num(e.number))}</span>}
            {e.live ? <Chip tone="live">{all.studio.live}</Chip> : e.status === 'approved' && soon ? <Chip tone="approved">{all.studio.scheduled}</Chip> : <Chip tone={e.status}>{all.studio.status[e.status]}</Chip>}
          </p>
          {e.title && <p className="mt-1 truncate font-bold"><bdi>{e.title}</bdi></p>}
          {soon && <p className="mt-1 flex items-center gap-1.5 text-sm text-plasma"><CalendarClock className="h-4 w-4 shrink-0" /> {t.premiereAt(when(soon))}</p>}
          {e.reason && <p className="mt-1 flex items-start gap-1.5 text-sm text-magenta"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> <bdi>{e.reason}</bdi></p>}
          <VideoState episode={e} reload={reload} />
          {!!e.subtitles.length && <p className="mt-1 text-xs text-ink-muted">{t.subtitles([...new Set(e.subtitles)].map((l) => { try { return new Intl.DisplayNames([lang], { type: 'language' }).of(l) ?? l; } catch { return l; } }).join(lang === 'ar' ? '، ' : ', '))}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={input} type="file" className="sr-only" tabIndex={-1} accept={ACCEPT} multiple aria-label={t.uploadVideo} onChange={(ev) => { const f = [...(ev.target.files ?? [])]; ev.target.value = ''; if (f.length) (hasVideo && e.status !== 'draft' && !profile.trusted ? setReplacing : start)(f); }} />
          {hasVideo && <Link to={`/app/title/${title.id}/${e.id}?from=studio`} className="btn-ghost px-3 py-2 text-xs"><Play className="h-4 w-4 text-orange" /> {t.preview}</Link>}
          {canUpload && <IconButton label={hasVideo ? t.replace : t.uploadVideo} onClick={() => input.current?.click()}><Upload className="h-4 w-4" /></IconButton>}
          <IconButton label={t.edit} pressed={open} onClick={() => setOpen(!open)}><Pencil className="h-4 w-4" /></IconButton>
          {(isSeries || hasVideo) && <IconButton label={isSeries ? t.deleteEpisode : t.deleteVideo} danger onClick={() => setAsking(isSeries ? 'episode' : 'video')}><Trash2 className="h-4 w-4" /></IconButton>}
        </div>
      </div>
      {open && <EpisodeForm episode={e} isSeries={isSeries} onDone={async () => { setOpen(false); toast(all.studio.saved); await reload(); }} onDeleteVideo={isSeries && hasVideo ? () => setAsking('video') : undefined} />}
      {asking && (
        <Ask title={asking === 'episode' ? t.deleteEpisodeAsk(num(e.number)) : t.deleteVideoAsk} action={asking === 'episode' ? t.deleteEpisode : t.deleteVideo} onClose={() => setAsking(null)} run={async () => {
          if (asking === 'episode') {
            await studioUploads.cancel(e.id);
            await studioApi.deleteEpisode(e.id);
          } else {
            await studioApi.deleteVideo(e.id);
            studioUploads.forget(e.id);
          }
          setAsking(null);
          await reload();
        }} />
      )}
      {replacing && <Ask title={t.replaceAsk} action={t.replace} onClose={() => setReplacing(null)} run={async () => { start(replacing); setReplacing(null); }} />}
    </li>
  );
}

const IconButton = ({ label, onClick, children, danger, pressed }: { label: string; onClick: () => void; children: ReactNode; danger?: boolean; pressed?: boolean }) => (
  <button type="button" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick} className={`grid h-10 w-10 place-items-center rounded-xl border transition ${pressed ? 'border-orange text-orange' : 'border-edge text-ink-muted'} ${danger ? 'hover:border-magenta/60 hover:text-magenta' : 'hover:border-cyan/60 hover:text-cyan'}`}>{children}</button>
);

/** From the file leaving this computer to every quality being ready. */
function VideoState({ episode: e, reload }: { episode: StudioEpisode; reload: () => Promise<void> }) {
  const t = useCreatorsText().workshop;
  const { num } = useI18n();
  const bytes = useBytes();
  const toast = useToast();
  const errorOf = useCreatorError();
  const up = useStudioUploads().find((u) => u.episodeId === e.id);
  const button = 'inline-flex items-center gap-1 font-bold text-cyan hover:underline';
  const stop = <button type="button" className={`${button} !text-ink-muted hover:!text-magenta`} onClick={() => void studioUploads.cancel(e.id).then(reload)}><X className="h-3.5 w-3.5" /> {t.stop}</button>;
  if (up?.state === 'waiting') return <p className="mt-2 flex flex-wrap gap-3 text-sm text-ink-muted">{t.waiting} {stop}</p>;
  if (up?.state === 'sending') {
    const share = up.file.size ? up.sentBytes / up.file.size : 0;
    const left = up.bytesPerSecond ? (up.file.size - up.sentBytes) / up.bytesPerSecond : 0;
    return (
      <div className="mt-2" data-testid="upload-progress">
        <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-orange to-cyan transition-[width] duration-500" style={{ width: `${share * 100}%` }} /></div>
        <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink-muted"><span dir="auto">{t.sending(num(share, { style: 'percent' }), up.bytesPerSecond ? `${bytes(up.bytesPerSecond)}/s` : '…', up.bytesPerSecond ? toTime(Math.ceil(left)) : '…')}</span>{up.resumed && <span className="text-plasma">{t.resumed}</span>}{stop}</p>
      </div>
    );
  }
  if (up?.state === 'finishing') return <p className="mt-2 flex items-center gap-2 text-sm text-ink-muted"><Spinner className="h-4 w-4" /> {t.finishing}</p>;
  if (up?.state === 'error') return <p className="mt-2 flex flex-wrap gap-3 text-sm text-magenta" role="alert">{errorOf(up.error).text} <button type="button" className={button} onClick={() => studioUploads.retry(e.id)}><RefreshCw className="h-3.5 w-3.5" /> {t.retry}</button>{stop}</p>;
  if (working(e)) return <p className="mt-2 flex items-center gap-2 text-sm text-cyan-200"><Spinner className="h-4 w-4 text-cyan" /> {t.preparing}</p>;
  if (e.video === 'FAILED') {
    const retry = async () => {
      try {
        if (e.upload) await studioApi.retryUpload(e.upload.id);
      } catch (err) {
        toast(errorOf(err).text);
      }
      await reload();
    };
    return <p className="mt-2 flex flex-wrap gap-3 text-sm text-magenta">{t.failed} {e.upload && <button type="button" className={button} onClick={() => void retry()}><RefreshCw className="h-3.5 w-3.5" /> {t.retry}</button>}</p>;
  }
  if (partial(e) && e.upload && up?.state !== 'sent') return <p className="mt-2 text-sm text-plasma">{t.stopped(num(e.upload.percent / 100, { style: 'percent' }), e.upload.fileName)}</p>;
  return e.video === 'READY' ? null : <p className="mt-1 text-sm text-ink-muted">{t.noVideo}</p>;
}

/** A date for an <input type="datetime-local">, in this device's time. */
const localInput = (iso: string | null) => (iso ? new Date(Date.parse(iso) - new Date(iso).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : '');

function EpisodeForm({ episode: e, isSeries, onDone, onDeleteVideo }: { episode: StudioEpisode; isSeries: boolean; onDone: () => Promise<void>; onDeleteVideo?: () => void }) {
  const all = useCreatorsText();
  const t = all.workshop;
  const errorOf = useCreatorError();
  const [v, setV] = useState({ number: String(e.number), title: e.title ?? '', titleAr: e.titleAr ?? '', synopsis: e.synopsis ?? '', publishAt: localInput(e.publishAt) });
  const [times, setTimes] = useState({ introStart: toTime(e.introStart), introEnd: toTime(e.introEnd), outroStart: toTime(e.outroStart), outroEnd: toTime(e.outroEnd) });
  // undefined: as it is.
  const [picture, setPicture] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field?: string }>();
  const save = async (ev: FormEvent) => {
    ev.preventDefault();
    const marks = Object.fromEntries(Object.entries(times).map(([k, x]) => [k, fromTime(x)]));
    if (Object.values(marks).includes(undefined)) return setError({ text: t.badTime, field: 'times' });
    setBusy(true);
    setError(undefined);
    const body: EpisodeInput = { ...marks, title: v.title, titleAr: v.titleAr, synopsis: v.synopsis, publishAt: v.publishAt ? new Date(v.publishAt).toISOString() : null, ...(isSeries ? { number: Number(v.number) } : {}), ...(picture !== undefined ? { thumbnail: picture } : {}) };
    try {
      await studioApi.saveEpisode(e.id, body);
      await onDone();
    } catch (err) {
      setError(errorOf(err));
      setBusy(false);
    }
  };
  const shownPicture = picture === undefined ? (e.customThumbnail ? e.thumbnailUrl : null) : picture;
  return (
    <form onSubmit={(ev) => void save(ev)} noValidate className="mt-4 grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-4 sm:grid-cols-2">
      {isSeries && <Field label={t.number} error={error?.field === 'number' ? error.text : undefined}><TextInput inputMode="numeric" value={v.number} maxLength={4} onChange={(x) => setV({ ...v, number: x.target.value.replace(/\D/g, '') })} /></Field>}
      {!e.live && <Field label={t.premiere} hint={t.premiereCopy}><TextInput type="datetime-local" value={v.publishAt} min={localInput(new Date().toISOString())} onChange={(x) => setV({ ...v, publishAt: x.target.value })} /></Field>}
      {isSeries && <Field label={t.epTitle}><TextInput value={v.title} maxLength={120} dir="auto" onChange={(x) => setV({ ...v, title: x.target.value })} /></Field>}
      {isSeries && <Field label={t.epTitleAr}><TextInput value={v.titleAr} maxLength={120} dir="rtl" onChange={(x) => setV({ ...v, titleAr: x.target.value })} /></Field>}
      {isSeries && <div className="sm:col-span-2"><Field label={t.about}><TextArea value={v.synopsis} maxLength={1500} dir="auto" className="!min-h-[80px]" onChange={(x) => setV({ ...v, synopsis: x.target.value })} /></Field></div>}
      <div>
        <PicturePicker label={t.thumbnail} url={shownPicture} onChange={setPicture} shape="aspect-video w-64 max-w-full rounded-2xl" />
        {!shownPicture && <p className="mt-1.5 text-sm text-ink-dim">{t.autoThumb}</p>}
      </div>
      <fieldset>
        <legend className="label">{t.markers}</legend>
        <p className="mb-3 text-sm text-ink-muted">{t.markersCopy}</p>
        <div className="grid grid-cols-2 gap-3">
          {(['introStart', 'introEnd', 'outroStart', 'outroEnd'] as const).map((k) => <label key={k} className="text-xs text-ink-muted">{t[k]}<TextInput dir="ltr" value={times[k]} maxLength={8} placeholder="1:30" className="mt-1 !py-2" onChange={(x) => setTimes({ ...times, [k]: x.target.value })} /></label>)}
        </div>
      </fieldset>
      {error && error.field !== 'number' && <div className="sm:col-span-2"><Alert>{error.text}</Alert></div>}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button type="submit" disabled={busy} className="btn-primary px-6 py-3">{busy ? <Spinner className="text-void" /> : t.save}</button>
        {onDeleteVideo && <button type="button" onClick={onDeleteVideo} className="btn-danger px-4"><Trash2 className="h-4 w-4" /> {t.deleteVideo}</button>}
      </div>
    </form>
  );
}
