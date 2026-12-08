import 'dotenv/config';
import { DataSource } from 'typeorm';
import { DATABASE_ENTITIES } from './entities';
import { DATABASE_MIGRATIONS } from './migrations';

export default new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST ?? 'localhost',
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  username: process.env.POSTGRES_USER ?? 'portfolio_user',
  password: process.env.POSTGRES_PASSWORD ?? 'portfolio_secret_dev',
  database: process.env.POSTGRES_DB ?? 'portfolio_db',
  ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
  entities: DATABASE_ENTITIES,
  migrations: DATABASE_MIGRATIONS,
  synchronize: false,
});
