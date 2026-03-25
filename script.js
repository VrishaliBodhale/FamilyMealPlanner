const mealFieldIds = [
  "vivBreakfast",
  "vivBreakfastItem2",
  "vivTiffinMainCourse",
  "vivTiffinSalad",
  "vrishVivekMeal1Salad",
  "vrishVivekMeal1MainCourse",
  "vivaanSnacks",
  "vivVrishVivekDinnerSalad",
  "vivVrishVivekDinnerMainCourse",
];

const state = {
  selectedDate: "",
  suggestions: {},
  groceryItems: [],
  masterDishList: [],
};

const selectedDateInput = document.getElementById("selectedDate");
const dateMeta = document.getElementById("dateMeta");
const historyBanner = document.getElementById("historyBanner");
const statusMessage = document.getElementById("statusMessage");
const mealForm = document.getElementById("mealForm");
const deleteMealsButton = document.getElementById("deleteMealsButton");
const groceryForm = document.getElementById("groceryForm");
const grocerySearch = document.getElementById("grocerySearch");
const groceryList = document.getElementById("groceryList");
const dailyNote = document.getElementById("dailyNote");
const generalNote = document.getElementById("generalNote");
const saveNotesButton = document.getElementById("saveNotesButton");
const masterSearch = document.getElementById("masterSearch");
const masterDishList = document.getElementById("masterDishList");
const masterSummary = document.getElementById("masterSummary");

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.style.color = isError ? "#a33b2c" : "";
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }

  return data;
}

function getLocalToday() {
  const today = new Date();
  const offset = today.getTimezoneOffset() * 60 * 1000;
  return new Date(today.getTime() - offset).toISOString().split("T")[0];
}

function readMealForm() {
  return mealFieldIds.reduce((plan, id) => {
    plan[id] = document.getElementById(id).value.trim();
    return plan;
  }, {});
}

function fillMealForm(plan = {}) {
  for (const id of mealFieldIds) {
    document.getElementById(id).value = plan[id] || "";
  }
}

function populateSuggestions() {
  for (const id of mealFieldIds) {
    const datalist = document.getElementById(`suggestions-${id}`);
    const values = Array.isArray(state.suggestions[id]) ? state.suggestions[id] : [];
    datalist.replaceChildren();

    for (const value of values) {
      const option = document.createElement("option");
      option.value = value;
      datalist.appendChild(option);
    }
  }
}

function renderDateMeta(meta) {
  if (meta.isPast) {
    dateMeta.textContent = `Viewing history for ${meta.selectedDate}`;
    historyBanner.textContent =
      "Past date selected. You can review history here and still update or delete it if needed.";
    historyBanner.classList.add("past");
    return;
  }

  if (meta.isToday) {
    dateMeta.textContent = "Planning for today.";
    historyBanner.textContent = "Today selected. Add or adjust meals for the current day.";
  } else {
    dateMeta.textContent = `Planning ahead for ${meta.selectedDate}`;
    historyBanner.textContent = "Future date selected. Add meals now and refine them later.";
  }

  historyBanner.classList.remove("past");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderGroceryItems(items) {
  if (!items.length) {
    groceryList.innerHTML = '<div class="empty-state">No grocery items match the current filter.</div>';
    return;
  }

  groceryList.innerHTML = items
    .map(
      (item) => `
        <article class="grocery-row ${item.purchased ? "is-purchased" : ""}">
          <div>
            <div class="grocery-item-name">${escapeHtml(item.name)}</div>
            <div class="grocery-meta">${escapeHtml(item.category || "Uncategorized")}</div>
          </div>
          <div class="grocery-meta">${escapeHtml(item.quantity || "-")}</div>
          <div class="grocery-meta">${item.purchased ? "Purchased" : "Pending"}</div>
          <div class="row-actions">
            <button class="tiny-button" data-action="toggle-grocery" data-id="${item.id}">
              ${item.purchased ? "Mark Pending" : "Mark Purchased"}
            </button>
            <button class="tiny-button" data-action="edit-grocery" data-id="${item.id}">Edit</button>
            <button class="tiny-button" data-action="delete-grocery" data-id="${item.id}">Delete</button>
          </div>
        </article>
      `
    )
    .join("");
}

function renderMasterDishList(groups) {
  if (!groups.length) {
    masterSummary.innerHTML = "";
    masterDishList.innerHTML = '<div class="empty-state">No dishes match the current search.</div>';
    return;
  }

  const summary = new Map();
  for (const group of groups) {
    summary.set(group.category, (summary.get(group.category) || 0) + group.dishes.length);
  }

  masterSummary.innerHTML = Array.from(summary.entries())
    .map(([category, count]) => `<div class="summary-pill">${escapeHtml(category)}: ${count}</div>`)
    .join("");

  masterDishList.innerHTML = groups
    .map(
      (group) => `
        <section class="master-group">
          <h3>${escapeHtml(group.category)}${group.subcategory ? `, ${escapeHtml(group.subcategory)}` : ""}</h3>
          <div class="dish-tags">
            ${group.dishes.map((dish) => `<span class="dish-tag">${escapeHtml(dish)}</span>`).join("")}
          </div>
        </section>
      `
    )
    .join("");
}

async function loadBootstrap(date = getLocalToday()) {
  try {
    const data = await fetchJson(`/api/bootstrap?date=${date}`);

    state.selectedDate = data.selectedDate;
    state.suggestions = data.suggestions;
    state.groceryItems = data.groceryItems;
    state.masterDishList = data.masterDishList;

    selectedDateInput.value = data.selectedDate;
    fillMealForm(data.meals);
    populateSuggestions();
    renderDateMeta(data.dateMeta);
    renderGroceryItems(data.groceryItems);
    dailyNote.value = data.notes.daily || "";
    generalNote.value = data.notes.general || "";
    renderMasterDishList(data.masterDishList);
    setStatus(`Loaded planner data for ${data.selectedDate}.`);
  } catch (error) {
    setStatus(error.message, true);
  }
}

async function refreshMealsForDate(date) {
  try {
    const data = await fetchJson(`/api/meals/${date}`);
    state.selectedDate = date;
    fillMealForm(data.meals);
    renderDateMeta(data.dateMeta);

    const notes = await fetchJson(`/api/notes?date=${date}`);
    dailyNote.value = notes.daily || "";
    generalNote.value = notes.general || "";

    setStatus(`Loaded meals and notes for ${date}.`);
  } catch (error) {
    setStatus(error.message, true);
  }
}

async function saveMeals(event) {
  event.preventDefault();

  try {
    const data = await fetchJson(`/api/meals/${state.selectedDate}`, {
      method: "PUT",
      body: JSON.stringify(readMealForm()),
    });

    state.suggestions = data.suggestions;
    state.masterDishList = data.masterDishList;
    populateSuggestions();
    renderMasterDishList(data.masterDishList);
    renderDateMeta(data.dateMeta);
    setStatus(data.message);
  } catch (error) {
    setStatus(error.message, true);
  }
}

async function deleteMeals() {
  try {
    const data = await fetchJson(`/api/meals/${state.selectedDate}`, {
      method: "DELETE",
    });

    state.suggestions = data.suggestions;
    state.masterDishList = data.masterDishList;
    fillMealForm(data.meals);
    populateSuggestions();
    renderMasterDishList(data.masterDishList);
    renderDateMeta(data.dateMeta);
    setStatus(data.message);
  } catch (error) {
    setStatus(error.message, true);
  }
}

async function reloadGroceryItems() {
  try {
    const query = grocerySearch.value.trim();
    const data = await fetchJson(`/api/grocery${query ? `?search=${encodeURIComponent(query)}` : ""}`);
    state.groceryItems = data.items;
    renderGroceryItems(data.items);
  } catch (error) {
    setStatus(error.message, true);
  }
}

async function addGroceryItem(event) {
  event.preventDefault();

  try {
    await fetchJson("/api/grocery", {
      method: "POST",
      body: JSON.stringify({
        name: document.getElementById("groceryName").value.trim(),
        quantity: document.getElementById("groceryQuantity").value.trim(),
        category: document.getElementById("groceryCategory").value.trim(),
        purchased: document.getElementById("groceryPurchased").checked,
      }),
    });

    groceryForm.reset();
    await reloadGroceryItems();
    setStatus("Grocery item added.");
  } catch (error) {
    setStatus(error.message, true);
  }
}

async function handleGroceryListClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) {
    return;
  }

  const id = button.dataset.id;
  const action = button.dataset.action;
  const item = state.groceryItems.find((entry) => entry.id === id);

  if (!item) {
    setStatus("That grocery item is no longer available.", true);
    return;
  }

  try {
    if (action === "toggle-grocery") {
      await fetchJson(`/api/grocery/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ purchased: !item.purchased }),
      });
      await reloadGroceryItems();
      setStatus("Grocery item updated.");
      return;
    }

    if (action === "delete-grocery") {
      await fetchJson(`/api/grocery/${id}`, { method: "DELETE" });
      await reloadGroceryItems();
      setStatus("Grocery item deleted.");
      return;
    }

    if (action === "edit-grocery") {
      const name = prompt("Item name", item.name);
      if (name === null) {
        return;
      }

      const quantity = prompt("Quantity", item.quantity || "");
      if (quantity === null) {
        return;
      }

      const category = prompt("Category", item.category || "");
      if (category === null) {
        return;
      }

      await fetchJson(`/api/grocery/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ name, quantity, category }),
      });

      await reloadGroceryItems();
      setStatus("Grocery item edited.");
    }
  } catch (error) {
    setStatus(error.message, true);
  }
}

async function saveNotes() {
  try {
    await fetchJson("/api/notes", {
      method: "PUT",
      body: JSON.stringify({
        date: state.selectedDate,
        daily: dailyNote.value,
        general: generalNote.value,
      }),
    });
    setStatus(`Notes saved for ${state.selectedDate}.`);
  } catch (error) {
    setStatus(error.message, true);
  }
}

async function reloadMasterDishList() {
  try {
    const query = masterSearch.value.trim();
    const data = await fetchJson(`/api/master-dishes${query ? `?search=${encodeURIComponent(query)}` : ""}`);
    state.masterDishList = data.groups;
    renderMasterDishList(data.groups);
  } catch (error) {
    setStatus(error.message, true);
  }
}

function activateTab(tabName) {
  for (const tabButton of document.querySelectorAll(".tab-button")) {
    tabButton.classList.toggle("active", tabButton.dataset.tab === tabName);
  }

  for (const panel of document.querySelectorAll(".tab-panel")) {
    panel.classList.toggle("active", panel.dataset.panel === tabName);
  }
}

for (const tabButton of document.querySelectorAll(".tab-button")) {
  tabButton.addEventListener("click", () => activateTab(tabButton.dataset.tab));
}

selectedDateInput.addEventListener("change", async () => {
  state.selectedDate = selectedDateInput.value;
  await refreshMealsForDate(state.selectedDate);
});

mealForm.addEventListener("submit", saveMeals);
deleteMealsButton.addEventListener("click", deleteMeals);
groceryForm.addEventListener("submit", addGroceryItem);
groceryList.addEventListener("click", handleGroceryListClick);
grocerySearch.addEventListener("input", reloadGroceryItems);
saveNotesButton.addEventListener("click", saveNotes);
masterSearch.addEventListener("input", reloadMasterDishList);

loadBootstrap();
