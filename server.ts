/// <reference types="node" />
import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_LOGIN_ATTEMPTS = 8;
const MAX_SETUP_ATTEMPTS = 5;

// Ephemeral fallback avoids committing or hardcoding a signing secret.
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), '.data');
const AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');

interface StoredAdminRecord {
  username: string;
  salt: string;
  hash: string;
  createdAt: string;
}

interface TokenPayload {
  sub: string;
  role: 'admin';
  jti: string;
  iat: number;
  exp: number;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const revokedTokens = new Map<string, number>(); // jti -> expiresAt
const loginAttempts = new Map<string, RateBucket>();
const setupAttempts = new Map<string, RateBucket>();

function assertSafeAuthPath(): string {
  if (!AUTH_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid auth storage path');
  }
  return AUTH_FILE;
}

function getEnvAdminCredentials(): { username: string; password: string } | null {
  const password = process.env.ADMIN_PASSWORD?.trim();
  if (!password) return null;
  const username = (process.env.ADMIN_USERNAME?.trim() || 'admin');
  return { username, password };
}

function loadClaimedAdmin(): StoredAdminRecord | null {
  try {
    const filePath = assertSafeAuthPath();
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminRecord>;
    if (
      typeof parsed.username === 'string' &&
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string' &&
      parsed.username.length > 0 &&
      parsed.salt.length > 0 &&
      parsed.hash.length > 0
    ) {
      return {
        username: parsed.username,
        salt: parsed.salt,
        hash: parsed.hash,
        createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

let claimedAdminCache: StoredAdminRecord | null = loadClaimedAdmin();

function isAdminConfigured(): boolean {
  return getEnvAdminCredentials() !== null || claimedAdminCache !== null;
}

function saveClaimedAdmin(record: StoredAdminRecord): void {
  const filePath = assertSafeAuthPath();
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  const tmpPath = path.resolve(DATA_DIR, `admin-auth.${crypto.randomBytes(6).toString('hex')}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp auth path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(record, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
  claimedAdminCache = record;
}

function hashPasswordScrypt(password: string, saltHex: string): Buffer {
  return crypto.scryptSync(password, saltHex, 64);
}

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function safeEqualStrings(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha256Buffer(a), sha256Buffer(b));
}

function verifyAdminCredentials(inputUsername: string, inputPassword: string): string | null {
  const cleanUser = inputUsername.trim().toLowerCase();
  const envCreds = getEnvAdminCredentials();

  if (envCreds) {
    const userOk = safeEqualStrings(cleanUser, envCreds.username.toLowerCase());
    const passOk = safeEqualStrings(inputPassword, envCreds.password);
    if (userOk && passOk) {
      return envCreds.username;
    }
    return null;
  }

  if (claimedAdminCache) {
    const userOk = safeEqualStrings(cleanUser, claimedAdminCache.username.toLowerCase());
    const expectedHash = Buffer.from(claimedAdminCache.hash, 'hex');
    const derivedHash = hashPasswordScrypt(inputPassword, claimedAdminCache.salt);
    const passOk =
      expectedHash.length === derivedHash.length &&
      crypto.timingSafeEqual(expectedHash, derivedHash);
    if (userOk && passOk) {
      return claimedAdminCache.username;
    }
  }

  return null;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function signToken(username: string): string {
  const now = Date.now();
  const payload: TokenPayload = {
    sub: username,
    role: 'admin',
    jti: crypto.randomBytes(16).toString('hex'),
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

function pruneRevokedTokens(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= now) revokedTokens.delete(jti);
  }
}

function verifyToken(token: string): TokenPayload | null {
  pruneRevokedTokens();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as Partial<TokenPayload>;
    if (
      typeof payload.sub !== 'string' ||
      payload.role !== 'admin' ||
      typeof payload.jti !== 'string' ||
      typeof payload.exp !== 'number' ||
      typeof payload.iat !== 'number'
    ) {
      return null;
    }
    if (payload.exp <= Date.now()) return null;
    if (revokedTokens.has(payload.jti)) return null;
    return payload as TokenPayload;
  } catch {
    return null;
  }
}

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(map: Map<string, RateBucket>, key: string, maxAttempts: number): number | null {
  const now = Date.now();
  const bucket = map.get(key);
  if (!bucket || bucket.resetAt <= now) {
    return null;
  }
  if (bucket.count >= maxAttempts) {
    return Math.ceil((bucket.resetAt - now) / 1000);
  }
  return null;
}

function recordFailedAttempt(map: Map<string, RateBucket>, key: string): void {
  const now = Date.now();
  const existing = map.get(key);
  if (!existing || existing.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid.' });
    return;
  }
  res.locals.adminUser = payload;
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use('/api', express.json({ limit: '16kb' }));

  app.get('/api/auth/status', (_req, res) => {
    res.json({ configured: isAdminConfigured() });
  });

  app.post('/api/auth/setup', (req, res) => {
    const ip = getClientIp(req);
    const retryAfter = checkRateLimit(setupAttempts, ip, MAX_SETUP_ATTEMPTS);
    if (retryAfter !== null) {
      res.status(429).json({
        error: `Too many setup attempts. Please wait ${retryAfter} seconds and try again.`,
      });
      return;
    }

    if (isAdminConfigured()) {
      res.status(409).json({
        error: 'Admin credentials are already configured. Please sign in.',
      });
      return;
    }

    const body = req.body as { username?: unknown; password?: unknown } | undefined;
    if (!body || typeof body.username !== 'string' || typeof body.password !== 'string') {
      recordFailedAttempt(setupAttempts, ip);
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const username = body.username.trim();
    const password = body.password;

    if (username.length < 3 || username.length > 64 || !/^[a-zA-Z0-9._@-]+$/.test(username)) {
      recordFailedAttempt(setupAttempts, ip);
      res.status(400).json({
        error: 'Username must be 3–64 characters using letters, numbers, dots, underscores, @, or hyphens.',
      });
      return;
    }

    if (password.length < 6 || password.length > 128) {
      recordFailedAttempt(setupAttempts, ip);
      res.status(400).json({
        error: 'Password must be between 6 and 128 characters.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(password, salt).toString('hex');

    try {
      saveClaimedAdmin({
        username,
        salt,
        hash,
        createdAt: new Date().toISOString(),
      });
    } catch {
      res.status(500).json({ error: 'Failed to save admin credentials.' });
      return;
    }

    setupAttempts.delete(ip);
    const token = signToken(username);
    res.status(201).json({ token, username });
  });

  app.post('/api/auth/login', (req, res) => {
    const ip = getClientIp(req);
    const retryAfter = checkRateLimit(loginAttempts, ip, MAX_LOGIN_ATTEMPTS);
    if (retryAfter !== null) {
      res.status(429).json({
        error: `Too many failed sign-in attempts. Please wait ${retryAfter} seconds and try again.`,
      });
      return;
    }

    if (!isAdminConfigured()) {
      res.status(409).json({
        error: 'Admin login is not configured yet. Complete first-time setup first.',
      });
      return;
    }

    const body = req.body as { username?: unknown; password?: unknown } | undefined;
    if (!body || typeof body.username !== 'string' || typeof body.password !== 'string') {
      res.status(400).json({ error: 'Please enter both username and password.' });
      return;
    }

    const usernameInput = body.username.trim();
    const passwordInput = body.password;
    if (!usernameInput || !passwordInput || usernameInput.length > 128 || passwordInput.length > 128) {
      recordFailedAttempt(loginAttempts, ip);
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const verifiedUsername = verifyAdminCredentials(usernameInput, passwordInput);
    if (!verifiedUsername) {
      recordFailedAttempt(loginAttempts, ip);
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    loginAttempts.delete(ip);
    const token = signToken(verifiedUsername);
    res.json({ token, username: verifiedUsername });
  });

  app.get('/api/auth/me', requireAdmin, (_req, res) => {
    const payload = res.locals.adminUser as TokenPayload;
    res.json({ authenticated: true, username: payload.sub, role: payload.role });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      const payload = verifyToken(token);
      if (payload) {
        revokedTokens.set(payload.jti, payload.exp);
      }
    }
    res.json({ ok: true });
  });

  function getServerFirebaseConfig(): Record<string, string> | null {
    const envApiKey = process.env.FIREBASE_API_KEY?.trim();
    const envProjectId = process.env.FIREBASE_PROJECT_ID?.trim();
    const envAppId = process.env.FIREBASE_APP_ID?.trim();

    if (envApiKey && envProjectId && envAppId) {
      return {
        apiKey: envApiKey,
        authDomain: process.env.FIREBASE_AUTH_DOMAIN?.trim() || `${envProjectId}.firebaseapp.com`,
        projectId: envProjectId,
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET?.trim() || `${envProjectId}.firebasestorage.app`,
        messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
        appId: envAppId,
        firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID?.trim() || '(default)',
      };
    }

    // Fallback to server-side file so Firebase config is never statically bundled into frontend JS.
    try {
      const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
      if (!fs.existsSync(configPath)) return null;
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<string, unknown>;
      if (
        typeof parsed.apiKey === 'string' &&
        typeof parsed.projectId === 'string' &&
        typeof parsed.appId === 'string'
      ) {
        return {
          apiKey: parsed.apiKey,
          authDomain: typeof parsed.authDomain === 'string' ? parsed.authDomain : `${parsed.projectId}.firebaseapp.com`,
          projectId: parsed.projectId,
          storageBucket: typeof parsed.storageBucket === 'string' ? parsed.storageBucket : `${parsed.projectId}.firebasestorage.app`,
          messagingSenderId: typeof parsed.messagingSenderId === 'string' ? parsed.messagingSenderId : '',
          appId: parsed.appId,
          firestoreDatabaseId:
            typeof parsed.firestoreDatabaseId === 'string' && parsed.firestoreDatabaseId.trim()
              ? parsed.firestoreDatabaseId
              : '(default)',
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  app.get('/api/firebase-config', requireAdmin, (_req, res) => {
    const config = getServerFirebaseConfig();
    if (!config) {
      res.status(404).json({ error: 'Firebase configuration is not set on the server.' });
      return;
    }
    res.json({ config });
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    if (err && typeof err === 'object' && 'status' in err && (err as { status?: number }).status === 413) {
      res.status(413).json({ error: 'Request payload is too large.' });
      return;
    }
    res.status(500).json({ error: 'Unexpected server error.' });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { maxAge: '1d' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`NEPS Portal server running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
