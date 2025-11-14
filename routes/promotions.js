const express = require('express');
const router = express.Router();
const promotionController = require('../controllers/promotionController');
const { authenticate } = require('../middleware/auth');
const { checkTeamAccess } = require('../middleware/roleCheck');

// All routes require authentication
router.use(authenticate);

// Get promotions (filtered by user's team)
router.get('/', promotionController.getPromotions);

// Get single promotion
router.get('/:id', checkTeamAccess, promotionController.getPromotionById);

// Update promotion
router.put('/:id', checkTeamAccess, promotionController.updatePromotion);

// Delete promotion
router.delete('/:id', checkTeamAccess, promotionController.deletePromotion);

// Export promotions
router.post('/export', promotionController.exportPromotions);

module.exports = router;