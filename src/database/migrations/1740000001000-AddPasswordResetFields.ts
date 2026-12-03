import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPasswordResetFields1740000001000 implements MigrationInterface {
  name = 'AddPasswordResetFields1740000001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "reset_password_token_hash" text,
      ADD COLUMN IF NOT EXISTS "reset_password_expires_at" TIMESTAMPTZ
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_reset_token_hash"
      ON "users" ("reset_password_token_hash")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_reset_token_hash"`);
    await queryRunner.query(`
      ALTER TABLE "users"
      DROP COLUMN IF EXISTS "reset_password_expires_at",
      DROP COLUMN IF EXISTS "reset_password_token_hash"
    `);
  }
}
