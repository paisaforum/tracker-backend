const db = require('../config/database');
const logger = require('../utils/logger');
const { ROLES } = require('../utils/constants');

const analyticsController = {
  // Get dashboard statistics
  getDashboardStats: async (req, res) => {
    try {
      const { team_uid } = req.query;

      // Determine which team's data to show
      let teamFilter = '';
      let queryParams = [];

      if (req.user.role === ROLES.SUPER_ADMIN) {
        if (team_uid) {
          teamFilter = 'WHERE team_uid = $1';
          queryParams = [team_uid];
        }
      } else {
        teamFilter = 'WHERE team_uid = $1';
        queryParams = [req.user.team_uid];
      }

      // Get overall stats
      const statsQuery = `
        SELECT 
          COUNT(*) as total_promotions,
          COUNT(CASE WHEN status = 'NORMAL' THEN 1 END) as active_videos,
          COUNT(CASE WHEN status = 'DELETED' THEN 1 END) as deleted_videos,
          COUNT(CASE WHEN status = 'RESTRICTED' THEN 1 END) as restricted_videos,
          COUNT(CASE WHEN status = 'PENDING' THEN 1 END) as pending_videos,
          COALESCE(SUM(amount), 0) as total_spent,
          COALESCE(SUM(views), 0) as total_views,
          COALESCE(SUM(likes), 0) as total_likes,
          COALESCE(AVG(views), 0) as avg_views,
          COUNT(DISTINCT staff_uid) as unique_staff,
          COUNT(DISTINCT blogger_uid) as unique_bloggers
        FROM promotions
        ${teamFilter}
      `;

      const statsResult = await db.query(statsQuery, queryParams);
      const stats = statsResult.rows[0];

      // Get recent activity (last 10 promotions)
      const recentQuery = `
        SELECT 
          id, team_uid, staff_uid, blogger_uid, 
          video_link, status, views, likes, amount,
          created_at
        FROM promotions
        ${teamFilter}
        ORDER BY created_at DESC
        LIMIT 10
      `;

      const recentResult = await db.query(recentQuery, queryParams);

      // Get daily stats for last 30 days
      const dailyQuery = `
        SELECT 
          DATE(created_at) as date,
          COUNT(*) as count,
          COALESCE(SUM(amount), 0) as spent,
          COALESCE(SUM(views), 0) as views
        FROM promotions
        ${teamFilter}
        ${teamFilter ? 'AND' : 'WHERE'} created_at >= NOW() - INTERVAL '30 days'
        GROUP BY DATE(created_at)
        ORDER BY date DESC
      `;

      const dailyResult = await db.query(dailyQuery, queryParams);

      res.json({
        success: true,
        data: {
          stats,
          recentActivity: recentResult.rows,
          dailyStats: dailyResult.rows
        }
      });

    } catch (error) {
      logger.error('Dashboard stats error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get dashboard statistics'
      });
    }
  },

  // Get team analytics
  getTeamAnalytics: async (req, res) => {
    try {
      const { teamUid } = req.params;

      // Check access
      if (req.user.role !== ROLES.SUPER_ADMIN && teamUid !== req.user.team_uid) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      // Use the team_summary view
      const summaryQuery = `
        SELECT * FROM team_summary WHERE team_uid = $1
      `;

      const summaryResult = await db.query(summaryQuery, [teamUid]);

      if (summaryResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Team not found'
        });
      }

      res.json({
        success: true,
        data: summaryResult.rows[0]
      });

    } catch (error) {
      logger.error('Team analytics error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get team analytics'
      });
    }
  },

  // Get staff performance
  getStaffPerformance: async (req, res) => {
    try {
      const { teamUid } = req.params;

      // Check access
      if (req.user.role !== ROLES.SUPER_ADMIN && teamUid !== req.user.team_uid) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      // Use the staff_performance view
      const query = `
        SELECT * FROM staff_performance 
        WHERE team_uid = $1
        ORDER BY total_videos DESC
      `;

      const result = await db.query(query, [teamUid]);

      res.json({
        success: true,
        data: result.rows
      });

    } catch (error) {
      logger.error('Staff performance error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get staff performance'
      });
    }
  },

  // Get blogger performance
  getBloggerPerformance: async (req, res) => {
    try {
      const { teamUid } = req.params;

      // Check access
      if (req.user.role !== ROLES.SUPER_ADMIN && teamUid !== req.user.team_uid) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      // Use the blogger_performance view
      const query = `
        SELECT * FROM blogger_performance 
        WHERE team_uid = $1
        ORDER BY total_videos DESC
      `;

      const result = await db.query(query, [teamUid]);

      res.json({
        success: true,
        data: result.rows
      });

    } catch (error) {
      logger.error('Blogger performance error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get blogger performance'
      });
    }
  },

  // Get charts data
  getChartsData: async (req, res) => {
    try {
      const { teamUid } = req.params;
      const { days = 30 } = req.query;

      // Check access
      if (req.user.role !== ROLES.SUPER_ADMIN && teamUid !== req.user.team_uid) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      // Get daily statistics
      const dailyQuery = `
        SELECT * FROM daily_statistics
        WHERE team_uid = $1
        AND date >= NOW() - INTERVAL '${days} days'
        ORDER BY date DESC
      `;

      const dailyResult = await db.query(dailyQuery, [teamUid]);

      // Get status distribution
      const statusQuery = `
        SELECT 
          status,
          COUNT(*) as count,
          COALESCE(SUM(views), 0) as total_views,
          COALESCE(SUM(amount), 0) as total_spent
        FROM promotions
        WHERE team_uid = $1
        GROUP BY status
      `;

      const statusResult = await db.query(statusQuery, [teamUid]);

      res.json({
        success: true,
        data: {
          daily: dailyResult.rows,
          statusDistribution: statusResult.rows
        }
      });

    } catch (error) {
      logger.error('Charts data error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get charts data'
      });
    }
  }
};

module.exports = analyticsController;