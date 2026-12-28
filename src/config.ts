// Ces deux valeurs sont publiques par nature. La clé secrète Supabase ne doit JAMAIS être ici.
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? 'https://stdpahsqojucbguntgne.supabase.co';
export const SUPABASE_CLE_PUBLIQUE: string = import.meta.env.VITE_SUPABASE_CLE ?? 'sb_publishable_aFWffRrB_jdwtDhyD3qxSA_4nKAXgUS';
