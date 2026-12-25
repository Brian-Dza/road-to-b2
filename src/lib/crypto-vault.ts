import {
  type EncryptedSecretEnvelope,
  EncryptedSecretEnvelopeSchema,
} from "@/schemas/account.schema.ts";

export const CURRENT_PBKDF2_ITERATIONS = 600_000;
const LEGACY_SESSION_VAULT_PREFIX = "road-to-b2:vault-session-key:v1:";

export interface DerivedVaultKeyHandle {
  readonly key: CryptoKey;
  readonly saltB64: string;
  readonly iterations: number;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i];
    if (byte !== undefined) {
      binary += String.fromCharCode(byte);
    }
  }
  return window.btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = window.atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function toArrayBufferSlice(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new ArrayBuffer(bytes.byteLength);
  const view = new Uint8Array(copy);
  view.set(bytes);
  return view;
}

function buildVaultEnvelopeAad(
  userId: string,
  version: 2,
  iterations: number,
  saltB64: string,
): Uint8Array<ArrayBuffer> {
  const canonical = `road-to-b2:vault:v${version}:${userId}:AES-GCM-256-PBKDF2-SHA256:${iterations}:${saltB64}`;
  return toArrayBufferSlice(new TextEncoder().encode(canonical));
}

export function generateVaultSaltB64(): string {
  const randomBytes = new Uint8Array(16);
  window.crypto.getRandomValues(randomBytes);
  return bytesToBase64(randomBytes);
}

export function needsVaultEnvelopeUpgrade(envelope: EncryptedSecretEnvelope): boolean {
  return envelope.version < 2 || envelope.iterations < CURRENT_PBKDF2_ITERATIONS;
}

/**
 * Derives a non-extractable AES-GCM-256 CryptoKey directly via WebCrypto PBKDF2-SHA256.
 * Raw key bytes are never exposed to JavaScript or written to Web Storage.
 */
export async function deriveNonExtractableVaultKey(
  password: string,
  saltB64: string,
  iterations: number = CURRENT_PBKDF2_ITERATIONS,
): Promise<DerivedVaultKeyHandle> {
  const passwordBytes = new TextEncoder().encode(password);
  const saltBytes = base64ToBytes(saltB64);

  const keyMaterial = await window.crypto.subtle.importKey(
    "raw",
    toArrayBufferSlice(passwordBytes),
    "PBKDF2",
    false,
    ["deriveKey"],
  );

  const aesKey = await window.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );

  return {
    key: aesKey,
    saltB64,
    iterations,
  };
}

export async function encryptSecretWithVaultKey(
  plainSecret: string,
  handle: DerivedVaultKeyHandle,
  userId: string,
): Promise<EncryptedSecretEnvelope> {
  if (handle.iterations < CURRENT_PBKDF2_ITERATIONS) {
    throw new Error("Vault key handle does not meet current PBKDF2 security baseline.");
  }

  const ivBuffer = new ArrayBuffer(12);
  const iv = new Uint8Array(ivBuffer);
  window.crypto.getRandomValues(iv);

  const plainBytes = new TextEncoder().encode(plainSecret);
  const aad = buildVaultEnvelopeAad(userId, 2, handle.iterations, handle.saltB64);

  const cipherBuffer = await window.crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      additionalData: aad,
    },
    handle.key,
    toArrayBufferSlice(plainBytes),
  );

  return EncryptedSecretEnvelopeSchema.parse({
    version: 2,
    algorithm: "AES-GCM-256-PBKDF2-SHA256",
    iterations: handle.iterations,
    saltB64: handle.saltB64,
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(cipherBuffer)),
    updatedAtIso: new Date().toISOString(),
  });
}

export async function decryptSecretWithVaultKey(
  envelope: EncryptedSecretEnvelope,
  handle: DerivedVaultKeyHandle,
  userId: string,
): Promise<string> {
  const validated = EncryptedSecretEnvelopeSchema.parse(envelope);
  const iv = base64ToBytes(validated.ivB64);
  const ciphertext = base64ToBytes(validated.ciphertextB64);

  const algorithmParams: AesGcmParams =
    validated.version === 2
      ? {
          name: "AES-GCM",
          iv,
          additionalData: buildVaultEnvelopeAad(userId, 2, validated.iterations, validated.saltB64),
        }
      : {
          name: "AES-GCM",
          iv,
        };

  const plainBuffer = await window.crypto.subtle.decrypt(algorithmParams, handle.key, ciphertext);
  return new TextDecoder().decode(plainBuffer);
}

/**
 * Purges any legacy Base64 vault keys left in sessionStorage by earlier builds.
 */
export function purgeLegacySessionVaultKeys(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const k = window.sessionStorage.key(i);
      if (k?.startsWith(LEGACY_SESSION_VAULT_PREFIX)) {
        keysToDelete.push(k);
      }
    }
    for (const k of keysToDelete) {
      window.sessionStorage.removeItem(k);
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}
