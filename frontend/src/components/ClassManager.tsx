import { useEffect, useState } from 'react';
import {
  api,
  ClassItem,
  CueCodeLanguage,
  GuidedVideoGeneration,
  NewExtraVideo,
  RegistrationDetail,
} from '../lib/api';
import { formatCountdown } from '../lib/countdown';
import { useLanguage } from '../lib/i18n';
import { parseClockTimestamp } from '../lib/guidedVideo';
import ConfirmDialog from './ConfirmDialog';
import ContentBlocksEditor, { blockToForm, ContentBlockForm } from './ContentBlocksEditor';

interface SubtopicForm {
  id?: string;
  title: string;
  description: string;
  contentBlocks: ContentBlockForm[];
}

interface TopicForm {
  id?: string;
  title: string;
  description: string;
  contentBlocks: ContentBlockForm[];
  subtopics: SubtopicForm[];
}

interface ModuleForm {
  id?: string;
  title: string;
  objective: string;
  project: string;
  topics: TopicForm[];
}

type ExtraVideoForm = Omit<NewExtraVideo, 'pdfUrl' | 'pdfName' | 'imageUrl' | 'imageName'> & {
  pdfUrl: string;
  pdfName: string;
  imageUrl: string;
  imageName: string;
  pdfFile?: File | null;
  imageFile?: File | null;
  pdfRemoved?: boolean;
  imageRemoved?: boolean;
};

function emptyExtraVideo(): ExtraVideoForm {
  return {
    title: '',
    url: '',
    notes: '',
    pdfUrl: '',
    pdfName: '',
    imageUrl: '',
    imageName: '',
    pdfFile: null,
    imageFile: null,
    pdfRemoved: false,
    imageRemoved: false,
  };
}

function emptySubtopic(): SubtopicForm {
  return { title: '', description: '', contentBlocks: [] };
}

function emptyTopic(): TopicForm {
  return { title: '', description: '', contentBlocks: [], subtopics: [] };
}

function emptyModule(): ModuleForm {
  return { title: '', objective: '', project: '', topics: [emptyTopic()] };
}

function emptyForm() {
  return {
    title: '',
    description: '',
    imageUrl: '',
    coverFile: null as File | null,
    videoUrl: '',
    videoNotes: '',
    videoPdfUrl: '',
    videoPdfName: '',
    videoResourceImageUrl: '',
    videoResourceImageName: '',
    videoPdfFile: null as File | null,
    videoImageFile: null as File | null,
    videoPdfRemoved: false,
    videoImageRemoved: false,
    extraVideos: [emptyExtraVideo()] as ExtraVideoForm[],
    curriculumModules: [] as ModuleForm[],
    classDate: '',
    zoomLink: '',
    price: '',
    language: '' as '' | 'en' | 'fr' | 'ht',
    allowedEmails: [''] as string[],
  };
}

async function resolveResourceUrl(
  file: File | null | undefined,
  existingUrl: string | undefined,
  removed?: boolean,
): Promise<string | null | undefined> {
  if (file) return (await api.uploadClassResource(file)).url;
  if (removed) return null;
  return existingUrl || undefined;
}

function resolveResourceName(name: string, removed?: boolean): string | null | undefined {
  if (removed) return null;
  return name.trim() || undefined;
}

// Convert an ISO date string to the local "YYYY-MM-DDTHH:mm" format a
// datetime-local input expects, using the browser's local timezone.
function toDatetimeLocal(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}


export default function ClassManager({
  isPaid,
  heading,
  listHeading,
  emptyStateLabel,
  classes,
  onChanged,
}: {
  isPaid: boolean;
  heading: string;
  listHeading: string;
  emptyStateLabel: string;
  classes: ClassItem[];
  onChanged: () => void;
}) {
  const { t } = useLanguage();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [coverPreview, setCoverPreview] = useState('');
  useEffect(() => {
    if (!form.coverFile) { setCoverPreview(''); return; }
    const url = URL.createObjectURL(form.coverFile);
    setCoverPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [form.coverFile]);
  const [error, setError] = useState('');
  const [pendingDelete, setPendingDelete] = useState<ClassItem | null>(null);
  const [expandedClassId, setExpandedClassId] = useState<string | null>(null);
  const [registrantsByClass, setRegistrantsByClass] = useState<Record<string, RegistrationDetail[]>>({});
  const [loadingRegistrants, setLoadingRegistrants] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const toggleRegistrants = async (classId: string) => {
    if (expandedClassId === classId) {
      setExpandedClassId(null);
      return;
    }
    setExpandedClassId(classId);
    if (!registrantsByClass[classId]) {
      setLoadingRegistrants(classId);
      try {
        const list = await api.listRegistrations(classId);
        setRegistrantsByClass((current) => ({ ...current, [classId]: list }));
      } finally {
        setLoadingRegistrants(null);
      }
    }
  };

  const startEdit = (c: ClassItem) => {
    setEditingId(c.id);
    setError('');
    setForm({
      title: c.title,
      description: c.description,
      imageUrl: c.imageUrl,
      coverFile: null,
      videoUrl: c.videoUrl ?? '',
      videoNotes: c.videoNotes ?? '',
      videoPdfUrl: c.videoPdfUrl ?? '',
      videoPdfName: c.videoPdfName ?? '',
      videoResourceImageUrl: c.videoResourceImageUrl ?? '',
      videoResourceImageName: c.videoResourceImageName ?? '',
      videoPdfFile: null,
      videoImageFile: null,
      videoPdfRemoved: false,
      videoImageRemoved: false,
      extraVideos: c.extraVideos?.length
        ? c.extraVideos.map((v) => ({
            id: v.id,
            title: v.title,
            url: v.url,
            notes: v.notes ?? '',
            pdfUrl: v.pdfUrl ?? '',
            pdfName: v.pdfName ?? '',
            imageUrl: v.imageUrl ?? '',
            imageName: v.imageName ?? '',
            pdfFile: null,
            imageFile: null,
            pdfRemoved: false,
            imageRemoved: false,
          }))
        : [emptyExtraVideo()],
      curriculumModules: c.curriculumModules?.length
        ? c.curriculumModules.map((m) => ({
            id: m.id,
            title: m.title ?? '',
            objective: m.objective ?? '',
            project: m.project ?? '',
            topics: m.topics.length
              ? m.topics.map((t) => ({
                  id: t.id,
                  title: t.title ?? '',
                  description: t.description ?? '',
                  contentBlocks: (t.contentBlocks ?? []).map(blockToForm),
                  subtopics: (t.subtopics ?? []).map((st) => ({
                    id: st.id,
                    title: st.title ?? '',
                    description: st.description ?? '',
                    contentBlocks: (st.contentBlocks ?? []).map(blockToForm),
                  })),
                }))
              : [emptyTopic()],
          }))
        : [],
      classDate: toDatetimeLocal(c.classDate),
      zoomLink: c.zoomLink ?? '',
      price: c.priceCents != null ? (c.priceCents / 100).toString() : '',
      language: c.language ?? '',
      allowedEmails: c.allowedEmails?.length ? c.allowedEmails : [''],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setError('');
    setForm(emptyForm());
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const [videoPdfUrl, videoResourceImageUrl] = await Promise.all([
        resolveResourceUrl(form.videoPdfFile, form.videoPdfUrl, form.videoPdfRemoved),
        resolveResourceUrl(form.videoImageFile, form.videoResourceImageUrl, form.videoImageRemoved),
      ]);
      const videoPdfName = resolveResourceName(form.videoPdfName, form.videoPdfRemoved);
      const videoResourceImageName = resolveResourceName(form.videoResourceImageName, form.videoImageRemoved);

      const extraVideos = (
        await Promise.all(
          form.extraVideos.map(async (v) => ({
            id: v.id,
            title: v.title.trim(),
            url: v.url.trim(),
            notes: (v.notes ?? '').trim(),
            pdfUrl: await resolveResourceUrl(v.pdfFile, v.pdfUrl, v.pdfRemoved),
            pdfName: resolveResourceName(v.pdfName, v.pdfRemoved),
            imageUrl: await resolveResourceUrl(v.imageFile, v.imageUrl, v.imageRemoved),
            imageName: resolveResourceName(v.imageName, v.imageRemoved),
          })),
        )
      )
        .filter((v) => v.url)
        .map((v, i) => ({
          id: v.id,
          title: v.title || `Video ${i + 2}`,
          url: v.url,
          notes: v.notes || undefined,
          pdfUrl: v.pdfUrl,
          pdfName: v.pdfName,
          imageUrl: v.imageUrl,
          imageName: v.imageName,
        }));

      // Shared by a topic's own contentBlocks and each of its subtopics' —
      // converts one ContentBlockForm into the trimmed payload shape the
      // backend DTO expects.
      const blocksToPayload = (blocks: ContentBlockForm[]) =>
        blocks
          .map((b) => ({
            id: b.id,
            type: b.type,
            content: b.content.trim() || undefined,
            label: b.label.trim() || undefined,
            ...(b.type === 'ai_teacher'
              ? {
                  language: (b.language || undefined) as 'en' | 'fr' | 'ht' | undefined,
                  voice: b.voice.trim() || undefined,
                  rate: b.rate.trim() ? parseFloat(b.rate) : undefined,
                  avatarStyle: b.avatarStyle || undefined,
                  instructions: b.instructions.trim() || undefined,
                  showScript: b.showScript,
                }
              : {}),
            ...(b.type === 'video'
              ? {
                  guidedTeacherEnabled: b.guidedTeacherEnabled,
                  guidedTeacherCues: b.guidedTeacherCues
                    .map((cue) => ({
                      id: cue.id,
                      timestampSeconds: parseClockTimestamp(cue.timestamp) ?? 0,
                      script: cue.script.trim(),
                      language: (cue.language || undefined) as 'en' | 'fr' | 'ht' | undefined,
                      voice: cue.voice.trim() || undefined,
                      rate: cue.rate.trim() ? parseFloat(cue.rate) : undefined,
                      code: cue.code.trim() || undefined,
                      codeLanguage: (cue.code.trim() ? cue.codeLanguage || undefined : undefined) as
                        | CueCodeLanguage
                        | undefined,
                    }))
                    .filter((cue) => cue.script),
                }
              : {}),
          }))
          // A divider needs no content to be meaningful, and neither does a
          // video block once the Automatic Coding Video Generator exists —
          // its MP4 comes from guidedVideoGeneration, not a manually-entered
          // URL, so an auto-generated video block legitimately has an empty
          // Video URL and must not be silently dropped here.
          .filter((b) => b.type === 'divider' || b.type === 'video' || b.content);

      const curriculumModules = form.curriculumModules
        .map((m) => ({
          id: m.id,
          title: m.title.trim() || undefined,
          objective: m.objective.trim() || undefined,
          project: m.project.trim() || undefined,
          topics: m.topics
            .map((t) => ({
              id: t.id,
              title: t.title.trim() || undefined,
              description: t.description.trim() || undefined,
              contentBlocks: blocksToPayload(t.contentBlocks),
              subtopics: t.subtopics
                .map((st) => ({
                  id: st.id,
                  title: st.title.trim() || undefined,
                  description: st.description.trim() || undefined,
                  contentBlocks: blocksToPayload(st.contentBlocks),
                }))
                .filter((st) => st.title || st.description || st.contentBlocks.length),
            }))
            .filter((t) => t.title || t.description || t.contentBlocks.length || t.subtopics.length),
        }))
        .filter((m) => m.title || m.objective || m.project || m.topics.length);

      const payload = {
        title: form.title,
        description: form.description,
        imageUrl: form.coverFile ? (await api.uploadClassResource(form.coverFile)).url : form.imageUrl.trim(),
        // The datetime-local input has no timezone attached — resolve it
        // against the browser's own timezone before sending, so the server
        // (which may run in a different timezone) can't reinterpret it.
        classDate: form.classDate ? new Date(form.classDate).toISOString() : undefined,
        // Blank always means "remove it" for these plain text fields — they
        // have no separate "untouched" state like the file uploads below,
        // so null (clear) vs undefined (leave alone) has no purpose.
        zoomLink: form.zoomLink.trim() || null,
        videoUrl: form.videoUrl.trim() || null,
        videoNotes: form.videoNotes.trim() || null,
        videoPdfUrl,
        videoPdfName,
        videoResourceImageUrl,
        videoResourceImageName,
        // Always sent as a real array (even when empty), unlike
        // curriculumModules below — the backend only overwrites
        // extraVideos when the field is present at all (falsy/undefined
        // means "leave alone"), so collapsing an intentionally-emptied
        // list to `undefined` here would silently leave deleted videos
        // stuck in the saved class data instead of actually removing them.
        extraVideos,
        curriculumModules: curriculumModules.length ? curriculumModules : undefined,
        isPaid,
        language: form.language || null,
        ...(isPaid
          ? {
              allowedEmails: form.allowedEmails.map((e) => e.trim()).filter(Boolean),
              priceCents: form.price.trim() ? Math.round(parseFloat(form.price) * 100) : null,
            }
          : {}),
      };
      if (editingId) {
        await api.updateClass(editingId, payload);
      } else {
        await api.createClass(payload);
      }
      setEditingId(null);
      setForm(emptyForm());
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save class');
    } finally {
      setSaving(false);
    }
  };

  const togglePast = async (c: ClassItem) => {
    await api.markPast(c.id, !c.isPast);
    onChanged();
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    await api.deleteClass(pendingDelete.id);
    if (editingId === pendingDelete.id) cancelEdit();
    setPendingDelete(null);
    onChanged();
  };

  const upcomingCount = classes.filter((c) => !c.isPast).length;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 grid md:grid-cols-[320px_1fr] gap-6 md:gap-10">
      <form onSubmit={submit} className="bg-surface border border-line rounded-sm p-5 h-fit md:sticky md:top-24">
        <div className="flex items-center justify-between mb-1">
          <h2 className="font-display text-xl text-ink">
            {editingId ? 'Edit class' : heading}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="text-xs font-mono text-ink/50 hover:text-ink"
            >
              Cancel
            </button>
          )}
        </div>
        <p className="text-xs text-ink/50 mb-4">
          {editingId
            ? 'Changes are saved to the live class page.'
            : isPaid
              ? 'Publishes immediately, but only granted emails can register.'
              : 'Publishes immediately to the public site.'}
        </p>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
              Title
            </label>
            <input
              required
              placeholder="Advanced React Patterns"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
              Description
            </label>
            <textarea
              required
              placeholder="What will people learn?"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input h-24"
            />
          </div>
          <div>
            <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
              Course image
            </label>
            <div className="rounded-xl border border-dashed border-amber/60 p-4 text-center">
              <label className="block cursor-pointer rounded-lg bg-amber px-4 py-3 font-semibold text-midnight">
                Upload image
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={saving} onChange={e=>{
                  const file=e.target.files?.[0]; e.target.value='';
                  if(!file)return;
                  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){setError('Choose a JPG, PNG or WEBP image up to 5 MB.');return;}
                  setError('');setForm(current=>({...current,coverFile:file}));
                }} />
              </label>
              <p className="mt-2 text-xs text-ink/60">JPG, PNG, WEBP · Max 5 MB</p>
              {form.coverFile && <div className="mt-2 text-sm text-ink">{form.coverFile.name} <button type="button" disabled={saving} className="underline" onClick={()=>setForm(current=>({...current,coverFile:null}))}>Remove</button></div>}
            </div>
            <p className="my-2 text-center text-xs text-ink/50">— OR —</p>
            <input required={!form.coverFile} placeholder="Image URL (https://…)" value={form.imageUrl} disabled={saving} onChange={e=>setForm(current=>({...current,imageUrl:e.target.value,coverFile:null}))} className="input" />
            {(coverPreview || form.imageUrl) && <img key={coverPreview || form.imageUrl} src={coverPreview || form.imageUrl} alt="Course image preview" className="mt-2 w-full rounded-lg border border-line object-contain max-h-64" onError={e=>{e.currentTarget.style.display='none';}} />}
          </div>
          <div>
            <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
              Marketing video URL <span className="normal-case text-ink/30">(optional)</span>
            </label>
            <input
              placeholder="YouTube, Vimeo, or direct .mp4 link"
              value={form.videoUrl}
              onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
              className="input"
            />
            <p className="text-[11px] text-ink/40 mt-1">
              Shown instead of the image on the class page when set.
            </p>
          </div>
          <div>
            <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
              Study notes for this video{' '}
              <span className="normal-case text-ink/30">(optional)</span>
            </label>
            <textarea
              placeholder="Documentation, links, or reading material for students to study alongside the video"
              value={form.videoNotes}
              onChange={(e) => setForm({ ...form, videoNotes: e.target.value })}
              className="input h-20"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
                PDF <span className="normal-case text-ink/30">(optional)</span>
              </label>
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) =>
                  setForm({
                    ...form,
                    videoPdfFile: e.target.files?.[0] ?? null,
                    videoPdfRemoved: false,
                  })
                }
                className="input text-xs file:mr-2"
              />
              {(form.videoPdfFile || (form.videoPdfUrl && !form.videoPdfRemoved)) && (
                <>
                  <p className="text-[11px] text-sage mt-1">
                    ✓ {form.videoPdfFile?.name ?? 'PDF attached'}
                  </p>
                  <div className="flex items-center gap-1 mt-1">
                    <input
                      placeholder="Label (optional)"
                      value={form.videoPdfName}
                      onChange={(e) => setForm({ ...form, videoPdfName: e.target.value })}
                      className="input text-xs py-1 flex-1"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          videoPdfFile: null,
                          videoPdfUrl: '',
                          videoPdfName: '',
                          videoPdfRemoved: true,
                        })
                      }
                      className="text-[11px] text-coral hover:underline flex-shrink-0"
                    >
                      ✕ Remove
                    </button>
                  </div>
                </>
              )}
            </div>
            <div>
              <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
                Picture <span className="normal-case text-ink/30">(optional)</span>
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) =>
                  setForm({
                    ...form,
                    videoImageFile: e.target.files?.[0] ?? null,
                    videoImageRemoved: false,
                  })
                }
                className="input text-xs file:mr-2"
              />
              {(form.videoImageFile || (form.videoResourceImageUrl && !form.videoImageRemoved)) && (
                <>
                  <p className="text-[11px] text-sage mt-1">
                    ✓ {form.videoImageFile?.name ?? 'Picture attached'}
                  </p>
                  <div className="flex items-center gap-1 mt-1">
                    <input
                      placeholder="Label (optional)"
                      value={form.videoResourceImageName}
                      onChange={(e) => setForm({ ...form, videoResourceImageName: e.target.value })}
                      className="input text-xs py-1 flex-1"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          videoImageFile: null,
                          videoResourceImageUrl: '',
                          videoResourceImageName: '',
                          videoImageRemoved: true,
                        })
                      }
                      className="text-[11px] text-coral hover:underline flex-shrink-0"
                    >
                      ✕ Remove
                    </button>
                  </div>
                </>
              )}
            </div>
            <p className="col-span-2 text-[11px] text-ink/40">
              Downloadable resources for students, shown with the main video.
            </p>
          </div>
          <div>
            <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
              Additional videos <span className="normal-case text-ink/30">(optional)</span>
            </label>
            <div className="space-y-3">
              {form.extraVideos.map((video, i) => (
                <div key={i} className="border border-line rounded-sm p-3 space-y-1.5">
                  <p className="text-[11px] font-mono uppercase tracking-wide text-ink/40 mb-0.5">
                    Additional video {i + 1}
                  </p>
                  <div className="flex-1 space-y-1.5">
                    <input
                      placeholder={`Title (e.g. "Behind the scenes")`}
                      value={video.title}
                      onChange={(e) => {
                        const next = [...form.extraVideos];
                        next[i] = { ...next[i], title: e.target.value };
                        setForm({ ...form, extraVideos: next });
                      }}
                      className="input"
                    />
                    <input
                      placeholder="YouTube, Vimeo, or direct .mp4 link"
                      value={video.url}
                      onChange={(e) => {
                        const next = [...form.extraVideos];
                        next[i] = { ...next[i], url: e.target.value };
                        setForm({ ...form, extraVideos: next });
                      }}
                      className="input"
                    />
                    <textarea
                      placeholder="Study notes for this video (optional)"
                      value={video.notes ?? ''}
                      onChange={(e) => {
                        const next = [...form.extraVideos];
                        next[i] = { ...next[i], notes: e.target.value };
                        setForm({ ...form, extraVideos: next });
                      }}
                      className="input h-16 text-sm"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <input
                          type="file"
                          accept="application/pdf"
                          onChange={(e) => {
                            const next = [...form.extraVideos];
                            next[i] = {
                              ...next[i],
                              pdfFile: e.target.files?.[0] ?? null,
                              pdfRemoved: false,
                            };
                            setForm({ ...form, extraVideos: next });
                          }}
                          className="input text-xs file:mr-2"
                        />
                        {(video.pdfFile || (video.pdfUrl && !video.pdfRemoved)) && (
                          <>
                            <p className="text-[11px] text-sage mt-1">
                              ✓ {video.pdfFile?.name ?? 'PDF attached'}
                            </p>
                            <div className="flex items-center gap-1 mt-1">
                              <input
                                placeholder="Label (optional)"
                                value={video.pdfName}
                                onChange={(e) => {
                                  const next = [...form.extraVideos];
                                  next[i] = { ...next[i], pdfName: e.target.value };
                                  setForm({ ...form, extraVideos: next });
                                }}
                                className="input text-xs py-1 flex-1"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...form.extraVideos];
                                  next[i] = {
                                    ...next[i],
                                    pdfFile: null,
                                    pdfUrl: '',
                                    pdfName: '',
                                    pdfRemoved: true,
                                  };
                                  setForm({ ...form, extraVideos: next });
                                }}
                                className="text-[11px] text-coral hover:underline flex-shrink-0"
                              >
                                ✕ Remove
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                      <div>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const next = [...form.extraVideos];
                            next[i] = {
                              ...next[i],
                              imageFile: e.target.files?.[0] ?? null,
                              imageRemoved: false,
                            };
                            setForm({ ...form, extraVideos: next });
                          }}
                          className="input text-xs file:mr-2"
                        />
                        {(video.imageFile || (video.imageUrl && !video.imageRemoved)) && (
                          <>
                            <p className="text-[11px] text-sage mt-1">
                              ✓ {video.imageFile?.name ?? 'Picture attached'}
                            </p>
                            <div className="flex items-center gap-1 mt-1">
                              <input
                                placeholder="Label (optional)"
                                value={video.imageName}
                                onChange={(e) => {
                                  const next = [...form.extraVideos];
                                  next[i] = { ...next[i], imageName: e.target.value };
                                  setForm({ ...form, extraVideos: next });
                                }}
                                className="input text-xs py-1 flex-1"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...form.extraVideos];
                                  next[i] = {
                                    ...next[i],
                                    imageFile: null,
                                    imageUrl: '',
                                    imageName: '',
                                    imageRemoved: true,
                                  };
                                  setForm({ ...form, extraVideos: next });
                                }}
                                className="text-[11px] text-coral hover:underline flex-shrink-0"
                              >
                                ✕ Remove
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        extraVideos: form.extraVideos.filter((_, j) => j !== i),
                      })
                    }
                    aria-label={`Remove additional video ${i + 1}`}
                    className="btn-danger-outline text-xs px-3 py-1.5"
                  >
                    🗑 Remove video
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  extraVideos: [...form.extraVideos, emptyExtraVideo()],
                })
              }
              className="text-xs font-semibold text-amber hover:text-coral mt-2"
            >
              + Add another video
            </button>
            <p className="text-[11px] text-ink/40 mt-1">
              Appear as an expandable section below the main video on the class page.
            </p>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
              Course content <span className="normal-case text-ink/30">(optional)</span>
            </label>
            <p className="text-[11px] text-ink/40 mb-2">
              Organize the course into modules → topics → lesson content. Module/topic titles
              and descriptions are shown publicly as a curriculum preview. The lesson content
              inside each topic (text, video, etc.) stays protected until a student registers
              or unlocks the class.
            </p>
            <div className="space-y-3">
              {form.curriculumModules.map((mod, mi) => (
                <div key={mi} className="border border-line rounded-sm p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono uppercase tracking-wide text-amber">
                      M{mi + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={mi === 0}
                        onClick={() => {
                          const next = [...form.curriculumModules];
                          [next[mi - 1], next[mi]] = [next[mi], next[mi - 1]];
                          setForm({ ...form, curriculumModules: next });
                        }}
                        aria-label="Move module up"
                        className="btn-outline text-xs px-2 py-0.5 disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={mi === form.curriculumModules.length - 1}
                        onClick={() => {
                          const next = [...form.curriculumModules];
                          [next[mi + 1], next[mi]] = [next[mi], next[mi + 1]];
                          setForm({ ...form, curriculumModules: next });
                        }}
                        aria-label="Move module down"
                        className="btn-outline text-xs px-2 py-0.5 disabled:opacity-30"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            curriculumModules: form.curriculumModules.filter((_, j) => j !== mi),
                          })
                        }
                        aria-label="Remove this module"
                        className="btn-danger-outline text-xs px-2 py-0.5"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  <input
                    placeholder="Module title (e.g. Web Development Fundamentals)"
                    value={mod.title}
                    onChange={(e) => {
                      const next = [...form.curriculumModules];
                      next[mi] = { ...next[mi], title: e.target.value };
                      setForm({ ...form, curriculumModules: next });
                    }}
                    className="input"
                  />
                  <textarea
                    placeholder="Objective (optional)"
                    value={mod.objective}
                    onChange={(e) => {
                      const next = [...form.curriculumModules];
                      next[mi] = { ...next[mi], objective: e.target.value };
                      setForm({ ...form, curriculumModules: next });
                    }}
                    className="input h-16 text-sm"
                  />

                  <div className="space-y-2">
                    <p className="text-[11px] font-mono uppercase tracking-wide text-ink/40">
                      Topics
                    </p>
                    {mod.topics.map((topic, ti) => (
                      <div key={ti} className="border border-line/70 rounded-sm p-2.5 space-y-2 bg-chalk">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-mono text-ink/40">Topic {ti + 1}</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={ti === 0}
                              onClick={() => {
                                const next = [...form.curriculumModules];
                                const topics = [...next[mi].topics];
                                [topics[ti - 1], topics[ti]] = [topics[ti], topics[ti - 1]];
                                next[mi] = { ...next[mi], topics };
                                setForm({ ...form, curriculumModules: next });
                              }}
                              aria-label="Move topic up"
                              className="btn-outline text-xs px-2 py-0.5 disabled:opacity-30"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              disabled={ti === mod.topics.length - 1}
                              onClick={() => {
                                const next = [...form.curriculumModules];
                                const topics = [...next[mi].topics];
                                [topics[ti + 1], topics[ti]] = [topics[ti], topics[ti + 1]];
                                next[mi] = { ...next[mi], topics };
                                setForm({ ...form, curriculumModules: next });
                              }}
                              aria-label="Move topic down"
                              className="btn-outline text-xs px-2 py-0.5 disabled:opacity-30"
                            >
                              ↓
                            </button>
                            {mod.topics.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...form.curriculumModules];
                                  next[mi] = {
                                    ...next[mi],
                                    topics: next[mi].topics.filter((_, j) => j !== ti),
                                  };
                                  setForm({ ...form, curriculumModules: next });
                                }}
                                aria-label="Remove this topic"
                                className="btn-danger-outline text-xs px-2 py-0.5"
                              >
                                ✕
                              </button>
                            )}
                          </div>
                        </div>
                        <input
                          placeholder="Topic title (e.g. Introduction to HTML)"
                          value={topic.title}
                          onChange={(e) => {
                            const next = [...form.curriculumModules];
                            const topics = [...next[mi].topics];
                            topics[ti] = { ...topics[ti], title: e.target.value };
                            next[mi] = { ...next[mi], topics };
                            setForm({ ...form, curriculumModules: next });
                          }}
                          className="input text-sm"
                        />
                        <textarea
                          placeholder="Topic description (optional)"
                          value={topic.description}
                          onChange={(e) => {
                            const next = [...form.curriculumModules];
                            const topics = [...next[mi].topics];
                            topics[ti] = { ...topics[ti], description: e.target.value };
                            next[mi] = { ...next[mi], topics };
                            setForm({ ...form, curriculumModules: next });
                          }}
                          className="input h-12 text-sm"
                        />

                        <ContentBlocksEditor
                          classId={editingId ?? undefined}
                          blocks={topic.contentBlocks}
                          onChange={(update) => {
                            setForm((prev) => {
                              const next = [...prev.curriculumModules];
                              const topics = [...next[mi].topics];
                              const currentBlocks = topics[ti].contentBlocks;
                              const newBlocks = typeof update === 'function' ? update(currentBlocks) : update;
                              topics[ti] = { ...topics[ti], contentBlocks: newBlocks };
                              next[mi] = { ...next[mi], topics };
                              return { ...prev, curriculumModules: next };
                            });
                          }}
                        />

                        <div className="space-y-2 border-t border-line/50 pt-2">
                          <p className="text-[10px] font-mono uppercase tracking-wide text-ink/40">
                            Subtopics
                          </p>
                          {topic.subtopics.map((subtopic, si) => (
                            <div key={si} className="border border-line/70 rounded-sm p-2 space-y-1.5 bg-surface">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-mono text-ink/40">Subtopic {si + 1}</span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={si === 0}
                                    onClick={() => {
                                      const next = [...form.curriculumModules];
                                      const topics = [...next[mi].topics];
                                      const subtopics = [...topics[ti].subtopics];
                                      [subtopics[si - 1], subtopics[si]] = [subtopics[si], subtopics[si - 1]];
                                      topics[ti] = { ...topics[ti], subtopics };
                                      next[mi] = { ...next[mi], topics };
                                      setForm({ ...form, curriculumModules: next });
                                    }}
                                    aria-label="Move subtopic up"
                                    className="btn-outline text-xs px-2 py-0.5 disabled:opacity-30"
                                  >
                                    ↑
                                  </button>
                                  <button
                                    type="button"
                                    disabled={si === topic.subtopics.length - 1}
                                    onClick={() => {
                                      const next = [...form.curriculumModules];
                                      const topics = [...next[mi].topics];
                                      const subtopics = [...topics[ti].subtopics];
                                      [subtopics[si + 1], subtopics[si]] = [subtopics[si], subtopics[si + 1]];
                                      topics[ti] = { ...topics[ti], subtopics };
                                      next[mi] = { ...next[mi], topics };
                                      setForm({ ...form, curriculumModules: next });
                                    }}
                                    aria-label="Move subtopic down"
                                    className="btn-outline text-xs px-2 py-0.5 disabled:opacity-30"
                                  >
                                    ↓
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = [...form.curriculumModules];
                                      const topics = [...next[mi].topics];
                                      topics[ti] = {
                                        ...topics[ti],
                                        subtopics: topics[ti].subtopics.filter((_, j) => j !== si),
                                      };
                                      next[mi] = { ...next[mi], topics };
                                      setForm({ ...form, curriculumModules: next });
                                    }}
                                    aria-label="Remove this subtopic"
                                    className="btn-danger-outline text-xs px-2 py-0.5"
                                  >
                                    ✕
                                  </button>
                                </div>
                              </div>
                              <input
                                placeholder="Subtopic title (e.g. Flex Container)"
                                value={subtopic.title}
                                onChange={(e) => {
                                  const next = [...form.curriculumModules];
                                  const topics = [...next[mi].topics];
                                  const subtopics = [...topics[ti].subtopics];
                                  subtopics[si] = { ...subtopics[si], title: e.target.value };
                                  topics[ti] = { ...topics[ti], subtopics };
                                  next[mi] = { ...next[mi], topics };
                                  setForm({ ...form, curriculumModules: next });
                                }}
                                className="input text-sm"
                              />
                              <textarea
                                placeholder="Subtopic description (optional)"
                                value={subtopic.description}
                                onChange={(e) => {
                                  const next = [...form.curriculumModules];
                                  const topics = [...next[mi].topics];
                                  const subtopics = [...topics[ti].subtopics];
                                  subtopics[si] = { ...subtopics[si], description: e.target.value };
                                  topics[ti] = { ...topics[ti], subtopics };
                                  next[mi] = { ...next[mi], topics };
                                  setForm({ ...form, curriculumModules: next });
                                }}
                                className="input h-10 text-sm"
                              />
                              <ContentBlocksEditor
                                classId={editingId ?? undefined}
                                blocks={subtopic.contentBlocks}
                                onChange={(update) => {
                                  setForm((prev) => {
                                    const next = [...prev.curriculumModules];
                                    const topics = [...next[mi].topics];
                                    const subtopics = [...topics[ti].subtopics];
                                    const currentBlocks = subtopics[si].contentBlocks;
                                    const newBlocks =
                                      typeof update === 'function' ? update(currentBlocks) : update;
                                    subtopics[si] = { ...subtopics[si], contentBlocks: newBlocks };
                                    topics[ti] = { ...topics[ti], subtopics };
                                    next[mi] = { ...next[mi], topics };
                                    return { ...prev, curriculumModules: next };
                                  });
                                }}
                              />
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...form.curriculumModules];
                              const topics = [...next[mi].topics];
                              topics[ti] = {
                                ...topics[ti],
                                subtopics: [...topics[ti].subtopics, emptySubtopic()],
                              };
                              next[mi] = { ...next[mi], topics };
                              setForm({ ...form, curriculumModules: next });
                            }}
                            className="text-xs font-semibold text-amber hover:text-coral"
                          >
                            + Add subtopic
                          </button>
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...form.curriculumModules];
                        next[mi] = { ...next[mi], topics: [...next[mi].topics, emptyTopic()] };
                        setForm({ ...form, curriculumModules: next });
                      }}
                      className="text-xs font-semibold text-amber hover:text-coral"
                    >
                      + Add topic
                    </button>
                  </div>

                  <textarea
                    placeholder="Project / practical exercise (optional)"
                    value={mod.project}
                    onChange={(e) => {
                      const next = [...form.curriculumModules];
                      next[mi] = { ...next[mi], project: e.target.value };
                      setForm({ ...form, curriculumModules: next });
                    }}
                    className="input h-16 text-sm"
                  />
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  curriculumModules: [...form.curriculumModules, emptyModule()],
                })
              }
              className="text-xs font-semibold text-amber hover:text-coral mt-2"
            >
              + Add module
            </button>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
              Date &amp; time <span className="normal-case text-ink/30">(optional)</span>
            </label>
            <input
              type="datetime-local"
              value={form.classDate}
              onChange={(e) => setForm({ ...form, classDate: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
              Zoom link <span className="normal-case text-ink/30">(optional)</span>
            </label>
            <input
              placeholder="https://zoom.us/j/…"
              value={form.zoomLink}
              onChange={(e) => setForm({ ...form, zoomLink: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
              Audience language
            </label>
            <select
              required
              value={form.language}
              onChange={(e) => setForm({ ...form, language: e.target.value as typeof form.language })}
              className="input"
            >
              <option value="" disabled>
                Choose a language…
              </option>
              <option value="en">English</option>
              <option value="fr">French</option>
              <option value="ht">Creole</option>
            </select>
            <p className="text-[11px] text-ink/40 mt-1">
              This class only shows to visitors browsing the site in this language — never in
              the other two.
            </p>
          </div>

          {isPaid && (
            <div>
              <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
                Price (USD) <span className="normal-case text-ink/30">(optional)</span>
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="49.99"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="input"
              />
              <p className="text-[11px] text-ink/40 mt-1">
                If set, students can pay with card or PayPal to unlock this class themselves.
                Leave blank to only grant access manually via the email list below.
              </p>
            </div>
          )}

          {isPaid && (
            <div>
              <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
                Emails allowed to access this class
              </label>
              <div className="space-y-1.5">
                {form.allowedEmails.map((email, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <input
                      type="email"
                      placeholder="student@example.com"
                      value={email}
                      onChange={(e) => {
                        const next = [...form.allowedEmails];
                        next[i] = e.target.value;
                        setForm({ ...form, allowedEmails: next });
                      }}
                      className="input flex-1"
                    />
                    {form.allowedEmails.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            allowedEmails: form.allowedEmails.filter((_, j) => j !== i),
                          })
                        }
                        aria-label="Remove this email"
                        className="btn-outline text-xs px-2.5 flex-shrink-0"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm({ ...form, allowedEmails: [...form.allowedEmails, ''] })
                }
                className="text-xs font-semibold text-amber hover:text-coral mt-2"
              >
                + Add another email
              </button>
              <p className="text-[11px] text-ink/40 mt-1">
                Only these emails can register to unlock this class.
              </p>
            </div>
          )}

          {error && <p className="text-coral text-xs">{error}</p>}
          <button disabled={saving} className="btn-primary w-full text-sm">
            {saving ? 'Saving…' : editingId ? 'Save changes' : isPaid ? 'Publish paid class' : 'Publish class'}
          </button>
        </div>
      </form>

      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl text-ink">{listHeading}</h2>
          <span className="text-xs font-mono text-ink/50">
            {upcomingCount} upcoming · {classes.length} total
          </span>
        </div>
        <div className="space-y-3">
          {classes.map((c) => (
            <div
              key={c.id}
              className={`bg-surface border rounded-sm p-4 transition-colors ${
                editingId === c.id ? 'border-amber' : 'border-line hover:border-ink/20'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={c.imageUrl}
                    alt=""
                    className="w-14 h-14 sm:w-16 sm:h-16 object-cover rounded-sm border border-line flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-ink truncate">{c.title}</p>
                    <p className="text-xs text-ink/50 font-mono mt-0.5">
                      {c.classDate
                        ? new Date(c.classDate).toLocaleString('en-US', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })
                        : 'No fixed date'}
                      {' · '}
                      {c.registrationCount} registered
                      {c.isPast && <span className="text-sage"> · PAST</span>}
                    </p>
                    {!c.isPast && c.classDate && (
                      <p className="text-xs text-amber font-mono mt-0.5">
                        {formatCountdown(c.classDate, now, t)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:flex-shrink-0 flex-wrap">
                  <button
                    onClick={() => toggleRegistrants(c.id)}
                    className="btn-outline text-xs px-2 py-1 flex-1 sm:flex-initial"
                  >
                    {expandedClassId === c.id ? 'Hide' : 'Registrants'}
                  </button>
                  <button
                    onClick={() => startEdit(c)}
                    className="btn-outline text-xs px-2 py-1 flex-1 sm:flex-initial"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => togglePast(c)}
                    className="btn-outline text-xs px-2 py-1 flex-1 sm:flex-initial"
                  >
                    {c.isPast ? 'Mark upcoming' : 'Mark past'}
                  </button>
                  <button
                    onClick={() => setPendingDelete(c)}
                    className="btn-danger-outline text-xs px-2 py-1 flex-1 sm:flex-initial"
                  >
                    Delete
                  </button>
                </div>
              </div>

              {isPaid && c.allowedEmails && c.allowedEmails.length > 0 && (
                <div className="mt-3 pt-3 border-t border-line">
                  <p className="text-[11px] font-mono uppercase tracking-wide text-ink/40 mb-1.5">
                    Access granted to
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {c.allowedEmails.map((email) => (
                      <span
                        key={email}
                        className="badge bg-chalk border border-line text-ink/70 normal-case tracking-normal"
                      >
                        {email}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {expandedClassId === c.id && (
                <div className="mt-3 pt-3 border-t border-line">
                  {loadingRegistrants === c.id ? (
                    <p className="text-xs text-ink/40">Loading registrants…</p>
                  ) : (registrantsByClass[c.id]?.length ?? 0) === 0 ? (
                    <p className="text-xs text-ink/40">No one has registered yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {registrantsByClass[c.id].map((r) => (
                        <div
                          key={r.id}
                          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 text-sm"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-ink">{r.name}</span>{' '}
                            <span className="text-ink/50 font-mono text-xs">{r.email}</span>
                          </div>
                          <span className="text-xs text-ink/40 font-mono flex-shrink-0">
                            Registered{' '}
                            {new Date(r.registeredAt).toLocaleString('en-US', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
          {classes.length === 0 && (
            <div className="bg-surface border border-dashed border-line rounded-sm p-10 text-center">
              <p className="text-ink/50 text-sm">{emptyStateLabel}</p>
            </div>
          )}
        </div>
      </div>

      {pendingDelete && (
        <ConfirmDialog
          title="Delete this class?"
          message={`"${pendingDelete.title}" and all its registrations will be permanently removed. This can't be undone.`}
          confirmLabel="Delete"
          danger
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
}
