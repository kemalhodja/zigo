import { readFileSync } from "node:fs";
import { join } from "node:path";

export function expectedMigrationTarget() {
  const migrationTargetPath = join(process.cwd(), "src/lib/domain/migration-target.ts");
  const contents = readFileSync(migrationTargetPath, "utf8");
  const match = contents.match(/MIGRATION_TARGET\s*=\s*(\d+)/);
  return match ? Number(match[1]) : null;
}
