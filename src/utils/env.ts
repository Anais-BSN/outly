export const DEFAULT_APP_ORIGIN = 'https://outlys.fr';

/**
 * Détecte si l'application s'exécute dans l'environnement de test :
 * - VITE_APP_ENV === 'test'
 * - ou nom de domaine commençant par "test." (ex: test.outlys.fr)
 */
export function isTestEnvironment(): boolean {
  try {
    const viteEnv = String((import.meta as any).env?.VITE_APP_ENV || '').trim().toLowerCase();
    if (viteEnv === 'test') {
      return true;
    }
  } catch {
    // ignore
  }

  if (typeof window !== 'undefined' && typeof window.location?.hostname === 'string') {
    if (window.location.hostname.trim().toLowerCase().startsWith('test.')) {
      return true;
    }
  }

  return false;
}

/**
 * Retourne l'origine dynamique côté navigateur (window.location.origin),
 * avec repli sécurisé sur VITE_APP_URL ou https://outlys.fr.
 */
export function getFrontendOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    const origin = window.location.origin.trim();
    if (/^https?:\/\//i.test(origin)) {
      return origin.replace(/\/+$/, '');
    }
  }

  try {
    const envAppUrl = String((import.meta as any).env?.VITE_APP_URL || '').trim();
    if (envAppUrl && /^https?:\/\//i.test(envAppUrl)) {
      return envAppUrl.replace(/\/+$/, '');
    }
  } catch {
    // ignore
  }

  return DEFAULT_APP_ORIGIN;
}
