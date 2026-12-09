import { requireSupabase } from './supabase.js'

export const CATEGORIES = [
  'Infrastructures & Routes',
  'Eau & Électricité',
  'Santé',
  'Éducation',
  'Sécurité',
  'Fiscalité & Administration',
  'Environnement',
]

export const STATUSES = {
  pending_moderation: 'En modération',
  published: 'Publié',
  in_progress: 'En cours',
  addressed_in_plenary: 'À l’ordre du jour',
  resolved: 'Résolu',
  rejected: 'Rejeté',
}

export async function fetchConstituencies() {
  const { data, error } = await requireSupabase()
    .from('constituencies')
    .select('id, name, type, sectors_communes')
    .order('name')
  if (error) throw error
  return data ?? []
}

export function getErrorMessage(error) {
  return error?.message || 'Une erreur inattendue est survenue. Veuillez réessayer.'
}
