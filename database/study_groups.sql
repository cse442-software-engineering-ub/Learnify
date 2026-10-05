-- Apply once to the Learnify database using MySQL / MariaDB.
-- Login is responsible for associating real student IDs with expiring tokens.
CREATE TABLE IF NOT EXISTS study_group_auth_tokens (
    token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX auth_token_user (user_id),
    INDEX auth_token_expiry (expires_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS study_groups (
    group_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    created_by BIGINT UNSIGNED NOT NULL,
    group_name VARCHAR(120) NOT NULL,
    course_code VARCHAR(16) NOT NULL,
    group_size SMALLINT UNSIGNED NOT NULL,
    description TEXT NULL,
    meeting_date DATE NULL,
    start_time TIME NULL,
    location VARCHAR(500) NULL,
    visibility ENUM('public', 'private') NOT NULL DEFAULT 'public',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_creator_course_group (created_by, course_code, group_name),
    INDEX study_group_course (course_code),
    CONSTRAINT valid_group_size CHECK (group_size BETWEEN 2 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS group_memberships (
    group_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    role ENUM('owner', 'member') NOT NULL DEFAULT 'member',
    joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (group_id, user_id),
    INDEX membership_user (user_id),
    CONSTRAINT membership_group FOREIGN KEY (group_id) REFERENCES study_groups(group_id) ON DELETE CASCADE
) ENGINE=InnoDB;
