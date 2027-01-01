import { boolean, integer, jsonb, pgEnum, pgTable, serial, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/pg-core";

export const userRoleValues = ["admin", "employee"] as const;
export const userStatusValues = ["active", "inactive", "invited"] as const;
export const videoStatusValues = ["pending", "approved", "rejected", "archived"] as const;
export const projectStatusValues = ["draft", "pending", "approved", "rejected", "archived"] as const;
export const projectMediaTypeValues = ["image", "video"] as const;
export const requestStatusValues = ["pending", "accepted", "declined", "scheduled", "in_progress", "completed", "cancelled"] as const;

export const userRoleEnum = pgEnum("user_role", userRoleValues);
export const userStatusEnum = pgEnum("user_status", userStatusValues);
export const videoStatusEnum = pgEnum("video_status", videoStatusValues);
export const projectStatusEnum = pgEnum("project_status", projectStatusValues);
export const projectMediaTypeEnum = pgEnum("project_media_type", projectMediaTypeValues);
export const requestStatusEnum = pgEnum("request_status", requestStatusValues);

export const organizations = pgTable("organizations", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 180 }).notNull(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  logoUrl: text("logo_url"),
  autoApproveVideos: boolean("auto_approve_videos").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
});

export const users = pgTable("skillhub_users", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id),
  openId: varchar("open_id", { length: 128 }).unique(),
  username: varchar("username", { length: 80 }),
  email: varchar("email", { length: 320 }).notNull(),
  passwordHash: text("password_hash"),
  name: varchar("name", { length: 180 }).notNull(),
  employeeId: varchar("employee_id", { length: 80 }),
  department: varchar("department", { length: 140 }),
  jobTitle: varchar("job_title", { length: 180 }),
  location: varchar("location", { length: 140 }),
  avatarUrl: text("avatar_url"),
  bio: text("bio"),
  role: userRoleEnum("role").default("employee").notNull(),
  status: userStatusEnum("status").default("active").notNull(),
  points: integer("points").default(0).notNull(),
  lastSignedIn: timestamp("last_signed_in"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, table => [
  uniqueIndex("skillhub_users_org_email_idx").on(table.organizationId, table.email),
  uniqueIndex("skillhub_users_org_username_idx").on(table.organizationId, table.username),
]);

export const employeeProfiles = pgTable("skillhub_employee_profiles", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  headline: varchar("headline", { length: 220 }),
  professionalSummary: text("professional_summary"),
  cvUrl: text("cv_url"),
  cvFileName: varchar("cv_file_name", { length: 220 }),
  cvUpdatedAt: timestamp("cv_updated_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, table => [uniqueIndex("skillhub_employee_profiles_org_user_idx").on(table.organizationId, table.userId)]);

export const authSessions = pgTable("skillhub_auth_sessions", {
  id: varchar("id", { length: 96 }).primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const videoCategories = pgTable("skillhub_video_categories", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 140 }).notNull(),
  description: text("description"),
  icon: varchar("icon", { length: 64 }).default("sparkles").notNull(),
  accentColor: varchar("accent_color", { length: 32 }).default("#20c7b5").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  displayOrder: integer("display_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, table => [uniqueIndex("skillhub_categories_org_name_idx").on(table.organizationId, table.name)]);

export const skillVideos = pgTable("skillhub_skill_videos", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  ownerId: integer("owner_id").notNull().references(() => users.id),
  categoryId: integer("category_id").references(() => videoCategories.id),
  title: varchar("title", { length: 220 }).notNull(),
  description: text("description").notNull(),
  hashtags: text("hashtags"),
  storageKey: text("storage_key"),
  videoUrl: text("video_url"),
  thumbnailKey: text("thumbnail_key"),
  status: videoStatusEnum("status").default("pending").notNull(),
  isFeatured: boolean("is_featured").default(false).notNull(),
  durationSeconds: integer("duration_seconds"),
  views: integer("views").default(0).notNull(),
  likes: integer("likes").default(0).notNull(),
  moderationNote: text("moderation_note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
});

export const videoComments = pgTable("skillhub_video_comments", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  videoId: integer("video_id").notNull().references(() => skillVideos.id, { onDelete: "cascade" }),
  authorId: integer("author_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const skillProjects = pgTable("skillhub_skill_projects", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  ownerId: integer("owner_id").notNull().references(() => users.id),
  categoryId: integer("category_id").references(() => videoCategories.id),
  title: varchar("title", { length: 220 }).notNull(),
  summary: varchar("summary", { length: 320 }).notNull(),
  description: text("description").notNull(),
  role: varchar("role", { length: 180 }),
  clientContext: varchar("client_context", { length: 220 }),
  projectYear: varchar("project_year", { length: 20 }),
  skills: text("skills"),
  coverUrl: text("cover_url"),
  status: projectStatusEnum("status").default("pending").notNull(),
  isFeatured: boolean("is_featured").default(false).notNull(),
  views: integer("views").default(0).notNull(),
  likes: integer("likes").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
});

export const projectMedia = pgTable("skillhub_project_media", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  projectId: integer("project_id").notNull().references(() => skillProjects.id, { onDelete: "cascade" }),
  mediaType: projectMediaTypeEnum("media_type").notNull(),
  mediaUrl: text("media_url").notNull(),
  caption: varchar("caption", { length: 220 }),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const savedProjects = pgTable("skillhub_saved_projects", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  projectId: integer("project_id").notNull().references(() => skillProjects.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, table => [uniqueIndex("skillhub_saved_projects_user_project_idx").on(table.userId, table.projectId)]);

export const projectComments = pgTable("skillhub_project_comments", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  projectId: integer("project_id").notNull().references(() => skillProjects.id, { onDelete: "cascade" }),
  authorId: integer("author_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const employeeFollows = pgTable("skillhub_employee_follows", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  followerId: integer("follower_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  followedId: integer("followed_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, table => [uniqueIndex("skillhub_follows_org_pair_idx").on(table.organizationId, table.followerId, table.followedId)]);

export const assistanceRequests = pgTable("skillhub_assistance_requests", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  requesterId: integer("requester_id").notNull().references(() => users.id),
  expertId: integer("expert_id").notNull().references(() => users.id),
  videoId: integer("video_id").references(() => skillVideos.id),
  title: varchar("title", { length: 220 }).notNull(),
  description: text("description").notNull(),
  requestedSkill: varchar("requested_skill", { length: 160 }),
  preferredAt: timestamp("preferred_at"),
  status: requestStatusEnum("status").default("pending").notNull(),
  rating: integer("rating"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const requestMessages = pgTable("skillhub_request_messages", {
  id: serial("id").primaryKey(),
  requestId: integer("request_id").notNull().references(() => assistanceRequests.id, { onDelete: "cascade" }),
  authorId: integer("author_id").notNull().references(() => users.id),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const notifications = pgTable("skillhub_notifications", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 80 }).notNull(),
  title: varchar("title", { length: 220 }).notNull(),
  body: text("body").notNull(),
  targetVideoId: integer("target_video_id").references(() => skillVideos.id, { onDelete: "set null" }),
  readAt: timestamp("read_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const savedVideos = pgTable("skillhub_saved_videos", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  videoId: integer("video_id").notNull().references(() => skillVideos.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, table => [uniqueIndex("skillhub_saved_videos_user_video_idx").on(table.userId, table.videoId)]);

export const pointTransactions = pgTable("skillhub_point_transactions", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  points: integer("points").notNull(),
  activity: varchar("activity", { length: 120 }).notNull(),
  referenceId: varchar("reference_id", { length: 120 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const auditLogs = pgTable("skillhub_audit_logs", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  actorId: integer("actor_id").references(() => users.id, { onDelete: "set null" }),
  action: varchar("action", { length: 120 }).notNull(),
  entityType: varchar("entity_type", { length: 80 }).notNull(),
  entityId: varchar("entity_id", { length: 120 }),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const organizationIntegrations = pgTable("skillhub_organization_integrations", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  kind: varchar("kind", { length: 40 }).notNull(),
  enabled: boolean("enabled").default(false).notNull(),
  config: jsonb("config"),
  lastTestedAt: timestamp("last_tested_at"),
  lastTestStatus: varchar("last_test_status", { length: 40 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, table => [uniqueIndex("skillhub_integrations_org_kind_idx").on(table.organizationId, table.kind)]);

export type Organization = typeof organizations.$inferSelect;
export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type AuthSession = typeof authSessions.$inferSelect;
export type SkillVideo = typeof skillVideos.$inferSelect;
