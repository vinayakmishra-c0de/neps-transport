const FIREBASE_ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-credential':
    'Invalid email or password. Please check your credentials and try again.',
  'auth/user-not-found':
    'No administrator account was found with this email address.',
  'auth/wrong-password':
    'Invalid email or password. Please check your credentials and try again.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/missing-email': 'Please enter your administrator email address.',
  'auth/missing-password': 'Please enter your password.',
  'auth/user-disabled':
    'This administrator account has been disabled. Contact the project owner.',
  'auth/too-many-requests':
    'Too many failed sign-in attempts. Please wait a few minutes and try again.',
  'auth/unauthorized-domain':
    'This domain is not authorized for Firebase sign-in. Add it under Authentication → Settings → Authorized domains in Firebase Console.',
  'auth/network-request-failed':
    'Network error while connecting to Firebase. Check your internet connection and try again.',
  'auth/operation-not-allowed':
    'Email/Password sign-in is not enabled in Firebase Authentication. Enable it in Firebase Console.',
  'auth/configuration-not-found':
    'Firebase Authentication is not configured for this project yet.',
  'auth/popup-closed-by-user': 'Sign-in popup was closed before finishing.',
  'auth/cancelled-popup-request': 'Sign-in popup request was cancelled.',
  'auth/weak-password': 'Password is too weak.',
  'auth/invalid-api-key':
    'Firebase API key is invalid. Check your VITE_FIREBASE_API_KEY configuration.',
  'permission-denied':
    'Permission denied. Please verify your signed-in account and Firestore security rules.',
  PERMISSION_DENIED:
    'Permission denied. Please verify your signed-in account and Firestore security rules.',
  unauthenticated: 'Your session expired. Please sign in again.',
  unavailable:
    'Firebase service is temporarily unavailable. Please try again in a moment.',
  'resource-exhausted':
    'Firebase quota exceeded. Please try again later.',
  'not-found': 'The requested record could not be found.',
};

function mapKnownCode(rawCode: unknown): string | null {
  if (typeof rawCode !== 'string' || !rawCode.trim()) return null;
  const code = rawCode.trim();
  if (FIREBASE_ERROR_MESSAGES[code]) {
    return FIREBASE_ERROR_MESSAGES[code];
  }
  const lower = code.toLowerCase();
  if (FIREBASE_ERROR_MESSAGES[lower]) {
    return FIREBASE_ERROR_MESSAGES[lower];
  }
  return null;
}

function unwrapFirestoreErrorMessage(message: string): string | null {
  const trimmed = message.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(trimmed) as { error?: unknown; code?: unknown };
    const codeMsg = mapKnownCode(parsed.code);
    if (codeMsg) return codeMsg;
    if (typeof parsed.error === 'string' && parsed.error.trim()) {
      return matchMessageText(parsed.error) || parsed.error.trim();
    }
  } catch {
    return null;
  }
  return null;
}

function matchMessageText(message: string): string | null {
  const lower = message.toLowerCase();
  if (lower.includes('auth/invalid-credential')) return FIREBASE_ERROR_MESSAGES['auth/invalid-credential'];
  if (lower.includes('auth/too-many-requests')) return FIREBASE_ERROR_MESSAGES['auth/too-many-requests'];
  if (lower.includes('auth/unauthorized-domain')) return FIREBASE_ERROR_MESSAGES['auth/unauthorized-domain'];
  if (lower.includes('auth/network-request-failed')) return FIREBASE_ERROR_MESSAGES['auth/network-request-failed'];
  if (lower.includes('auth/user-not-found')) return FIREBASE_ERROR_MESSAGES['auth/user-not-found'];
  if (lower.includes('auth/wrong-password')) return FIREBASE_ERROR_MESSAGES['auth/wrong-password'];
  if (lower.includes('auth/invalid-email')) return FIREBASE_ERROR_MESSAGES['auth/invalid-email'];
  if (lower.includes('auth/user-disabled')) return FIREBASE_ERROR_MESSAGES['auth/user-disabled'];
  if (lower.includes('auth/operation-not-allowed')) return FIREBASE_ERROR_MESSAGES['auth/operation-not-allowed'];
  if (lower.includes('auth/invalid-api-key')) return FIREBASE_ERROR_MESSAGES['auth/invalid-api-key'];
  if (lower.includes('permission-denied') || lower.includes('permission_denied') || lower.includes('missing or insufficient permissions')) {
    return FIREBASE_ERROR_MESSAGES['permission-denied'];
  }
  if (lower.includes('quota exceeded')) {
    return FIREBASE_ERROR_MESSAGES['resource-exhausted'];
  }
  return null;
}

/**
 * Converts any thrown Error, Firebase error object ({ code, message }),
 * JSON-stringified Firestore error, or unknown value into a plain readable string
 * so React never attempts to render a raw object (React error #31).
 */
export function formatErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (typeof err === 'string') {
    const trimmed = err.trim();
    if (!trimmed) return fallback;
    return (
      mapKnownCode(trimmed) ||
      unwrapFirestoreErrorMessage(trimmed) ||
      matchMessageText(trimmed) ||
      trimmed
    );
  }

  if (err && typeof err === 'object') {
    const record = err as { code?: unknown; message?: unknown };
    const mappedByCode = mapKnownCode(record.code);
    if (mappedByCode) return mappedByCode;

    if (typeof record.message === 'string' && record.message.trim()) {
      const msg = record.message.trim();
      return (
        unwrapFirestoreErrorMessage(msg) ||
        matchMessageText(msg) ||
        msg
      );
    }
  }

  return fallback;
}
