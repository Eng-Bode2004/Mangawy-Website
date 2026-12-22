// Create a group, or change one.
import { Globe, ImagePlus, Lock, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { communityApi, type GroupDetail, type GroupInput, type Visibility } from '@/api/community';
import { useCommunityText } from '@/i18n/community';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { Field, TextArea, TextInput } from '@/components/ui/Field';
import { preparePicture } from '@/lib/images';
import { Dialog, EmojiGrid, GroupIcon, useChatError } from './parts';

export function GroupForm({ group, onClose, onSaved }: { group?: GroupDetail; onClose: () => void; onSaved: (g: GroupDetail) => void }) {
  const t = useCommunityText();
  const say = useChatError();
  const [v, setV] = useState<GroupInput>({ name: group?.name ?? '', description: group?.description ?? '', emoji: group?.emoji ?? '🔥', visibility: group?.visibility ?? 'PUBLIC' });
  const [preview, setPreview] = useState<string | null>(group?.photo ?? null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const local = useRef<string | null>(null);
  useEffect(() => () => void (local.current && URL.revokeObjectURL(local.current)), []);

  const pickPhoto = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try {
      const photo = await preparePicture(f, 800);
      if (local.current) URL.revokeObjectURL(local.current);
      setPreview((local.current = URL.createObjectURL(photo)));
      setV((x) => ({ ...x, photo }));
      setError('');
    } catch (e) {
      setError(say(e));
    } finally {
      setBusy(false);
    }
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      onSaved(await (group ? communityApi.update(group.id, v) : communityApi.create(v)));
    } catch (err) {
      setError(say(err));
      setBusy(false);
    }
  };

  return (
    <Dialog title={group ? t.form.edit : t.form.create} onClose={onClose}>
      <form onSubmit={submit} className="space-y-5">
        <div className="flex items-center gap-4">
          <GroupIcon group={{ id: group?.id ?? 'new', emoji: v.emoji, photo: preview }} size={76} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="chip" onClick={() => file.current?.click()}><ImagePlus className="h-4 w-4" /> {preview ? t.form.changePhoto : t.form.photo}</button>
            {preview && (
              <button type="button" className="chip" onClick={() => { setPreview(null); setV((x) => ({ ...x, photo: null })); }}><Trash2 className="h-4 w-4" /> {t.form.removePhoto}</button>
            )}
          </div>
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void pickPhoto(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
        <Field label={t.form.name}>
          <TextInput required minLength={2} maxLength={60} dir="auto" value={v.name} placeholder={t.form.namePlaceholder} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </Field>
        <Field label={t.form.description}>
          <TextArea maxLength={300} dir="auto" className="!min-h-[76px]" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
        </Field>
        {!preview && (
          <div>
            <span className="label">{t.form.icon}</span>
            <div className="max-h-36 slim-scroll overflow-y-auto rounded-xl border border-white/10 p-2"><EmojiGrid picked={v.emoji} onPick={(emoji) => setV({ ...v, emoji })} /></div>
          </div>
        )}
        <fieldset>
          <legend className="label">{t.form.who}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(['PUBLIC', 'PRIVATE'] as Visibility[]).map((k) => {
              const Icon = k === 'PUBLIC' ? Globe : Lock;
              const on = v.visibility === k;
              return (
                <label key={k} className={`flex cursor-pointer gap-3 rounded-2xl border p-3.5 transition focus-within:ring-2 focus-within:ring-cyan ${on ? 'border-orange/70 bg-orange/10' : 'border-white/10 hover:border-white/25'}`}>
                  <input type="radio" name="visibility" className="sr-only" checked={on} onChange={() => setV({ ...v, visibility: k })} />
                  <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${on ? 'text-orange' : 'text-ink-muted'}`} />
                  <span>
                    <span className="block font-extrabold">{k === 'PUBLIC' ? t.public : t.private}</span>
                    <span className="block text-sm text-ink-muted">{k === 'PUBLIC' ? t.publicHint : t.privateHint}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {group?.visibility === 'PRIVATE' && v.visibility === 'PUBLIC' && <p className="mt-2 text-sm text-plasma">{t.form.openWarning}</p>}
        </fieldset>
        {error && <Alert>{error}</Alert>}
        <button type="submit" disabled={busy || v.name.trim().length < 2} className="btn-primary w-full">{busy ? <Spinner className="!text-void" /> : group ? t.form.save : t.form.submit}</button>
      </form>
    </Dialog>
  );
}
