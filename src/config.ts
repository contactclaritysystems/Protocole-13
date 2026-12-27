// Ces deux valeurs sont publiques par nature. La clé secrète Supabase ne doit JAMAIS être ici.
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? 'A_REMPLIR';
export const SUPABASE_CLE_PUBLIQUE: string = import.meta.env.VITE_SUPABASE_CLE ?? 'A_REMPLIR';
