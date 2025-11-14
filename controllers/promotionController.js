const db = require('../config/database');
const logger = require('../utils/logger');
const { ROLES } = require('../utils/constants');

const promotionController = {
  // Get promotions with filtering
  getPromotions: async (req, res) => {
    try {
      const {
        page = 1,
        limit = 50,
        status,
        team_uid,
        staff_uid,
        blogger_uid,
        date_from,
        date_to,
        search
      } = req.query;

      const offset = (page - 1) * limit;
      
      // Build WHERE clause based on filters
      let whereConditions = [];
      let queryParams = [];
      let paramIndex = 1;

      // Team filtering based on user role
      if (req.user.role === ROLES.SUPER_ADMIN) {
        // Admin can filter by team or see all
        if (team_uid) {
          whereConditions.push(`p.team_uid = $${paramIndex}`);
          queryParams.push(team_uid);
          paramIndex++;
        }
      } else {
        // Team members can only see their own team's data
        whereConditions.push(`p.team_uid = $${paramIndex}`);
        queryParams.push(req.user.team_uid);
        paramIndex++;
      }

      // Status filter
      if (status) {
        whereConditions.push(`p.status = $${paramIndex}`);
        queryParams.push(status);
        paramIndex++;
      }

      // Staff filter
      if (staff_uid) {
        whereConditions.push(`p.staff_uid = $${paramIndex}`);
        queryParams.push(staff_uid);
        paramIndex++;
      }

      // Blogger filter
      if (blogger_uid) {
        whereConditions.push(`p.blogger_uid = $${paramIndex}`);
        queryParams.push(blogger_uid);
        paramIndex++;
      }

      // Date range filter
      if (date_from) {
        whereConditions.push(`p.created_at >= $${paramIndex}`);
        queryParams.push(date_from);
        paramIndex++;
      }

      if (date_to) {
        whereConditions.push(`p.created_at <= $${paramIndex}`);
        queryParams.push(date_to);
        paramIndex++;
      }

      // Search filter (search in blogger_uid, staff_uid, video_link)
      if (search) {
        whereConditions.push(`(
          p.blogger_uid ILIKE $${paramIndex} OR 
          p.staff_uid ILIKE $${paramIndex} OR
          p.video_link ILIKE $${paramIndex} OR
          p.owner_username ILIKE $${paramIndex}
        )`);
        queryParams.push(`%${search}%`);
        paramIndex++;
      }

      const whereClause = whereConditions.length > 0 
        ? 'WHERE ' + whereConditions.join(' AND ')
        : '';

      // Get total count
      const countQuery = `
        SELECT COUNT(*) as total
        FROM promotions p
        ${whereClause}
      `;

      const countResult = await db.query(countQuery, queryParams);
      const totalRecords = parseInt(countResult.rows[0].total);
      const totalPages = Math.ceil(totalRecords / limit);

      // Get paginated data
      queryParams.push(limit, offset);
      const dataQuery = `
        SELECT 
          p.*,
          t.team_name
        FROM promotions p
        LEFT JOIN teams t ON p.team_uid = t.team_uid
        ${whereClause}
        ORDER BY p.created_at DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

      const dataResult = await db.query(dataQuery, queryParams);

      res.json({
        success: true,
        data: dataResult.rows,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          totalRecords,
          totalPages
        }
      });

    } catch (error) {
      logger.error('Get promotions error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get promotions'
      });
    }
  },

  // Get single promotion
  getPromotionById: async (req, res) => {
    try {
      const { id } = req.params;

      const query = `
        SELECT 
          p.*,
          t.team_name
        FROM promotions p
        LEFT JOIN teams t ON p.team_uid = t.team_uid
        WHERE p.id = $1
      `;

      const result = await db.query(query, [id]);

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Promotion not found'
        });
      }

      const promotion = result.rows[0];

      // Check access
      if (req.user.role !== ROLES.SUPER_ADMIN && promotion.team_uid !== req.user.team_uid) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      res.json({
        success: true,
        data: promotion
      });

    } catch (error) {
      logger.error('Get promotion error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get promotion'
      });
    }
  },

  // Update promotion
  updatePromotion: async (req, res) => {
    try {
      const { id } = req.params;
      const { video_link, status, views, likes, comments, amount } = req.body;

      // Check if promotion exists and user has access
      const checkQuery = 'SELECT team_uid FROM promotions WHERE id = $1';
      const checkResult = await db.query(checkQuery, [id]);

      if (checkResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Promotion not found'
        });
      }

      const promotion = checkResult.rows[0];

      // Check access
      if (req.user.role !== ROLES.SUPER_ADMIN && promotion.team_uid !== req.user.team_uid) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      // Build update query
      let updateFields = [];
      let queryParams = [];
      let paramIndex = 1;

      if (video_link !== undefined) {
        updateFields.push(`video_link = $${paramIndex}`);
        queryParams.push(video_link);
        paramIndex++;
      }

      if (status !== undefined) {
        updateFields.push(`status = $${paramIndex}`);
        queryParams.push(status);
        paramIndex++;
      }

      if (views !== undefined) {
        updateFields.push(`views = $${paramIndex}`);
        queryParams.push(views);
        paramIndex++;
      }

      if (likes !== undefined) {
        updateFields.push(`likes = $${paramIndex}`);
        queryParams.push(likes);
        paramIndex++;
      }

      if (comments !== undefined) {
        updateFields.push(`comments = $${paramIndex}`);
        queryParams.push(comments);
        paramIndex++;
      }

      if (amount !== undefined) {
        updateFields.push(`amount = $${paramIndex}`);
        queryParams.push(amount);
        paramIndex++;
      }

      if (updateFields.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No fields to update'
        });
      }

      updateFields.push(`updated_at = NOW()`);
      queryParams.push(id);

      const updateQuery = `
        UPDATE promotions
        SET ${updateFields.join(', ')}
        WHERE id = $${paramIndex}
        RETURNING *
      `;

      const result = await db.query(updateQuery, queryParams);

      // Log activity
      await db.query(
        `INSERT INTO activity_logs (user_id, username, action, entity_type, entity_id, details)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [req.user.id, req.user.username, 'update', 'promotion', id, JSON.stringify(req.body)]
      );

      res.json({
        success: true,
        message: 'Promotion updated successfully',
        data: result.rows[0]
      });

    } catch (error) {
      logger.error('Update promotion error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update promotion'
      });
    }
  },

  // Delete promotion
  deletePromotion: async (req, res) => {
    try {
      const { id } = req.params;

      // Check if promotion exists and user has access
      const checkQuery = 'SELECT team_uid FROM promotions WHERE id = $1';
      const checkResult = await db.query(checkQuery, [id]);

      if (checkResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Promotion not found'
        });
      }

      const promotion = checkResult.rows[0];

      // Check access (only admin can delete)
      if (req.user.role !== ROLES.SUPER_ADMIN) {
        return res.status(403).json({
          success: false,
          message: 'Only admin can delete promotions'
        });
      }

      // Delete promotion
      await db.query('DELETE FROM promotions WHERE id = $1', [id]);

      // Log activity
      await db.query(
        `INSERT INTO activity_logs (user_id, username, action, entity_type, entity_id)
         VALUES ($1, $2, $3, $4, $5)`,
        [req.user.id, req.user.username, 'delete', 'promotion', id]
      );

      res.json({
        success: true,
        message: 'Promotion deleted successfully'
      });

    } catch (error) {
      logger.error('Delete promotion error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete promotion'
      });
    }
  },

  // Export promotions
  exportPromotions: async (req, res) => {
    try {
      const { team_uid, date_from, date_to } = req.body;

      let whereConditions = [];
      let queryParams = [];
      let paramIndex = 1;

      // Team filtering
      if (req.user.role === ROLES.SUPER_ADMIN) {
        if (team_uid) {
          whereConditions.push(`p.team_uid = $${paramIndex}`);
          queryParams.push(team_uid);
          paramIndex++;
        }
      } else {
        whereConditions.push(`p.team_uid = $${paramIndex}`);
        queryParams.push(req.user.team_uid);
        paramIndex++;
      }

      // Date filters
      if (date_from) {
        whereConditions.push(`p.created_at >= $${paramIndex}`);
        queryParams.push(date_from);
        paramIndex++;
      }

      if (date_to) {
        whereConditions.push(`p.created_at <= $${paramIndex}`);
        queryParams.push(date_to);
        paramIndex++;
      }

      const whereClause = whereConditions.length > 0 
        ? 'WHERE ' + whereConditions.join(' AND ')
        : '';

      const query = `
        SELECT 
          p.*,
          t.team_name
        FROM promotions p
        LEFT JOIN teams t ON p.team_uid = t.team_uid
        ${whereClause}
        ORDER BY p.created_at DESC
      `;

      const result = await db.query(query, queryParams);

      res.json({
        success: true,
        data: result.rows,
        count: result.rows.length
      });

    } catch (error) {
      logger.error('Export promotions error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to export promotions'
      });
    }
  }
};

module.exports = promotionController;