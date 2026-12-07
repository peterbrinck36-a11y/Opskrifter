/**
 * UI strings for the two interface languages.
 *
 * This module is the single source of truth for every label, heading, hint and
 * inline message rendered by the app. Recipe content (titles, ingredients,
 * steps, tags, notes and AI output) is never translated — only interface
 * chrome. Kitchen units stay Danish regardless of locale.
 *
 * Pure and client-safe: no database or server imports.
 */

export const LOCALES = ["en", "da"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "opskrifter_lang";
export const LOCALE_STORAGE_KEY = "opskrifter:lang";
export const LOCALE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "da";
}

const en = {
  // App shell
  "app.name": "Opskrifter",
  "app.tagline": "Recipe vault",
  "app.description":
    "A self-hosted recipe vault: scrape, photograph, or write down recipes and cook them in one calm, unified layout.",
  "app.skipToContent": "Skip to content",
  "app.metaTitle": "Opskrifter — Recipe Vault",

  // Header / footer
  "nav.main": "Main",
  "nav.home": "Opskrifter home",
  "nav.library": "Library",
  "nav.import": "Import",
  "nav.fridge": "Fridge",
  "nav.newRecipe": "New recipe",
  "nav.lock": "Lock vault",
  "footer.tagline": "— a quiet home for recipes you actually cook.",
  "footer.selfHosted": "Self-hosted recipe vault",
  "footer.status": "Status",

  // Theme + language controls
  "theme.toggleToDark": "Switch to dark mode",
  "theme.toggleToLight": "Switch to light mode",
  "lang.label": "Language",
  "lang.switchTo": "Switch to Danish",
  "lang.switchToEnglish": "Switch to English",

  // Home / library
  "home.metaTitle": "Library",
  "home.eyebrow": "Your kitchen, organized",
  "home.title": "Recipes worth coming back to.",
  "home.intro":
    "One calm home for every recipe — scraped from the web, photographed from a cookbook, or written down by hand.",
  "home.searchLabel": "Search recipes, ingredients, or tags",
  "home.searchPlaceholder": "Search recipes, ingredients, tags…",
  "home.searchAction": "Search",
  "home.importCta": "Import a recipe",
  "home.fridgeCta": "Cook from my fridge",
  "home.addManually": "Add by hand",
  "home.recipeCount_one": "{count} recipe",
  "home.recipeCount_other": "{count} recipes",
  "home.tagCount_one": "{count} tag",
  "home.tagCount_other": "{count} tags",
  "home.oneLayout": "One layout for every recipe",
  "home.filterByTag": "Filter by tag",
  "home.allTags": "All",
  "home.moreTags": "More filters",
  "home.resultsFor": "Results for “{query}”",
  "home.filteredRecipes": "Filtered recipes",
  "home.recipeBox": "The recipe box",
  "home.resultCount_one": "{count} recipe",
  "home.resultCount_other": "{count} recipes",
  "home.matchingFilters": "matching your filters",
  "home.saved": "saved",
  "home.clearFilters": "Clear filters",
  "home.emptyTitle": "Your recipe box is empty",
  "home.noResultsTitle": "No recipes found",
  "home.emptyBody":
    "Import a recipe from a link, a photo, or a video — or add your first one by hand.",
  "home.noResultsBody":
    "Try a different ingredient or clear the filters. Search looks at titles, descriptions, ingredients, and tags.",
  "home.addRecipe": "Add a recipe",

  // Recipe card
  "card.rated": "Rated {rating} out of 5",

  // Recipe detail
  "recipe.allRecipes": "All recipes",
  "recipe.prep": "Prep {time}",
  "recipe.cook": "Cook {time}",
  "recipe.total": "Total {time}",
  "recipe.edit": "Edit recipe",
  "recipe.saved": "Saved {date}",
  "recipe.addPhoto": "Add photo",
  "recipe.changePhoto": "Change photo",
  "recipe.removePhoto": "Remove photo",
  "recipe.removePhotoConfirm": "Remove this photo from the recipe?",
  "recipe.uploadingPhoto": "Saving photo…",
  "recipe.photoError": "The photo could not be saved. Try another image.",
  "recipe.version": "Version",
  "recipe.original": "Original",
  "recipe.viewOriginal": "View original",
  "recipe.nutrition": "Nutrition",
  "recipe.aiEstimated": "AI-estimated",
  "recipe.manual": "Manual",
  "recipe.perServing": "Per serving",
  "recipe.source": "Source",
  "recipe.watchVideo": "Watch the video",
  "recipe.notFound": "Recipe not found",
  "recipe.editMeta": "Edit {title}",
  "recipe.calories": "Calories",
  "recipe.protein": "Protein",
  "recipe.carbs": "Carbs",
  "recipe.fat": "Fat",

  // Recipe view / scale / steps
  "view.ingredients": "Ingredients",
  "view.method": "Method",
  "view.scale": "Scale",
  "view.reset": "Reset",
  "view.scaleRecipe": "Scale recipe",
  "view.customScale": "Custom scale",
  "view.customPlaceholder": "Custom",
  "view.apply": "Apply",
  "view.scaleError": "Enter a scale between {min} and {max}.",
  "view.optional": "optional",
  "view.amountsEstimated":
    "ca. means the source never stated that amount; AI estimated it.",
  "view.methodHint":
    "Tap a time to start a timer. Amounts update with the scale.",
  "view.cookMode": "Cook Mode",
  "view.cook": "Cook",
  "view.startTimerFor": "Start a timer for {time}",

  // Cook mode
  "cook.eyebrow": "Cook mode",
  "cook.exit": "Exit cook mode",
  "cook.ingredients": "Ingredients",
  "cook.method": "Method",
  "cook.stepCount_one": "{count} step",
  "cook.stepCount_other": "{count} steps",
  "cook.markStepDone": "Mark step {step} done",
  "cook.markStepNotDone": "Mark step {step} not done",
  "cook.timerHint":
    "Tap a highlighted time in any step to start a timer.",
  "cook.timerDone": "Timer done",
  "cook.dismissTimer": "Dismiss alarm",
  "cook.timerStep": "Step {step} · {label}",
  "cook.pauseTimer": "Pause timer",
  "cook.startTimer": "Start timer",
  "cook.resetTimer": "Reset timer",
  "cook.removeTimer": "Remove timer",
  "cook.openCookMode": "Open cook mode",
  "wake.requesting": "Keeping screen on…",
  "wake.active": "Screen stays on",
  "wake.released": "Wake lock released",
  "wake.denied": "Wake lock blocked",
  "wake.unsupported": "Wake lock unavailable",

  // Recipe form
  "form.eyebrowEdit": "Edit recipe",
  "form.eyebrowImport": "Import preview",
  "form.eyebrowNew": "New recipe",
  "form.titleEdit": "Refine the details",
  "form.titleImport": "Check what we found",
  "form.titleNew": "Write it down",
  "form.introImport":
    "Fix anything that looks off, fill in the gaps, then save it to your vault. Ingredients are already normalized to Danish kitchen units.",
  "form.introNew":
    "Everything here renders in the same clean recipe layout. Amounts stay structured, so scaling and unit conversion work automatically.",
  "form.cancel": "Cancel",
  "form.saving": "Saving…",
  "form.saveImported": "Save imported recipe",
  "form.save": "Save recipe",
  "form.errorTitle": "Please fix the highlighted items before saving.",
  "form.errorSaveFallback": "The recipe could not be saved. Please try again.",
  "form.errorNoId": "The recipe saved, but the server did not return an id.",
  "form.errorNetwork":
    "Could not reach the server. Check your connection and try again.",
  "form.issueTitle": "Give the recipe a title.",
  "form.issueIngredients": "Add at least one ingredient with a name.",
  "form.issueSteps": "Add at least one step.",
  "form.issueServings": "Servings must be greater than zero.",
  "form.issueAmountRange":
    "The maximum amount for “{item}” is lower than its minimum.",
  "form.issueHttp": "Links must start with http:// or https://.",
  "form.issueUrl": "Links must be valid http(s) URLs.",

  "form.basics": "The basics",
  "form.titleLabel": "Title",
  "form.titlePlaceholder": "e.g. Creamy Tuscan chicken",
  "form.descriptionLabel": "Short description",
  "form.descriptionPlaceholder": "What makes this one worth cooking?",
  "form.cuisine": "Cuisine",
  "form.cuisinePlaceholder": "Italian",
  "form.mealType": "Meal type",
  "form.mealTypePlaceholder": "Dinner",
  "form.difficulty": "Difficulty",
  "form.notSet": "Not set",
  "form.difficultyEasy": "Easy",
  "form.difficultyMedium": "Medium",
  "form.difficultyHard": "Hard",
  "form.servings": "Servings",
  "form.servingLabel": "Unit",
  "form.servingPlaceholder": "servings",
  "form.prepMinutes": "Prep (min)",
  "form.cookMinutes": "Cook (min)",
  "form.totalHint":
    "Leave total time blank and it will be calculated from prep + cook.",

  "form.ingredients": "Ingredients",
  "form.ingredientsHint":
    "Amounts are stored as numbers so ½×, 2×, and metric conversion stay exact.",
  "form.ingredientCount_one": "{count} ingredient",
  "form.ingredientCount_other": "{count} ingredients",
  "form.ingredientN": "Ingredient {n}",
  "form.removeIngredient": "Remove ingredient {n}",
  "form.amount": "Amount",
  "form.amountMax": "Up to",
  "form.unit": "Unit",
  "form.ingredientItem": "Ingredient",
  "form.itemPlaceholder": "chicken thighs",
  "form.prepNote": "Prep note",
  "form.prepNotePlaceholder": "finely chopped",
  "form.group": "Group",
  "form.groupPlaceholder": "For the sauce",
  "form.optionalIngredient": "Optional ingredient",
  "form.addIngredient": "Add ingredient",

  "form.method": "Method",
  "form.methodHint":
    "Write naturally — timers like “simmer for 15 minutes” are detected automatically.",
  "form.stepCount_one": "{count} step",
  "form.stepCount_other": "{count} steps",
  "form.removeStep": "Remove step {n}",
  "form.stepN": "Step {n}",
  "form.stepPlaceholder":
    "Sear the chicken until golden, about 6–7 minutes…",
  "form.stepGroupPlaceholder": "Optional group (e.g. Sauce)",
  "form.stepGroupLabel": "Step {n} group",
  "form.timerCount_one": "{count} timer detected: {duration}",
  "form.timerCount_other": "{count} timers detected: {duration}",
  "form.addStep": "Add step",

  "form.tags": "Tags",
  "form.tagsHint":
    "Pick up to five tags from the controlled list. They power the library filters.",
  "form.tagsSelected": "{count} of {max} selected",
  "form.tagNameLabel": "Tag name",
  "form.tagPlaceholder": "e.g. Vegetarian",
  "form.tagCategoryLabel": "Tag category",
  "form.addTag": "Add tag",
  "form.removeTag": "Remove tag {name}",
  "form.tagCuisine": "Cuisine",
  "form.tagMeal": "Meal",
  "form.tagDiet": "Diet",
  "form.tagMethod": "Method",
  "form.tagOther": "Dish type",

  "form.notes": "Kitchen notes",
  "form.notesHint": "Tweaks, substitutions, or what to remember next time.",
  "form.notesPlaceholder": "Next time: a little more lemon at the end.",

  "form.sourceSection": "Source, rating & nutrition",
  "form.optional": "optional",
  "form.sourceType": "Source type",
  "form.sourceName": "Source name",
  "form.sourceNamePlaceholder": "e.g. Smitten Kitchen",
  "form.sourceUrl": "Source URL",
  "form.videoUrl": "Video URL",
  "form.totalMinutes": "Total time (min)",
  "form.rating": "Your rating",
  "form.notRated": "Not rated",
  "form.nutritionSource": "Nutrition source",
  "form.notSpecified": "Not specified",
  "form.manual": "Manual",
  "form.aiEstimated": "AI-estimated",
  "form.perServingOptional": "Per serving (optional)",
  "form.perServingLabel": "{label} per serving",
  "form.privacyNote":
    "Saved recipes live only in your vault — never committed to GitHub.",

  // Source type labels
  "source.url": "Web import",
  "source.photo": "Photo import",
  "source.pdf": "PDF import",
  "source.youtube": "YouTube",
  "source.ai_fork": "AI variant",
  "source.manual": "My recipe",

  // Import workspace
  "import.metaTitle": "Import recipe",
  "import.metaDescription":
    "Import a recipe from a link, a YouTube video, or a photo of a cookbook page.",
  "import.eyebrow": "Bring one in",
  "import.title": "Import a recipe",
  "import.intro":
    "Paste a link, drop in a YouTube video, upload a PDF, or photograph a cookbook page. We pull out the ingredients and steps, convert everything to Danish kitchen units, and show you an editable preview before anything is saved.",
  "import.tablistLabel": "Import source",
  "import.tabUrl": "Recipe link",
  "import.tabUrlHint": "A food blog or recipe site",
  "import.tabYoutube": "YouTube",
  "import.tabYoutubeHint": "Captions or description",
  "import.tabPhoto": "Photo / cookbook",
  "import.tabPhotoHint": "A page, card, or screenshot",
  "import.tabPdf": "PDF document",
  "import.tabPdfHint": "A cookbook or recipe PDF",
  "import.photoLabel": "Cookbook page, recipe card, or screenshot",
  "import.choosePhoto": "Choose a photo",
  "import.photoFormats": "JPEG, PNG, WebP, GIF, or AVIF · up to 10 MB",
  "import.photoPreviewAlt": "Selected recipe photo preview",
  "import.pdfLabel": "Cookbook or recipe PDF",
  "import.choosePdf": "Choose a PDF",
  "import.pdfFormats": "PDF · up to 20 MB",
  "import.youtubeLinkLabel": "YouTube video link",
  "import.recipeLinkLabel": "Recipe link",
  "import.readingVideo": "Reading video…",
  "import.readingRecipe": "Reading recipe…",
  "import.importVideo": "Import video",
  "import.importRecipe": "Import recipe",
  "import.youtubeHint":
    "We try captions first, then fall back to the video description. DeepSeek turns it into structured steps.",
  "import.urlHint":
    "We read the page with Readability and let DeepSeek structure the recipe.",
  "import.readingPhoto": "Reading photo…",
  "import.readingPdf": "Reading PDF…",
  "import.extract": "Extract recipe",
  "import.photoHint": "Use a straight, well-lit photo for the best result.",
  "import.pdfHint":
    "Text PDFs are read directly; scanned pages use DeepSeek vision.",
  "import.loadingPhoto":
    "DeepSeek is reading the page. This can take up to a minute…",
  "import.loadingPdf":
    "Reading the PDF and extracting the recipe. This can take up to a minute…",
  "import.loadingYoutube":
    "Fetching the video and reading captions. This can take up to a minute…",
  "import.loadingUrl":
    "Fetching and structuring the recipe. This can take up to a minute…",
  "import.errorMissingYoutube": "Paste a YouTube video link first.",
  "import.errorMissingUrl": "Paste a recipe link first.",
  "import.errorMissingPhoto": "Choose a photo of the recipe first.",
  "import.errorPhotoSize":
    "The photo is larger than 10 MB. Try a smaller image.",
  "import.errorMissingPdf": "Choose a PDF first.",
  "import.errorPdfSize":
    "The PDF is larger than 20 MB. Try a smaller document.",
  "import.errorFallback":
    "That recipe could not be imported. Please try again.",
  "import.errorUnexpected": "The importer returned an unexpected response.",
  "import.errorNetwork":
    "Could not reach the importer. Check the connection and try again.",
  "import.readyEyebrow": "Import ready",
  "import.readyTitle": "Review and save",
  "import.readyBody":
    "This is already in your standard recipe shape. Adjust anything that looks off — the saved recipe will use the same layout as the rest of your vault.",
  "import.importAnother": "Import another",
  "import.sourcePrefix": "Source: {name}. ",
  "import.normalized": "Ingredients and steps were normalized to Danish kitchen units.",
  "import.featureEditableTitle": "Always editable",
  "import.featureEditableBody":
    "Nothing is saved until you review the extracted recipe.",
  "import.featureImagesTitle": "Local images",
  "import.featureImagesBody":
    "Hero images are archived on your server, so links can't break them.",
  "import.featureLayoutTitle": "One layout",
  "import.featureLayoutBody":
    "Imported recipes use the exact same page as hand-written ones.",
  "import.methodReadabilityAi": "Readability + DeepSeek",
  "import.methodYoutubeCaptions": "YouTube captions + DeepSeek",
  "import.methodYoutubeDescription": "YouTube description + DeepSeek",
  "import.methodPhotoOcr": "Photo OCR + DeepSeek",
  "import.methodPdfText": "PDF text + DeepSeek",
  "import.methodPdfOcr": "PDF scan OCR + DeepSeek",

  // Fridge
  "fridge.metaTitle": "Cook from my fridge",
  "fridge.metaDescription":
    "Describe what you have and find saved recipes ranked by what you can already make.",
  "fridge.eyebrow": "Smart fridge search",
  "fridge.title": "Cook from what you already have.",
  "fridge.intro":
    "Tell us what is in the fridge or pantry. DeepSeek compares it with every saved recipe, ranks the best matches, and shows what you still need.",
  "fridge.privacy": "Only your saved recipes — nothing new is invented.",
  "fridge.queryLabel": "What do you have?",
  "fridge.queryPlaceholder":
    "I have chicken thighs, spinach, and cream — what can I make?",
  "fridge.exampleOne": "chicken thighs, spinach, cream",
  "fridge.exampleTwo": "eggs, chickpeas, canned tomatoes",
  "fridge.exampleThree": "flour, butter, chocolate chips",
  "fridge.errorMissing": "Tell us at least one ingredient you have.",
  "fridge.loading": "Looking through your recipes…",
  "fridge.submit": "Find recipes",
  "fridge.hint": "DeepSeek ranks saved recipes and shows what is missing.",
  "fridge.errorFallback": "The fridge search could not be completed.",
  "fridge.resultsEyebrow": "From your recipe box",
  "fridge.resultCount_one": "{count} recipe you can make",
  "fridge.resultCount_other": "{count} recipes you can make",
  "fridge.aiRanked": "AI-ranked match",
  "fridge.score": "{score}% match",
  "fridge.youHave": "You have",
  "fridge.youNeed": "You need",
  "fridge.openRecipe": "Open recipe",
  "fridge.emptyTitle": "No strong matches yet",
  "fridge.emptyBody":
    "Add another ingredient you have, or import a few more recipes to give the search more to work with.",

  // Modify with AI
  "modify.button": "Modify with AI",
  "modify.eyebrow": "AI kitchen assistant",
  "modify.title": "Modify “{title}”",
  "modify.close": "Close",
  "modify.requestLabel": "What should change?",
  "modify.requestPlaceholder":
    "Make this dairy-free, adapt it for an air fryer, substitute buttermilk…",
  "modify.exampleOne": "Make this dairy-free",
  "modify.exampleTwo": "Adapt it for an air fryer",
  "modify.exampleThree": "Use common pantry ingredients",
  "modify.exampleFour": "Make it spicier",
  "modify.hint":
    "DeepSeek returns a complete edited recipe. Nothing is saved until you review the changes and name the variant.",
  "modify.thinking": "Thinking…",
  "modify.ask": "Ask DeepSeek",
  "modify.slow": "Takes up to a minute.",
  "modify.errorDescribe": "Describe the change you want.",
  "modify.errorFallback": "DeepSeek could not modify this recipe.",
  "modify.errorLabel": "Give the variant a name.",
  "modify.errorSave": "The variant could not be saved.",
  "modify.changes": "Proposed changes",
  "modify.variantName": "Variant name",
  "modify.saving": "Saving…",
  "modify.saveVariant": "Save as Variant",
  "modify.editRequest": "Edit request",

  // Notes panel
  "notes.title": "My kitchen notes",
  "notes.ratingLabel": "Your rating",
  "notes.rate": "Rate {value} out of 5",
  "notes.label": "Your kitchen notes",
  "notes.placeholder": "What worked, what you changed, who liked it…",
  "notes.saving": "Saving…",
  "notes.saved": "Saved",
  "notes.save": "Save notes",
  "notes.tapStar": "Tap a star to rate.",
  "notes.error": "Your notes could not be saved.",

  // Delete dialog
  "delete.button": "Delete",
  "delete.eyebrow": "Delete recipe",
  "delete.title": "Remove “{title}”?",
  "delete.close": "Close",
  "delete.body":
    "This permanently removes the recipe, its ingredients, steps, tags, and any saved variants. This cannot be undone.",
  "delete.keep": "Keep recipe",
  "delete.deleting": "Deleting…",
  "delete.confirm": "Delete permanently",
  "delete.error": "Could not delete the recipe.",

  // Login
  "login.metaTitle": "Unlock",
  "login.eyebrow": "Private kitchen",
  "login.title": "Unlock Opskrifter",
  "login.intro": "Enter the shared password configured for this recipe vault.",
  "login.error": "That password did not match. Try again.",
  "login.password": "Password",
  "login.submit": "Unlock",
  "login.note":
    "The cookie is HTTP-only and expires after 30 days. Use a reverse proxy with HTTPS if this vault is reachable outside your home network.",

  // Errors / 404
  "error.eyebrow": "Something went wrong",
  "error.title": "The kitchen hit a snag.",
  "error.body":
    "The page couldn’t load. Try again — if it keeps happening, check the container logs.",
  "error.ref": "Ref: {digest}",
  "error.retry": "Try again",
  "notFound.eyebrow": "404 — Not found",
  "notFound.title": "This page slipped off the counter.",
  "notFound.body":
    "The link may be mistyped, or the recipe was removed. Everything you have saved is still in the library.",
  "notFound.back": "Back to the library",
} as const;

export type TranslationKey = keyof typeof en;
export type TranslationParams = Record<string, string | number>;

export type PluralKey =
  | "home.recipeCount"
  | "home.tagCount"
  | "home.resultCount"
  | "form.ingredientCount"
  | "form.stepCount"
  | "form.timerCount"
  | "cook.stepCount"
  | "fridge.resultCount";

const da: Record<TranslationKey, string> = {
  // App shell
  "app.name": "Opskrifter",
  "app.tagline": "Opskriftssamling",
  "app.description":
    "En selvhostet opskriftssamling: hent, fotografer eller skriv opskrifter ned og lav dem i ét roligt, ensartet layout.",
  "app.skipToContent": "Spring til indhold",
  "app.metaTitle": "Opskrifter — opskriftssamling",

  // Header / footer
  "nav.main": "Hovedmenu",
  "nav.home": "Opskrifter forside",
  "nav.library": "Opskrifter",
  "nav.import": "Importér",
  "nav.fridge": "Køleskab",
  "nav.newRecipe": "Ny opskrift",
  "nav.lock": "Lås samlingen",
  "footer.tagline": "— et roligt hjem til opskrifter, du faktisk laver.",
  "footer.selfHosted": "Selvhostet opskriftssamling",
  "footer.status": "Status",

  // Theme + language controls
  "theme.toggleToDark": "Skift til mørk tilstand",
  "theme.toggleToLight": "Skift til lys tilstand",
  "lang.label": "Sprog",
  "lang.switchTo": "Skift til dansk",
  "lang.switchToEnglish": "Skift til engelsk",

  // Home / library
  "home.metaTitle": "Opskrifter",
  "home.eyebrow": "Dit køkken, organiseret",
  "home.title": "Opskrifter, du vender tilbage til.",
  "home.intro":
    "Et roligt hjem til hver opskrift — hentet fra nettet, fotograferet fra en kogebog eller skrevet ned i hånden.",
  "home.searchLabel": "Søg i opskrifter, ingredienser eller tags",
  "home.searchPlaceholder": "Søg i opskrifter, ingredienser, tags…",
  "home.searchAction": "Søg",
  "home.importCta": "Importér en opskrift",
  "home.fridgeCta": "Lav mad fra køleskabet",
  "home.addManually": "Tilføj manuelt",
  "home.recipeCount_one": "{count} opskrift",
  "home.recipeCount_other": "{count} opskrifter",
  "home.tagCount_one": "{count} tag",
  "home.tagCount_other": "{count} tags",
  "home.oneLayout": "Ét layout til alle opskrifter",
  "home.filterByTag": "Filtrér efter tag",
  "home.allTags": "Alle",
  "home.moreTags": "Flere filtre",
  "home.resultsFor": "Resultater for “{query}”",
  "home.filteredRecipes": "Filtrerede opskrifter",
  "home.recipeBox": "Opskriftsamlingen",
  "home.resultCount_one": "{count} opskrift",
  "home.resultCount_other": "{count} opskrifter",
  "home.matchingFilters": "matcher dine filtre",
  "home.saved": "gemt",
  "home.clearFilters": "Ryd filtre",
  "home.emptyTitle": "Din opskriftsamling er tom",
  "home.noResultsTitle": "Ingen opskrifter fundet",
  "home.emptyBody":
    "Importér en opskrift fra et link, et foto eller en video — eller tilføj din første manuelt.",
  "home.noResultsBody":
    "Prøv en anden ingrediens, eller ryd filtrene. Søgningen kigger i titler, beskrivelser, ingredienser og tags.",
  "home.addRecipe": "Tilføj en opskrift",

  // Recipe card
  "card.rated": "Bedømt {rating} af 5",

  // Recipe detail
  "recipe.allRecipes": "Alle opskrifter",
  "recipe.prep": "Forberedelse {time}",
  "recipe.cook": "Tilberedning {time}",
  "recipe.total": "I alt {time}",
  "recipe.edit": "Redigér opskrift",
  "recipe.saved": "Gemt {date}",
  "recipe.addPhoto": "Tilføj foto",
  "recipe.changePhoto": "Skift foto",
  "recipe.removePhoto": "Fjern foto",
  "recipe.removePhotoConfirm": "Fjern dette foto fra opskriften?",
  "recipe.uploadingPhoto": "Gemmer foto…",
  "recipe.photoError": "Fotografiet kunne ikke gemmes. Prøv et andet billede.",
  "recipe.version": "Version",
  "recipe.original": "Original",
  "recipe.viewOriginal": "Se originalen",
  "recipe.nutrition": "Næringsindhold",
  "recipe.aiEstimated": "AI-estimeret",
  "recipe.manual": "Manuel",
  "recipe.perServing": "Per portion",
  "recipe.source": "Kilde",
  "recipe.watchVideo": "Se videoen",
  "recipe.notFound": "Opskrift ikke fundet",
  "recipe.editMeta": "Redigér {title}",
  "recipe.calories": "Kalorier",
  "recipe.protein": "Protein",
  "recipe.carbs": "Kulhydrater",
  "recipe.fat": "Fedt",

  // Recipe view / scale / steps
  "view.ingredients": "Ingredienser",
  "view.method": "Fremgangsmåde",
  "view.scale": "Skalér",
  "view.reset": "Nulstil",
  "view.scaleRecipe": "Skalér opskrift",
  "view.customScale": "Egen skalering",
  "view.customPlaceholder": "Egen",
  "view.apply": "Anvend",
  "view.scaleError": "Indtast en skalering mellem {min} og {max}.",
  "view.optional": "valgfri",
  "view.amountsEstimated":
    "ca. betyder, at kilden ikke angav mængden; den er estimeret af AI.",
  "view.methodHint":
    "Tryk på et tidspunkt for at starte en timer. Mængderne opdateres med skaleringen.",
  "view.cookMode": "Madlavningstilstand",
  "view.cook": "Madlav",
  "view.startTimerFor": "Start en timer for {time}",

  // Cook mode
  "cook.eyebrow": "Madlavningstilstand",
  "cook.exit": "Forlad madlavningstilstand",
  "cook.ingredients": "Ingredienser",
  "cook.method": "Fremgangsmåde",
  "cook.stepCount_one": "{count} trin",
  "cook.stepCount_other": "{count} trin",
  "cook.markStepDone": "Markér trin {step} som færdigt",
  "cook.markStepNotDone": "Markér trin {step} som ikke færdigt",
  "cook.timerHint":
    "Tryk på et fremhævet tidspunkt i et trin for at starte en timer.",
  "cook.timerDone": "Timer færdig",
  "cook.dismissTimer": "Afbryd alarm",
  "cook.timerStep": "Trin {step} · {label}",
  "cook.pauseTimer": "Pause timer",
  "cook.startTimer": "Start timer",
  "cook.resetTimer": "Nulstil timer",
  "cook.removeTimer": "Fjern timer",
  "cook.openCookMode": "Åbn madlavningstilstand",
  "wake.requesting": "Holder skærmen tændt…",
  "wake.active": "Skærmen forbliver tændt",
  "wake.released": "Skærmlås frigivet",
  "wake.denied": "Skærmlås blokeret",
  "wake.unsupported": "Skærmlås utilgængelig",

  // Recipe form
  "form.eyebrowEdit": "Redigér opskrift",
  "form.eyebrowImport": "Importforhåndsvisning",
  "form.eyebrowNew": "Ny opskrift",
  "form.titleEdit": "Finpuds detaljerne",
  "form.titleImport": "Tjek hvad vi fandt",
  "form.titleNew": "Skriv den ned",
  "form.introImport":
    "Ret det, der ser forkert ud, udfyld hullerne, og gem den i din samling. Ingredienserne er allerede normaliseret til danske køkkenenheder.",
  "form.introNew":
    "Alt her vises i det samme rene opskriftslayout. Mængderne forbliver strukturerede, så skalering og enhedsomregning virker automatisk.",
  "form.cancel": "Annullér",
  "form.saving": "Gemmer…",
  "form.saveImported": "Gem importeret opskrift",
  "form.save": "Gem opskrift",
  "form.errorTitle": "Ret de markerede felter, før du gemmer.",
  "form.errorSaveFallback": "Opskriften kunne ikke gemmes. Prøv igen.",
  "form.errorNoId":
    "Opskriften blev gemt, men serveren returnerede ikke et id.",
  "form.errorNetwork":
    "Kunne ikke få forbindelse til serveren. Tjek forbindelsen og prøv igen.",
  "form.issueTitle": "Giv opskriften en titel.",
  "form.issueIngredients": "Tilføj mindst én ingrediens med et navn.",
  "form.issueSteps": "Tilføj mindst ét trin.",
  "form.issueServings": "Antal portioner skal være større end nul.",
  "form.issueAmountRange":
    "Den maksimale mængde for “{item}” er lavere end minimum.",
  "form.issueHttp": "Links skal starte med http:// eller https://.",
  "form.issueUrl": "Links skal være gyldige http(s)-URL'er.",

  "form.basics": "Det grundlæggende",
  "form.titleLabel": "Titel",
  "form.titlePlaceholder": "f.eks. Cremet toscansk kylling",
  "form.descriptionLabel": "Kort beskrivelse",
  "form.descriptionPlaceholder": "Hvad gør netop denne værd at lave?",
  "form.cuisine": "Køkken",
  "form.cuisinePlaceholder": "Italiensk",
  "form.mealType": "Måltidstype",
  "form.mealTypePlaceholder": "Aftensmad",
  "form.difficulty": "Sværhedsgrad",
  "form.notSet": "Ikke angivet",
  "form.difficultyEasy": "Let",
  "form.difficultyMedium": "Mellem",
  "form.difficultyHard": "Svær",
  "form.servings": "Portioner",
  "form.servingLabel": "Enhed",
  "form.servingPlaceholder": "portioner",
  "form.prepMinutes": "Forberedelse (min)",
  "form.cookMinutes": "Tilberedning (min)",
  "form.totalHint":
    "Lad den samlede tid stå tom, så beregnes den ud fra forberedelse + tilberedning.",

  "form.ingredients": "Ingredienser",
  "form.ingredientsHint":
    "Mængder gemmes som tal, så ½×, 2× og metrisk omregning forbliver præcis.",
  "form.ingredientCount_one": "{count} ingrediens",
  "form.ingredientCount_other": "{count} ingredienser",
  "form.ingredientN": "Ingrediens {n}",
  "form.removeIngredient": "Fjern ingrediens {n}",
  "form.amount": "Mængde",
  "form.amountMax": "Op til",
  "form.unit": "Enhed",
  "form.ingredientItem": "Ingrediens",
  "form.itemPlaceholder": "kyllingelår",
  "form.prepNote": "Tilberedningsnote",
  "form.prepNotePlaceholder": "fint hakket",
  "form.group": "Gruppe",
  "form.groupPlaceholder": "Til saucen",
  "form.optionalIngredient": "Valgfri ingrediens",
  "form.addIngredient": "Tilføj ingrediens",

  "form.method": "Fremgangsmåde",
  "form.methodHint":
    "Skriv naturligt — timere som “simmer i 15 minutter” findes automatisk.",
  "form.stepCount_one": "{count} trin",
  "form.stepCount_other": "{count} trin",
  "form.removeStep": "Fjern trin {n}",
  "form.stepN": "Trin {n}",
  "form.stepPlaceholder":
    "Brun kyllingen, til den er gylden, cirka 6–7 minutter…",
  "form.stepGroupPlaceholder": "Valgfri gruppe (f.eks. Sauce)",
  "form.stepGroupLabel": "Trin {n} gruppe",
  "form.timerCount_one": "{count} time fundet: {duration}",
  "form.timerCount_other": "{count} timer fundet: {duration}",
  "form.addStep": "Tilføj trin",

  "form.tags": "Tags",
  "form.tagsHint":
    "Vælg op til fem tags fra den faste liste. De styrer filtrene i samlingen.",
  "form.tagsSelected": "{count} af {max} valgt",
  "form.tagNameLabel": "Tag-navn",
  "form.tagPlaceholder": "f.eks. Vegetarisk",
  "form.tagCategoryLabel": "Tag-kategori",
  "form.addTag": "Tilføj tag",
  "form.removeTag": "Fjern tag {name}",
  "form.tagCuisine": "Køkken",
  "form.tagMeal": "Måltid",
  "form.tagDiet": "Kost",
  "form.tagMethod": "Metode",
  "form.tagOther": "Rettype",

  "form.notes": "Køkkennoter",
  "form.notesHint": "Justeringer, erstatninger eller hvad du skal huske næste gang.",
  "form.notesPlaceholder": "Næste gang: lidt mere citron til sidst.",

  "form.sourceSection": "Kilde, bedømmelse og næring",
  "form.optional": "valgfrit",
  "form.sourceType": "Kildetype",
  "form.sourceName": "Kildenavn",
  "form.sourceNamePlaceholder": "f.eks. Smitten Kitchen",
  "form.sourceUrl": "Kilde-URL",
  "form.videoUrl": "Video-URL",
  "form.totalMinutes": "Samlet tid (min)",
  "form.rating": "Din bedømmelse",
  "form.notRated": "Ikke bedømt",
  "form.nutritionSource": "Næringskilde",
  "form.notSpecified": "Ikke angivet",
  "form.manual": "Manuelt",
  "form.aiEstimated": "AI-estimeret",
  "form.perServingOptional": "Per portion (valgfrit)",
  "form.perServingLabel": "{label} per portion",
  "form.privacyNote":
    "Gemte opskrifter findes kun i din samling — de bliver aldrig lagt på GitHub.",

  // Source type labels
  "source.url": "Webimport",
  "source.photo": "Fotoimport",
  "source.pdf": "PDF-import",
  "source.youtube": "YouTube",
  "source.ai_fork": "AI-variant",
  "source.manual": "Min opskrift",

  // Import workspace
  "import.metaTitle": "Importér opskrift",
  "import.metaDescription":
    "Importér en opskrift fra et link, en YouTube-video eller et foto af en kogebogsside.",
  "import.eyebrow": "Hent en ind",
  "import.title": "Importér en opskrift",
  "import.intro":
    "Indsæt et link, upload en YouTube-video eller en PDF, eller fotografer en side fra en kogebog. Vi trækker ingredienser og trin ud, omregner alt til danske køkkenenheder og viser en redigerbar forhåndsvisning, før noget gemmes.",
  "import.tablistLabel": "Importkilde",
  "import.tabUrl": "Opskriftlink",
  "import.tabUrlHint": "En madblog eller opskriftsside",
  "import.tabYoutube": "YouTube",
  "import.tabYoutubeHint": "Undertekster eller beskrivelse",
  "import.tabPhoto": "Foto / kogebog",
  "import.tabPhotoHint": "En side, et kort eller et skærmbillede",
  "import.tabPdf": "PDF-dokument",
  "import.tabPdfHint": "En kogebog eller opskrift som PDF",
  "import.photoLabel": "Kogebogsside, opskriftkort eller skærmbillede",
  "import.choosePhoto": "Vælg et foto",
  "import.photoFormats": "JPEG, PNG, WebP, GIF eller AVIF · op til 10 MB",
  "import.photoPreviewAlt": "Forhåndsvisning af valgt opskriftfoto",
  "import.pdfLabel": "Kogebog eller opskrift som PDF",
  "import.choosePdf": "Vælg en PDF",
  "import.pdfFormats": "PDF · op til 20 MB",
  "import.youtubeLinkLabel": "YouTube-videolink",
  "import.recipeLinkLabel": "Opskriftlink",
  "import.readingVideo": "Læser video…",
  "import.readingRecipe": "Læser opskrift…",
  "import.importVideo": "Importér video",
  "import.importRecipe": "Importér opskrift",
  "import.youtubeHint":
    "Vi prøver undertekster først og falder derefter tilbage til videobeskrivelsen. DeepSeek laver det om til strukturerede trin.",
  "import.urlHint":
    "Vi læser siden med Readability og lader DeepSeek strukturere opskriften.",
  "import.readingPhoto": "Læser foto…",
  "import.readingPdf": "Læser PDF…",
  "import.extract": "Udtræk opskrift",
  "import.photoHint": "Brug et lige, godt oplyst foto for det bedste resultat.",
  "import.pdfHint":
    "Tekst-PDF'er læses direkte; scannede sider bruger DeepSeek vision.",
  "import.loadingPhoto":
    "DeepSeek læser siden. Det kan tage op til et minut…",
  "import.loadingPdf":
    "Læser PDF'en og udtrækker opskriften. Det kan tage op til et minut…",
  "import.loadingYoutube":
    "Henter videoen og læser undertekster. Det kan tage op til et minut…",
  "import.loadingUrl":
    "Henter og strukturerer opskriften. Det kan tage op til et minut…",
  "import.errorMissingYoutube": "Indsæt først et YouTube-link.",
  "import.errorMissingUrl": "Indsæt først et opskriftlink.",
  "import.errorMissingPhoto": "Vælg først et foto af opskriften.",
  "import.errorPhotoSize":
    "Fotografiet er større end 10 MB. Prøv et mindre billede.",
  "import.errorMissingPdf": "Vælg først en PDF.",
  "import.errorPdfSize":
    "PDF-filen er større end 20 MB. Prøv et mindre dokument.",
  "import.errorFallback":
    "Opskriften kunne ikke importeres. Prøv igen.",
  "import.errorUnexpected": "Importeren returnerede et uventet svar.",
  "import.errorNetwork":
    "Kunne ikke få forbindelse til importeren. Tjek forbindelsen og prøv igen.",
  "import.readyEyebrow": "Import klar",
  "import.readyTitle": "Gennemse og gem",
  "import.readyBody":
    "Opskriften har allerede din sædvanlige form. Ret det, der ser forkert ud — den gemte opskrift bruger samme layout som resten af samlingen.",
  "import.importAnother": "Importér en mere",
  "import.sourcePrefix": "Kilde: {name}. ",
  "import.normalized":
    "Ingredienser og trin er normaliseret til danske køkkenenheder.",
  "import.featureEditableTitle": "Altid redigerbar",
  "import.featureEditableBody":
    "Intet gemmes, før du har gennemgået den udtrukne opskrift.",
  "import.featureImagesTitle": "Lokale billeder",
  "import.featureImagesBody":
    "Forsidebilleder arkiveres på din server, så links ikke kan ødelægge dem.",
  "import.featureLayoutTitle": "Ét layout",
  "import.featureLayoutBody":
    "Importerede opskrifter bruger præcis samme side som håndskrevne.",
  "import.methodReadabilityAi": "Readability + DeepSeek",
  "import.methodYoutubeCaptions": "YouTube-undertekster + DeepSeek",
  "import.methodYoutubeDescription": "YouTube-beskrivelse + DeepSeek",
  "import.methodPhotoOcr": "Foto-OCR + DeepSeek",
  "import.methodPdfText": "PDF-tekst + DeepSeek",
  "import.methodPdfOcr": "PDF-scanning OCR + DeepSeek",

  // Fridge
  "fridge.metaTitle": "Lav mad fra køleskabet",
  "fridge.metaDescription":
    "Beskriv, hvad du har, og find gemte opskrifter rangeret efter, hvad du allerede kan lave.",
  "fridge.eyebrow": "Smart køleskabssøgning",
  "fridge.title": "Lav mad af det, du allerede har.",
  "fridge.intro":
    "Fortæl os, hvad der er i køleskabet eller skabet. DeepSeek sammenligner med hver gemt opskrift, rangerer de bedste match og viser, hvad du stadig mangler.",
  "fridge.privacy": "Kun dine gemte opskrifter — der opfindes intet nyt.",
  "fridge.queryLabel": "Hvad har du?",
  "fridge.queryPlaceholder":
    "Jeg har kyllingelår, spinat og fløde — hvad kan jeg lave?",
  "fridge.exampleOne": "kyllingelår, spinat, fløde",
  "fridge.exampleTwo": "æg, kikærter, hakkede tomater",
  "fridge.exampleThree": "mel, smør, chokoladeknapper",
  "fridge.errorMissing": "Fortæl os mindst én ingrediens, du har.",
  "fridge.loading": "Leder gennem dine opskrifter…",
  "fridge.submit": "Find opskrifter",
  "fridge.hint": "DeepSeek rangerer gemte opskrifter og viser, hvad der mangler.",
  "fridge.errorFallback": "Køleskabssøgningen kunne ikke gennemføres.",
  "fridge.resultsEyebrow": "Fra din opskriftsamling",
  "fridge.resultCount_one": "{count} opskrift, du kan lave",
  "fridge.resultCount_other": "{count} opskrifter, du kan lave",
  "fridge.aiRanked": "AI-rangeret match",
  "fridge.score": "{score}% match",
  "fridge.youHave": "Du har",
  "fridge.youNeed": "Du mangler",
  "fridge.openRecipe": "Åbn opskrift",
  "fridge.emptyTitle": "Ingen stærke match endnu",
  "fridge.emptyBody":
    "Tilføj endnu en ingrediens, du har, eller importér flere opskrifter, så søgningen har mere at arbejde med.",

  // Modify with AI
  "modify.button": "Ændr med AI",
  "modify.eyebrow": "AI-køkkenassistent",
  "modify.title": "Ændr “{title}”",
  "modify.close": "Luk",
  "modify.requestLabel": "Hvad skal ændres?",
  "modify.requestPlaceholder":
    "Gør den mælkefri, tilpas den til airfryer, udskift kærnemælk…",
  "modify.exampleOne": "Gør den mælkefri",
  "modify.exampleTwo": "Tilpas den til airfryer",
  "modify.exampleThree": "Brug almindelige ingredienser fra skabet",
  "modify.exampleFour": "Gør den stærkere",
  "modify.hint":
    "DeepSeek returnerer en komplet redigeret opskrift. Intet gemmes, før du har gennemgået ændringerne og navngivet varianten.",
  "modify.thinking": "Tænker…",
  "modify.ask": "Spørg DeepSeek",
  "modify.slow": "Tager op til et minut.",
  "modify.errorDescribe": "Beskriv den ændring, du ønsker.",
  "modify.errorFallback": "DeepSeek kunne ikke ændre denne opskrift.",
  "modify.errorLabel": "Giv varianten et navn.",
  "modify.errorSave": "Varianten kunne ikke gemmes.",
  "modify.changes": "Foreslåede ændringer",
  "modify.variantName": "Variantnavn",
  "modify.saving": "Gemmer…",
  "modify.saveVariant": "Gem som variant",
  "modify.editRequest": "Redigér forespørgsel",

  // Notes panel
  "notes.title": "Mine køkkennoter",
  "notes.ratingLabel": "Din bedømmelse",
  "notes.rate": "Bedøm {value} af 5",
  "notes.label": "Dine køkkennoter",
  "notes.placeholder": "Hvad virkede, hvad ændrede du, hvem kunne lide det…",
  "notes.saving": "Gemmer…",
  "notes.saved": "Gemt",
  "notes.save": "Gem noter",
  "notes.tapStar": "Tryk på en stjerne for at bedømme.",
  "notes.error": "Dine noter kunne ikke gemmes.",

  // Delete dialog
  "delete.button": "Slet",
  "delete.eyebrow": "Slet opskrift",
  "delete.title": "Fjern “{title}”?",
  "delete.close": "Luk",
  "delete.body":
    "Dette fjerner permanent opskriften, dens ingredienser, trin, tags og eventuelle gemte varianter. Det kan ikke fortrydes.",
  "delete.keep": "Behold opskrift",
  "delete.deleting": "Sletter…",
  "delete.confirm": "Slet permanent",
  "delete.error": "Opskriften kunne ikke slettes.",

  // Login
  "login.metaTitle": "Lås op",
  "login.eyebrow": "Privat køkken",
  "login.title": "Lås Opskrifter op",
  "login.intro":
    "Indtast den fælles adgangskode, der er konfigureret til denne opskriftssamling.",
  "login.error": "Adgangskoden matchede ikke. Prøv igen.",
  "login.password": "Adgangskode",
  "login.submit": "Lås op",
  "login.note":
    "Cookien er HTTP-only og udløber efter 30 dage. Brug en reverse proxy med HTTPS, hvis samlingen kan nås uden for dit hjemmenetværk.",

  // Errors / 404
  "error.eyebrow": "Noget gik galt",
  "error.title": "Køkkenet stødte på et problem.",
  "error.body":
    "Siden kunne ikke indlæses. Prøv igen — hvis det fortsætter, så tjek containerens log.",
  "error.ref": "Ref: {digest}",
  "error.retry": "Prøv igen",
  "notFound.eyebrow": "404 — Ikke fundet",
  "notFound.title": "Denne side faldt af bordet.",
  "notFound.body":
    "Linket kan være skrevet forkert, eller opskriften er blevet fjernet. Alt, du har gemt, ligger stadig i samlingen.",
  "notFound.back": "Tilbage til opskrifterne",
};

export const dictionaries: Record<Locale, Record<TranslationKey, string>> = {
  en,
  da,
};

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = params[key];
    return value === undefined ? match : String(value);
  });
}

/** Translate a UI key for a locale, replacing `{name}` placeholders. */
export function t(
  locale: Locale,
  key: TranslationKey,
  params?: TranslationParams,
): string {
  const dictionary = dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
  return interpolate(dictionary[key] ?? en[key], params);
}

/** Translate a pluralised key, choosing `_one` or `_other`. */
export function tCount(
  locale: Locale,
  key: PluralKey,
  count: number,
  params?: TranslationParams,
): string {
  const suffix = count === 1 ? "_one" : "_other";
  return t(locale, `${key}${suffix}` as TranslationKey, {
    count,
    ...params,
  });
}

/** Intl locale used for dates. Quantity formatting stays Danish elsewhere. */
export function intlLocale(locale: Locale): "en-GB" | "da-DK" {
  return locale === "da" ? "da-DK" : "en-GB";
}
