const db = require('../config/database');
const logger = require('../utils/logger');
const axios = require('axios');

const settingsController = {
  // Get all settings
  getSettings: async (req, res) => {
    try {
      const query = `
        SELECT 
          id, setting_key, setting_value, setting_type, 
          description, updated_at
        FROM app_settings
        ORDER BY setting_type, setting_key
      `;

      const result = await db.query(query);

      // Group by type
      const grouped = result.rows.reduce((acc, setting) => {
        if (!acc[setting.setting_type]) {
          acc[setting.setting_type] = [];
        }
        acc[setting.setting_type].push(setting);
        return acc;
      }, {});

      res.json({
        success: true,
        data: grouped
      });

    } catch (error) {
      logger.error('Get settings error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get settings'
      });
    }
  },

  // Get settings by type
  getSettingsByType: async (req, res) => {
    try {
      const { type } = req.params;

      const query = `
        SELECT 
          id, setting_key, setting_value, setting_type, 
          description, updated_at
        FROM app_settings
        WHERE setting_type = $1
        ORDER BY setting_key
      `;

      const result = await db.query(query, [type]);

      res.json({
        success: true,
        data: result.rows
      });

    } catch (error) {
      logger.error('Get settings by type error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get settings'
      });
    }
  },

  // Update single setting
  updateSetting: async (req, res) => {
    try {
      const { key } = req.params;
      const { value } = req.body;

      if (value === undefined) {
        return res.status(400).json({
          success: false,
          message: 'Value is required'
        });
      }

      const query = `
        UPDATE app_settings
        SET setting_value = $1, updated_by = $2, updated_at = NOW()
        WHERE setting_key = $3
        RETURNING *
      `;

      const result = await db.query(query, [value, req.user.id, key]);

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Setting not found'
        });
      }

      // Log activity
      await db.query(
        `INSERT INTO activity_logs (user_id, username, action, entity_type, details)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          req.user.id,
          req.user.username,
          'settings_change',
          'setting',
          `Updated ${key} to ${value}`
        ]
      );

      res.json({
        success: true,
        message: 'Setting updated successfully',
        data: result.rows[0]
      });

    } catch (error) {
      logger.error('Update setting error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update setting'
      });
    }
  },

  // Bulk update settings
  bulkUpdateSettings: async (req, res) => {
    try {
      const { settings } = req.body;

      if (!Array.isArray(settings) || settings.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Settings array is required'
        });
      }

      const client = await db.pool.connect();

      try {
        await client.query('BEGIN');

        for (const setting of settings) {
          await client.query(
            `UPDATE app_settings
             SET setting_value = $1, updated_by = $2, updated_at = NOW()
             WHERE setting_key = $3`,
            [setting.value, req.user.id, setting.key]
          );
        }

        await client.query('COMMIT');

        // Log activity
        await db.query(
          `INSERT INTO activity_logs (user_id, username, action, entity_type, details)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            req.user.id,
            req.user.username,
            'settings_change',
            'setting',
            `Bulk updated ${settings.length} settings`
          ]
        );

        res.json({
          success: true,
          message: 'Settings updated successfully'
        });

      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }

    } catch (error) {
      logger.error('Bulk update settings error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update settings'
      });
    }
  },

  // Test Telegram connection
  testTelegramConnection: async (req, res) => {
    try {
      // Get Telegram settings
      const result = await db.query(
        `SELECT setting_key, setting_value 
         FROM app_settings 
         WHERE setting_type = 'telegram'`
      );

      const settings = {};
      result.rows.forEach(row => {
        settings[row.setting_key] = row.setting_value;
      });

      const botToken = settings.telegram_bot_token;

      if (!botToken) {
        return res.status(400).json({
          success: false,
          message: 'Telegram bot token not configured'
        });
      }

      // Test by calling getMe
      const response = await axios.get(
        `https://api.telegram.org/bot${botToken}/getMe`
      );

      if (response.data.ok) {
        res.json({
          success: true,
          message: 'Telegram connection successful',
          data: {
            bot_username: response.data.result.username,
            bot_name: response.data.result.first_name
          }
        });
      } else {
        res.status(400).json({
          success: false,
          message: 'Telegram connection failed',
          error: response.data.description
        });
      }

    } catch (error) {
      logger.error('Test Telegram connection error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to test Telegram connection',
        error: error.message
      });
    }
  },

  // Test Apify connection
  testApifyConnection: async (req, res) => {
    try {
      // Get Apify settings
      const result = await db.query(
        `SELECT setting_key, setting_value 
         FROM app_settings 
         WHERE setting_type = 'apify'`
      );

      const settings = {};
      result.rows.forEach(row => {
        settings[row.setting_key] = row.setting_value;
      });

      const apifyToken = settings.apify_token;
      const actorId = settings.apify_actor_id;

      if (!apifyToken) {
        return res.status(400).json({
          success: false,
          message: 'Apify token not configured'
        });
      }

      // Test by getting actor info
      const response = await axios.get(
        `https://api.apify.com/v2/acts/${actorId}?token=${apifyToken}`
      );

      if (response.data) {
        res.json({
          success: true,
          message: 'Apify connection successful',
          data: {
            actor_name: response.data.data.name,
            actor_title: response.data.data.title
          }
        });
      } else {
        res.status(400).json({
          success: false,
          message: 'Apify connection failed'
        });
      }

    } catch (error) {
      logger.error('Test Apify connection error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to test Apify connection',
        error: error.response?.data?.error?.message || error.message
      });
    }
  }
};

module.exports = settingsController;