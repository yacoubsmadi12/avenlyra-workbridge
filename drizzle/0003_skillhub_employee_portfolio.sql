CREATE TABLE IF NOT EXISTS `skillhub_employee_profiles` (
  `id` int AUTO_INCREMENT NOT NULL,
  `organization_id` int NOT NULL,
  `user_id` int NOT NULL,
  `headline` varchar(220),
  `professional_summary` text,
  `cv_url` text,
  `cv_file_name` varchar(220),
  `cv_updated_at` timestamp NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `skillhub_employee_profiles_org_user_idx` (`organization_id`,`user_id`),
  CONSTRAINT `skillhub_employee_profiles_org_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations` (`id`) ON DELETE CASCADE,
  CONSTRAINT `skillhub_employee_profiles_user_fk` FOREIGN KEY (`user_id`) REFERENCES `skillhub_users` (`id`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS `skillhub_skill_projects` (
  `id` int AUTO_INCREMENT NOT NULL,
  `organization_id` int NOT NULL,
  `owner_id` int NOT NULL,
  `category_id` int NULL,
  `title` varchar(220) NOT NULL,
  `summary` varchar(320) NOT NULL,
  `description` text NOT NULL,
  `role` varchar(180),
  `client_context` varchar(220),
  `project_year` varchar(20),
  `skills` text,
  `cover_url` text,
  `status` enum('draft','pending','approved','rejected','archived') NOT NULL DEFAULT 'pending',
  `is_featured` boolean NOT NULL DEFAULT false,
  `views` int NOT NULL DEFAULT 0,
  `likes` int NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `skillhub_projects_org_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations` (`id`) ON DELETE CASCADE,
  CONSTRAINT `skillhub_projects_owner_fk` FOREIGN KEY (`owner_id`) REFERENCES `skillhub_users` (`id`),
  CONSTRAINT `skillhub_projects_category_fk` FOREIGN KEY (`category_id`) REFERENCES `skillhub_video_categories` (`id`)
);

CREATE TABLE IF NOT EXISTS `skillhub_project_media` (
  `id` int AUTO_INCREMENT NOT NULL,
  `organization_id` int NOT NULL,
  `project_id` int NOT NULL,
  `media_type` enum('image','video') NOT NULL,
  `media_url` text NOT NULL,
  `caption` varchar(220),
  `sort_order` int NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `skillhub_project_media_org_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations` (`id`) ON DELETE CASCADE,
  CONSTRAINT `skillhub_project_media_project_fk` FOREIGN KEY (`project_id`) REFERENCES `skillhub_skill_projects` (`id`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS `skillhub_saved_projects` (
  `id` int AUTO_INCREMENT NOT NULL,
  `organization_id` int NOT NULL,
  `user_id` int NOT NULL,
  `project_id` int NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `skillhub_saved_projects_user_project_idx` (`user_id`,`project_id`),
  CONSTRAINT `skillhub_saved_projects_org_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations` (`id`) ON DELETE CASCADE,
  CONSTRAINT `skillhub_saved_projects_user_fk` FOREIGN KEY (`user_id`) REFERENCES `skillhub_users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `skillhub_saved_projects_project_fk` FOREIGN KEY (`project_id`) REFERENCES `skillhub_skill_projects` (`id`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS `skillhub_project_comments` (
  `id` int AUTO_INCREMENT NOT NULL,
  `organization_id` int NOT NULL,
  `project_id` int NOT NULL,
  `author_id` int NOT NULL,
  `body` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `skillhub_project_comments_org_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations` (`id`) ON DELETE CASCADE,
  CONSTRAINT `skillhub_project_comments_project_fk` FOREIGN KEY (`project_id`) REFERENCES `skillhub_skill_projects` (`id`) ON DELETE CASCADE,
  CONSTRAINT `skillhub_project_comments_author_fk` FOREIGN KEY (`author_id`) REFERENCES `skillhub_users` (`id`) ON DELETE CASCADE
);
