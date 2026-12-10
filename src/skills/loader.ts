import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export type SkillSummary = { name: string; description: string; directory: string };

const SKILLS_ROOT = path.resolve(process.cwd(), ".agents", "skills");

export async function discoverSkills(): Promise<SkillSummary[]> {
  let entries;
  try { entries = await readdir(SKILLS_ROOT, { withFileTypes: true }); }
  catch { return []; }
  const skills: SkillSummary[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    const skillFile = path.join(SKILLS_ROOT, entry.name, "SKILL.md");
    try {
      const content = await readFile(skillFile, "utf8");
      const frontmatter = content.match(/^---\s*\n([\s\S]*?)\n---/);
      if (!frontmatter) continue;
      const name = frontmatter[1].match(/^name:\s*(.+)$/m)?.[1]?.trim();
      const description = frontmatter[1].match(/^description:\s*(.+)$/m)?.[1]?.trim();
      if (!name || !description) continue;
      skills.push({ name, description, directory: entry.name });
    } catch { /* Ignore incomplete or unreadable skill folders. */ }
  }
  return skills.sort((a, b) => a.name.localeCompare(b.name));
}
