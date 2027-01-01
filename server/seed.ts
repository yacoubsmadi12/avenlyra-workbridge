import { and, eq, sql } from "drizzle-orm";
import { closeDb, getDb } from "./db";
import { employeeProfiles, organizations, users, videoCategories, skillVideos, videoComments, notifications, pointTransactions, projectComments, projectMedia, skillProjects, organizationIntegrations } from "../drizzle/schema";
import { hashPassword } from "./auth/local";

async function seed() {
  const db = await getDb();
  if (!db) throw new Error("DATABASE_URL is required");

  await db.insert(organizations).values({ name: "Avenlyra WorkBridge Demo Organization", slug: "demo", autoApproveVideos: false }).onConflictDoUpdate({ target: organizations.slug, set: { name: "Avenlyra WorkBridge Demo Organization", updatedAt: new Date() } });
  const organization = (await db.select().from(organizations).where(eq(organizations.slug, "demo")).limit(1))[0];
  if (!organization) throw new Error("Could not create demo organization");

  const accounts = [
    { username: "admin", email: "admin@demo.skillhub.local", name: "Demo Admin", role: "admin" as const, employeeId: "ADM-001", department: "People & Culture", jobTitle: "Learning Administrator", password: "admin123" },
    { username: "user", email: "user@demo.skillhub.local", name: "Demo Employee", role: "employee" as const, employeeId: "EMP-001", department: "Product", jobTitle: "Product Designer", password: "user123" },
    { username: "mentor", email: "mentor@demo.skillhub.local", name: "Demo Mentor", role: "employee" as const, employeeId: "MNT-001", department: "Engineering", jobTitle: "Senior Engineering Mentor", password: "DemoMentor123!" },
  ];
  const seededUsers: Record<string, typeof users.$inferSelect> = {};
  for (const account of accounts) {
    await db.insert(users).values({ organizationId: organization.id, username: account.username, email: account.email, name: account.name, role: account.role, employeeId: account.employeeId, department: account.department, jobTitle: account.jobTitle, passwordHash: await hashPassword(account.password), status: "active" }).onConflictDoUpdate({ target: [users.organizationId, users.email], set: { username: account.username, name: account.name, role: account.role, passwordHash: await hashPassword(account.password), status: "active", updatedAt: new Date() } });
    const user = (await db.select().from(users).where(and(eq(users.organizationId, organization.id), eq(users.email, account.email))).limit(1))[0];
    if (user) seededUsers[account.email] = user;
  }

  const categoryRows = [
    { name: "Leadership", description: "Practical leadership skills", icon: "crown", accentColor: "#f59e0b", displayOrder: 1 },
    { name: "Product & Design", description: "Build better products", icon: "palette", accentColor: "#8b5cf6", displayOrder: 2 },
    { name: "Engineering", description: "Technical craft and collaboration", icon: "code-2", accentColor: "#20c7b5", displayOrder: 3 },
    { name: "Data & Analytics", description: "Turn data into decisions", icon: "chart-no-axes-combined", accentColor: "#df7f98", displayOrder: 4 },
    { name: "People & Culture", description: "Build a healthier team", icon: "users", accentColor: "#0ea5a4", displayOrder: 5 },
  ];
  const categories: Record<string, typeof videoCategories.$inferSelect> = {};
  for (const category of categoryRows) {
    await db.insert(videoCategories).values({ organizationId: organization.id, ...category }).onConflictDoUpdate({ target: [videoCategories.organizationId, videoCategories.name], set: { description: category.description, icon: category.icon, accentColor: category.accentColor, displayOrder: category.displayOrder, isActive: true } });
    const row = (await db.select().from(videoCategories).where(and(eq(videoCategories.organizationId, organization.id), eq(videoCategories.name, category.name))).limit(1))[0];
    if (row) categories[category.name] = row;
  }

  const mentor = seededUsers["mentor@demo.skillhub.local"];
  const employee = seededUsers["user@demo.skillhub.local"];
  const admin = seededUsers["admin@demo.skillhub.local"];
  const videos = [
    { owner: mentor, category: "Engineering", videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4", title: "Build a resilient API gateway", description: "A practical walkthrough of rate limiting, retries, and observability patterns we use in production.", hashtags: ["APIs", "Reliability", "AWS"], durationSeconds: 522, isFeatured: true },
    { owner: mentor, category: "Leadership", videoUrl: "https://media.w3.org/2010/05/sintel/trailer.mp4", title: "The 10-minute incident debrief", description: "A lightweight format for learning after incidents while the context is still fresh.", hashtags: ["SRE", "Learning", "Ops"], durationSeconds: 371, isFeatured: false },
    { owner: employee, category: "Product & Design", videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4", title: "Design reviews that move work forward", description: "Four prompts for turning feedback into a shared decision instead of another round of comments.", hashtags: ["Design", "Feedback", "Teams"], durationSeconds: 318, isFeatured: true },
    { owner: employee, category: "Data & Analytics", videoUrl: "https://media.w3.org/2010/05/sintel/trailer.mp4", title: "SQL patterns for cleaner reporting", description: "Window functions, CTEs, and small habits that keep analytics queries readable.", hashtags: ["SQL", "Analytics", "Data"], durationSeconds: 546, isFeatured: false },
    { owner: mentor, category: "People & Culture", videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4", title: "A better first week for new joiners", description: "Small, repeatable rituals that help a new teammate build context and confidence faster.", hashtags: ["Culture", "People", "Onboarding"], durationSeconds: 277, isFeatured: false },
    { owner: mentor, category: "Engineering", videoUrl: "https://media.w3.org/2010/05/sintel/trailer.mp4", title: "Practical threat modeling", description: "A quick way to spot the highest-impact risks before a feature reaches implementation.", hashtags: ["Security", "Risk", "Architecture"], durationSeconds: 445, isFeatured: false },
  ];
  for (const video of videos) {
    if (!video.owner || !categories[video.category]) continue;
    const existing = (await db.select().from(skillVideos).where(and(eq(skillVideos.organizationId, organization.id), eq(skillVideos.title, video.title))).limit(1))[0];
    if (!existing) await db.insert(skillVideos).values({ organizationId: organization.id, ownerId: video.owner.id, categoryId: categories[video.category].id, title: video.title, description: video.description, hashtags: JSON.stringify(video.hashtags), videoUrl: video.videoUrl, status: "approved", isFeatured: video.isFeatured, durationSeconds: video.durationSeconds, views: Math.floor(Math.random() * 1200) + 180, likes: Math.floor(Math.random() * 90) + 12 });
    else if (existing.videoUrl !== video.videoUrl) await db.update(skillVideos).set({ videoUrl: video.videoUrl }).where(eq(skillVideos.id, existing.id));
  }
  await db.update(skillVideos).set({ videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4" }).where(and(eq(skillVideos.organizationId, organization.id), sql`${skillVideos.videoUrl} IS NULL`));

  const commentSeeds = [
    { title: "Build a resilient API gateway", author: employee, body: "The retry and observability checklist is especially useful. I am adding it to our next platform review." },
    { title: "Design reviews that move work forward", author: mentor, body: "The decision prompts make it much easier to keep feedback focused and actionable." },
    { title: "The 10-minute incident debrief", author: employee, body: "This is a great lightweight format for keeping learning blameless and practical." },
  ];
  for (const seedComment of commentSeeds) {
    const video = (await db.select().from(skillVideos).where(and(eq(skillVideos.organizationId, organization.id), eq(skillVideos.title, seedComment.title))).limit(1))[0];
    if (!video || !seedComment.author) continue;
    const existingComment = (await db.select().from(videoComments).where(and(eq(videoComments.videoId, video.id), eq(videoComments.authorId, seedComment.author.id), eq(videoComments.body, seedComment.body))).limit(1))[0];
    if (!existingComment) await db.insert(videoComments).values({ organizationId: organization.id, videoId: video.id, authorId: seedComment.author.id, body: seedComment.body });
  }
  const projectSeeds = [
    { owner: employee, category: "Product & Design", title: "Reframing the customer onboarding journey", summary: "A clearer first-run experience that helped new customers reach value sooner.", description: "I led the discovery, service blueprint, and interaction design for a cross-functional onboarding refresh. The team moved from a fragmented checklist to a guided journey with clear moments of confidence.", role: "Lead product designer", clientContext: "Customer platform", projectYear: "2026", skills: ["Research", "UX", "Journey mapping"], coverUrl: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=85", media: [{ type: "image" as const, url: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=85", caption: "Workshop with the product team" }, { type: "image" as const, url: "https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=1200&q=85", caption: "Mapping the service journey" }] },
    { owner: mentor, category: "Engineering", title: "Reliable release operations for a growing platform", summary: "A pragmatic operating model for shipping more often without losing confidence.", description: "I partnered with platform and product teams to introduce release health signals, incident-ready checklists, and a calmer handoff between engineering and operations.", role: "Platform engineering lead", clientContext: "Internal developer platform", projectYear: "2025", skills: ["Platform", "Observability", "SRE"], coverUrl: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=85", media: [{ type: "image" as const, url: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=85", caption: "System architecture" }, { type: "video" as const, url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4", caption: "Demo walkthrough" }] },
    { owner: employee, category: "Data & Analytics", title: "Making performance signals useful to every team", summary: "A reporting system that turned scattered metrics into decisions people could act on.", description: "This project created a shared measurement language across product, sales, and support. I shaped the information architecture, dashboard patterns, and enablement sessions.", role: "Analytics product partner", clientContext: "Growth operations", projectYear: "2024", skills: ["Analytics", "Storytelling", "Dashboards"], coverUrl: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=85", media: [{ type: "image" as const, url: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=85", caption: "Dashboard exploration" }] },
  ];
  for (const seedProject of projectSeeds) {
    if (!seedProject.owner || !categories[seedProject.category]) continue;
    let project = (await db.select().from(skillProjects).where(and(eq(skillProjects.organizationId, organization.id), eq(skillProjects.title, seedProject.title))).limit(1))[0];
    if (!project) {
      const [insertedProject] = await db.insert(skillProjects).values({ organizationId: organization.id, ownerId: seedProject.owner.id, categoryId: categories[seedProject.category].id, title: seedProject.title, summary: seedProject.summary, description: seedProject.description, role: seedProject.role, clientContext: seedProject.clientContext, projectYear: seedProject.projectYear, skills: seedProject.skills.join(","), coverUrl: seedProject.coverUrl, status: "approved", isFeatured: seedProject.title.includes("onboarding") }).returning({ id: skillProjects.id }); project = (await db.select().from(skillProjects).where(eq(skillProjects.id, insertedProject.id)).limit(1))[0];
    }
    if (!project) continue;
    for (let index = 0; index < seedProject.media.length; index++) {
      const media = seedProject.media[index];
      const existingMedia = (await db.select().from(projectMedia).where(and(eq(projectMedia.projectId, project.id), eq(projectMedia.mediaUrl, media.url))).limit(1))[0];
      if (!existingMedia) await db.insert(projectMedia).values({ organizationId: organization.id, projectId: project.id, mediaType: media.type, mediaUrl: media.url, caption: media.caption, sortOrder: index });
    }
  }
  const onboarding = (await db.select().from(skillProjects).where(and(eq(skillProjects.organizationId, organization.id), eq(skillProjects.title, "Reframing the customer onboarding journey"))).limit(1))[0];
  if (onboarding && employee) {
    const body = "The journey map makes the before-and-after especially easy to understand.";
    const existing = (await db.select().from(projectComments).where(and(eq(projectComments.projectId, onboarding.id), eq(projectComments.authorId, employee.id), eq(projectComments.body, body))).limit(1))[0];
    if (!existing) await db.insert(projectComments).values({ organizationId: organization.id, projectId: onboarding.id, authorId: employee.id, body });
  }
  if (employee) {
    const existingProfile = (await db.select().from(employeeProfiles).where(and(eq(employeeProfiles.organizationId, organization.id), eq(employeeProfiles.userId, employee.id))).limit(1))[0];
    if (!existingProfile) await db.insert(employeeProfiles).values({ organizationId: organization.id, userId: employee.id, headline: "Product designer turning complex work into clear experiences", professionalSummary: "Product-minded designer with experience across discovery, systems, and team facilitation.", cvUrl: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf", cvFileName: "demo-employee-cv.pdf", cvUpdatedAt: new Date() });
  }

  if (employee) {
    const welcome = (await db.select().from(notifications).where(and(eq(notifications.userId, employee.id), eq(notifications.type, "welcome"))).limit(1))[0];
    if (!welcome) await db.insert(notifications).values({ organizationId: organization.id, userId: employee.id, type: "welcome", title: "Welcome to WorkBridge", body: "Explore employee projects and add your first WorkBridge case study." });
    const bonus = (await db.select().from(pointTransactions).where(and(eq(pointTransactions.userId, employee.id), eq(pointTransactions.activity, "welcome_bonus"))).limit(1))[0];
    if (!bonus) await db.insert(pointTransactions).values({ organizationId: organization.id, userId: employee.id, points: 50, activity: "welcome_bonus" });
  }
  if (admin) {
    const integrationKinds = ["smtp", "sso", "ldap", "file_storage"] as const;
    for (const kind of integrationKinds) await db.insert(organizationIntegrations).values({ organizationId: organization.id, kind, enabled: false, lastTestStatus: "not_configured" }).onConflictDoUpdate({ target: [organizationIntegrations.organizationId, organizationIntegrations.kind], set: { updatedAt: new Date() } });
  }
  console.log("Seed complete with real SkillHub data and employee portfolio projects for organization: demo");
  console.log("Admin: admin / admin123");
  console.log("Employee: user / user123");
  console.log("Mentor: mentor / DemoMentor123!");
}

seed().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => closeDb());
