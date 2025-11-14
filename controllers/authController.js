const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const db = require('../config/database');
const logger = require('../utils/logger');
const { JWT_EXPIRY } = require('../utils/constants');

const authController = {
  // Login
  login: async (req, res) => {
    try {
      const { username, password } = req.body;

      // Validate input
      if (!username || !password) {
        return res.status(400).json({
          success: false,
          message: 'Username and password are required'
        });
      }

      // Get user
      const result = await db.query(
        'SELECT * FROM users WHERE username = $1 AND is_active = true',
        [username]
      );

      if (result.rows.length === 0) {
        return res.status(401).json({
          success: false,
          message: 'Invalid username or password'
        });
      }

      const user = result.rows[0];

      // Verify password
      const isValidPassword = await bcrypt.compare(password, user.password_hash);

      if (!isValidPassword) {
        return res.status(401).json({
          success: false,
          message: 'Invalid username or password'
        });
      }

      // Check if 2FA is enabled
      const twoFAResult = await db.query(
        'SELECT is_enabled FROM two_factor_auth WHERE user_id = $1',
        [user.id]
      );

      const requires2FA = twoFAResult.rows.length > 0 && twoFAResult.rows[0].is_enabled;

      if (requires2FA) {
        // Generate temporary token for 2FA verification
        const tempToken = jwt.sign(
          { userId: user.id, requires2FA: true },
          process.env.JWT_SECRET,
          { expiresIn: '5m' }
        );

        return res.json({
          success: true,
          requires2FA: true,
          tempToken,
          message: 'Please enter your 2FA code'
        });
      }

      // Generate JWT token
      const token = jwt.sign(
        {
          userId: user.id,
          username: user.username,
          role: user.role,
          teamUid: user.team_uid
        },
        process.env.JWT_SECRET,
        { expiresIn: JWT_EXPIRY }
      );

      // Update last login
      await db.query(
        'UPDATE users SET last_login = NOW() WHERE id = $1',
        [user.id]
      );

      // Log activity
      await db.query(
        `INSERT INTO activity_logs (user_id, username, action, entity_type, ip_address)
         VALUES ($1, $2, $3, $4, $5)`,
        [user.id, user.username, 'login', 'user', req.ip]
      );

      res.json({
        success: true,
        token,
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
          teamUid: user.team_uid
        }
      });

    } catch (error) {
      logger.error('Login error:', error);
      res.status(500).json({
        success: false,
        message: 'Login failed'
      });
    }
  },

  // Verify 2FA
  verify2FA: async (req, res) => {
    try {
      const { tempToken, code } = req.body;

      if (!tempToken || !code) {
        return res.status(400).json({
          success: false,
          message: 'Token and code are required'
        });
      }

      // Verify temp token
      const decoded = jwt.verify(tempToken, process.env.JWT_SECRET);

      if (!decoded.requires2FA) {
        return res.status(400).json({
          success: false,
          message: 'Invalid token'
        });
      }

      // Get 2FA secret
      const result = await db.query(
        'SELECT secret FROM two_factor_auth WHERE user_id = $1 AND is_enabled = true',
        [decoded.userId]
      );

      if (result.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: '2FA not set up'
        });
      }

      const secret = result.rows[0].secret;

      // Verify code
      const isValid = speakeasy.totp.verify({
        secret,
        encoding: 'base32',
        token: code,
        window: 2
      });

      if (!isValid) {
        return res.status(401).json({
          success: false,
          message: 'Invalid 2FA code'
        });
      }

      // Get user
      const userResult = await db.query(
        'SELECT * FROM users WHERE id = $1',
        [decoded.userId]
      );

      const user = userResult.rows[0];

      // Generate full JWT token
      const token = jwt.sign(
        {
          userId: user.id,
          username: user.username,
          role: user.role,
          teamUid: user.team_uid
        },
        process.env.JWT_SECRET,
        { expiresIn: JWT_EXPIRY }
      );

      // Update last login
      await db.query(
        'UPDATE users SET last_login = NOW() WHERE id = $1',
        [user.id]
      );

      // Update 2FA last used
      await db.query(
        'UPDATE two_factor_auth SET last_used_at = NOW() WHERE user_id = $1',
        [user.id]
      );

      res.json({
        success: true,
        token,
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
          teamUid: user.team_uid
        }
      });

    } catch (error) {
      logger.error('2FA verification error:', error);
      res.status(500).json({
        success: false,
        message: '2FA verification failed'
      });
    }
  },

  // Get current user
  getCurrentUser: async (req, res) => {
    try {
      const result = await db.query(
        `SELECT u.id, u.username, u.role, u.team_uid, u.last_login,
                t.team_name, t2.is_enabled as two_fa_enabled
         FROM users u
         LEFT JOIN teams t ON u.team_uid = t.team_uid
         LEFT JOIN two_factor_auth t2 ON u.id = t2.user_id
         WHERE u.id = $1`,
        [req.user.id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.json({
        success: true,
        user: result.rows[0]
      });

    } catch (error) {
      logger.error('Get current user error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get user data'
      });
    }
  },

  // Logout
  logout: async (req, res) => {
    try {
      // Log activity
      await db.query(
        `INSERT INTO activity_logs (user_id, username, action, entity_type, ip_address)
         VALUES ($1, $2, $3, $4, $5)`,
        [req.user.id, req.user.username, 'logout', 'user', req.ip]
      );

      res.json({
        success: true,
        message: 'Logged out successfully'
      });

    } catch (error) {
      logger.error('Logout error:', error);
      res.status(500).json({
        success: false,
        message: 'Logout failed'
      });
    }
  },

  // Setup 2FA
  setup2FA: async (req, res) => {
    try {
      // Check if already set up
      const existing = await db.query(
        'SELECT id FROM two_factor_auth WHERE user_id = $1',
        [req.user.id]
      );

      if (existing.rows.length > 0) {
        return res.status(400).json({
          success: false,
          message: '2FA already set up. Disable it first to reset.'
        });
      }

      // Generate secret
      const secret = speakeasy.generateSecret({
        name: `Instagram Tracker (${req.user.username})`
      });

      // Generate QR code
      const qrCode = await QRCode.toDataURL(secret.otpauth_url);

      // Save secret (not enabled yet)
      await db.query(
        `INSERT INTO two_factor_auth (user_id, secret, is_enabled)
         VALUES ($1, $2, false)
         ON CONFLICT (user_id) DO UPDATE SET secret = $2`,
        [req.user.id, secret.base32]
      );

      res.json({
        success: true,
        secret: secret.base32,
        qrCode,
        message: 'Scan QR code with your authenticator app'
      });

    } catch (error) {
      logger.error('2FA setup error:', error);
      res.status(500).json({
        success: false,
        message: '2FA setup failed'
      });
    }
  },

  // Enable 2FA
  enable2FA: async (req, res) => {
    try {
      const { code } = req.body;

      if (!code) {
        return res.status(400).json({
          success: false,
          message: 'Verification code is required'
        });
      }

      // Get secret
      const result = await db.query(
        'SELECT secret FROM two_factor_auth WHERE user_id = $1',
        [req.user.id]
      );

      if (result.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: '2FA not set up. Please set up 2FA first.'
        });
      }

      const secret = result.rows[0].secret;

      // Verify code
      const isValid = speakeasy.totp.verify({
        secret,
        encoding: 'base32',
        token: code,
        window: 2
      });

      if (!isValid) {
        return res.status(401).json({
          success: false,
          message: 'Invalid verification code'
        });
      }

      // Enable 2FA
      await db.query(
        'UPDATE two_factor_auth SET is_enabled = true, enabled_at = NOW() WHERE user_id = $1',
        [req.user.id]
      );

      // Log activity
      await db.query(
        `INSERT INTO activity_logs (user_id, username, action, entity_type, details)
         VALUES ($1, $2, $3, $4, $5)`,
        [req.user.id, req.user.username, 'enable_2fa', 'user', '2FA enabled']
      );

      res.json({
        success: true,
        message: '2FA enabled successfully'
      });

    } catch (error) {
      logger.error('2FA enable error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to enable 2FA'
      });
    }
  },

  // Disable 2FA
  disable2FA: async (req, res) => {
    try {
      const { password } = req.body;

      if (!password) {
        return res.status(400).json({
          success: false,
          message: 'Password is required'
        });
      }

      // Verify password
      const userResult = await db.query(
        'SELECT password_hash FROM users WHERE id = $1',
        [req.user.id]
      );

      const isValidPassword = await bcrypt.compare(password, userResult.rows[0].password_hash);

      if (!isValidPassword) {
        return res.status(401).json({
          success: false,
          message: 'Invalid password'
        });
      }

      // Disable 2FA
      await db.query(
        'UPDATE two_factor_auth SET is_enabled = false WHERE user_id = $1',
        [req.user.id]
      );

      // Log activity
      await db.query(
        `INSERT INTO activity_logs (user_id, username, action, entity_type, details)
         VALUES ($1, $2, $3, $4, $5)`,
        [req.user.id, req.user.username, 'disable_2fa', 'user', '2FA disabled']
      );

      res.json({
        success: true,
        message: '2FA disabled successfully'
      });

    } catch (error) {
      logger.error('2FA disable error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to disable 2FA'
      });
    }
  }
};

module.exports = authController;