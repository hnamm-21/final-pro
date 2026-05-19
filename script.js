/* ============================================================
   script.js — ShopHub Product Catalog
   University Project | DummyJSON API
   ============================================================ */

/* ---- 1. API Base URL ------------------------------------ */
const API_BASE = 'https://dummyjson.com/products';

/* ---- 2. Global State ------------------------------------ */
let allProducts   = [];   // holds the full product list currently shown
let cartCount     = 0;    // simple cart counter (no persistence needed)
let currentSkip   = 0;   // pagination: how many products we have loaded
let productCategories = []; // categories loaded from API for filters and forms
let activeModalProduct = null; // currently loaded product in modal context
const LOAD_LIMIT  = 30;  // how many products to load per request

/* ---- 3. DOM References ---------------------------------- */
const productsGrid    = document.getElementById('productsGrid');
const loadingSpinner  = document.getElementById('loadingSpinner');
const errorMessage    = document.getElementById('errorMessage');
const searchInput     = document.getElementById('searchInput');
const searchClear     = document.getElementById('searchClear');
const categoryFilter  = document.getElementById('categoryFilter');
const sortSelect      = document.getElementById('sortSelect');
const resultsInfo     = document.getElementById('resultsInfo');
const loadMoreWrapper = document.getElementById('loadMoreWrapper');
const loadMoreBtn     = document.getElementById('loadMoreBtn');
const modalOverlay    = document.getElementById('modalOverlay');
const modalClose      = document.getElementById('modalClose');
const modalContent    = document.getElementById('modalContent');
const cartBadge       = document.getElementById('cartBadge');
const addProductBtn   = document.getElementById('openAddProductBtn');
const hamburger       = document.getElementById('hamburger');
const navLinks        = document.getElementById('navLinks');
const navbar          = document.getElementById('navbar');

/* ============================================================
   4. INITIALISATION — runs when the page loads
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  loadAllProducts();         // fetch products from API
  loadCategories();          // populate category dropdowns
  setupEventListeners();     // attach all UI listeners
});

/* ============================================================
   5. FETCH: Load all (or more) products
   ============================================================ */
async function loadAllProducts(reset = true) {

  // If resetting (fresh load / new search), clear existing state
  if (reset) {
    currentSkip = 0;
    allProducts = [];
    productsGrid.innerHTML = '';
  }

  showLoading(true);
  hideError();

  try {
    // Fetch products with limit and skip for pagination
    const url = `${API_BASE}?limit=${LOAD_LIMIT}&skip=${currentSkip}`;
    const res  = await fetch(url);

    // Check for HTTP errors
    if (!res.ok) throw new Error(`HTTP error: ${res.status}`);

    const data = await res.json();

    // Append new products to global array
    allProducts = allProducts.concat(data.products);
    currentSkip += data.products.length;

    // Render the newly loaded products
    renderProducts(data.products);

    // Update result count text
    updateResultsInfo(allProducts.length, data.total);

    // Show or hide the "Load More" button based on whether more items exist
    if (currentSkip < data.total) {
      loadMoreWrapper.style.display = 'block';
    } else {
      loadMoreWrapper.style.display = 'none';
    }

  } catch (err) {
    console.error('Failed to load products:', err);
    showError();
  } finally {
    showLoading(false);
  }
}

/* ============================================================
   6. FETCH: Search products by query
   ============================================================ */
async function searchProducts(query) {
  // Clear previous results and state
  productsGrid.innerHTML = '';
  allProducts = [];
  loadMoreWrapper.style.display = 'none';

  showLoading(true);
  hideError();

  try {
    const url = `${API_BASE}/search?q=${encodeURIComponent(query)}`;
    const res  = await fetch(url);

    if (!res.ok) throw new Error(`HTTP error: ${res.status}`);

    const data = await res.json();
    allProducts = data.products;

    renderProducts(data.products);
    updateResultsInfo(data.products.length, data.total, query);

  } catch (err) {
    console.error('Search failed:', err);
    showError();
  } finally {
    showLoading(false);
  }
}

/* ============================================================
   7. FETCH: Load single product details (for modal)
   ============================================================ */
async function loadProductDetails(productId) {

  // Show loading state inside modal
  modalContent.innerHTML = `
    <div class="loading-spinner" style="padding:60px 0;">
      <div class="spinner"></div>
      <p>Loading product...</p>
    </div>`;

  openModal();

  try {
    const res  = await fetch(`${API_BASE}/${productId}`);
    if (!res.ok) throw new Error(`HTTP error: ${res.status}`);

    const product = await res.json();
    activeModalProduct = product;
    renderModalContent(product);

  } catch (err) {
    console.error('Failed to load product details:', err);
    modalContent.innerHTML = `
      <div class="error-message" style="display:block;">
        <span class="error-icon">⚠</span>
        <p>Could not load product details. Please try again.</p>
      </div>`;
  }
}

/* ============================================================
   8. FETCH: Load categories for filter dropdown
   ============================================================ */
async function loadCategories() {
  try {
    const res  = await fetch(`${API_BASE}/category-list`);
    if (!res.ok) return;

    productCategories = await res.json();

    // Populate the category dropdown filter
    productCategories.forEach(cat => {
      const option = document.createElement('option');
      option.value = cat;
      option.textContent = formatCategoryName(cat);
      categoryFilter.appendChild(option);
    });

    // Populate footer category list (show first 6)
    const footerList = document.getElementById('footerCategories');
    footerList.innerHTML = '';
    productCategories.slice(0, 6).forEach(cat => {
      footerList.innerHTML += `<li><a href="#">${formatCategoryName(cat)}</a></li>`;
    });

  } catch (err) {
    console.warn('Could not load categories:', err);
  }
}

/* ============================================================   9. CRUD: Add, update, delete products
   ============================================================ */
async function createProduct(payload) {
  showLoading(true);
  hideError();

  try {
    const res = await fetch(`${API_BASE}/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error(`HTTP error: ${res.status}`);

    const product = await res.json();
    allProducts.unshift(product);
    renderProducts(allProducts);
    updateResultsInfo(allProducts.length, allProducts.length);
    showToast(`Product "${product.title}" added successfully.`);
    closeModal();
  } catch (err) {
    console.error('Failed to create product:', err);
    showToast('Unable to add product. Please try again.');
  } finally {
    showLoading(false);
  }
}

async function updateProduct(productId, payload) {
  showLoading(true);
  hideError();

  try {
    const res = await fetch(`${API_BASE}/${productId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error(`HTTP error: ${res.status}`);

    const updatedProduct = await res.json();
    const index = allProducts.findIndex(p => p.id === updatedProduct.id);
    if (index !== -1) {
      allProducts[index] = updatedProduct;
    } else {
      allProducts.unshift(updatedProduct);
    }

    renderProducts(allProducts);
    updateResultsInfo(allProducts.length, allProducts.length);
    showToast(`Product "${updatedProduct.title}" updated successfully.`);
    closeModal();
  } catch (err) {
    console.error('Failed to update product:', err);
    showToast('Unable to update product. Please try again.');
  } finally {
    showLoading(false);
  }
}

async function deleteProduct(productId) {
  const confirmed = confirm('Are you sure you want to delete this product?');
  if (!confirmed) return;

  showLoading(true);
  hideError();

  try {
    const res = await fetch(`${API_BASE}/${productId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(`HTTP error: ${res.status}`);

    allProducts = allProducts.filter(p => p.id !== productId);
    renderProducts(allProducts);
    updateResultsInfo(allProducts.length, allProducts.length);
    showToast('Product deleted successfully.');
    closeModal();
  } catch (err) {
    console.error('Failed to delete product:', err);
    showToast('Unable to delete product. Please try again.');
  } finally {
    showLoading(false);
  }
}

function openProductForm(product = null) {
  activeModalProduct = product;
  openModal();
  renderProductForm(product);
}

async function openProductFormById(productId) {
  showLoading(true);
  try {
    const res = await fetch(`${API_BASE}/${productId}`);
    if (!res.ok) throw new Error(`HTTP error: ${res.status}`);
    const product = await res.json();
    activeModalProduct = product;
    openModal();
    renderProductForm(product);
  } catch (err) {
    console.error('Failed to load product for editing:', err);
    showToast('Could not load product details for edit.');
  } finally {
    showLoading(false);
  }
}

function renderProductForm(product = null) {
  const titleValue       = product?.title || '';
  const descriptionValue = product?.description || '';
  const priceValue       = product?.price || '';
  const discountValue    = product?.discountPercentage || '';
  const stockValue       = product?.stock || '';
  const brandValue       = product?.brand || '';
  const categoryValue    = product?.category || '';
  const thumbnailValue   = product?.thumbnail || '';
  const imagesValue      = product?.images ? product.images.join(', ') : thumbnailValue;

  const categoryOptions = productCategories
    .map(cat => `<option value="${cat}" ${cat === categoryValue ? 'selected' : ''}>${formatCategoryName(cat)}</option>`)
    .join('');

  modalContent.innerHTML = `
    <div class="modal-form-header">
      <h2>${product ? 'Edit Product' : 'Add New Product'}</h2>
      <p class="form-note">Use this form to create or update items in the product catalog.</p>
    </div>
    <form id="productForm" class="product-form">
      <div class="form-row">
        <label>Product Title
          <input type="text" name="title" value="${escapeHtml(titleValue)}" required />
        </label>
        <label>Brand
          <input type="text" name="brand" value="${escapeHtml(brandValue)}" />
        </label>
      </div>

      <div class="form-row">
        <label>Category
          <select name="category" required>
            <option value="" ${!categoryValue ? 'selected' : ''}>Select a category</option>
            ${categoryOptions}
          </select>
        </label>
        <label>Price ($)
          <input type="number" name="price" value="${priceValue}" min="0" step="0.01" required />
        </label>
      </div>

      <div class="form-row">
        <label>Discount %
          <input type="number" name="discountPercentage" value="${discountValue}" min="0" max="99" step="0.1" />
        </label>
        <label>Stock Quantity
          <input type="number" name="stock" value="${stockValue}" min="0" step="1" required />
        </label>
      </div>

      <label>Description
        <textarea name="description" rows="4" required>${escapeHtml(descriptionValue)}</textarea>
      </label>

      <label>Thumbnail Image URL
        <input type="url" name="thumbnail" value="${escapeHtml(thumbnailValue)}" placeholder="https://example.com/image.jpg" />
      </label>

      <label>Additional Image URLs (comma separated)
        <input type="text" name="images" value="${escapeHtml(imagesValue)}" placeholder="https://... , https://..." />
      </label>

      <div class="modal-actions modal-form-actions">
        <button type="submit" class="btn btn-primary">${product ? 'Save Changes' : 'Create Product'}</button>
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
      </div>
    </form>
  `;

  document.getElementById('productForm').addEventListener('submit', saveProduct);
}

async function saveProduct(event) {
  event.preventDefault();
  const form = event.target;
  const formData = new FormData(form);

  const payload = {
    title: formData.get('title').trim(),
    description: formData.get('description').trim(),
    price: Number(formData.get('price')),
    discountPercentage: Number(formData.get('discountPercentage') || 0),
    stock: Number(formData.get('stock')),
    brand: formData.get('brand').trim() || 'Generic',
    category: formData.get('category'),
    thumbnail: formData.get('thumbnail').trim() || 'https://placehold.co/300x300?text=Product',
  };

  const imagesInput = formData.get('images').trim();
  if (imagesInput) {
    payload.images = imagesInput
      .split(',')
      .map(img => img.trim())
      .filter(Boolean);
  } else {
    payload.images = [payload.thumbnail];
  }

  if (!payload.title || !payload.description || !payload.category || !payload.price || Number.isNaN(payload.stock)) {
    showToast('Please fill in all required fields before saving.');
    return;
  }

  if (activeModalProduct && activeModalProduct.id) {
    await updateProduct(activeModalProduct.id, payload);
  } else {
    await createProduct(payload);
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ============================================================   9. RENDER: Build and inject product cards into the grid
   ============================================================ */
function renderProducts(products) {

  // Show a "no results" message if the array is empty
  if (products.length === 0) {
    productsGrid.innerHTML = `
      <div style="grid-column:1/-1; text-align:center; padding:60px 24px; color:var(--color-muted);">
        <p style="font-size:3rem; margin-bottom:12px;">🔍</p>
        <p style="font-size:1.1rem; font-weight:600;">No products found</p>
        <p style="font-size:0.9rem; margin-top:6px;">Try a different search term or category.</p>
      </div>`;
    return;
  }

  // Create and append a card for each product
  products.forEach((product, index) => {

    const card = document.createElement('article');
    card.className = 'product-card';
    // Stagger animation delay for a nice cascade effect
    card.style.animationDelay = `${(index % LOAD_LIMIT) * 0.04}s`;
    card.setAttribute('data-id', product.id);

    // Calculate original price before discount
    const originalPrice = (product.price / (1 - product.discountPercentage / 100)).toFixed(2);

    card.innerHTML = `
      <div class="card-img-wrapper">
        <img
          src="${product.thumbnail}"
          alt="${product.title}"
          loading="lazy"
          onerror="this.src='https://placehold.co/300x300?text=No+Image'"
        />
        ${product.discountPercentage > 0
          ? `<span class="card-badge">-${Math.round(product.discountPercentage)}%</span>`
          : ''}
      </div>

      <div class="card-body">
        <span class="card-category">${formatCategoryName(product.category)}</span>
        <h3 class="card-title">${product.title}</h3>
        <p class="card-description">${product.description}</p>
        <div class="card-rating">
          <span class="stars">${generateStars(product.rating)}</span>
          <span>${product.rating.toFixed(1)} (${product.stock} in stock)</span>
        </div>
      </div>

      <div class="card-footer">
        <div>
          <span class="card-price">$${product.price.toFixed(2)}</span>
          ${product.discountPercentage > 0
            ? `<span class="card-price-original">$${originalPrice}</span>`
            : ''}
        </div>
        <button
          class="add-to-cart-btn"
          title="Add to Cart"
          onclick="event.stopPropagation(); addToCart('${product.title}')"
        >+</button>
      </div>
    `;

    // Clicking the card body opens the detail modal
    card.addEventListener('click', () => {
      loadProductDetails(product.id);
    });

    productsGrid.appendChild(card);
  });
}

/* ============================================================
   10. RENDER: Build the product detail modal content
   ============================================================ */
function renderModalContent(product) {

  // Determine stock status class and label
  let stockClass, stockLabel;
  if (product.availabilityStatus === 'Out of Stock' || product.stock === 0) {
    stockClass = 'out-stock';  stockLabel = '✕ Out of Stock';
  } else if (product.stock <= 10) {
    stockClass = 'low-stock';  stockLabel = `⚡ Low Stock — only ${product.stock} left`;
  } else {
    stockClass = 'in-stock';   stockLabel = `✓ In Stock (${product.stock} available)`;
  }

  // Build thumbnails HTML
  const thumbsHTML = product.images
    .slice(0, 6)
    .map((img, i) => `
      <img
        src="${img}"
        alt="Product image ${i + 1}"
        class="modal-thumb ${i === 0 ? 'active' : ''}"
        onclick="switchModalImage(this, '${img}')"
        onerror="this.style.display='none'"
        loading="lazy"
      />`)
    .join('');

  // Build reviews HTML (show up to 3 reviews)
  const reviewsHTML = product.reviews
    .slice(0, 3)
    .map(review => `
      <div class="review-card">
        <div class="review-header">
          <span class="reviewer-name">${review.reviewerName}</span>
          <span class="stars">${generateStars(review.rating)}</span>
        </div>
        <p class="review-comment">${review.comment}</p>
      </div>`)
    .join('');

  const originalPrice = (product.price / (1 - product.discountPercentage / 100)).toFixed(2);

  modalContent.innerHTML = `
    <div class="modal-grid">

      <!-- Left: Images -->
      <div class="modal-images">
        <img
          id="modalMainImg"
          class="modal-main-img"
          src="${product.images[0] || product.thumbnail}"
          alt="${product.title}"
          onerror="this.src='https://placehold.co/400x400?text=No+Image'"
        />
        <div class="modal-thumbnails">${thumbsHTML}</div>
      </div>

      <!-- Right: Details -->
      <div class="modal-details">
        <p class="modal-category">${formatCategoryName(product.category)}</p>
        <h2>${product.title}</h2>

        <div class="modal-rating">
          <span class="stars">${generateStars(product.rating)}</span>
          <span>${product.rating.toFixed(1)} / 5 rating</span>
        </div>

        <div class="modal-price-row">
          <span class="modal-price">$${product.price.toFixed(2)}</span>
          ${product.discountPercentage > 0
            ? `<span class="modal-discount">-${Math.round(product.discountPercentage)}% OFF</span>`
            : ''}
        </div>

        <span class="modal-stock ${stockClass}">${stockLabel}</span>

        <p class="modal-description">${product.description}</p>

        <div class="modal-meta">
          <div class="meta-item">
            <span class="meta-label">Brand</span>
            <span class="meta-value">${product.brand || 'N/A'}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">SKU</span>
            <span class="meta-value">${product.sku || 'N/A'}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Weight</span>
            <span class="meta-value">${product.weight ? product.weight + 'g' : 'N/A'}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Warranty</span>
            <span class="meta-value">${product.warrantyInformation || 'N/A'}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Shipping</span>
            <span class="meta-value">${product.shippingInformation || 'N/A'}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Return Policy</span>
            <span class="meta-value">${product.returnPolicy || 'N/A'}</span>
          </div>
        </div>

        <div class="modal-actions">
          <button class="btn btn-primary" onclick="addToCart('${product.title}')">
            Add to Cart
          </button>
          <button class="btn btn-secondary" onclick="openProductFormById(${product.id})">
            Edit Product
          </button>
          <button class="btn btn-danger" onclick="deleteProduct(${product.id})">
            Delete Product
          </button>
          <button class="btn btn-outline" onclick="closeModal()">
            Continue Browsing
          </button>
        </div>
      </div>
    </div>

    <!-- Reviews section below the grid -->
    ${product.reviews && product.reviews.length > 0
      ? `<div class="modal-reviews">
           <h3>Customer Reviews</h3>
           ${reviewsHTML}
         </div>`
      : ''}
  `;
}

/* ============================================================
   11. FILTER & SORT — client-side filtering of loaded products
   ============================================================ */
function applyFiltersAndSort() {

  const selectedCategory = categoryFilter.value;
  const sortBy           = sortSelect.value;

  // Start with all currently loaded products
  let filtered = [...allProducts];

  // Filter by category if one is selected
  if (selectedCategory) {
    filtered = filtered.filter(p => p.category === selectedCategory);
  }

  // Sort the filtered list
  switch (sortBy) {
    case 'price-asc':
      filtered.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      filtered.sort((a, b) => b.price - a.price);
      break;
    case 'rating-desc':
      filtered.sort((a, b) => b.rating - a.rating);
      break;
    default:
      // Keep original order
      break;
  }

  // Re-render the grid with filtered/sorted results
  productsGrid.innerHTML = '';
  renderProducts(filtered);
  updateResultsInfo(filtered.length, filtered.length);
}

/* ============================================================
   12. EVENT LISTENERS
   ============================================================ */
function setupEventListeners() {

  // ---- Search input (debounced) ----
  let searchTimeout;
  searchInput.addEventListener('input', () => {
    const query = searchInput.value.trim();

    // Show/hide the clear button
    searchClear.style.display = query ? 'block' : 'none';

    // Clear the previous debounce timer
    clearTimeout(searchTimeout);

    if (query === '') {
      // If user cleared search, reload all products
      loadAllProducts();
    } else {
      // Debounce: wait 500ms after user stops typing before searching
      searchTimeout = setTimeout(() => {
        searchProducts(query);
      }, 500);
    }
  });

  // ---- Clear search button ----
  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    searchClear.style.display = 'none';
    loadAllProducts();
    searchInput.focus();
  });

  // ---- Category filter change ----
  categoryFilter.addEventListener('change', applyFiltersAndSort);

  // ---- Sort change ----
  sortSelect.addEventListener('change', applyFiltersAndSort);

  // ---- Add Product button ----
  if (addProductBtn) {
    addProductBtn.addEventListener('click', () => openProductForm());
  }

  // ---- Load More button ----
  loadMoreBtn.addEventListener('click', () => {
    loadAllProducts(false);  // false = don't reset, append instead
  });

  // ---- Modal: close on overlay click ----
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  // ---- Modal: close button ----
  modalClose.addEventListener('click', closeModal);

  // ---- Modal: close on Escape key ----
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  // ---- Hamburger menu (mobile) ----
  hamburger.addEventListener('click', () => {
    hamburger.classList.toggle('active');
    navLinks.classList.toggle('open');
  });

  // Close mobile menu when a nav link is clicked
  navLinks.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      hamburger.classList.remove('active');
      navLinks.classList.remove('open');
    });
  });

  // ---- Navbar: add shadow on scroll ----
  window.addEventListener('scroll', () => {
    if (window.scrollY > 20) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  });
}

/* ============================================================
   13. MODAL HELPERS
   ============================================================ */

// Open the modal overlay
function openModal() {
  modalOverlay.classList.add('active');
  document.body.style.overflow = 'hidden'; // prevent background scroll
}

// Close the modal overlay
function closeModal() {
  modalOverlay.classList.remove('active');
  document.body.style.overflow = '';
}

// Switch the main modal image when a thumbnail is clicked
function switchModalImage(thumbEl, imgSrc) {
  const mainImg = document.getElementById('modalMainImg');
  if (mainImg) mainImg.src = imgSrc;

  // Update active thumbnail highlight
  document.querySelectorAll('.modal-thumb').forEach(t => t.classList.remove('active'));
  thumbEl.classList.add('active');
}

/* ============================================================
   14. CART (Simple counter — no persistence)
   ============================================================ */
function addToCart(productTitle) {
  cartCount++;
  cartBadge.textContent = cartCount;

  // Bounce animation on badge
  cartBadge.style.transform = 'scale(1.5)';
  setTimeout(() => { cartBadge.style.transform = 'scale(1)'; }, 200);

  // Small notification toast
  showToast(`"${productTitle}" added to cart!`);
}

/* ============================================================
   15. TOAST NOTIFICATION
   ============================================================ */
function showToast(message) {

  // Remove any existing toast first
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;

  // Inline styles for the toast (keeps CSS file clean)
  Object.assign(toast.style, {
    position:     'fixed',
    bottom:       '24px',
    right:        '24px',
    background:   '#1A1A2E',
    color:        '#fff',
    padding:      '12px 20px',
    borderRadius: '8px',
    fontSize:     '0.875rem',
    fontWeight:   '500',
    zIndex:       '9999',
    boxShadow:    '0 6px 24px rgba(0,0,0,0.2)',
    animation:    'slideInToast 0.3s ease',
    maxWidth:     '300px',
  });

  // Inject the keyframe animation into the document once
  if (!document.getElementById('toastStyle')) {
    const style = document.createElement('style');
    style.id = 'toastStyle';
    style.textContent = `
      @keyframes slideInToast {
        from { opacity:0; transform: translateY(20px); }
        to   { opacity:1; transform: translateY(0); }
      }`;
    document.head.appendChild(style);
  }

  document.body.appendChild(toast);

  // Auto-remove toast after 3 seconds
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(20px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

/* ============================================================
   16. UI STATE HELPERS
   ============================================================ */

// Show or hide the loading spinner
function showLoading(visible) {
  loadingSpinner.style.display = visible ? 'flex' : 'none';
}

// Hide the error block
function hideError() {
  errorMessage.style.display = 'none';
}

// Show the error block
function showError() {
  errorMessage.style.display = 'block';
  productsGrid.innerHTML = '';
}

// Update the "Showing X of Y results" info text
function updateResultsInfo(shown, total, query = '') {
  if (query) {
    resultsInfo.textContent = `Found ${total} result${total !== 1 ? 's' : ''} for "${query}"`;
  } else {
    resultsInfo.textContent = `Showing ${shown} of ${total} products`;
  }
}

/* ============================================================
   17. UTILITY FUNCTIONS
   ============================================================ */

/**
 * Convert a kebab-case category slug into a human-readable label.
 * e.g. "mens-shirts" → "Mens Shirts"
 */
function formatCategoryName(slug) {
  return slug
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Generate a visual star string from a numeric rating (0–5).
 * e.g. 4.3 → "★★★★☆"
 */
function generateStars(rating) {
  const full  = Math.floor(rating);         // filled stars
  const empty = 5 - Math.ceil(rating);      // empty stars
  const half  = 5 - full - empty;           // half stars (0 or 1)

  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(empty);
}
