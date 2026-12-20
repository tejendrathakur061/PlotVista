import crypto from 'node:crypto';
import { TOTP, Secret } from 'otpauth';
import QRCode from 'qrcode';
import bcrypt from 'bcrypt';
import {
  ISSUER_NAME,
  RECOVERY_CODE_COUNT,
  RECOVERY_CODE_LENGTH,
  TOTP_WINDOW,
} from '../config/twoFactor.js';

const ENCRYPTION_ALGORITHM = 'aes-256-gcm';

const getEncryptionKey = () => {
  const keySource = process.env.TWO_FACTOR_ENCRYPTION_KEY;
  if (!keySource) {
    throw new Error('TWO_FACTOR_ENCRYPTION_KEY is not configured.');
  }
  return crypto.createHash('sha256').update(keySource).digest();
};

export const encryptSecret = (secret) => {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ENCRYPTION_ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(secret, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return [
    iv.toString('base64'),
    authTag.toString('base64'),
    encrypted.toString('base64'),
  ].join(':');
};

export const decryptSecret = (encryptedSecret) => {
  const key = getEncryptionKey();
  const [ivBase64, authTagBase64, encryptedBase64] = String(
    encryptedSecret,
  ).split(':');
  const decipher = crypto.createDecipheriv(
    ENCRYPTION_ALGORITHM,
    key,
    Buffer.from(ivBase64, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(authTagBase64, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedBase64, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
};

export const generateTotpSecret = () => new Secret({ size: 20 }).base32;

export const createTotp = (secret, accountName) =>
  new TOTP({
    issuer: ISSUER_NAME,
    label: accountName,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secret),
  });

export const createOtpauthUri = (secret, accountName) =>
  createTotp(secret, accountName).toString();

export const generateQrDataUrl = async (otpauthUri) =>
  QRCode.toDataURL(otpauthUri);

export const verifyTotpCode = (encryptedSecret, code, accountName) => {
  const secret = decryptSecret(encryptedSecret);
  const totp = createTotp(secret, accountName);
  return totp.validate({ token: code, window: TOTP_WINDOW }) !== null;
};

const recoveryCodeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const generateRecoveryCodes = (count = RECOVERY_CODE_COUNT) => {
  const codes = [];
  for (let index = 0; index < count; index += 1) {
    let code = '';
    const bytes = crypto.randomBytes(RECOVERY_CODE_LENGTH);
    for (let charIndex = 0; charIndex < RECOVERY_CODE_LENGTH; charIndex += 1) {
      code += recoveryCodeAlphabet[bytes[charIndex] % recoveryCodeAlphabet.length];
    }
    codes.push(code);
  }
  return codes;
};

export const hashRecoveryCodes = async (codes) =>
  Promise.all(codes.map((code) => bcrypt.hash(code, 10)));

export const verifyRecoveryCode = async (code, hashedCodes) => {
  for (let index = 0; index < hashedCodes.length; index += 1) {
    if (await bcrypt.compare(code, hashedCodes[index])) {
      return index;
    }
  }
  return -1;
};

export default {
  encryptSecret,
  decryptSecret,
  generateTotpSecret,
  createTotp,
  createOtpauthUri,
  generateQrDataUrl,
  verifyTotpCode,
  generateRecoveryCodes,
  hashRecoveryCodes,
  verifyRecoveryCode,
};