import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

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

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond({ error: 'Méthode non autorisée.' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return respond({ error: 'La fonction de changement de mot de passe n’est pas correctement configurée.' }, 500)
  }

  const authorization = request.headers.get('Authorization')
  const accessToken = authorization?.replace(/^Bearer\s+/i, '')
  if (!accessToken) return respond({ error: 'Connexion requise.' }, 401)

  const callerClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: callerData, error: callerError } = await callerClient.auth.getUser(accessToken)
  if (callerError || !callerData.user) return respond({ error: 'Session invalide ou expirée.' }, 401)

  let payload: { password?: unknown }
  try {
    payload = await request.json()
  } catch {
    return respond({ error: 'Requête invalide.' }, 400)
  }

  if (typeof payload.password !== 'string'
      || payload.password.length < 12
      || !/[a-z]/.test(payload.password)
      || !/[A-Z]/.test(payload.password)
      || !/[0-9]/.test(payload.password)) {
    return respond({ error: 'Le nouveau mot de passe doit contenir au moins 12 caractères, une majuscule, une minuscule et un chiffre.' }, 400)
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('role, must_change_password')
    .eq('id', callerData.user.id)
    .maybeSingle()
  if (profileError) return respond({ error: 'Impossible de vérifier l’état du compte.' }, 500)
  if (profile?.role !== 'deputy' || !profile.must_change_password) {
    return respond({ error: 'Ce compte ne nécessite pas de changement initial de mot de passe.' }, 403)
  }

  const { error: passwordError } = await adminClient.auth.admin.updateUserById(callerData.user.id, {
    password: payload.password,
  })
  if (passwordError) return respond({ error: passwordError.message }, 400)

  const { data: updatedProfile, error: updateError } = await adminClient
    .from('profiles')
    .update({ must_change_password: false })
    .eq('id', callerData.user.id)
    .eq('must_change_password', true)
    .select('id')
    .maybeSingle()
  if (updateError) return respond({ error: 'Mot de passe modifié, mais la validation du compte a échoué. Réessayez.' }, 500)
  if (!updatedProfile) return respond({ error: 'Le statut initial du compte a déjà été modifié.' }, 409)

  return respond({ success: true })
})
