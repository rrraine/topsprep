import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'schema.prisma',
  migrations: {
    path: 'migrations',
    seed: 'tsx src/seed.ts',
  },
  datasource: {
    url: process.env.DIRECT_URL,
  },
});
