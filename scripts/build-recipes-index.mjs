import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const RECIPES_DIR =
  process.env.OPENSOP_RECIPES_DIR ||
  path.resolve(repoRoot, "../opensop/recipes/opensop");

const DATA_DIR = path.join(repoRoot, "data");

const GITHUB_BASE =
  "https://github.com/Chosen9115/opensop/blob/main/recipes/opensop";

const files = fs
  .readdirSync(RECIPES_DIR)
  .filter((f) => f.endsWith(".sop.json"))
  .sort();

const recipes = files.map((filename) => {
  const slug = filename.replace(/\.sop\.json$/, "");
  const raw = fs.readFileSync(path.join(RECIPES_DIR, filename), "utf8");
  const sop = JSON.parse(raw);

  const recipe = sop.recipe || {};

  return {
    slug,
    name: sop.name || slug,
    version: sop.version || "1.0.0",
    description: sop.description || "",
    tags: Array.isArray(recipe.tags) ? recipe.tags : [],
    pull: recipe.install || `opensop pull opensop/${slug}`,
    github_url: `${GITHUB_BASE}/${filename}`,
  };
});

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.writeFileSync(
  path.join(DATA_DIR, "recipes.json"),
  JSON.stringify(recipes, null, 2)
);
console.log(`build-recipes-index: wrote ${recipes.length} recipes to data/recipes.json`);
recipes.forEach((r) => console.log(`  ${r.slug} (${r.pull})`));
