// Embedded Ed25519 public key used to verify ai-layer Pro/Team license keys offline.
// The matching private key never ships - it lives only on the maintainer's machine
// and is used by scripts/sign-license.mjs to issue keys after a Polar purchase.
// Verification is fully local: no network, no telemetry, no phone-home.
export const SIGNING_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAf1EyYw1koPFMnkzfXHn+9yw9i5cvtlzQbnIoiuc2c8Y=
-----END PUBLIC KEY-----
`

// License key wire format: AIL1.<payloadBase64url>.<signatureBase64url>
export const LICENSE_PREFIX = 'AIL1'
