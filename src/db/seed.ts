import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import sharp from "sharp";

import { RecipeInputSchema, type RecipeInput } from "../lib/schemas/recipe";
import { getImagesDir } from "./paths";
import { closeDb, getDb } from "./index";
import { countRecipes, createRecipe } from "./recipes";
import { recipes } from "./schema";

type RecipeSeed = z.input<typeof RecipeInputSchema>;

interface SeedEntry {
  slug: string;
  createdAt: Date;
  input: RecipeSeed;
  palette: [string, string, string];
}

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

const SEEDS: SeedEntry[] = [
  {
    slug: "creamy-tuscan-chicken",
    createdAt: daysAgo(0),
    palette: ["#1f4d3a", "#3f7a58", "#e8b48f"],
    input: {
      title: "Creamy Tuscan Chicken",
      description:
        "Golden chicken thighs in a garlicky sun-dried tomato cream sauce. A one-pan skillet dinner that tastes like a restaurant plate.",
      sourceType: "manual",
      sourceName: "House favorite",
      servings: 4,
      prepMinutes: 10,
      cookMinutes: 25,
      cuisine: "Italian",
      mealType: "Dinner",
      difficulty: "medium",
      notes: "Great with crusty bread or roasted potatoes.",
      calories: 520,
      proteinG: 42,
      carbsG: 12,
      fatG: 34,
      nutritionSource: "ai",
      tags: [
        { name: "Italian", category: "cuisine" },
        { name: "Dinner", category: "meal" },
        { name: "One-pan", category: "method" },
        { name: "Gluten-free", category: "diet" },
      ],
      ingredients: [
        {
          amountNumeric: 6,
          unit: "stk",
          item: "boneless, skinless chicken thighs",
          prepNote: "trimmed",
        },
        { amountNumeric: 1, unit: "tsk", item: "kosher salt" },
        { amountNumeric: 0.5, unit: "tsk", item: "black pepper" },
        {
          amountNumeric: 2,
          unit: "spsk",
          item: "extra-virgin olive oil",
        },
        {
          amountNumeric: 3,
          unit: "fed",
          item: "garlic",
          prepNote: "minced",
        },
        {
          amountNumeric: 50,
          unit: "g",
          item: "sun-dried tomatoes",
          prepNote: "chopped",
        },
        { amountNumeric: 2.5, unit: "dl", item: "heavy cream" },
        { amountNumeric: 1.25, unit: "dl", item: "chicken broth" },
        {
          amountNumeric: 100,
          unit: "g",
          item: "baby spinach",
          prepNote: "packed",
        },
        {
          amountNumeric: 50,
          unit: "g",
          item: "parmesan",
          prepNote: "finely grated",
        },
        { amountNumeric: 1, unit: "tsk", item: "Italian seasoning" },
        {
          amountNumeric: 0.25,
          unit: "tsk",
          item: "red pepper flakes",
          optional: true,
        },
      ],
      steps: [
        {
          instruction:
            "Pat the chicken thighs dry and season both sides with salt and pepper.",
        },
        {
          instruction:
            "Heat the olive oil in a large skillet over medium-high heat. Sear the chicken for 6–7 minutes per side, until golden and cooked through. Transfer to a plate.",
        },
        {
          instruction:
            "Lower the heat to medium. Add the garlic and sun-dried tomatoes and cook for 1 minute, until fragrant.",
        },
        {
          instruction:
            "Pour in the chicken broth and heavy cream. Simmer for 5 minutes, scraping up the browned bits.",
        },
        {
          instruction:
            "Stir in the parmesan and Italian seasoning. Return the chicken to the skillet and simmer for 3 minutes.",
        },
        {
          instruction:
            "Fold in the baby spinach and cook until just wilted, about 2 minutes. Rest for 5 minutes before serving.",
        },
      ],
    },
  },
  {
    slug: "smoky-chickpea-shakshuka",
    createdAt: daysAgo(1),
    palette: ["#b4552f", "#d98a4f", "#f2dfb2"],
    input: {
      title: "Smoky Chickpea Shakshuka",
      description:
        "Eggs poached in a smoky tomato and chickpea sauce, finished with parsley and lemon. A high-protein brunch that comes together in one skillet.",
      sourceType: "manual",
      sourceName: "Weekend brunch",
      servings: 4,
      prepMinutes: 10,
      cookMinutes: 25,
      cuisine: "Middle Eastern",
      mealType: "Brunch",
      difficulty: "easy",
      notes: "Serve with warm flatbread for dipping.",
      calories: 310,
      proteinG: 15,
      carbsG: 28,
      fatG: 16,
      nutritionSource: "ai",
      tags: [
        { name: "Middle Eastern", category: "cuisine" },
        { name: "Brunch", category: "meal" },
        { name: "Vegetarian", category: "diet" },
        { name: "Gluten-free", category: "diet" },
        { name: "One-pan", category: "method" },
      ],
      ingredients: [
        { amountNumeric: 2, unit: "spsk", item: "olive oil" },
        {
          amountNumeric: 1,
          unit: "stk",
          item: "yellow onion",
          prepNote: "diced",
        },
        {
          amountNumeric: 1,
          unit: "stk",
          item: "red bell pepper",
          prepNote: "diced",
        },
        {
          amountNumeric: 3,
          unit: "fed",
          item: "garlic",
          prepNote: "minced",
        },
        { amountNumeric: 1, unit: "tsk", item: "smoked paprika" },
        { amountNumeric: 1, unit: "tsk", item: "ground cumin" },
        { amountNumeric: 0.25, unit: "tsk", item: "chili flakes" },
        {
          amountNumeric: 1,
          unit: "dåse",
          item: "crushed tomatoes",
          prepNote: "400 g",
        },
        {
          amountNumeric: 1,
          unit: "dåse",
          item: "chickpeas",
          prepNote: "240 g, drained",
        },
        { amountNumeric: 4, unit: "stk", item: "eggs" },
        {
          amountNumeric: 20,
          unit: "g",
          item: "fresh parsley",
          prepNote: "chopped",
        },
        {
          amountNumeric: 0.5,
          unit: "stk",
          item: "lemon",
          prepNote: "juiced",
        },
        { unit: "efter smag", item: "salt" },
        { unit: "efter smag", item: "black pepper" },
      ],
      steps: [
        {
          instruction:
            "Warm the olive oil in a deep skillet over medium heat. Sauté the onion and bell pepper for 8 minutes, until soft.",
        },
        {
          instruction:
            "Add the garlic, smoked paprika, cumin, and chili flakes. Cook for 1 minute, until fragrant.",
        },
        {
          instruction:
            "Pour in the crushed tomatoes and chickpeas. Simmer for 10 minutes, stirring occasionally.",
        },
        {
          instruction:
            "Make four wells in the sauce and crack an egg into each. Cover and cook for 6–8 minutes, until the whites are set.",
        },
        {
          instruction:
            "Scatter with parsley and squeeze over the lemon. Season with salt and pepper.",
        },
      ],
    },
  },
  {
    slug: "brown-butter-chocolate-chip-cookies",
    createdAt: daysAgo(2),
    palette: ["#5b3a24", "#a2703f", "#f0d9b5"],
    input: {
      title: "Brown Butter Chocolate Chip Cookies",
      description:
        "Nutty brown butter, dark brown sugar, and pools of chocolate. The dough rests for an hour, then bakes into crisp edges and a chewy middle.",
      sourceType: "manual",
      sourceName: "Baking shelf",
      servings: 24,
      servingLabel: "cookies",
      prepMinutes: 20,
      cookMinutes: 12,
      totalMinutes: 92,
      cuisine: "American",
      mealType: "Dessert",
      difficulty: "medium",
      notes:
        "Dough keeps in the fridge for 3 days. Bake from cold and add 1–2 minutes.",
      calories: 210,
      proteinG: 3,
      carbsG: 26,
      fatG: 11,
      nutritionSource: "ai",
      tags: [
        { name: "American", category: "cuisine" },
        { name: "Dessert", category: "meal" },
        { name: "Baking", category: "method" },
        { name: "Vegetarian", category: "diet" },
      ],
      ingredients: [
        {
          amountNumeric: 227,
          unit: "g",
          item: "unsalted butter",
          prepNote: "2 sticks",
        },
        {
          amountNumeric: 220,
          unit: "g",
          item: "brown sugar",
          prepNote: "packed",
        },
        { amountNumeric: 100, unit: "g", item: "granulated sugar" },
        {
          amountNumeric: 2,
          unit: "stk",
          item: "eggs",
          prepNote: "room temperature",
        },
        { amountNumeric: 2, unit: "tsk", item: "vanilla extract" },
        { amountNumeric: 300, unit: "g", item: "all-purpose flour" },
        { amountNumeric: 1, unit: "tsk", item: "baking soda" },
        { amountNumeric: 1, unit: "tsk", item: "fine sea salt" },
        { amountNumeric: 340, unit: "g", item: "chocolate chips" },
        {
          unit: "efter smag",
          item: "flaky sea salt",
          optional: true,
        },
      ],
      steps: [
        {
          instruction:
            "Brown the butter in a saucepan over medium heat for 5–7 minutes, until nutty and golden. Cool for 10 minutes.",
        },
        {
          instruction:
            "Whisk the brown sugar and granulated sugar into the warm butter, then beat in the eggs and vanilla.",
        },
        {
          instruction:
            "Fold in the flour, baking soda, and fine sea salt until just combined. Stir in the chocolate chips.",
        },
        { instruction: "Chill the dough for 1 hour." },
        {
          instruction:
            "Heat the oven to 180 °C. Scoop the dough onto lined trays and bake for 10–12 minutes, until the edges are set.",
        },
        {
          instruction:
            "Rest for 5 minutes on the tray, then transfer to a wire rack. Finish with flaky sea salt.",
        },
      ],
    },
  },
];

function artworkSvg(palette: [string, string, string]): string {
  const [deep, mid, warm] = palette;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200" viewBox="0 0 1600 1200">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${deep}"/>
      <stop offset="0.62" stop-color="${mid}"/>
      <stop offset="1" stop-color="${warm}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.32" cy="0.28" r="0.72">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.28"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1600" height="1200" fill="url(#bg)"/>
  <rect width="1600" height="1200" fill="url(#glow)"/>
  <circle cx="1180" cy="300" r="250" fill="${warm}" opacity="0.2"/>
  <circle cx="300" cy="930" r="330" fill="${deep}" opacity="0.34"/>
  <circle cx="800" cy="610" r="342" fill="#fff8ea" fill-opacity="0.03" stroke="#fff8ea" stroke-opacity="0.32" stroke-width="3"/>
  <circle cx="800" cy="610" r="258" fill="none" stroke="#fff8ea" stroke-opacity="0.18" stroke-width="2"/>
  <g fill="#fff8ea" opacity="0.24">
    <ellipse cx="770" cy="650" rx="112" ry="38" transform="rotate(-44 770 650)"/>
    <ellipse cx="905" cy="520" rx="98" ry="34" transform="rotate(-38 905 520)"/>
    <ellipse cx="870" cy="590" rx="80" ry="30" transform="rotate(38 870 590)"/>
    <ellipse cx="735" cy="705" rx="72" ry="27" transform="rotate(42 735 705)"/>
  </g>
  <path d="M650 800C740 640 840 510 1000 372" fill="none" stroke="#fff8ea" stroke-opacity="0.36" stroke-width="7" stroke-linecap="round"/>
  <g fill="#fff8ea" opacity="0.3">
    <circle cx="1006" cy="360" r="10"/><circle cx="1042" cy="404" r="6"/><circle cx="966" cy="330" r="5"/>
    <circle cx="690" cy="760" r="6"/><circle cx="640" cy="820" r="4"/>
    <circle cx="940" cy="800" r="5"/><circle cx="560" cy="560" r="4"/>
  </g>
</svg>`;
}

async function writeArtwork(entry: SeedEntry): Promise<{ imagePath: string; imageThumbPath: string }> {
  const imagesDir = getImagesDir();
  await fs.mkdir(imagesDir, { recursive: true });
  const svg = Buffer.from(artworkSvg(entry.palette));
  const imagePath = `${entry.slug}.webp`;
  const imageThumbPath = `${entry.slug}-thumb.webp`;

  await sharp(svg)
    .resize(1600, 1200, { fit: "cover" })
    .webp({ quality: 82 })
    .toFile(path.join(imagesDir, imagePath));

  await sharp(svg)
    .resize(640, 480, { fit: "cover" })
    .webp({ quality: 78 })
    .toFile(path.join(imagesDir, imageThumbPath));

  return { imagePath, imageThumbPath };
}

async function main(): Promise<void> {
  const force = process.argv.includes("--force");
  const existing = countRecipes();

  if (existing > 0 && !force) {
    console.log(
      `Database already has ${existing} recipe(s). Seed skipped. Use "npm run db:seed -- --force" to reset.`,
    );
    return;
  }

  const db = getDb();
  if (force) {
    db.delete(recipes).run();
    console.log("Cleared existing recipes.");
  }

  for (const entry of SEEDS) {
    const input: RecipeInput = RecipeInputSchema.parse(entry.input);
    const images = await writeArtwork(entry);
    const id = createRecipe(input, {
      ...images,
      createdAt: entry.createdAt,
    });
    console.log(`Seeded ${input.title} (${id})`);
  }

  console.log(`Done. ${SEEDS.length} recipes seeded.`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(() => {
    closeDb();
  });
