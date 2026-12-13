export function isBiometricsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.PublicKeyCredential) &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.credentials)
  );
}

function randomChallenge(len = 32): Uint8Array {
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return arr;
}

function toBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let str = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    str += String.fromCharCode(bytes[i]);
  }
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
  const binary = atob(base64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function registerPasskeyBiometric(
  userId: string,
  handle: string,
  displayName: string
): Promise<string> {
  if (!isBiometricsSupported()) {
    throw new Error('Hardware passkeys are not supported on this browser or device.');
  }

  const rpId = window.location.hostname;
  const userBytes = new TextEncoder().encode(userId).slice(0, 64);

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: randomChallenge() as BufferSource,
      rp: {
        name: 'GupShup Vault',
        id: rpId,
      },
      user: {
        id: userBytes as BufferSource,
        name: `@${handle}`,
        displayName: displayName || handle,
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },
        { alg: -257, type: 'public-key' },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
      },
      timeout: 60000,
      attestation: 'none',
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('Biometric registration was cancelled.');
  }

  return toBase64Url(credential.rawId);
}

export async function verifyPasskeyBiometric(credentialId?: string): Promise<boolean> {
  if (!isBiometricsSupported()) {
    throw new Error('Hardware passkeys are not supported on this browser or device.');
  }

  const allowCredentials: PublicKeyCredentialDescriptor[] | undefined = credentialId
    ? [
        {
          id: fromBase64Url(credentialId) as BufferSource,
          type: 'public-key',
          transports: ['internal'],
        },
      ]
    : undefined;

  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge: randomChallenge() as BufferSource,
      rpId: window.location.hostname,
      allowCredentials,
      userVerification: 'required',
      timeout: 60000,
    },
  });

  return Boolean(assertion);
}
