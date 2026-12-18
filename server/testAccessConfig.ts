import crypto from 'crypto';
import type { Request } from 'express';

/**
 * Mot de passe d'accès réservé à l'environnement de test (ex: test.outlys.fr).
 * Ce fichier reste strictement côté serveur (jamais exposé dans le code navigateur).
 * Pour changer le mot de passe d'accès test, modifiez simplement la valeur ci-dessous :
 */
export const TEST_ENV_ACCESS_PASSWORD = '275Cwmct*';

const TOKEN_SALT = 'outlys-test-access-gate-v1';

/**
 * Dérive un jeton de session déterministe à partir du mot de passe configuré.
 * Si TEST_ENV_ACCESS_PASSWORD est modifié, tous les jetons précédents deviennent automatiquement invalides.
 */
export function computeTestAccessToken(password: string = TEST_ENV_ACCESS_PASSWORD): string {
  return crypto
    .createHmac('sha256', TOKEN_SALT)
    .update(String(password))
    .digest('hex');
}

/**
 * Comparaison en temps constant du mot de passe saisi avec TEST_ENV_ACCESS_PASSWORD.
 */
export function isValidTestAccessPassword(candidate: string): boolean {
  const expected = String(TEST_ENV_ACCESS_PASSWORD);
  const provided = String(candidate || '');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');

  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Vérifie si un jeton mémorisé côté navigateur correspond toujours au mot de passe actuel.
 */
export function isValidTestAccessToken(token?: string | null): boolean {
  if (!token || typeof token !== 'string') return false;
  const expected = computeTestAccessToken(TEST_ENV_ACCESS_PASSWORD);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(token.trim(), 'utf8');

  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Détecte côté serveur si la requête s'exécute sur l'environnement de test.
 * En production (outlys.fr / APP_ENV !== 'test'), renvoie toujours false.
 */
export function isServerTestEnvironment(req?: Request): boolean {
  const appEnv = String(process.env.APP_ENV || process.env.VITE_APP_ENV || '').trim().toLowerCase();
  if (appEnv === 'test') {
    return true;
  }

  const envUrl = String(process.env.APP_URL || '').trim().toLowerCase();
  if (envUrl) {
    try {
      const parsed = new URL(envUrl.startsWith('http') ? envUrl : `https://${envUrl}`);
      if (parsed.hostname.startsWith('test.')) {
        return true;
      }
    } catch {
      // ignore invalid URL
    }
  }

  if (req) {
    const forwardedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (forwardedHost.startsWith('test.')) {
      return true;
    }

    const originHeader = String(req.headers.origin || '').trim().toLowerCase();
    if (originHeader) {
      try {
        const parsedOrigin = new URL(originHeader);
        if (parsedOrigin.hostname.startsWith('test.')) {
          return true;
        }
      } catch {
        // ignore
      }
    }
  }

  return false;
}
