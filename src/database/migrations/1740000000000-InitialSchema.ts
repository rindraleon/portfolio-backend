import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1740000000000 implements MigrationInterface {
  name = 'InitialSchema1740000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    await queryRunner.query(
      `CREATE TYPE "public"."users_role_enum" AS ENUM('ADMIN', 'EDITOR', 'VIEWER')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."projects_status_enum" AS ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."experiences_status_enum" AS ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."education_type_enum" AS ENUM('EDUCATION', 'CERTIFICATION')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."education_status_enum" AS ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."contact_messages_status_enum" AS ENUM('NEW', 'READ', 'REPLIED', 'ARCHIVED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."contact_messages_admin_notification_status_enum" AS ENUM('PENDING', 'SENT', 'FAILED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."contact_messages_visitor_confirmation_status_enum" AS ENUM('PENDING', 'SENT', 'FAILED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."media_files_folder_enum" AS ENUM('projects', 'gallery', 'profile', 'logos', 'cv', 'general')`,
    );

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "email" character varying(180) NOT NULL,
        "full_name" character varying(140) NOT NULL,
        "password_hash" character varying NOT NULL,
        "role" "public"."users_role_enum" NOT NULL DEFAULT 'EDITOR',
        "is_active" boolean NOT NULL DEFAULT true,
        "refresh_token_hash" text,
        "last_login_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_users_email" UNIQUE ("email"),
        CONSTRAINT "PK_users" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" character varying(100) NOT NULL,
        "slug" character varying(120) NOT NULL,
        "description" text,
        "icon" character varying(60),
        "color" character varying(30) NOT NULL DEFAULT '#22c55e',
        "display_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_categories_name" UNIQUE ("name"),
        CONSTRAINT "UQ_categories_slug" UNIQUE ("slug"),
        CONSTRAINT "PK_categories" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "technologies" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" character varying(100) NOT NULL,
        "slug" character varying(120) NOT NULL,
        "category" character varying(80) NOT NULL DEFAULT 'Frontend',
        "icon_url" text,
        "color" character varying(30) NOT NULL DEFAULT '#22c55e',
        "website_url" text,
        "display_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_technologies_name" UNIQUE ("name"),
        CONSTRAINT "UQ_technologies_slug" UNIQUE ("slug"),
        CONSTRAINT "PK_technologies" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "projects" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "title" character varying(180) NOT NULL,
        "slug" character varying(200) NOT NULL,
        "short_description" text NOT NULL,
        "role" character varying(120) NOT NULL,
        "year" character varying(20) NOT NULL,
        "client" character varying(140),
        "status" "public"."projects_status_enum" NOT NULL DEFAULT 'DRAFT',
        "featured" boolean NOT NULL DEFAULT false,
        "display_order" integer NOT NULL DEFAULT 0,
        "context" text,
        "problem" text,
        "objectives" jsonb NOT NULL DEFAULT '[]',
        "architecture" text,
        "features" jsonb NOT NULL DEFAULT '[]',
        "results" jsonb NOT NULL DEFAULT '[]',
        "cover_image_url" text,
        "gallery_images" jsonb NOT NULL DEFAULT '[]',
        "github_url" text,
        "demo_url" text,
        "docs_url" text,
        "category_id" uuid,
        "views_count" integer NOT NULL DEFAULT 0,
        "published_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_projects_slug" UNIQUE ("slug"),
        CONSTRAINT "PK_projects" PRIMARY KEY ("id"),
        CONSTRAINT "FK_projects_category" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "project_technologies" (
        "project_id" uuid NOT NULL,
        "technology_id" uuid NOT NULL,
        CONSTRAINT "PK_project_technologies" PRIMARY KEY ("project_id", "technology_id"),
        CONSTRAINT "FK_pt_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_pt_technology" FOREIGN KEY ("technology_id") REFERENCES "technologies"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "skills" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" character varying(120) NOT NULL,
        "category" character varying(80) NOT NULL,
        "level" integer NOT NULL DEFAULT 80,
        "years_of_experience" double precision NOT NULL DEFAULT 1,
        "description" text,
        "icon" character varying(60),
        "is_visible" boolean NOT NULL DEFAULT true,
        "display_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_skills" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "experiences" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "role" character varying(160) NOT NULL,
        "company" character varying(160) NOT NULL,
        "company_url" text,
        "location" character varying(140) NOT NULL DEFAULT 'Madagascar',
        "employment_type" character varying(80) NOT NULL DEFAULT 'Temps plein',
        "start_date" character varying(30) NOT NULL,
        "end_date" character varying(30),
        "is_current" boolean NOT NULL DEFAULT false,
        "summary" text NOT NULL,
        "highlights" jsonb NOT NULL DEFAULT '[]',
        "technologies" jsonb NOT NULL DEFAULT '[]',
        "status" "public"."experiences_status_enum" NOT NULL DEFAULT 'PUBLISHED',
        "display_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_experiences" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "education" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "title" character varying(180) NOT NULL,
        "institution" character varying(180) NOT NULL,
        "location" character varying(140),
        "type" "public"."education_type_enum" NOT NULL DEFAULT 'EDUCATION',
        "start_date" character varying(30) NOT NULL,
        "end_date" character varying(30),
        "is_current" boolean NOT NULL DEFAULT false,
        "description" text,
        "credential_id" character varying(120),
        "credential_url" text,
        "status" "public"."education_status_enum" NOT NULL DEFAULT 'PUBLISHED',
        "display_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_education" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "profiles" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "full_name" character varying(140) NOT NULL,
        "headline" character varying(180) NOT NULL,
        "hero_tagline" text NOT NULL,
        "bio" text NOT NULL,
        "secondary_bio" text,
        "avatar_url" text,
        "hero_background_url" text,
        "email" character varying(180) NOT NULL,
        "phone" character varying(60),
        "location" character varying(140) NOT NULL DEFAULT 'Madagascar',
        "is_available" boolean NOT NULL DEFAULT true,
        "availability_text" character varying(120) NOT NULL DEFAULT 'Disponible pour de nouveaux projets',
        "cv_url" text,
        "cv_filename" character varying(220),
        "cv_updated_at" TIMESTAMP WITH TIME ZONE,
        "github_url" text,
        "linkedin_url" text,
        "twitter_url" text,
        "website_url" text,
        "hero_stats" jsonb NOT NULL DEFAULT '[]',
        "services" jsonb NOT NULL DEFAULT '[]',
        "process_steps" jsonb NOT NULL DEFAULT '[]',
        "testimonials" jsonb NOT NULL DEFAULT '[]',
        "clients" jsonb NOT NULL DEFAULT '[]',
        "highlights" jsonb NOT NULL DEFAULT '[]',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_profiles" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "contact_messages" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" character varying(140) NOT NULL,
        "email" character varying(180) NOT NULL,
        "phone" character varying(60),
        "company" character varying(160),
        "subject" character varying(200) NOT NULL,
        "message" text NOT NULL,
        "status" "public"."contact_messages_status_enum" NOT NULL DEFAULT 'NEW',
        "admin_notification_status" "public"."contact_messages_admin_notification_status_enum" NOT NULL DEFAULT 'PENDING',
        "visitor_confirmation_status" "public"."contact_messages_visitor_confirmation_status_enum" NOT NULL DEFAULT 'PENDING',
        "email_attempts" integer NOT NULL DEFAULT 0,
        "last_email_error" text,
        "reply_content" text,
        "replied_at" TIMESTAMP WITH TIME ZONE,
        "ip_address" character varying(64),
        "user_agent" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_contact_messages" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "media_files" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "filename" character varying(220) NOT NULL,
        "original_name" character varying(255) NOT NULL,
        "key" character varying(300) NOT NULL,
        "url" text NOT NULL,
        "mime_type" character varying(120) NOT NULL,
        "size" integer NOT NULL,
        "width" integer,
        "height" integer,
        "folder" "public"."media_files_folder_enum" NOT NULL DEFAULT 'general',
        "alt_text" character varying(255),
        "driver" character varying(20) NOT NULL DEFAULT 'minio',
        "uploaded_by_id" uuid,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_media_files_key" UNIQUE ("key"),
        CONSTRAINT "PK_media_files" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "site_settings" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "site_name" character varying(140) NOT NULL DEFAULT 'Rindra Léon — Portfolio',
        "site_tagline" character varying(220) NOT NULL DEFAULT 'Développeur Frontend & Full-stack',
        "site_url" character varying(255) NOT NULL DEFAULT 'https://rindraleon.dev',
        "accent_color" character varying(30) NOT NULL DEFAULT '#22c55e',
        "maintenance_mode" boolean NOT NULL DEFAULT false,
        "show_testimonials" boolean NOT NULL DEFAULT true,
        "show_process" boolean NOT NULL DEFAULT true,
        "show_services" boolean NOT NULL DEFAULT true,
        "show_availability" boolean NOT NULL DEFAULT true,
        "seo_title" character varying(180) NOT NULL DEFAULT 'Rindra Léon — Développeur Frontend & Full-stack | Portfolio',
        "seo_description" text NOT NULL DEFAULT 'Portfolio de Rindra Léon, développeur frontend et full-stack basé à Madagascar.',
        "seo_keywords" jsonb NOT NULL DEFAULT '[]',
        "og_image_url" text,
        "canonical_url" text,
        "robots_index" boolean NOT NULL DEFAULT true,
        "robots_follow" boolean NOT NULL DEFAULT true,
        "twitter_handle" character varying(80),
        "analytics_id" character varying(80),
        "footer_text" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_site_settings" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "activity_logs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid,
        "user_email" character varying(180),
        "action" character varying(80) NOT NULL,
        "entity_type" character varying(80) NOT NULL,
        "entity_id" character varying(120),
        "description" text NOT NULL,
        "metadata" jsonb,
        "ip_address" character varying(64),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_activity_logs" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_projects_status" ON "projects" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_projects_featured" ON "projects" ("featured")`);
    await queryRunner.query(`CREATE INDEX "IDX_projects_order" ON "projects" ("display_order")`);
    await queryRunner.query(`CREATE INDEX "IDX_contact_status" ON "contact_messages" ("status")`);
    await queryRunner.query(
      `CREATE INDEX "IDX_activity_created" ON "activity_logs" ("created_at" DESC)`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_media_folder" ON "media_files" ("folder")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "activity_logs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "site_settings"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "media_files"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "contact_messages"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "profiles"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "education"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "experiences"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "skills"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "project_technologies"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "projects"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "technologies"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "categories"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."media_files_folder_enum"`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."contact_messages_visitor_confirmation_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."contact_messages_admin_notification_status_enum"`,
    );
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."contact_messages_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."education_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."education_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."experiences_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."projects_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."users_role_enum"`);
  }
}
