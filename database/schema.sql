-- ============================================
-- INSTAGRAM TRACKER DATABASE SCHEMA
-- Complete database structure for promotion and salary tracking
-- ============================================

-- Drop existing tables if needed (CAREFUL in production!)
-- Uncomment these lines only if you need to reset the database
-- DROP TABLE IF EXISTS activity_logs CASCADE;
-- DROP TABLE IF EXISTS two_factor_auth CASCADE;
-- DROP TABLE IF EXISTS app_settings CASCADE;
-- DROP TABLE IF EXISTS scrape_history CASCADE;
-- DROP TABLE IF EXISTS salary_distributions CASCADE;
-- DROP TABLE IF EXISTS agents CASCADE;
-- DROP TABLE IF EXISTS promotions CASCADE;
-- DROP TABLE IF EXISTS users CASCADE;
-- DROP TABLE IF EXISTS teams CASCADE;
-- DROP TABLE IF EXISTS system_config CASCADE;

-- ============================================
-- TEAMS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS teams (
    id SERIAL PRIMARY KEY,
    team_uid VARCHAR(10) UNIQUE NOT NULL,
    team_name VARCHAR(100),
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    contact_email VARCHAR(100),
    contact_phone VARCHAR(20),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Insert default teams
INSERT INTO teams (team_uid, team_name, is_active) VALUES
('540', 'Team 540', true),
('541', 'Team 541', true),
('544', 'Team 544', true),
('545', 'Team 545', true),
('548', 'Team 548', true),
('501', 'Team 501', true)
ON CONFLICT (team_uid) DO NOTHING;

-- ============================================
-- USERS TABLE (Authentication)
-- ============================================
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('super_admin', 'team_member')),
    team_uid VARCHAR(10),
    is_active BOOLEAN DEFAULT true,
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (team_uid) REFERENCES teams(team_uid) ON DELETE SET NULL
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_team_uid ON users(team_uid);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- Insert default users
-- Password for all users: 'Admin@123' (bcrypt hash)
-- IMPORTANT: Change these passwords after first login!
INSERT INTO users (username, password_hash, role, team_uid) VALUES
('admin', '$2a$10$CwTycUXWue0Thq9StjUM0uJ8/TjbZwYqCyqYvYl7LoFqGvHqCzpzK', 'super_admin', NULL),
('540', '$2a$10$CwTycUXWue0Thq9StjUM0uJ8/TjbZwYqCyqYvYl7LoFqGvHqCzpzK', 'team_member', '540'),
('541', '$2a$10$CwTycUXWue0Thq9StjUM0uJ8/TjbZwYqCyqYvYl7LoFqGvHqCzpzK', 'team_member', '541'),
('544', '$2a$10$CwTycUXWue0Thq9StjUM0uJ8/TjbZwYqCyqYvYl7LoFqGvHqCzpzK', 'team_member', '544'),
('545', '$2a$10$CwTycUXWue0Thq9StjUM0uJ8/TjbZwYqCyqYvYl7LoFqGvHqCzpzK', 'team_member', '545'),
('548', '$2a$10$CwTycUXWue0Thq9StjUM0uJ8/TjbZwYqCyqYvYl7LoFqGvHqCzpzK', 'team_member', '548'),
('501', '$2a$10$CwTycUXWue0Thq9StjUM0uJ8/TjbZwYqCyqYvYl7LoFqGvHqCzpzK', 'team_member', '501')
ON CONFLICT (username) DO NOTHING;

-- ============================================
-- PROMOTIONS TABLE (Main Data)
-- ============================================
CREATE TABLE IF NOT EXISTS promotions (
    id SERIAL PRIMARY KEY,
    timestamp TIMESTAMP DEFAULT NOW(),
    team_uid VARCHAR(10) NOT NULL,
    staff_uid VARCHAR(50),
    blogger_uid VARCHAR(50),
    video_no VARCHAR(20),
    homepage_link TEXT,
    video_link TEXT NOT NULL,
    telegram_link TEXT,
    amount DECIMAL(10,2),
    telegram_message_id BIGINT,
    views INTEGER DEFAULT 0,
    likes INTEGER DEFAULT 0,
    comments INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'NORMAL', 'RESTRICTED', 'DELETED')),
    last_scraped TIMESTAMP,
    days_active INTEGER DEFAULT 0,
    tags TEXT,
    owner_username VARCHAR(100),
    owner_id VARCHAR(100),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (team_uid) REFERENCES teams(team_uid) ON DELETE CASCADE
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_promotions_team_uid ON promotions(team_uid);
CREATE INDEX IF NOT EXISTS idx_promotions_staff_uid ON promotions(staff_uid);
CREATE INDEX IF NOT EXISTS idx_promotions_blogger_uid ON promotions(blogger_uid);
CREATE INDEX IF NOT EXISTS idx_promotions_status ON promotions(status);
CREATE INDEX IF NOT EXISTS idx_promotions_telegram_message_id ON promotions(telegram_message_id);
CREATE INDEX IF NOT EXISTS idx_promotions_created_at ON promotions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_promotions_last_scraped ON promotions(last_scraped);
CREATE INDEX IF NOT EXISTS idx_promotions_timestamp ON promotions(timestamp DESC);

-- ============================================
-- SCRAPE HISTORY TABLE (for analytics & trends)
-- ============================================
CREATE TABLE IF NOT EXISTS scrape_history (
    id SERIAL PRIMARY KEY,
    promotion_id INTEGER NOT NULL,
    scraped_at TIMESTAMP DEFAULT NOW(),
    views INTEGER,
    likes INTEGER,
    comments INTEGER,
    status VARCHAR(20),
    FOREIGN KEY (promotion_id) REFERENCES promotions(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_scrape_history_promotion_id ON scrape_history(promotion_id);
CREATE INDEX IF NOT EXISTS idx_scrape_history_scraped_at ON scrape_history(scraped_at DESC);

-- ============================================
-- AGENTS TABLE (for salary system)
-- ============================================
CREATE TABLE IF NOT EXISTS agents (
    id SERIAL PRIMARY KEY,
    agent_uid VARCHAR(50) UNIQUE NOT NULL,
    agent_name VARCHAR(100) NOT NULL,
    team_uid VARCHAR(10),
    contact_info TEXT,
    total_received DECIMAL(12,2) DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (team_uid) REFERENCES teams(team_uid) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_agents_team_uid ON agents(team_uid);
CREATE INDEX IF NOT EXISTS idx_agents_agent_uid ON agents(agent_uid);

-- ============================================
-- SALARY DISTRIBUTIONS TABLE (Reserved for Phase 2)
-- ============================================
CREATE TABLE IF NOT EXISTS salary_distributions (
    id SERIAL PRIMARY KEY,
    timestamp TIMESTAMP DEFAULT NOW(),
    team_uid VARCHAR(10) NOT NULL,
    staff_uid VARCHAR(50),
    agent_uid VARCHAR(50),
    agent_name VARCHAR(100),
    amount DECIMAL(10,2) NOT NULL,
    payment_method VARCHAR(50),
    transaction_id VARCHAR(100),
    telegram_message_id BIGINT,
    status VARCHAR(20) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'COMPLETED', 'FAILED')),
    notes TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (team_uid) REFERENCES teams(team_uid) ON DELETE CASCADE,
    FOREIGN KEY (agent_uid) REFERENCES agents(agent_uid) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_salary_team_uid ON salary_distributions(team_uid);
CREATE INDEX IF NOT EXISTS idx_salary_staff_uid ON salary_distributions(staff_uid);
CREATE INDEX IF NOT EXISTS idx_salary_agent_uid ON salary_distributions(agent_uid);
CREATE INDEX IF NOT EXISTS idx_salary_status ON salary_distributions(status);
CREATE INDEX IF NOT EXISTS idx_salary_created_at ON salary_distributions(created_at DESC);

-- ============================================
-- APP SETTINGS TABLE (for Management pages)
-- ============================================
CREATE TABLE IF NOT EXISTS app_settings (
    id SERIAL PRIMARY KEY,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT,
    setting_type VARCHAR(50) CHECK (setting_type IN ('telegram', 'apify', 'domain', 'system')),
    description TEXT,
    is_encrypted BOOLEAN DEFAULT false,
    updated_by INTEGER REFERENCES users(id),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Insert default settings
INSERT INTO app_settings (setting_key, setting_value, setting_type, description) VALUES
-- Telegram settings
('telegram_bot_token', '8315634817:AAFzbhBFOTgS64_F9SeiyU6yLsRvcrUVoIM', 'telegram', 'Telegram Bot Token'),
('telegram_chat_id', '-1003254233163', 'telegram', 'Target Telegram Chat ID'),
('telegram_webhook_url', 'http://72.60.78.251:5000/api/webhooks/telegram', 'telegram', 'Telegram Webhook URL'),

-- Apify settings
('apify_token', 'apify_api_ilJwajA3MfyetvJB1rNd1K6jCGzFfz3lYQ0r', 'apify', 'Apify API Token'),
('apify_actor_id', 'hpix~ig-reels-scraper', 'apify', 'Apify Actor ID'),
('apify_batch_size', '50', 'apify', 'Videos per scraper batch'),
('apify_scraper_enabled', 'true', 'apify', 'Enable automatic scraping'),
('apify_scraper_frequency', '3600000', 'apify', 'Scraper frequency in milliseconds (1 hour = 3600000)'),

-- Domain settings
('base_url', 'http://72.60.78.251:5000', 'domain', 'Frontend Base URL'),
('api_url', 'http://72.60.78.251:5000/api', 'domain', 'API Base URL'),

-- System settings
('app_name', 'Instagram Tracker', 'system', 'Application Name'),
('app_version', '1.0.0', 'system', 'Application Version'),
('max_login_attempts', '5', 'system', 'Maximum login attempts before lockout'),
('session_timeout', '86400000', 'system', 'Session timeout in milliseconds (24 hours)')
ON CONFLICT (setting_key) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_app_settings_type ON app_settings(setting_type);
CREATE INDEX IF NOT EXISTS idx_app_settings_key ON app_settings(setting_key);

-- ============================================
-- TWO-FACTOR AUTHENTICATION TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS two_factor_auth (
    id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    secret VARCHAR(100) NOT NULL,
    is_enabled BOOLEAN DEFAULT false,
    backup_codes TEXT[], -- Array of backup codes (hashed)
    created_at TIMESTAMP DEFAULT NOW(),
    enabled_at TIMESTAMP,
    last_used_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_2fa_user_id ON two_factor_auth(user_id);
CREATE INDEX IF NOT EXISTS idx_2fa_enabled ON two_factor_auth(is_enabled);

-- ============================================
-- ACTIVITY LOGS TABLE (Audit Trail)
-- ============================================
CREATE TABLE IF NOT EXISTS activity_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    username VARCHAR(50),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50), -- 'team', 'promotion', 'setting', 'user', 'login'
    entity_id INTEGER,
    details TEXT,
    ip_address VARCHAR(50),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_user_id ON activity_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_created_at ON activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_action ON activity_logs(action);
CREATE INDEX IF NOT EXISTS idx_activity_entity_type ON activity_logs(entity_type);

-- ============================================
-- SYSTEM CONFIG TABLE (for internal app state)
-- ============================================
CREATE TABLE IF NOT EXISTS system_config (
    key VARCHAR(50) PRIMARY KEY,
    value TEXT,
    description TEXT,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Insert default config
INSERT INTO system_config (key, value, description) VALUES
('last_processed_id', '0', 'Last processed promotion ID for batch scraper'),
('scraper_last_run', NULL, 'Timestamp of last scraper run'),
('scraper_status', 'idle', 'Current scraper status (idle/running/error)'),
('total_promotions_scraped', '0', 'Total number of promotions scraped'),
('last_migration_version', '1.0.0', 'Last database migration version')
ON CONFLICT (key) DO NOTHING;

-- ============================================
-- FUNCTIONS & TRIGGERS
-- ============================================

-- Function to update updated_at timestamp automatically
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply triggers to tables
DROP TRIGGER IF EXISTS update_promotions_updated_at ON promotions;
CREATE TRIGGER update_promotions_updated_at 
    BEFORE UPDATE ON promotions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_users_updated_at ON users;
CREATE TRIGGER update_users_updated_at 
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_teams_updated_at ON teams;
CREATE TRIGGER update_teams_updated_at 
    BEFORE UPDATE ON teams
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_agents_updated_at ON agents;
CREATE TRIGGER update_agents_updated_at 
    BEFORE UPDATE ON agents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_salary_updated_at ON salary_distributions;
CREATE TRIGGER update_salary_updated_at 
    BEFORE UPDATE ON salary_distributions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- VIEWS FOR ANALYTICS
-- ============================================

-- Team summary view
CREATE OR REPLACE VIEW team_summary AS
SELECT 
    t.team_uid,
    t.team_name,
    t.is_active,
    COUNT(p.id) as total_promotions,
    COUNT(CASE WHEN p.status = 'NORMAL' THEN 1 END) as active_videos,
    COUNT(CASE WHEN p.status = 'DELETED' THEN 1 END) as deleted_videos,
    COUNT(CASE WHEN p.status = 'RESTRICTED' THEN 1 END) as restricted_videos,
    COUNT(CASE WHEN p.status = 'PENDING' THEN 1 END) as pending_videos,
    COALESCE(SUM(p.amount), 0) as total_spent,
    COALESCE(SUM(p.views), 0) as total_views,
    COALESCE(SUM(p.likes), 0) as total_likes,
    COALESCE(AVG(p.views), 0) as avg_views,
    COALESCE(AVG(p.likes), 0) as avg_likes
FROM teams t
LEFT JOIN promotions p ON t.team_uid = p.team_uid
GROUP BY t.team_uid, t.team_name, t.is_active;

-- Staff performance view
CREATE OR REPLACE VIEW staff_performance AS
SELECT 
    p.team_uid,
    p.staff_uid,
    COUNT(p.id) as total_videos,
    COUNT(DISTINCT p.blogger_uid) as unique_bloggers,
    COUNT(CASE WHEN p.status = 'NORMAL' THEN 1 END) as active_videos,
    COUNT(CASE WHEN p.status = 'DELETED' THEN 1 END) as deleted_videos,
    COUNT(CASE WHEN p.status = 'RESTRICTED' THEN 1 END) as restricted_videos,
    COALESCE(SUM(p.amount), 0) as total_spent,
    COALESCE(AVG(p.views), 0) as avg_views,
    COALESCE(SUM(p.views), 0) as total_views,
    COALESCE(AVG(p.likes), 0) as avg_likes,
    COALESCE(SUM(p.likes), 0) as total_likes,
    MAX(p.created_at) as last_promotion_date
FROM promotions p
WHERE p.staff_uid IS NOT NULL
GROUP BY p.team_uid, p.staff_uid;

-- Blogger performance view
CREATE OR REPLACE VIEW blogger_performance AS
SELECT 
    p.team_uid,
    p.blogger_uid,
    p.owner_username,
    COUNT(p.id) as total_videos,
    COALESCE(AVG(p.views), 0) as avg_views,
    COALESCE(AVG(p.likes), 0) as avg_likes,
    COALESCE(AVG(p.comments), 0) as avg_comments,
    COALESCE(SUM(p.amount), 0) as total_earned,
    MAX(p.last_scraped) as last_video_scraped,
    MAX(p.created_at) as last_promotion_date,
    COUNT(CASE WHEN p.status = 'NORMAL' THEN 1 END) as active_videos,
    COUNT(CASE WHEN p.status = 'DELETED' THEN 1 END) as deleted_videos
FROM promotions p
WHERE p.blogger_uid IS NOT NULL
GROUP BY p.team_uid, p.blogger_uid, p.owner_username;

-- Daily statistics view
CREATE OR REPLACE VIEW daily_statistics AS
SELECT 
    DATE(created_at) as date,
    team_uid,
    COUNT(*) as promotions_added,
    COALESCE(SUM(amount), 0) as total_spent,
    COUNT(CASE WHEN status = 'NORMAL' THEN 1 END) as successful,
    COUNT(CASE WHEN status = 'DELETED' THEN 1 END) as deleted,
    COUNT(CASE WHEN status = 'RESTRICTED' THEN 1 END) as restricted
FROM promotions
GROUP BY DATE(created_at), team_uid
ORDER BY date DESC;

-- ============================================
-- GRANT PERMISSIONS (if using specific DB user)
-- ============================================
-- Uncomment and modify if you create a specific database user
-- GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO tracker_admin;
-- GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO tracker_admin;
-- GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO tracker_admin;

-- ============================================
-- COMPLETED
-- ============================================
SELECT 'Database schema created successfully!' as status,
       'Default password for all users: Admin@123' as note,
       'IMPORTANT: Change passwords after first login!' as warning;
