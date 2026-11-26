import { SignJWT, jwtVerify, errors as joseErrors } from 'jose';
import { AppError } from '../lib/errors.js';

/**
 * Three audiences, one per client. A citizen token can never call an officer
 * or admin route: each route group verifies its own audience.
 */
export type Audience = 'citizen' | 'officer' | 'staff';

const TTL: Record<Audience, string> = {
  citizen: '30d', // phone app: stays signed in
  officer: '12h', // one shift
  staff: '8h', // one working day
};

const ISSUER = 'traffic-api';

export interface TokenClaims {
  sub: string;
  /** Session version: bumped on password change / suspension to revoke older tokens. */
  ver: number;
}

export class TokenService {
  private readonly key: Uint8Array;

  constructor(secret: string) {
    this.key = new TextEncoder().encode(secret);
  }

  sign(aud: Audience, claims: TokenClaims): Promise<string> {
    return new SignJWT({ ver: claims.ver })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(claims.sub)
      .setAudience(aud)
      .setIssuer(ISSUER)
      .setIssuedAt()
      .setExpirationTime(TTL[aud])
      .sign(this.key);
  }

  async verify(aud: Audience, token: string): Promise<TokenClaims> {
    try {
      const { payload } = await jwtVerify(token, this.key, { audience: aud, issuer: ISSUER, algorithms: ['HS256'] });
      if (typeof payload.sub !== 'string' || typeof payload.ver !== 'number') throw new AppError('UNAUTHORIZED');
      return { sub: payload.sub, ver: payload.ver };
    } catch (error) {
      if (error instanceof AppError) throw error;
      if (error instanceof joseErrors.JOSEError) throw new AppError('UNAUTHORIZED', 'invalid or expired token');
      throw error;
    }
  }
}

export function bearerToken(header: string | undefined): string {
  const match = /^Bearer\s+(.+)$/i.exec(header ?? '');
  if (!match?.[1]) throw new AppError('UNAUTHORIZED', 'missing bearer token');
  return match[1].trim();
}
