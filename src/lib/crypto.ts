const E2EE_PREFIX = 'e2ee:v1:';

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generateSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return toBase64(bytes);
}

export async function hashPasscode(passcode: string, saltB64: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passcode),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBytes = fromBase64(saltB64);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return toBase64(new Uint8Array(bits));
}

async function deriveAesKey(passcode: string, saltB64: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passcode),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  const saltBytes = fromBase64(saltB64);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptText(
  plaintext: string,
  passcode: string,
  saltB64: string
): Promise<string> {
  const key = await deriveAesKey(passcode, saltB64);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );
  return `${E2EE_PREFIX}${toBase64(iv)}:${toBase64(new Uint8Array(cipherBuffer))}`;
}

export async function decryptText(
  payload: string,
  passcode: string,
  saltB64: string
): Promise<string> {
  if (!payload.startsWith(E2EE_PREFIX)) return payload;
  if (!passcode || !saltB64) {
    return '[Encrypted message — unlock your Vault Passcode to decrypt]';
  }
  try {
    const rest = payload.slice(E2EE_PREFIX.length);
    const [ivB64, cipherB64] = rest.split(':');
    if (!ivB64 || !cipherB64) return '[Malformed encrypted payload]';
    const key = await deriveAesKey(passcode, saltB64);
    const iv = fromBase64(ivB64);
    const cipherBytes = fromBase64(cipherB64);
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
      key,
      cipherBytes.buffer as ArrayBuffer
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    return '[Encrypted message — enter matching Vault Passcode to view]';
  }
}

export function isEncryptedPayload(text: string): boolean {
  return text.startsWith(E2EE_PREFIX);
}
