const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const logger = require('../utils/logger');

class TwoFactorService {
  // Generate secret
  generateSecret(username) {
    try {
      const secret = speakeasy.generateSecret({
        name: `Instagram Tracker (${username})`,
        length: 32
      });

      return {
        secret: secret.base32,
        otpauth_url: secret.otpauth_url
      };

    } catch (error) {
      logger.error('Generate secret error:', error);
      throw error;
    }
  }

  // Generate QR code
  async generateQRCode(otpauth_url) {
    try {
      const qrCode = await QRCode.toDataURL(otpauth_url);
      return qrCode;

    } catch (error) {
      logger.error('Generate QR code error:', error);
      throw error;
    }
  }

  // Verify token
  verifyToken(secret, token) {
    try {
      const verified = speakeasy.totp.verify({
        secret: secret,
        encoding: 'base32',
        token: token,
        window: 2 // Allow 2 time steps before/after
      });

      return verified;

    } catch (error) {
      logger.error('Verify token error:', error);
      return false;
    }
  }

  // Generate backup codes
  generateBackupCodes(count = 10) {
    const codes = [];
    for (let i = 0; i < count; i++) {
      const code = Math.random().toString(36).substring(2, 10).toUpperCase();
      codes.push(code);
    }
    return codes;
  }
}

module.exports = new TwoFactorService();