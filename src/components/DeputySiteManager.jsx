import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getErrorMessage } from '../lib/data.js'
import { requireSupabase } from '../lib/supabase.js'
import { extractYouTubeVideoId } from '../lib/youtube.js'

const socialFields = [
  ['website', 'Site officiel', 'https://'],
  ['facebook', 'Facebook', 'https://facebook.com/'],
  ['x', 'X', 'https://x.com/'],
  ['instagram', 'Instagram', 'https://instagram.com/'],
  ['youtube', 'YouTube', 'https://youtube.com/'],
  ['linkedin', 'LinkedIn', 'https://linkedin.com/'],
]

const emptyPost = { category: 'achievement', title: '', content: '', image_url: '', source_url: '', is_published: true }
const emptyVideo = { title: '', youtube_url: '', context: 'plenary' }
const emptyDeputyDetails = {
  birth_date: '',
  birth_territory: '',
  profession: '',
  parliamentary_commission: '',
  other_assembly_functions: '',
  parliamentary_assistant: '',
  office_address: '',
  constituency_address: '',
  office_phone: '',
  commission_url: '',
}

function validHttpUrl(value) {
  if (!value) return true
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

export default function DeputySiteManager({ deputyId }) {
  const [bio, setBio] = useState('')
  const [details, setDetails] = useState(emptyDeputyDetails)
  const [socials, setSocials] = useState({})
  const [posts, setPosts] = useState([])
  const [videos, setVideos] = useState([])
  const [postForm, setPostForm] = useState(emptyPost)
  const [videoForm, setVideoForm] = useState(emptyVideo)
  const [editingId, setEditingId] = useState('')
  const [editingVideoId, setEditingVideoId] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function refresh() {
    const client = requireSupabase()
    const [deputyResult, postsResult, videosResult] = await Promise.all([
      client.from('deputies').select('bio, social_links, birth_date, birth_territory, profession, parliamentary_commission, other_assembly_functions, parliamentary_assistant, office_address, constituency_address, office_phone, commission_url').eq('id', deputyId).single(),
      client.from('deputy_publications').select('id, category, title, content, image_url, source_url, is_published, published_at').eq('deputy_id', deputyId).order('created_at', { ascending: false }),
      client.from('deputy_videos').select('id, slot, title, youtube_url, context, created_at').eq('deputy_id', deputyId).order('created_at', { ascending: false }).limit(4),
    ])
    if (deputyResult.error) throw deputyResult.error
    if (postsResult.error) throw postsResult.error
    if (videosResult.error) throw videosResult.error
    setBio(deputyResult.data.bio ?? '')
    setSocials(deputyResult.data.social_links ?? {})
    setDetails(Object.fromEntries(
      Object.keys(emptyDeputyDetails).map((field) => [field, deputyResult.data[field] ?? '']),
    ))
    setPosts(postsResult.data ?? [])
    setVideos(videosResult.data ?? [])
  }

  useEffect(() => {
    let active = true
    refresh().catch((loadError) => { if (active) setError(getErrorMessage(loadError)) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [deputyId])

  async function saveProfile(event) {
    event.preventDefault()
    const cleanSocials = Object.fromEntries(
      socialFields
        .map(([key]) => [key, (socials[key] ?? '').trim()])
        .filter(([, value]) => value),
    )
    if (Object.values(cleanSocials).some((value) => !validHttpUrl(value))) {
      setError('Les liens des réseaux sociaux doivent être des URL valides commençant par https:// ou http://.')
      return
    }
    if (!validHttpUrl(details.commission_url.trim())) {
      setError('Le lien de la commission doit être une URL http(s) valide.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { error: saveError } = await requireSupabase().from('deputies').update({
        bio: bio.trim() || null,
        social_links: cleanSocials,
        birth_date: details.birth_date || null,
        birth_territory: details.birth_territory.trim() || null,
        profession: details.profession.trim() || null,
        parliamentary_commission: details.parliamentary_commission.trim() || null,
        other_assembly_functions: details.other_assembly_functions.trim() || null,
        parliamentary_assistant: details.parliamentary_assistant.trim() || null,
        office_address: details.office_address.trim() || null,
        constituency_address: details.constituency_address.trim() || null,
        office_phone: details.office_phone.trim() || null,
        commission_url: details.commission_url.trim() || null,
      }).eq('id', deputyId)
      if (saveError) throw saveError
      setSocials(cleanSocials)
      setNotice('Biographie et liens officiels enregistrés.')
    } catch (saveError) { setError(getErrorMessage(saveError)) }
    finally { setBusy(false) }
  }

  function startEdit(post) {
    setEditingId(post.id)
    setPostForm({
      category: post.category,
      title: post.title,
      content: post.content,
      image_url: post.image_url ?? '',
      source_url: post.source_url ?? '',
      is_published: post.is_published,
    })
  }

  function clearPostForm() {
    setEditingId('')
    setPostForm(emptyPost)
  }

  async function savePost(event) {
    event.preventDefault()
    if (!validHttpUrl(postForm.image_url.trim()) || !validHttpUrl(postForm.source_url.trim())) {
      setError('Les liens de l’image et de la source doivent être des URL http(s) valides.')
      return
    }
    const isEditing = Boolean(editingId)
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const payload = {
        deputy_id: deputyId,
        category: postForm.category,
        title: postForm.title.trim(),
        content: postForm.content.trim(),
        image_url: postForm.image_url.trim() || null,
        source_url: postForm.source_url.trim() || null,
        is_published: postForm.is_published,
      }
      const query = editingId
        ? requireSupabase().from('deputy_publications').update(payload).eq('id', editingId).eq('deputy_id', deputyId)
        : requireSupabase().from('deputy_publications').insert(payload)
      const { error: postError } = await query
      if (postError) throw postError
      clearPostForm()
      await refresh()
      setNotice(isEditing ? 'Publication mise à jour.' : 'Publication ajoutée.')
    } catch (postError) { setError(getErrorMessage(postError)) }
    finally { setBusy(false) }
  }

  async function deletePost(post) {
    if (!window.confirm(`Supprimer « ${post.title} » ?`)) return
    setBusy(true)
    setError('')
    try {
      const { error: deleteError } = await requireSupabase().from('deputy_publications').delete().eq('id', post.id).eq('deputy_id', deputyId)
      if (deleteError) throw deleteError
      await refresh()
    } catch (deleteError) { setError(getErrorMessage(deleteError)) }
    finally { setBusy(false) }
  }

  function startEditVideo(video) {
    setEditingVideoId(video.id)
    setVideoForm({ title: video.title, youtube_url: video.youtube_url, context: video.context })
  }

  function clearVideoForm() {
    setEditingVideoId('')
    setVideoForm(emptyVideo)
  }

  async function saveVideo(event) {
    event.preventDefault()
    const videoId = extractYouTubeVideoId(videoForm.youtube_url.trim())
    if (!videoId) {
      setError('Saisissez un lien YouTube valide (vidéo, Shorts ou direct).')
      return
    }

    const currentVideo = videos.find((video) => video.id === editingVideoId)
    const isEditing = Boolean(currentVideo)
    const availableSlot = [1, 2, 3, 4].find((slot) => !videos.some((video) => video.slot === slot))
    if (!currentVideo && videos.length >= 4) {
      setError('Les quatre vidéos les plus récentes sont déjà enregistrées. Supprimez-en une pour la remplacer.')
      return
    }

    setBusy(true)
    setError('')
    setNotice('')
    try {
      const payload = {
        deputy_id: deputyId,
        slot: currentVideo?.slot ?? availableSlot,
        title: videoForm.title.trim(),
        youtube_url: videoForm.youtube_url.trim(),
        context: videoForm.context,
      }
      const query = currentVideo
        ? requireSupabase().from('deputy_videos').update(payload).eq('id', editingVideoId).eq('deputy_id', deputyId)
        : requireSupabase().from('deputy_videos').insert(payload)
      const { error: videoError } = await query
      if (videoError) throw videoError
      clearVideoForm()
      await refresh()
      setNotice(isEditing ? 'Vidéo mise à jour.' : 'Vidéo ajoutée à votre mini-site.')
    } catch (saveError) { setError(getErrorMessage(saveError)) }
    finally { setBusy(false) }
  }

  async function deleteVideo(video) {
    if (!window.confirm(`Supprimer la vidéo « ${video.title} » ?`)) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { error: deleteError } = await requireSupabase().from('deputy_videos').delete().eq('id', video.id).eq('deputy_id', deputyId)
      if (deleteError) throw deleteError
      await refresh()
      if (editingVideoId === video.id) clearVideoForm()
      setNotice('Vidéo supprimée.')
    } catch (deleteError) { setError(getErrorMessage(deleteError)) }
    finally { setBusy(false) }
  }

  function updateDetail(field, value) {
    setDetails((current) => ({ ...current, [field]: value }))
  }

  return (
    <section className="mt-10 border-t border-slate-200 pt-8">
      <p className="text-xs font-bold uppercase tracking-widest text-sky">Gestion de votre mini-site</p>
      <h2 className="mt-2 text-2xl font-black text-navy">Biographie, réalisations et interventions</h2>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
      {loading ? <p className="py-6 text-slate-500">Chargement de votre mini-site…</p> : (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <form onSubmit={saveProfile} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-bold text-navy">Biographie et renseignements parlementaires</h3>
            <label className="field-label">Biographie<textarea className="field-control min-h-36" maxLength="5000" value={bio} onChange={(event) => setBio(event.target.value)} placeholder="Présentez votre parcours et vos engagements…" /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="field-label">Date de naissance<input className="field-control" type="date" value={details.birth_date} onChange={(event) => updateDetail('birth_date', event.target.value)} /></label>
              <label className="field-label">Né(e) à (territoire)<input className="field-control" maxLength="160" value={details.birth_territory} onChange={(event) => updateDetail('birth_territory', event.target.value)} /></label>
              <label className="field-label">Profession<input className="field-control" maxLength="160" value={details.profession} onChange={(event) => updateDetail('profession', event.target.value)} /></label>
              <label className="field-label">Commission parlementaire<input className="field-control" maxLength="200" value={details.parliamentary_commission} onChange={(event) => updateDetail('parliamentary_commission', event.target.value)} /></label>
            </div>
            <label className="field-label">Autres fonctions à l’Assemblée provinciale<textarea className="field-control min-h-20" maxLength="2000" value={details.other_assembly_functions} onChange={(event) => updateDetail('other_assembly_functions', event.target.value)} /></label>
            <label className="field-label">Noms de l’assistant parlementaire et des collaborateurs<textarea className="field-control min-h-20" maxLength="1000" value={details.parliamentary_assistant} onChange={(event) => updateDetail('parliamentary_assistant', event.target.value)} placeholder={'Un nom par ligne'} /><span className="text-xs font-normal text-slate-500">Saisissez les noms un par ligne; ils seront affichés sur votre profil public.</span></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="field-label">Adresse professionnelle<input className="field-control" maxLength="300" value={details.office_address} onChange={(event) => updateDetail('office_address', event.target.value)} /></label>
              <label className="field-label">Adresse en circonscription<input className="field-control" maxLength="300" value={details.constituency_address} onChange={(event) => updateDetail('constituency_address', event.target.value)} /></label>
              <label className="field-label">Téléphone professionnel<input className="field-control" type="tel" maxLength="40" value={details.office_phone} onChange={(event) => updateDetail('office_phone', event.target.value)} /></label>
              <label className="field-label">Lien vers la commission (facultatif)<input className="field-control" type="url" placeholder="https://" value={details.commission_url} onChange={(event) => updateDetail('commission_url', event.target.value)} /></label>
            </div>
            <h4 className="pt-2 font-bold text-navy">Réseaux officiels</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              {socialFields.map(([key, label, placeholder]) => <label key={key} className="field-label">{label}<input className="field-control" type="url" placeholder={placeholder} value={socials[key] ?? ''} onChange={(event) => setSocials((current) => ({ ...current, [key]: event.target.value }))} /></label>)}
            </div>
            <button disabled={busy} className="button-primary">{busy ? 'Enregistrement…' : 'Enregistrer la présentation'}</button>
          </form>

          <div className="space-y-4">
            <form onSubmit={savePost} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-2"><h3 className="font-bold text-navy">{editingId ? 'Modifier une publication' : 'Publier une réalisation ou intervention'}</h3>{editingId && <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={clearPostForm} aria-label="Annuler la modification"><X size={17} /></button>}</div>
              <label className="field-label">Type<select className="field-control" value={postForm.category} onChange={(event) => setPostForm({ ...postForm, category: event.target.value })}><option value="achievement">Réalisation</option><option value="intervention">Intervention</option><option value="news">Actualité / autre</option></select></label>
              <label className="field-label">Titre *<input className="field-control" required minLength="3" maxLength="200" value={postForm.title} onChange={(event) => setPostForm({ ...postForm, title: event.target.value })} /></label>
              <label className="field-label">Description *<textarea className="field-control min-h-28" required minLength="10" maxLength="5000" value={postForm.content} onChange={(event) => setPostForm({ ...postForm, content: event.target.value })} /></label>
              <label className="field-label">Lien d’image (facultatif)<input className="field-control" type="url" value={postForm.image_url} onChange={(event) => setPostForm({ ...postForm, image_url: event.target.value })} /></label>
              <label className="field-label">Lien source ou vidéo (facultatif)<input className="field-control" type="url" value={postForm.source_url} onChange={(event) => setPostForm({ ...postForm, source_url: event.target.value })} /></label>
              <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={postForm.is_published} onChange={(event) => setPostForm({ ...postForm, is_published: event.target.checked })} /> Visible publiquement</label>
              <button disabled={busy} className="button-primary"><Plus size={16} />{busy ? 'Enregistrement…' : editingId ? 'Enregistrer' : 'Publier'}</button>
            </form>
            <div className="space-y-2">
              {posts.map((post) => <article key={post.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
                <div><p className="text-xs font-bold uppercase text-sky">{post.category === 'achievement' ? 'Réalisation' : post.category === 'intervention' ? 'Intervention' : 'Actualité'} · {post.is_published ? 'Publiée' : 'Brouillon'}</p><h4 className="mt-1 font-bold text-navy">{post.title}</h4><p className="mt-1 line-clamp-2 text-sm text-slate-600">{post.content}</p></div>
                <div className="flex shrink-0 gap-1"><button className="rounded-lg p-2 text-sky hover:bg-blue-50" onClick={() => startEdit(post)} aria-label={`Modifier ${post.title}`}><Pencil size={16} /></button><button className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => deletePost(post)} disabled={busy} aria-label={`Supprimer ${post.title}`}><Trash2 size={16} /></button></div>
              </article>)}
            </div>

            <form onSubmit={saveVideo} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <div><h3 className="font-bold text-navy">{editingVideoId ? 'Modifier une vidéo' : 'Vidéos de vos interventions'}</h3><p className="mt-1 text-xs text-slate-500">{videos.length}/4 vidéos récentes</p></div>
                {editingVideoId && <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={clearVideoForm} aria-label="Annuler la modification"><X size={17} /></button>}
              </div>
              <label className="field-label">Titre de la vidéo *<input className="field-control" required minLength="3" maxLength="160" value={videoForm.title} onChange={(event) => setVideoForm({ ...videoForm, title: event.target.value })} /></label>
              <label className="field-label">Type d’intervention<select className="field-control" value={videoForm.context} onChange={(event) => setVideoForm({ ...videoForm, context: event.target.value })}><option value="commission">Intervention en commission</option><option value="plenary">Intervention en séance</option></select></label>
              <label className="field-label">Lien YouTube *<input className="field-control" type="url" required placeholder="https://www.youtube.com/watch?v=…" value={videoForm.youtube_url} onChange={(event) => setVideoForm({ ...videoForm, youtube_url: event.target.value })} /></label>
              {!editingVideoId && videos.length >= 4 && <p className="text-sm text-amber-800">Supprimez une vidéo pour libérer un emplacement.</p>}
              <button disabled={busy || (!editingVideoId && videos.length >= 4)} className="button-primary"><Plus size={16} />{busy ? 'Enregistrement…' : editingVideoId ? 'Enregistrer la vidéo' : 'Ajouter la vidéo'}</button>
            </form>
            <div className="space-y-2">
              {videos.map((video) => <article key={video.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
                <div><p className="text-xs font-bold uppercase text-sky">{video.context === 'commission' ? 'Intervention en commission' : 'Intervention en séance'}</p><h4 className="mt-1 font-bold text-navy">{video.title}</h4><a className="mt-1 block max-w-full truncate text-sm text-slate-600 hover:text-sky" href={video.youtube_url} target="_blank" rel="noreferrer">{video.youtube_url}</a></div>
                <div className="flex shrink-0 gap-1"><button className="rounded-lg p-2 text-sky hover:bg-blue-50" onClick={() => startEditVideo(video)} aria-label={`Modifier ${video.title}`}><Pencil size={16} /></button><button className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => deleteVideo(video)} disabled={busy} aria-label={`Supprimer ${video.title}`}><Trash2 size={16} /></button></div>
              </article>)}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
