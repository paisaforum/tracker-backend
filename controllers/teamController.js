const bcrypt = require('bcryptjs');
const db = require('../config/database');
const logger = require('../utils/logger');

const teamController = {
  // Get all teams
  getTeams: async (req, res) => {
    try {
      const query = `
        SELECT 
          t.*,
          COUNT(p.id) as total_promotions,
          COALESCE(SUM(p.amount), 0) as total_spent,
          u.username as login_username
        FROM teams t
        LEFT JOIN promotions p ON t.team_uid = p.team_uid
        LEFT JOIN users u ON t.team_uid = u.team_uid AND u.role = 'team_member'
        GROUP BY t.id, u.username
        ORDER BY t.team_uid
      `;

      const result = await db.query(query);

      res.json({
        success: true,
        data: result.rows
      });

    } catch (error) {
      logger.error('Get teams error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get teams'
      });
    }
  },

  // Get single team
  getTeamById: async (req, res) => {
    try {
      const { id } = req.params;

      const query = `
        SELECT 
          t.*,
          COUNT(p.id) as total_promotions,
          COALESCE(SUM(p.amount), 0) as total_spent,
          u.username as login_username,
          u.last_login
        FROM teams t
        LEFT JOIN promotions p ON t.team_uid = p.team_uid
        LEFT JOIN users u ON t.team_uid = u.team_uid AND u.role = 'team_member'
        WHERE t.id = $1
        GROUP BY t.id, u.username, u.last_login
      `;

      const result = await db.query(query, [id]);

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Team not found'
        });
      }

      res.json({
        success: true,
        data: result.rows[0]
      });

    } catch (error) {
      logger.error('Get team error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get team'
      });
    }
  },

  // Create team
  createTeam: async (req, res) => {
    try {
      const { 
        team_uid, 
        team_name, 
        description, 
        contact_email, 
        contact_phone,
        password = 'Admin@123' // Default password
      } = req.body;

      // Validate
      if (!team_uid || !team_name) {
        return res.status(400).json({
          success: false,
          message: 'Team UID and name are required'
        });
      }

      // Check if team already exists
      const existingTeam = await db.query(
        'SELECT id FROM teams WHERE team_uid = $1',
        [team_uid]
      );

      if (existingTeam.rows.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Team UID already exists'
        });
      }

      const client = await db.pool.connect();

      try {
        await client.query('BEGIN');

        // Create team
        const teamResult = await client.query(
          `INSERT INTO teams (team_uid, team_name, description, contact_email, contact_phone)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING *`,
          [team_uid, team_name, description, contact_email, contact_phone]
        );

        // Create user login for team
        const passwordHash = await bcrypt.hash(password, 10);

        await client.query(
          `INSERT INTO users (username, password_hash, role, team_uid)
           VALUES ($1, $2, 'team_member', $3)`,
          [team_uid, passwordHash, team_uid]
        );

        await client.query('COMMIT');

        // Log activity
        await db.query(
          `INSERT INTO activity_logs (user_id, username, action, entity_type, entity_id, details)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            req.user.id,
            req.user.username,
            'create',
            'team',
            teamResult.rows[0].id,
            `Created team ${team_name}`
          ]
        );

        res.json({
          success: true,
          message: 'Team created successfully',
          data: teamResult.rows[0]
        });

      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }

    } catch (error) {
      logger.error('Create team error:', error);
      
      if (error.code === '23505') { // Unique violation
        return res.status(400).json({
          success: false,
          message: 'Team UID already exists'
        });
      }

      res.status(500).json({
        success: false,
        message: 'Failed to create team'
      });
    }
  },

  // Update team
  updateTeam: async (req, res) => {
    try {
      const { id } = req.params;
      const { 
        team_name, 
        description, 
        is_active, 
        contact_email, 
        contact_phone 
      } = req.body;

      // Build update query
      let updateFields = [];
      let queryParams = [];
      let paramIndex = 1;

      if (team_name !== undefined) {
        updateFields.push(`team_name = $${paramIndex}`);
        queryParams.push(team_name);
        paramIndex++;
      }

      if (description !== undefined) {
        updateFields.push(`description = $${paramIndex}`);
        queryParams.push(description);
        paramIndex++;
      }

      if (is_active !== undefined) {
        updateFields.push(`is_active = $${paramIndex}`);
        queryParams.push(is_active);
        paramIndex++;
      }

      if (contact_email !== undefined) {
        updateFields.push(`contact_email = $${paramIndex}`);
        queryParams.push(contact_email);
        paramIndex++;
      }

      if (contact_phone !== undefined) {
        updateFields.push(`contact_phone = $${paramIndex}`);
        queryParams.push(contact_phone);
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

      const query = `
        UPDATE teams
        SET ${updateFields.join(', ')}
        WHERE id = $${paramIndex}
        RETURNING *
      `;

      const result = await db.query(query, queryParams);

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Team not found'
        });
      }

      // Log activity
      await db.query(
        `INSERT INTO activity_logs (user_id, username, action, entity_type, entity_id, details)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          req.user.id,
          req.user.username,
          'update',
          'team',
          id,
          JSON.stringify(req.body)
        ]
      );

      res.json({
        success: true,
        message: 'Team updated successfully',
        data: result.rows[0]
      });

    } catch (error) {
      logger.error('Update team error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update team'
      });
    }
  },

  // Delete team
  deleteTeam: async (req, res) => {
    try {
      const { id } = req.params;

      // Check if team has promotions
      const promotionsCheck = await db.query(
        'SELECT COUNT(*) as count FROM promotions WHERE team_uid = (SELECT team_uid FROM teams WHERE id = $1)',
        [id]
      );

      if (parseInt(promotionsCheck.rows[0].count) > 0) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete team with existing promotions'
        });
      }

      const client = await db.pool.connect();

      try {
        await client.query('BEGIN');

        // Get team_uid before deleting
        const teamResult = await client.query(
          'SELECT team_uid FROM teams WHERE id = $1',
          [id]
        );

        if (teamResult.rows.length === 0) {
          throw new Error('Team not found');
        }

        const teamUid = teamResult.rows[0].team_uid;

        // Delete associated user
        await client.query(
          'DELETE FROM users WHERE team_uid = $1',
          [teamUid]
        );

        // Delete team
        await client.query('DELETE FROM teams WHERE id = $1', [id]);

        await client.query('COMMIT');

        // Log activity
        await db.query(
          `INSERT INTO activity_logs (user_id, username, action, entity_type, entity_id, details)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            req.user.id,
            req.user.username,
            'delete',
            'team',
            id,
            `Deleted team ${teamUid}`
          ]
        );

        res.json({
          success: true,
          message: 'Team deleted successfully'
        });

      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }

    } catch (error) {
      logger.error('Delete team error:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to delete team'
      });
    }
  },

  // Reset team password
  resetTeamPassword: async (req, res) => {
    try {
      const { id } = req.params;
      const { new_password } = req.body;

      if (!new_password || new_password.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 6 characters'
        });
      }

      // Get team_uid
      const teamResult = await db.query(
        'SELECT team_uid FROM teams WHERE id = $1',
        [id]
      );

      if (teamResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Team not found'
        });
      }

      const teamUid = teamResult.rows[0].team_uid;

      // Hash new password
      const passwordHash = await bcrypt.hash(new_password, 10);

      // Update user password
      await db.query(
        'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE team_uid = $2',
        [passwordHash, teamUid]
      );

      // Log activity
      await db.query(
        `INSERT INTO activity_logs (user_id, username, action, entity_type, entity_id, details)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          req.user.id,
          req.user.username,
          'password_change',
          'team',
          id,
          `Reset password for team ${teamUid}`
        ]
      );

      res.json({
        success: true,
        message: 'Team password reset successfully'
      });

    } catch (error) {
      logger.error('Reset team password error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to reset password'
      });
    }
  }
};

module.exports = teamController;