export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`gupshup_vault::${pin.trim()}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const bytes = Array.from(new Uint8Array(hashBuffer));
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyPinOrSecretCode(
  input: string,
  storedHash?: string | null
): Promise<boolean> {
  const normalized = input.trim();
  if (!normalized) return false;
  if (!storedHash) {
    return normalized === '1234' || normalized.toLowerCase() === 'secret';
  }
  const hashed = await hashPin(normalized);
  return hashed === storedHash;
}
