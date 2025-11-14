const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settingsController');
const { authenticate } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/roleCheck');

// All routes require authentication and admin role
router.use(authenticate);
router.use(requireAdmin);

// Get all settings
router.get('/', settingsController.getSettings);

// Get settings by type
router.get('/type/:type', settingsController.getSettingsByType);

// Update setting
router.put('/:key', settingsController.updateSetting);

// Bulk update settings
router.put('/', settingsController.bulkUpdateSettings);

// Test connections
router.post('/test/telegram', settingsController.testTelegramConnection);
router.post('/test/apify', settingsController.testApifyConnection);

module.exports = router;