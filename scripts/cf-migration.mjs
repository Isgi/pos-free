// Prints the full D1 schema (CREATE statements) generated from tgcloud/schema.js.
//   node --import ./scripts/sdk-alias.mjs scripts/cf-migration.mjs > cloudflare/migrations/0001_init.sql
// (with npm use `npm run -s cf:migration`; without -s the npm banner pollutes the output)
// For later schema changes, write a NEW numbered migration with ALTER TABLE / CREATE
// statements; tests/cloudflare.test.js fails if the migrations and schema.js drift apart.
import * as schema from '../tgcloud/schema.js';
import { ddl } from '../cloudflare/sdk/sql.js';
import { KV_TABLE } from '../cloudflare/schema-extra.js';

console.log(`-- Generated from tgcloud/schema.js by scripts/cf-migration.mjs\n${ddl(schema)}\n${KV_TABLE}`);
