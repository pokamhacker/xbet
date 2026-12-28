-- ============================================================================
-- SCHEMA BASE DE DONNÉES SQLITE : UTILISATEURS, PARIS SPORTIFS ET ÉVÉNEMENTS
-- ============================================================================

-- 1. Table des utilisateurs (Authentification, Sessions, Rôles & Soldes)
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT DEFAULT 'USER',
    balance REAL DEFAULT 0,
    is_blocked INTEGER DEFAULT 0,
    blocked_reason TEXT DEFAULT NULL,
    bound_device_id TEXT DEFAULT NULL,
    last_device_id TEXT DEFAULT NULL,
    session_token TEXT DEFAULT NULL,
    last_login_at TEXT DEFAULT NULL,
    raw_password TEXT DEFAULT NULL,
    allowed_features TEXT DEFAULT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_session_token ON users(session_token);

-- 1b. Tombstones des utilisateurs explicitement supprimés par l'administrateur
-- Empêche la résurrection lors de la fusion anti-wipe sans jamais bloquer la recréation manuelle
CREATE TABLE IF NOT EXISTS deleted_users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    deleted_at TEXT DEFAULT (datetime('now'))
);

-- 2. Table principale des paris / tickets (bets)
CREATE TABLE IF NOT EXISTS bets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    ticket_number TEXT UNIQUE NOT NULL,
    type TEXT NOT NULL DEFAULT 'Combiné',
    odds REAL NOT NULL,
    stake REAL NOT NULL,
    potential_gains REAL NOT NULL,
    actual_gains REAL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Accepté',
    start_date TEXT DEFAULT NULL,
    match_time TEXT DEFAULT NULL,
    match_date TEXT DEFAULT NULL,
    game_category TEXT DEFAULT NULL,
    draw_number TEXT DEFAULT NULL,
    round_code TEXT DEFAULT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_bets_user_id ON bets(user_id);
CREATE INDEX IF NOT EXISTS idx_bets_ticket_number ON bets(ticket_number);
CREATE INDEX IF NOT EXISTS idx_bets_status ON bets(status);

-- 3. Table des sélections / événements du coupon (bet_items)
CREATE TABLE IF NOT EXISTS bet_items (
    id TEXT PRIMARY KEY,
    bet_id TEXT NOT NULL,
    sport_category TEXT DEFAULT 'Football',
    tournament_name TEXT DEFAULT '',
    home_team TEXT NOT NULL,
    away_team TEXT NOT NULL,
    prediction TEXT NOT NULL,
    odds REAL NOT NULL,
    status TEXT DEFAULT 'En cours',
    final_score TEXT DEFAULT NULL,
    event_date TEXT DEFAULT NULL,
    start_date TEXT DEFAULT NULL,
    match_time TEXT DEFAULT NULL,
    match_date TEXT DEFAULT NULL,
    game_category TEXT DEFAULT NULL,
    badge TEXT DEFAULT NULL,
    round_code TEXT DEFAULT NULL,
    poker_result TEXT DEFAULT NULL,
    mk_result TEXT DEFAULT NULL,
    yahtzee_result TEXT DEFAULT NULL,
    indian_poker_result TEXT DEFAULT NULL,
    FOREIGN KEY (bet_id) REFERENCES bets(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_bet_items_bet_id ON bet_items(bet_id);

-- ============================================================================
-- CATALOGUE API-FOOTBALL V3 (PAYS, SAISONS, CHAMPIONNATS, ÉQUIPES & SYNC)
-- ============================================================================

-- 4. Pays couverts par API-Football V3 (avec drapeaux officiels country.flag)
CREATE TABLE IF NOT EXISTS fb_countries (
    name TEXT PRIMARY KEY,
    code TEXT DEFAULT NULL,
    flag TEXT DEFAULT NULL,
    name_fr TEXT DEFAULT NULL,
    continent TEXT NOT NULL DEFAULT 'International',
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_fb_countries_continent ON fb_countries(continent);
CREATE INDEX IF NOT EXISTS idx_fb_countries_code ON fb_countries(code);

-- 5. Saisons globales disponibles via GET /leagues/seasons
CREATE TABLE IF NOT EXISTS fb_seasons (
    year INTEGER PRIMARY KEY,
    updated_at TEXT DEFAULT (datetime('now'))
);

-- 6. Championnats et coupes (catalogue complet GET /leagues)
CREATE TABLE IF NOT EXISTS fb_leagues (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'League',
    logo TEXT DEFAULT NULL,
    country_name TEXT NOT NULL DEFAULT 'World',
    country_code TEXT DEFAULT NULL,
    country_flag TEXT DEFAULT NULL,
    country_name_fr TEXT DEFAULT NULL,
    continent TEXT NOT NULL DEFAULT 'International',
    is_women INTEGER NOT NULL DEFAULT 0,
    is_international INTEGER NOT NULL DEFAULT 0,
    division_tier INTEGER NOT NULL DEFAULT 50,
    current_season INTEGER DEFAULT NULL,
    latest_season INTEGER DEFAULT NULL,
    seasons_json TEXT DEFAULT '[]',
    teams_synced_season INTEGER DEFAULT NULL,
    teams_synced_at TEXT DEFAULT NULL,
    teams_count INTEGER NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'api-football',
    external_key TEXT DEFAULT NULL,
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_fb_leagues_country ON fb_leagues(country_name);
CREATE INDEX IF NOT EXISTS idx_fb_leagues_continent ON fb_leagues(continent);
CREATE INDEX IF NOT EXISTS idx_fb_leagues_type ON fb_leagues(type);
CREATE INDEX IF NOT EXISTS idx_fb_leagues_women ON fb_leagues(is_women);
CREATE INDEX IF NOT EXISTS idx_fb_leagues_tier ON fb_leagues(division_tier);

-- 7. Saisons par championnat + état de synchronisation des équipes
CREATE TABLE IF NOT EXISTS fb_league_seasons (
    league_id INTEGER NOT NULL,
    season INTEGER NOT NULL,
    start_date TEXT DEFAULT NULL,
    end_date TEXT DEFAULT NULL,
    is_current INTEGER NOT NULL DEFAULT 0,
    coverage_json TEXT DEFAULT NULL,
    teams_synced INTEGER NOT NULL DEFAULT 0,
    teams_count INTEGER NOT NULL DEFAULT 0,
    teams_synced_at TEXT DEFAULT NULL,
    last_error TEXT DEFAULT NULL,
    PRIMARY KEY (league_id, season),
    FOREIGN KEY (league_id) REFERENCES fb_leagues(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_fb_league_seasons_sync ON fb_league_seasons(teams_synced, is_current);

-- 8. Équipes uniques indexées par identifiant officiel API-Football (team.id)
CREATE TABLE IF NOT EXISTS fb_teams (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT DEFAULT NULL,
    country TEXT DEFAULT NULL,
    founded INTEGER DEFAULT NULL,
    national INTEGER NOT NULL DEFAULT 0,
    logo TEXT DEFAULT NULL,
    venue_id INTEGER DEFAULT NULL,
    venue_name TEXT DEFAULT NULL,
    venue_address TEXT DEFAULT NULL,
    venue_city TEXT DEFAULT NULL,
    venue_capacity INTEGER DEFAULT NULL,
    venue_surface TEXT DEFAULT NULL,
    venue_image TEXT DEFAULT NULL,
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_fb_teams_name ON fb_teams(name);
CREATE INDEX IF NOT EXISTS idx_fb_teams_national ON fb_teams(national);
CREATE INDEX IF NOT EXISTS idx_fb_teams_country ON fb_teams(country);

-- 9. Table de liaison Championnat <-> Saison <-> Équipe (sans doublon, multi-compétitions & multi-saisons)
CREATE TABLE IF NOT EXISTS fb_league_teams (
    league_id INTEGER NOT NULL,
    season INTEGER NOT NULL,
    team_id INTEGER NOT NULL,
    synced_at TEXT DEFAULT (datetime('now')),
    PRIMARY KEY (league_id, season, team_id),
    FOREIGN KEY (league_id) REFERENCES fb_leagues(id) ON DELETE CASCADE,
    FOREIGN KEY (team_id) REFERENCES fb_teams(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_fb_league_teams_league_season ON fb_league_teams(league_id, season);
CREATE INDEX IF NOT EXISTS idx_fb_league_teams_team ON fb_league_teams(team_id);

-- 10. État de synchronisation, curseur de reprise et suivi des quotas API-Sports
CREATE TABLE IF NOT EXISTS fb_sync_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT DEFAULT (datetime('now'))
);

-- 11. Coupons partagés par code entre tous les utilisateurs de l'application
CREATE TABLE IF NOT EXISTS shared_coupons (
    code TEXT PRIMARY KEY,
    created_by_user_id TEXT DEFAULT NULL,
    created_by_username TEXT DEFAULT NULL,
    ticket_type TEXT NOT NULL DEFAULT 'Combiné',
    stake REAL NOT NULL DEFAULT 500,
    total_odds REAL NOT NULL DEFAULT 1,
    events_json TEXT NOT NULL,
    uses_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_shared_coupons_created_at ON shared_coupons(created_at DESC);
