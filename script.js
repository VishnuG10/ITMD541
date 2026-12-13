// Vishnu G Upadhya — Final (Capstone) Project

const demoOverrides = {
  // On sale: salePercent is applied to the REAL fetched price below, so the
  // sale price is always lower than the original, whatever the API returns.
  1: { onSale: true, salePercent: 20 },
  7: { onSale: true, salePercent: 25 },
  12: { onSale: true, salePercent: 15 },
  // Out of stock
  4: { inStock: false },
  14: { inStock: false },
  22: { inStock: false },
};

let products = [];           // the fetched + merged catalog lives here once loaded
let currentCategory = "all"; // updated by the category dropdown
let currentSort = "default"; // updated by the sort dropdown

/* =========================================================================
   THE CART
   ========================================================================= */
const cart = {
  // Each entry in this array will look like: { id, name, price, quantity }
  // Storing an ARRAY of small objects (not just a running total number) is
  // what lets us show a real itemized list in the cart panel, and lets each
  // item track its own quantity independently.
  items: [],

  addItem(product) {
    // Defensive checks (Lab 8, Part 4): never add a missing or out-of-stock product.
    if (!product || !product.inStock) {
      console.warn("addItem ignored: product missing or out of stock.", product);
      return;
    }

    const existing = this.items.find((i) => i.id === product.id);
    if (existing) {
      existing.quantity++; // already in the cart: bump its quantity
    } else {
      this.items.push({
        id: product.id,
        name: product.name,
        price: effectivePrice(product), // sale price if the item is on sale
        quantity: 1,
      });
    }
    this.render();
  },

 
  decreaseItem(id) {
    const item = this.items.find((i) => i.id === id);
    if (!item) {
      console.warn(`decreaseItem: no cart item with id ${id}.`);
      return;
    }

    item.quantity--;
    if (item.quantity <= 0) {
      // Never leave a zero (or negative) quantity row behind.
      this.items = this.items.filter((i) => i.id !== id);
    }
    this.render();
  },

 
  removeItem(id) {
    this.items = this.items.filter((i) => i.id !== id);
    this.render();
  },

  
  getTotal() {
    const sum = this.items.reduce((total, i) => total + i.price * i.quantity, 0);
    return Math.round(sum * 100) / 100; // round to cents (avoids 0.1 + 0.2 style drift)
  },

  
  getItemCount() {
    return this.items.reduce((count, i) => count + i.quantity, 0);
  },

  render() {
    renderCartSummary(this.items, this.getTotal(), this.getItemCount());
  },
};

/* ---- DOM references ----------------------------------------------------- */
const productGrid = document.querySelector("#product-grid");
const statusMessage = document.querySelector("#status-message");
const categoryFilter = document.querySelector("#category-filter");
const sortSelect = document.querySelector("#sort-select");
const cartItemsEl = document.querySelector("#cart-items");
const cartTotalEl = document.querySelector("#cart-total");
const cartCountEl = document.querySelector("#cart-count");
const checkoutForm = document.querySelector("#checkout-form");
const checkoutMessage = document.querySelector("#checkout-message");
const checkoutBtn = document.querySelector("#checkout-btn");
const checkoutHint = document.querySelector("#checkout-hint");

/* =========================================================================
   FETCHING REAL PRODUCT DATA
   ========================================================================= */
async function loadProducts() {
  console.count("loadProducts called"); 
  statusMessage.textContent = "Loading products…";
  productGrid.innerHTML = "";

  try {
    
    const response = await fetch("https://dummyjson.com/products");

   
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }


    const data = await response.json();
    const raw = data.products;
    products = raw.map((item) => {
      const overrides = demoOverrides[item.id] || {};
      const merged = {
        id: item.id,
        name: item.title,       // renaming API's "title" to our "name"
        price: item.price,
        category: item.category,
        inStock: true,           // sensible default...
        onSale: false,           // ...overridden below if this id has one
        ...overrides,
      };
      if (merged.onSale) {
        const percentOff = merged.salePercent || 20;
        merged.salePrice = Math.round(merged.price * (1 - percentOff / 100) * 100) / 100;
      }
      return merged;
    });

    populateCategoryFilter(products);
    statusMessage.textContent = "";
    renderProducts(getVisibleProducts());
  } catch (error) {

    console.error("loadProducts failed:", error);
    statusMessage.textContent =
      "Couldn't load products right now. Please check your connection and try again.";
  }
}


function populateCategoryFilter(list) {
  const categories = [...new Set(list.map((p) => p.category))];
  categories.forEach((cat) => {
    const option = document.createElement("option");
    option.value = cat;
    option.textContent = cat.charAt(0).toUpperCase() + cat.slice(1);
    categoryFilter.appendChild(option);
  });
}


function effectivePrice(product) {
  return product.onSale ? product.salePrice : product.price;
}


function getVisibleProducts() {
  let list = [...products];

  if (currentCategory !== "all") {
    list = list.filter((p) => p.category === currentCategory);
  }

  if (currentSort === "asc") {
    list = [...list].sort((a, b) => effectivePrice(a) - effectivePrice(b));
  } else if (currentSort === "desc") {
    list = [...list].sort((a, b) => effectivePrice(b) - effectivePrice(a));
  }

  return list;
}

/* =========================================================================
   RENDERING PRODUCTS
   ========================================================================= */
function renderProducts(list) {
  console.count("renderProducts called"); 
  productGrid.innerHTML = "";

  if (list.length === 0) {
    productGrid.innerHTML = "<p>No products match this filter.</p>";
    return;
  }

  list.forEach((product) => {
    const card = document.createElement("article");
    card.className = "product-card";

    // Both badges can show at once (an item can be on sale AND out of stock).
    let badgeHtml = "";
    if (product.onSale) {
      badgeHtml += `<span class="badge badge-sale">Sale</span>`;
    }
    if (!product.inStock) {
      badgeHtml += `<span class="badge badge-stock">Out of Stock</span>`;
    }
    if (badgeHtml) {
      badgeHtml = `<div class="badges">${badgeHtml}</div>`;
      card.classList.add("has-badge");
    }

    const priceHtml = product.onSale
      ? `<span class="price-original">$${product.price.toFixed(2)}</span>` +
        `<span class="price-sale">$${product.salePrice.toFixed(2)}</span>`
      : `<span class="price">$${product.price.toFixed(2)}</span>`;

   
    card.innerHTML = `
      ${badgeHtml}
      <h3 class="product-name">${escapeHtml(product.name)}</h3>
      <p class="product-category">${escapeHtml(product.category)}</p>
      <p class="product-price">${priceHtml}</p>
      <p class="product-stock ${product.inStock ? "in-stock" : "out-of-stock"}">
        ${product.inStock ? "In stock" : "Out of stock"}
      </p>
      <button class="add-to-cart-btn" data-id="${product.id}" ${product.inStock ? "" : "disabled"}>
        ${product.inStock ? "Add to Cart" : "Out of Stock"}
      </button>
    `;

    productGrid.appendChild(card);
  });
}


function renderCartSummary(items, total, count) {
  console.count("renderCartSummary called"); // graduate extension: this one SHOULD rise on cart changes
  cartItemsEl.innerHTML = "";

  if (items.length === 0) {
    cartItemsEl.innerHTML = `<li class="cart-empty">Your cart is empty.</li>`;
  } else {
    items.forEach((item) => {
      const li = document.createElement("li");
      li.className = "cart-item";
      li.innerHTML = `
        <span>${escapeHtml(item.name)} &times; ${item.quantity}</span>
        <span>$${(item.price * item.quantity).toFixed(2)}</span>
        <button class="qty-btn" data-action="decrease" data-id="${item.id}" aria-label="Decrease quantity">&minus;</button>
        <button class="qty-btn" data-action="remove" data-id="${item.id}" aria-label="Remove item">&times;</button>
      `;
      cartItemsEl.appendChild(li);
    });
  }

  cartTotalEl.textContent = total.toFixed(2);
  cartCountEl.textContent = count;

  // Block checkout while the cart is empty, and say why.
  const isEmpty = items.length === 0;
  checkoutBtn.disabled = isEmpty;
  checkoutHint.hidden = !isEmpty;

  // An old "order placed" or error message shouldn't linger once the cart changes.
  checkoutMessage.textContent = "";
  checkoutMessage.className = "checkout-message";
}


function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}


productGrid.addEventListener("click", (event) => {
  const button = event.target.closest(".add-to-cart-btn");
  if (!button) return; // the click was somewhere else on the card, ignore it

  const id = Number(button.dataset.id);
  const product = products.find((p) => p.id === id);
  if (!product) {
    console.warn(`Add to Cart clicked, but product ${id} was not found.`);
    return;
  }
  cart.addItem(product); 
});

cartItemsEl.addEventListener("click", (event) => {
  const button = event.target.closest(".qty-btn");
  if (!button) return;

  const id = Number(button.dataset.id);
  if (button.dataset.action === "decrease") {
    cart.decreaseItem(id); 
  } else if (button.dataset.action === "remove") {
    cart.removeItem(id);   
  }
});

categoryFilter.addEventListener("change", (event) => {
  currentCategory = event.target.value;
  renderProducts(getVisibleProducts());
});

sortSelect.addEventListener("change", (event) => {
  currentSort = event.target.value;
  renderProducts(getVisibleProducts());
});

document.querySelector("#cart-toggle").addEventListener("click", () => {
  document.querySelector("#cart-panel").scrollIntoView({ behavior: "smooth" });
});

/* =========================================================================
   Checkout form validation and confirmation
   ========================================================================= */
function showCheckoutMessage(text, type) {
  checkoutMessage.textContent = text;
  checkoutMessage.className = `checkout-message checkout-${type}`;
}

function clearFieldErrors() {
  checkoutForm
    .querySelectorAll("[aria-invalid]")
    .forEach((field) => field.removeAttribute("aria-invalid"));
}

// Typing in a flagged field clears its error styling.
checkoutForm.addEventListener("input", (event) => {
  event.target.removeAttribute("aria-invalid");
});

checkoutForm.addEventListener("submit", (event) => {
  // Always first: stop the browser's default "reload the page" behavior.
  event.preventDefault();
  clearFieldErrors();

  // Block checkout on an empty cart.
  if (cart.items.length === 0) {
    showCheckoutMessage("Your cart is empty — add something before checking out.", "error");
    return;
  }

  const fields = [...checkoutForm.querySelectorAll("input, textarea")];
  const invalid = fields.filter((f) => !f.checkValidity() || f.value.trim() === "");
  if (invalid.length > 0) {
    invalid.forEach((f) => f.setAttribute("aria-invalid", "true"));
    const labels = invalid.map(
      (f) => checkoutForm.querySelector(`label[for="${f.id}"]`).textContent
    );
    showCheckoutMessage(`Please fix: ${labels.join(", ")}.`, "error");
    invalid[0].focus();
    return;
  }

  // Order is good. Capture the summary BEFORE the cart is emptied.
  const itemCount = cart.getItemCount();
  const total = cart.getTotal();
  const customerName = checkoutForm.elements["name"].value.trim();

  cart.items = [];
  cart.render();
  checkoutForm.reset();

  showCheckoutMessage(
    `Thanks, ${customerName}! Your order of ${itemCount} item(s) totaling $${total.toFixed(2)} has been placed.`,
    "success"
  );
});

loadProducts();
cart.render(); // shows "Your cart is empty" immediately, before anything is added
