const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const port = process.env.PORT || 3000;
const host = process.env.HOST || "127.0.0.1";
const dataFile = path.join(__dirname, "data", "store.json");

const mealFields = [
  {
    key: "vivBreakfast",
    category: "Vivaan Breakfast",
    subcategory: "Item 1",
  },
  {
    key: "vivBreakfastItem2",
    category: "Vivaan Breakfast",
    subcategory: "Item 2",
  },
  {
    key: "vivTiffinMainCourse",
    category: "Vivaan Tiffin",
    subcategory: "Main Course",
  },
  {
    key: "vivTiffinSalad",
    category: "Vivaan Tiffin",
    subcategory: "Salad",
  },
  {
    key: "vrishVivekMeal1Salad",
    category: "VrishVivek Meal 1",
    subcategory: "Salad",
  },
  {
    key: "vrishVivekMeal1MainCourse",
    category: "VrishVivek Meal 1",
    subcategory: "Main Course",
  },
  {
    key: "vivaanSnacks",
    category: "Vivaan Snacks",
    subcategory: "",
  },
  {
    key: "vivVrishVivekDinnerSalad",
    category: "VivVrishVivek Dinner",
    subcategory: "Salad",
  },
  {
    key: "vivVrishVivekDinnerMainCourse",
    category: "VivVrishVivek Dinner",
    subcategory: "Main Course",
  },
];

app.use(express.json());
app.use(express.static(__dirname));

function ensureDataFile() {
  const directory = path.dirname(dataFile);
  if (!fs.existsSync(directory)) {
    fs.mkdirSync(directory, { recursive: true });
  }

  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify(seedData(), null, 2));
  }
}

function seedData() {
  return {
    mealsByDate: {
      "2026-03-24": {
        vivBreakfast: "Besan chilla",
        vivBreakfastItem2: "Banana slices",
        vivTiffinMainCourse: "Paneer roll",
        vivTiffinSalad: "Cucumber sticks",
        vrishVivekMeal1Salad: "Sprout salad",
        vrishVivekMeal1MainCourse: "Lemon rice",
        vivaanSnacks: "Roasted makhana",
        vivVrishVivekDinnerSalad: "Carrot salad",
        vivVrishVivekDinnerMainCourse: "Dal khichdi"
      },
      "2026-03-25": {
        vivBreakfast: "Idli",
        vivBreakfastItem2: "Coconut chutney",
        vivTiffinMainCourse: "Veg pulao",
        vivTiffinSalad: "Apple slices",
        vrishVivekMeal1Salad: "Greek salad",
        vrishVivekMeal1MainCourse: "Rajma chawal",
        vivaanSnacks: "Fruit yogurt",
        vivVrishVivekDinnerSalad: "Corn salad",
        vivVrishVivekDinnerMainCourse: "Chapati and bhindi"
      },
      "2026-03-26": {
        vivBreakfast: "Oats porridge",
        vivBreakfastItem2: "Berries",
        vivTiffinMainCourse: "Paratha wraps",
        vivTiffinSalad: "Tomato salad",
        vrishVivekMeal1Salad: "Caesar salad",
        vrishVivekMeal1MainCourse: "Jeera rice with dal",
        vivaanSnacks: "Cheese toast",
        vivVrishVivekDinnerSalad: "Beetroot salad",
        vivVrishVivekDinnerMainCourse: "Pasta primavera"
      }
    },
    groceryItems: [
      {
        id: "g1",
        name: "Spinach",
        quantity: "2 bunches",
        category: "Produce",
        purchased: false
      },
      {
        id: "g2",
        name: "Greek yogurt",
        quantity: "1 tub",
        category: "Dairy",
        purchased: true
      }
    ],
    notes: {
      general: "Use seasonal vegetables first and keep Friday dinner light.",
      daily: {
        "2026-03-25": "Prep salad ingredients the night before."
      }
    }
  };
}

function readStore() {
  ensureDataFile();
  return JSON.parse(fs.readFileSync(dataFile, "utf8"));
}

function writeStore(store) {
  fs.writeFileSync(dataFile, JSON.stringify(store, null, 2));
}

function getEmptyMealPlan() {
  return mealFields.reduce((plan, field) => {
    plan[field.key] = "";
    return plan;
  }, {});
}

function normalizeMealPlan(input = {}) {
  const plan = getEmptyMealPlan();

  for (const field of mealFields) {
    const value = typeof input[field.key] === "string" ? input[field.key].trim() : "";
    plan[field.key] = value;
  }

  return plan;
}

function isoDate(dateString) {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateString);
}

function buildMasterDishList(store, searchTerm = "") {
  const grouped = {};
  const loweredSearch = searchTerm.trim().toLowerCase();

  for (const field of mealFields) {
    const bucketKey = `${field.category}:::${field.subcategory}`;
    grouped[bucketKey] = {
      category: field.category,
      subcategory: field.subcategory,
      dishes: new Set(),
    };
  }

  for (const plan of Object.values(store.mealsByDate || {})) {
    for (const field of mealFields) {
      const value = plan[field.key];
      if (!value) {
        continue;
      }

      if (loweredSearch && !value.toLowerCase().includes(loweredSearch)) {
        continue;
      }

      const bucketKey = `${field.category}:::${field.subcategory}`;
      grouped[bucketKey].dishes.add(value);
    }
  }

  return Object.values(grouped)
    .map((entry) => ({
      category: entry.category,
      subcategory: entry.subcategory,
      dishes: Array.from(entry.dishes).sort((a, b) => a.localeCompare(b)),
    }))
    .filter((entry) => entry.dishes.length > 0);
}

function buildSuggestions(store) {
  const suggestions = {};

  for (const field of mealFields) {
    suggestions[field.key] = [];
  }

  for (const plan of Object.values(store.mealsByDate || {})) {
    for (const field of mealFields) {
      const value = plan[field.key];
      if (!value || suggestions[field.key].includes(value)) {
        continue;
      }

      suggestions[field.key].push(value);
    }
  }

  for (const key of Object.keys(suggestions)) {
    suggestions[key].sort((a, b) => a.localeCompare(b));
  }

  return suggestions;
}

function getDateMeta(dateString) {
  const today = new Date();
  const localOffset = today.getTimezoneOffset() * 60 * 1000;
  const todayIso = new Date(today.getTime() - localOffset).toISOString().split("T")[0];
  return {
    selectedDate: dateString,
    today: todayIso,
    isPast: dateString < todayIso,
    isToday: dateString === todayIso,
    isFuture: dateString > todayIso,
  };
}

function nextId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

app.get("/api/bootstrap", (req, res) => {
  const store = readStore();
  const requestedDate = typeof req.query.date === "string" && isoDate(req.query.date)
    ? req.query.date
    : getDateMeta("2099-01-01").today;
  const plan = store.mealsByDate[requestedDate] || getEmptyMealPlan();

  res.json({
    mealFields,
    selectedDate: requestedDate,
    meals: plan,
    dateMeta: getDateMeta(requestedDate),
    suggestions: buildSuggestions(store),
    groceryItems: store.groceryItems || [],
    notes: {
      general: store.notes?.general || "",
      daily: store.notes?.daily?.[requestedDate] || "",
    },
    masterDishList: buildMasterDishList(store),
  });
});

app.get("/api/meals/:date", (req, res) => {
  const { date } = req.params;
  if (!isoDate(date)) {
    res.status(400).json({ error: "Invalid date format." });
    return;
  }

  const store = readStore();
  res.json({
    meals: store.mealsByDate[date] || getEmptyMealPlan(),
    dateMeta: getDateMeta(date),
  });
});

app.put("/api/meals/:date", (req, res) => {
  const { date } = req.params;
  if (!isoDate(date)) {
    res.status(400).json({ error: "Invalid date format." });
    return;
  }

  const store = readStore();
  store.mealsByDate[date] = normalizeMealPlan(req.body);
  writeStore(store);

  res.json({
    message: `Meals saved for ${date}.`,
    meals: store.mealsByDate[date],
    suggestions: buildSuggestions(store),
    masterDishList: buildMasterDishList(store),
    dateMeta: getDateMeta(date),
  });
});

app.delete("/api/meals/:date", (req, res) => {
  const { date } = req.params;
  if (!isoDate(date)) {
    res.status(400).json({ error: "Invalid date format." });
    return;
  }

  const store = readStore();
  delete store.mealsByDate[date];
  writeStore(store);

  res.json({
    message: `Meals deleted for ${date}.`,
    meals: getEmptyMealPlan(),
    suggestions: buildSuggestions(store),
    masterDishList: buildMasterDishList(store),
    dateMeta: getDateMeta(date),
  });
});

app.get("/api/grocery", (req, res) => {
  const store = readStore();
  const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";
  const items = (store.groceryItems || []).filter((item) => {
    if (!search) {
      return true;
    }

    return [item.name, item.quantity, item.category].some((value) =>
      String(value || "").toLowerCase().includes(search)
    );
  });

  res.json({ items });
});

app.post("/api/grocery", (req, res) => {
  const store = readStore();
  const item = {
    id: nextId("grocery"),
    name: String(req.body.name || "").trim(),
    quantity: String(req.body.quantity || "").trim(),
    category: String(req.body.category || "").trim(),
    purchased: Boolean(req.body.purchased),
  };

  if (!item.name) {
    res.status(400).json({ error: "Grocery item name is required." });
    return;
  }

  store.groceryItems = [item, ...(store.groceryItems || [])];
  writeStore(store);
  res.status(201).json({ item });
});

app.patch("/api/grocery/:id", (req, res) => {
  const store = readStore();
  const item = (store.groceryItems || []).find((entry) => entry.id === req.params.id);

  if (!item) {
    res.status(404).json({ error: "Grocery item not found." });
    return;
  }

  for (const key of ["name", "quantity", "category"]) {
    if (key in req.body) {
      item[key] = String(req.body[key] || "").trim();
    }
  }

  if ("purchased" in req.body) {
    item.purchased = Boolean(req.body.purchased);
  }

  writeStore(store);
  res.json({ item });
});

app.delete("/api/grocery/:id", (req, res) => {
  const store = readStore();
  const nextItems = (store.groceryItems || []).filter((entry) => entry.id !== req.params.id);

  if (nextItems.length === (store.groceryItems || []).length) {
    res.status(404).json({ error: "Grocery item not found." });
    return;
  }

  store.groceryItems = nextItems;
  writeStore(store);
  res.json({ message: "Grocery item removed." });
});

app.get("/api/notes", (req, res) => {
  const store = readStore();
  const date = typeof req.query.date === "string" && isoDate(req.query.date) ? req.query.date : "";

  res.json({
    general: store.notes?.general || "",
    daily: date ? store.notes?.daily?.[date] || "" : "",
  });
});

app.put("/api/notes", (req, res) => {
  const store = readStore();
  const date = typeof req.body.date === "string" ? req.body.date : "";

  if (!store.notes) {
    store.notes = { general: "", daily: {} };
  }

  if ("general" in req.body) {
    store.notes.general = String(req.body.general || "").trim();
  }

  if (date && !isoDate(date)) {
    res.status(400).json({ error: "Invalid date format." });
    return;
  }

  if (date && "daily" in req.body) {
    const value = String(req.body.daily || "").trim();
    if (value) {
      store.notes.daily[date] = value;
    } else {
      delete store.notes.daily[date];
    }
  }

  writeStore(store);
  res.json({
    general: store.notes.general,
    daily: date ? store.notes.daily[date] || "" : "",
  });
});

app.get("/api/master-dishes", (req, res) => {
  const store = readStore();
  const search = typeof req.query.search === "string" ? req.query.search : "";
  res.json({ groups: buildMasterDishList(store, search) });
});

ensureDataFile();

app.listen(port, host, () => {
  console.log(`Meal Planner running at http://${host}:${port}`);
});
