import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function generateTemporaryPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const randomValues = crypto.getRandomValues(new Uint8Array(24))
  return Array.from(randomValues, (value) => alphabet[value % alphabet.length]).join('')
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond({ error: 'Méthode non autorisée.' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return respond({ error: 'La fonction de création de compte n’est pas correctement configurée.' }, 500)
  }

  const authorization = request.headers.get('Authorization')
  const accessToken = authorization?.replace(/^Bearer\s+/i, '')
  if (!accessToken) return respond({ error: 'Connexion administrateur requise.' }, 401)

  const callerClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: callerData, error: callerError } = await callerClient.auth.getUser(accessToken)
  if (callerError || !callerData.user) return respond({ error: 'Session invalide ou expirée.' }, 401)

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: callerProfile, error: profileError } = await adminClient
    .from('profiles')
    .select('role')
    .eq('id', callerData.user.id)
    .maybeSingle()
  if (profileError) return respond({ error: 'Vérification des droits administrateur impossible.' }, 500)
  if (callerProfile?.role !== 'admin') return respond({ error: 'Seul un administrateur peut créer un compte député.' }, 403)

  let payload: { deputy_id?: unknown; action?: unknown }
  try {
    payload = await request.json()
  } catch {
    return respond({ error: 'Requête invalide.' }, 400)
  }

  if (typeof payload.deputy_id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.deputy_id)) {
    return respond({ error: 'Identifiant de député invalide.' }, 400)
  }
  const action = payload.action ?? 'create'
  if (action !== 'create' && action !== 'reset') {
    return respond({ error: 'Opération de compte invalide.' }, 400)
  }

  const { data: deputy, error: deputyError } = await adminClient
    .from('deputies')
    .select('id, full_name, last_name, post_name, institutional_email, profile_id, is_active')
    .eq('id', payload.deputy_id)
    .maybeSingle()
  if (deputyError) return respond({ error: 'Impossible de charger la fiche du député.' }, 500)
  if (!deputy || !deputy.is_active) return respond({ error: 'Cette fiche de député est introuvable ou inactive.' }, 404)

  if (action === 'reset') {
    if (!deputy.profile_id) return respond({ error: 'Aucun compte n’est associé à ce député.' }, 409)

    const { data: deputyProfile, error: deputyProfileError } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', deputy.profile_id)
      .maybeSingle()
    if (deputyProfileError) return respond({ error: 'Impossible de vérifier le profil du député.' }, 500)
    if (deputyProfile?.role !== 'deputy') return respond({ error: 'Le compte associé n’a pas le rôle député.' }, 409)

    const { data: authUser, error: authUserError } = await adminClient.auth.admin.getUserById(deputy.profile_id)
    if (authUserError) return respond({ error: 'Impossible de charger le compte Auth associé.' }, 500)
    if (!authUser.user?.email) return respond({ error: 'Le compte associé ne possède pas d’adresse e-mail.' }, 409)

    const { data: updatedProfile, error: profileUpdateError } = await adminClient
      .from('profiles')
      .update({ must_change_password: true })
      .eq('id', deputy.profile_id)
      .eq('role', 'deputy')
      .select('id')
      .maybeSingle()
    if (profileUpdateError) return respond({ error: 'Impossible d’activer le changement obligatoire du mot de passe.' }, 500)
    if (!updatedProfile) return respond({ error: 'Le profil député n’a pas pu être mis à jour.' }, 409)

    const temporaryPassword = generateTemporaryPassword()
    const { error: passwordError } = await adminClient.auth.admin.updateUserById(deputy.profile_id, {
      password: temporaryPassword,
    })
    if (passwordError) return respond({ error: 'Le mot de passe temporaire n’a pas pu être appliqué. Réessayez.' }, 500)

    return respond({
      account: {
        full_name: deputy.full_name,
        email: authUser.user.email,
        temporary_password: temporaryPassword,
      },
    })
  }

  if (deputy.profile_id) return respond({ error: 'Un compte est déjà associé à ce député.' }, 409)

  const emailName = deputy.last_name && deputy.post_name
    ? `${deputy.last_name}${deputy.post_name}`
    : deputy.full_name
  const localPart = emailName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
  const email = deputy.institutional_email?.trim().toLowerCase() || `${localPart}@apkc.cd`
  if (!/^[a-z0-9][a-z0-9._-]*@apkc\.cd$/.test(email)) {
    return respond({ error: 'Adresse institutionnelle invalide. Saisissez une adresse terminant par @apkc.cd.' }, 400)
  }
  const temporaryPassword = generateTemporaryPassword()
  const { data: createdUser, error: createError } = await adminClient.auth.admin.createUser({
    email,
    password: temporaryPassword,
    email_confirm: true,
    user_metadata: { full_name: deputy.full_name },
  })
  if (createError || !createdUser.user) {
    return respond({ error: createError?.message ?? 'La création du compte a échoué.' }, 409)
  }

  try {
    const { data: profile, error: updateProfileError } = await adminClient
      .from('profiles')
      .update({ role: 'deputy', must_change_password: true })
      .eq('id', createdUser.user.id)
      .select('id')
      .maybeSingle()
    if (updateProfileError) throw updateProfileError
    if (!profile) throw new Error('Le profil Auth n’a pas été créé.')

    const { data: assignedDeputy, error: assignError } = await adminClient
      .from('deputies')
      .update({ profile_id: createdUser.user.id, institutional_email: email })
      .eq('id', deputy.id)
      .is('profile_id', null)
      .select('id')
      .maybeSingle()
    if (assignError) throw assignError
    if (!assignedDeputy) throw new Error('Un compte vient d’être associé à cette fiche.')

    return respond({
      account: {
        full_name: deputy.full_name,
        email,
        temporary_password: temporaryPassword,
      },
    })
  } catch (error) {
    const { error: deleteError } = await adminClient.auth.admin.deleteUser(createdUser.user.id)
    if (deleteError) console.error('Échec du nettoyage du compte député après une erreur de provisionnement.', deleteError)
    return respond({ error: error instanceof Error ? error.message : 'L’association du compte a échoué.' }, 500)
  }
})
