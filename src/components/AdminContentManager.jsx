import { Check, Copy, KeyRound, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { fetchConstituencies, getErrorMessage } from '../lib/data.js'
import { getDefaultDeputyEmail, getDeputyEmail, isInstitutionalEmail } from '../lib/deputyEmail.js'
import { UPDATE_CATEGORIES } from '../lib/parliament.js'
import { requireSupabase } from '../lib/supabase.js'

const emptyDeputy = {
  last_name: '', post_name: '', first_name: '', institutional_email: '', institutional_title: '', constituency_id: '', political_party: '', parliamentary_commission: '',
  bio: '', office_address: '', office_phone: '', photo_url: '', is_active: true,
}
const bureauPositions = ['Président', 'Vice-président', 'Rapporteur', 'Rapporteur adjoint', 'Questeur']
const emptyUpdate = { title: '', summary: '', document_url: '', category: UPDATE_CATEGORIES[0] }
const visitStatusLabels = { pending: 'À traiter', contacted: 'Contactée', approved: 'Confirmée', rejected: 'Refusée' }

export default function AdminContentManager() {
  const [tab, setTab] = useState('deputies')
  const [constituencies, setConstituencies] = useState([])
  const [deputies, setDeputies] = useState([])
  const [updates, setUpdates] = useState([])
  const [visitRequests, setVisitRequests] = useState([])
  const [plenaryRegistrations, setPlenaryRegistrations] = useState([])
  const [deputyForm, setDeputyForm] = useState(emptyDeputy)
  const [updateForm, setUpdateForm] = useState(emptyUpdate)
  const [editingId, setEditingId] = useState('')
  const [editingFullName, setEditingFullName] = useState('')
  const [editingLegacyName, setEditingLegacyName] = useState(false)
  const [editingAccountExists, setEditingAccountExists] = useState(false)
  const [accountCredentials, setAccountCredentials] = useState(null)
  const [credentialsCopied, setCredentialsCopied] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function refresh() {
    const client = requireSupabase()
    const [locations, deputyResult, updateResult, visitResult, plenaryResult] = await Promise.all([
      fetchConstituencies(),
      client.from('deputies').select('id, profile_id, slug, full_name, last_name, post_name, first_name, institutional_email, institutional_title, constituency_id, political_party, parliamentary_commission, bio, office_address, office_phone, photo_url, is_active, constituencies(name)').order('full_name'),
      client.from('parliamentary_updates').select('id, title, summary, document_url, category, published_at').order('published_at', { ascending: false }),
      client.from('visit_requests').select('id, school_name, contact_name, contact_phone, contact_email, student_count, student_level, preferred_date, message, status, created_at').order('created_at', { ascending: false }),
      client.from('plenary_registrations').select('id, full_name, organization, email, phone, requested_date, attendee_count, purpose, status, created_at').order('created_at', { ascending: false }),
    ])
    if (deputyResult.error) throw deputyResult.error
    if (updateResult.error) throw updateResult.error
    if (visitResult.error) throw visitResult.error
    if (plenaryResult.error) throw plenaryResult.error
    setConstituencies(locations)
    setDeputies(deputyResult.data ?? [])
    setUpdates(updateResult.data ?? [])
    setVisitRequests(visitResult.data ?? [])
    setPlenaryRegistrations(plenaryResult.data ?? [])
  }

  useEffect(() => {
    let active = true
    refresh().catch((loadError) => { if (active) setError(getErrorMessage(loadError)) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  function startEdit(deputy) {
    setEditingId(deputy.id)
    setEditingFullName(deputy.full_name)
    setEditingLegacyName(!(deputy.last_name && deputy.post_name && deputy.first_name))
    setEditingAccountExists(Boolean(deputy.profile_id))
    setDeputyForm({
      last_name: deputy.last_name ?? '',
      post_name: deputy.post_name ?? '',
      first_name: deputy.first_name ?? '',
      institutional_email: deputy.institutional_email ?? '',
      institutional_title: bureauPositions.includes(deputy.institutional_title) ? deputy.institutional_title : '',
      constituency_id: deputy.constituency_id,
      political_party: deputy.political_party ?? '',
      parliamentary_commission: deputy.parliamentary_commission ?? '',
      bio: deputy.bio ?? '',
      office_address: deputy.office_address ?? '',
      office_phone: deputy.office_phone ?? '',
      photo_url: deputy.photo_url ?? '',
      is_active: deputy.is_active,
    })
  }

  function clearDeputyForm() {
    setEditingId('')
    setEditingFullName('')
    setEditingLegacyName(false)
    setEditingAccountExists(false)
    setDeputyForm(emptyDeputy)
  }

  async function saveDeputy(event) {
    event.preventDefault()
    const wasEditing = Boolean(editingId)
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const nameParts = [deputyForm.last_name, deputyForm.post_name, deputyForm.first_name].map((part) => part.trim())
      const populatedNameParts = nameParts.filter(Boolean).length
      if (populatedNameParts !== 3 && (populatedNameParts !== 0 || !editingId || !editingLegacyName)) {
        throw new Error('Renseignez le Nom, le Postnom et le Prénom du député.')
      }
      const fullName = populatedNameParts === 3 ? nameParts.join(' ') : editingFullName
      if (deputyForm.institutional_title && !bureauPositions.includes(deputyForm.institutional_title)) {
        throw new Error('Choisissez une fonction proposée dans la liste du Bureau.')
      }
      if (deputyForm.institutional_title && deputyForm.is_active) {
        const assignedDeputy = deputies.find((deputy) =>
          deputy.id !== editingId
          && deputy.is_active
          && deputy.institutional_title === deputyForm.institutional_title
        )
        if (assignedDeputy) {
          throw new Error(`Le poste « ${deputyForm.institutional_title} » est déjà attribué à ${assignedDeputy.full_name}.`)
        }
      }
      const payload = {
        ...deputyForm,
        full_name: fullName,
        last_name: populatedNameParts === 3 ? nameParts[0] : null,
        post_name: populatedNameParts === 3 ? nameParts[1] : null,
        first_name: populatedNameParts === 3 ? nameParts[2] : null,
        institutional_email: deputyForm.institutional_email.trim().toLowerCase() || null,
        institutional_title: deputyForm.institutional_title || null,
        political_party: deputyForm.political_party.trim() || null,
        parliamentary_commission: deputyForm.parliamentary_commission.trim() || null,
        bio: deputyForm.bio.trim() || null,
        office_address: deputyForm.office_address.trim() || null,
        office_phone: deputyForm.office_phone.trim() || null,
        photo_url: deputyForm.photo_url.trim() || null,
      }
      if (payload.institutional_email && !isInstitutionalEmail(payload.institutional_email)) {
        throw new Error('L’adresse institutionnelle doit être au format nompostnom@apkc.cd.')
      }
      const query = editingId
        ? requireSupabase().from('deputies').update(payload).eq('id', editingId)
        : requireSupabase().from('deputies').insert(payload)
      const { error: saveError } = await query
      if (saveError) throw saveError
      clearDeputyForm()
      await refresh()
      setNotice(wasEditing ? 'Fiche du député mise à jour.' : 'Fiche du député créée.')
    } catch (saveError) {
      setError(saveError?.code === '23505' && saveError?.message?.includes('deputies_active_bureau_position_unique')
        ? 'Ce poste du Bureau vient d’être attribué à un autre député. Actualisez la page et choisissez un autre poste.'
        : getErrorMessage(saveError))
    }
    finally { setBusy(false) }
  }

  async function deleteDeputy(deputy) {
    if (!window.confirm(`Supprimer la fiche de ${deputy.full_name} ?`)) return
    setBusy(true)
    setError('')
    try {
      const { error: deleteError } = await requireSupabase().from('deputies').delete().eq('id', deputy.id)
      if (deleteError) throw deleteError
      await refresh()
    } catch (deleteError) { setError(getErrorMessage(deleteError)) }
    finally { setBusy(false) }
  }

  async function manageDeputyAccount(deputy, action) {
    const accountEmail = deputy.institutional_email || getDefaultDeputyEmail(deputy)
    const confirmation = action === 'reset'
      ? `Réinitialiser l’accès de ${deputy.full_name} ? Un nouveau mot de passe temporaire sera généré.`
      : `Créer un accès pour ${deputy.full_name} (${accountEmail}) ?`
    if (!window.confirm(confirmation)) return
    setBusy(true)
    setError('')
    setNotice('')
    setAccountCredentials(null)
    setCredentialsCopied(false)
    try {
      const { data, error: createError } = await requireSupabase().functions.invoke('create-deputy-account', {
        body: { deputy_id: deputy.id, action },
      })
      if (createError) throw createError
      const returnedAccount = data?.account ?? data?.credentials ?? data
      const email = returnedAccount?.email
      const temporaryPassword = returnedAccount?.temporary_password ?? returnedAccount?.temporaryPassword
      if (!email || !temporaryPassword) {
        if (action === 'create') {
          try {
            await refresh()
          } catch (refreshError) {
            throw new Error(`La réponse ne contient pas les identifiants temporaires et la liste n’a pas pu être actualisée : ${getErrorMessage(refreshError)}`)
          }
          throw new Error('La réponse de la fonction ne contient pas les identifiants temporaires. Si le compte est associé, déployez la fonction mise à jour puis utilisez « Réinitialiser l’accès ».')
        }
        throw new Error('La réinitialisation n’a pas renvoyé les identifiants temporaires. Redéployez la fonction puis réessayez.')
      }
      const credentials = {
        full_name: returnedAccount.full_name || deputy.full_name,
        email,
        temporary_password: temporaryPassword,
      }
      setAccountCredentials(credentials)
      setDeputies((current) => current.map((item) => item.id === deputy.id
        ? { ...item, profile_id: item.profile_id || 'created', institutional_email: email }
        : item))
      setNotice(action === 'reset'
        ? `Accès réinitialisé pour ${deputy.full_name}. Le nouveau mot de passe temporaire ne sera plus consultable après fermeture de cet écran.`
        : `Compte créé pour ${deputy.full_name}. Le mot de passe temporaire ne sera plus consultable après fermeture de cet écran.`)
      await refresh()
    } catch (accountError) {
      setError(getErrorMessage(accountError))
    } finally {
      setBusy(false)
    }
  }

  async function copyCredentials() {
    if (!accountCredentials) return
    try {
      await navigator.clipboard.writeText(`Adresse : ${accountCredentials.email}\nMot de passe temporaire : ${accountCredentials.temporary_password}`)
      setCredentialsCopied(true)
    } catch (copyError) {
      setError(`Copie impossible : ${getErrorMessage(copyError)}`)
    }
  }

  async function publishUpdate(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { error: publishError } = await requireSupabase().from('parliamentary_updates').insert({
        title: updateForm.title.trim(),
        summary: updateForm.summary.trim(),
        document_url: updateForm.document_url.trim() || null,
        category: updateForm.category,
      })
      if (publishError) throw publishError
      setUpdateForm(emptyUpdate)
      await refresh()
      setNotice('Actualité publiée.')
    } catch (publishError) { setError(getErrorMessage(publishError)) }
    finally { setBusy(false) }
  }

  async function deleteUpdate(update) {
    if (!window.confirm(`Supprimer « ${update.title} » ?`)) return
    setBusy(true)
    setError('')
    try {
      const { error: deleteError } = await requireSupabase().from('parliamentary_updates').delete().eq('id', update.id)
      if (deleteError) throw deleteError
      await refresh()
    } catch (deleteError) { setError(getErrorMessage(deleteError)) }
    finally { setBusy(false) }
  }

  async function updateVisitStatus(requestId, status) {
    setBusy(true)
    setError('')
    try {
      const { error: updateError } = await requireSupabase().from('visit_requests').update({ status }).eq('id', requestId)
      if (updateError) throw updateError
      await refresh()
    } catch (updateError) { setError(getErrorMessage(updateError)) }
    finally { setBusy(false) }
  }

  async function updatePlenaryStatus(registrationId, status) {
    setBusy(true)
    setError('')
    try {
      const { error: updateError } = await requireSupabase().from('plenary_registrations').update({ status }).eq('id', registrationId)
      if (updateError) throw updateError
      await refresh()
    } catch (updateError) { setError(getErrorMessage(updateError)) }
    finally { setBusy(false) }
  }

  return <section className="mt-10">
    <div className="flex flex-wrap gap-2 border-b border-slate-200">
      <button onClick={() => setTab('deputies')} className={`px-4 py-3 text-sm font-bold ${tab === 'deputies' ? 'border-b-2 border-sky text-sky' : 'text-slate-500'}`}>Annuaire des élus</button>
      <button onClick={() => setTab('updates')} className={`px-4 py-3 text-sm font-bold ${tab === 'updates' ? 'border-b-2 border-sky text-sky' : 'text-slate-500'}`}>Édits et actualités</button>
      <button onClick={() => setTab('visits')} className={`px-4 py-3 text-sm font-bold ${tab === 'visits' ? 'border-b-2 border-sky text-sky' : 'text-slate-500'}`}>Visites scolaires ({visitRequests.filter((request) => request.status === 'pending').length})</button>
      <button onClick={() => setTab('plenary')} className={`px-4 py-3 text-sm font-bold ${tab === 'plenary' ? 'border-b-2 border-sky text-sky' : 'text-slate-500'}`}>Inscriptions plénières ({plenaryRegistrations.filter((registration) => registration.status === 'pending').length})</button>
    </div>
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
    {accountCredentials && <aside className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-navy">Accès temporaire — {accountCredentials.full_name}</h3>
          <p className="mt-1 text-sm text-slate-700">Communiquez ces accès de manière confidentielle. Le député devra changer ce mot de passe dès sa première connexion. Fermez ce panneau pour masquer les identifiants.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="button-secondary" onClick={copyCredentials}>{credentialsCopied ? <Check size={16} /> : <Copy size={16} />}{credentialsCopied ? 'Copié' : 'Copier les accès'}</button>
          <button type="button" className="rounded-lg p-2 text-slate-600 hover:bg-amber-100" onClick={() => { setAccountCredentials(null); setCredentialsCopied(false) }} aria-label="Masquer les identifiants"><X size={18} /></button>
        </div>
      </div>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        <div><dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Adresse de connexion</dt><dd className="mt-1 break-all font-mono text-sm text-navy">{accountCredentials.email}</dd></div>
        <div><dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Mot de passe temporaire</dt><dd className="mt-1 break-all font-mono text-sm text-navy">{accountCredentials.temporary_password}</dd></div>
      </dl>
    </aside>}
    {loading && <p className="py-8 text-slate-500">Chargement des contenus…</p>}
    {!loading && tab === 'deputies' && <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
      <div className="space-y-3">
        {deputies.map((deputy) => <article key={deputy.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div><p className="font-bold text-navy">{deputy.full_name}</p><p className="text-sm text-slate-500">{deputy.institutional_title ? `${deputy.institutional_title} · ` : ''}{deputy.constituencies?.name} · {deputy.is_active ? 'Actif' : 'Archivé'}</p><p className="mt-1 text-xs text-slate-500">{getDeputyEmail(deputy)}</p>{deputy.profile_id && <p className="mt-1 text-xs font-semibold text-green-700">Compte associé</p>}</div>
          <div className="flex gap-1">
            {!deputy.profile_id && deputy.is_active && <button className="button-secondary px-3 py-2" onClick={() => manageDeputyAccount(deputy, 'create')} disabled={busy} aria-label={`Créer un compte pour ${deputy.full_name}`}><KeyRound size={16} /><span className="hidden sm:inline">Créer l’accès</span></button>}
            {deputy.profile_id && deputy.is_active && <button className="button-secondary px-3 py-2" onClick={() => manageDeputyAccount(deputy, 'reset')} disabled={busy} aria-label={`Réinitialiser l’accès de ${deputy.full_name}`}><KeyRound size={16} /><span className="hidden sm:inline">Réinitialiser l’accès</span></button>}
            <button className="rounded-lg p-2 text-sky hover:bg-blue-50" onClick={() => startEdit(deputy)} aria-label={`Modifier ${deputy.full_name}`}><Pencil size={17} /></button>
            <button className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => deleteDeputy(deputy)} disabled={busy} aria-label={`Supprimer ${deputy.full_name}`}><Trash2 size={17} /></button>
          </div>
        </article>)}
      </div>
      <form className="space-y-3 rounded-xl border border-slate-200 bg-white p-4" onSubmit={saveDeputy}>
        <div className="flex items-center justify-between"><h3 className="font-bold text-navy">{editingId ? 'Modifier la fiche' : 'Ajouter un député'}</h3>{editingId && <button type="button" onClick={clearDeputyForm} aria-label="Annuler la modification"><X size={17} /></button>}</div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="field-label">Nom{!editingLegacyName && ' *'}<input className="field-control" required={!editingLegacyName} maxLength="100" value={deputyForm.last_name} onChange={(event) => setDeputyForm({ ...deputyForm, last_name: event.target.value })} /></label>
          <label className="field-label">Postnom{!editingLegacyName && ' *'}<input className="field-control" required={!editingLegacyName} maxLength="100" value={deputyForm.post_name} onChange={(event) => setDeputyForm({ ...deputyForm, post_name: event.target.value })} /></label>
          <label className="field-label">Prénom{!editingLegacyName && ' *'}<input className="field-control" required={!editingLegacyName} maxLength="100" value={deputyForm.first_name} onChange={(event) => setDeputyForm({ ...deputyForm, first_name: event.target.value })} /></label>
        </div>
        <label className="field-label">Adresse e-mail institutionnelle
          <input className="field-control" type="email" autoComplete="email" maxLength="254" value={deputyForm.institutional_email} onChange={(event) => setDeputyForm({ ...deputyForm, institutional_email: event.target.value })} placeholder="nompostnom@apkc.cd" disabled={editingAccountExists} />
          <span className="mt-1 text-xs font-normal text-slate-500">{editingAccountExists ? 'L’adresse est liée au compte déjà créé.' : `Laissez vide pour générer ${getDefaultDeputyEmail({ ...deputyForm, full_name: editingFullName }) || 'nompostnom@apkc.cd'} automatiquement.`}</span>
        </label>
        <label className="field-label">Fonction au Bureau
          <select className="field-control" value={deputyForm.institutional_title} onChange={(event) => setDeputyForm({ ...deputyForm, institutional_title: event.target.value })}>
            <option value="">Aucun poste du Bureau</option>
            {bureauPositions.map((position) => {
              const assignedDeputy = deputies.find((deputy) =>
                deputy.id !== editingId
                && deputy.is_active
                && deputy.institutional_title === position
              )
              return <option key={position} value={position} disabled={Boolean(assignedDeputy)}>
                {position}{assignedDeputy ? ` — déjà attribué à ${assignedDeputy.full_name}` : ''}
              </option>
            })}
          </select>
        </label>
        <label className="field-label">Circonscription *<select className="field-control" required value={deputyForm.constituency_id} onChange={(event) => setDeputyForm({ ...deputyForm, constituency_id: event.target.value })}><option value="">Choisir</option>{constituencies.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}</select></label>
        <label className="field-label">Parti<input className="field-control" value={deputyForm.political_party} onChange={(event) => setDeputyForm({ ...deputyForm, political_party: event.target.value })} /></label>
        <label className="field-label">Commission parlementaire<input className="field-control" value={deputyForm.parliamentary_commission} onChange={(event) => setDeputyForm({ ...deputyForm, parliamentary_commission: event.target.value })} /></label>
        <label className="field-label">Adresse de permanence<input className="field-control" value={deputyForm.office_address} onChange={(event) => setDeputyForm({ ...deputyForm, office_address: event.target.value })} /></label>
        <label className="field-label">Téléphone<input className="field-control" value={deputyForm.office_phone} onChange={(event) => setDeputyForm({ ...deputyForm, office_phone: event.target.value })} /></label>
        <label className="field-label">URL de la photo<input className="field-control" type="url" value={deputyForm.photo_url} onChange={(event) => setDeputyForm({ ...deputyForm, photo_url: event.target.value })} /></label>
        <label className="field-label">Biographie<textarea className="field-control min-h-20" value={deputyForm.bio} onChange={(event) => setDeputyForm({ ...deputyForm, bio: event.target.value })} /></label>
        {editingId && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={deputyForm.is_active} onChange={(event) => setDeputyForm({ ...deputyForm, is_active: event.target.checked })} /> Fiche active dans l’annuaire</label>}
        <button disabled={busy} className="button-primary w-full justify-center"><Plus size={16} />{busy ? 'Enregistrement…' : editingId ? 'Enregistrer les modifications' : 'Créer la fiche'}</button>
      </form>
    </div>}
    {!loading && tab === 'updates' && <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)]">
      <div className="space-y-3">{updates.map((update) => <article key={update.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"><div><p className="text-xs font-bold text-sky">{update.category} · {new Date(update.published_at).toLocaleDateString('fr-FR')}</p><h3 className="mt-1 font-bold text-navy">{update.title}</h3><p className="mt-1 line-clamp-2 text-sm text-slate-600">{update.summary}</p></div><button className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => deleteUpdate(update)} disabled={busy} aria-label={`Supprimer ${update.title}`}><Trash2 size={17} /></button></article>)}</div>
      <form className="space-y-3 rounded-xl border border-slate-200 bg-white p-4" onSubmit={publishUpdate}><h3 className="font-bold text-navy">Publier une actualité</h3>
        <label className="field-label">Catégorie<select className="field-control" value={updateForm.category} onChange={(event) => setUpdateForm({ ...updateForm, category: event.target.value })}>{UPDATE_CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label>
        <label className="field-label">Titre *<input className="field-control" required maxLength="200" value={updateForm.title} onChange={(event) => setUpdateForm({ ...updateForm, title: event.target.value })} /></label>
        <label className="field-label">Résumé / contenu *<textarea className="field-control min-h-32" required maxLength="5000" value={updateForm.summary} onChange={(event) => setUpdateForm({ ...updateForm, summary: event.target.value })} /></label>
        <label className="field-label">Lien vers le document<input className="field-control" type="url" value={updateForm.document_url} onChange={(event) => setUpdateForm({ ...updateForm, document_url: event.target.value })} placeholder="https://…" /></label>
        <button disabled={busy} className="button-primary w-full justify-center"><Plus size={16} />{busy ? 'Publication…' : 'Publier'}</button>
      </form>
    </div>}
    {!loading && tab === 'visits' && <div className="mt-5 space-y-3">
      {visitRequests.length === 0 && <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Aucune demande de visite scolaire n’a été reçue.</p>}
      {visitRequests.map((request) => <article key={request.id} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-navy">{request.school_name}</h3><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-navy">{visitStatusLabels[request.status] ?? request.status}</span></div>
          <p className="mt-1 text-sm text-slate-600">{request.student_count} élèves · {request.student_level}{request.preferred_date ? ` · Date souhaitée : ${new Date(`${request.preferred_date}T00:00:00`).toLocaleDateString('fr-FR')}` : ''}</p>
          <p className="mt-1 text-sm text-slate-600">Référent : {request.contact_name} · <a className="text-sky hover:underline" href={`tel:${request.contact_phone}`}>{request.contact_phone}</a>{request.contact_email ? <> · <a className="text-sky hover:underline" href={`mailto:${request.contact_email}`}>{request.contact_email}</a></> : null}</p>
          {request.message && <p className="mt-2 whitespace-pre-line text-sm text-slate-500">{request.message}</p>}
          <p className="mt-2 text-xs text-slate-400">Reçue le {new Date(request.created_at).toLocaleDateString('fr-FR')}</p>
        </div>
        <label className="field-label min-w-40">Statut
          <select className="field-control" value={request.status} disabled={busy} onChange={(event) => updateVisitStatus(request.id, event.target.value)}>
            {Object.entries(visitStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </article>)}
    </div>}
    {!loading && tab === 'plenary' && <div className="mt-5 space-y-3">
      {plenaryRegistrations.length === 0 && <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Aucune demande d’inscription à une plénière.</p>}
      {plenaryRegistrations.map((registration) => <article key={registration.id} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-navy">{registration.full_name}</h3><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-navy">{visitStatusLabels[registration.status] ?? registration.status}</span></div>
          <p className="mt-1 text-sm text-slate-600">{registration.attendee_count} visiteur(s){registration.organization ? ` · ${registration.organization}` : ''}{registration.requested_date ? ` · Date souhaitée : ${new Date(`${registration.requested_date}T00:00:00`).toLocaleDateString('fr-FR')}` : ''}</p>
          <p className="mt-1 text-sm text-slate-600">{registration.phone && <><a className="text-sky hover:underline" href={`tel:${registration.phone}`}>{registration.phone}</a></>}{registration.phone && registration.email ? ' · ' : ''}{registration.email && <a className="text-sky hover:underline" href={`mailto:${registration.email}`}>{registration.email}</a>}</p>
          {registration.purpose && <p className="mt-2 whitespace-pre-line text-sm text-slate-500">{registration.purpose}</p>}
          <p className="mt-2 text-xs text-slate-400">Reçue le {new Date(registration.created_at).toLocaleDateString('fr-FR')}</p>
        </div>
        <label className="field-label min-w-40">Statut
          <select className="field-control" value={registration.status} disabled={busy} onChange={(event) => updatePlenaryStatus(registration.id, event.target.value)}>
            {Object.entries(visitStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </article>)}
    </div>}
  </section>
}
