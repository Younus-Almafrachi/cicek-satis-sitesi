// 43Çiçek Mağaza Ön Yüz Uygulaması

const state = {
  lang: getLang(),
  user: null,
  products: [],
  cart: { items: [], total_amount: 0, item_count: 0 },
  category: 'all',
  search: '',
  authMode: 'login', // 'login' | 'register'
  lastOrderResult: null
};

// Basit XSS koruması için HTML kaçış fonksiyonu
function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPrice(value) {
  const num = Number(value) || 0;
  return `${num.toLocaleString('tr-TR')} ${t('currency')}`;
}

function showToast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2300);
}

// ==================== DİL YÖNETİMİ ====================
function applyLanguage() {
  state.lang = getLang();
  document.documentElement.lang = state.lang;
  document.title = t('siteTitle');

  document.getElementById('langTrBtn').classList.toggle('active', state.lang === 'tr');
  document.getElementById('langEnBtn').classList.toggle('active', state.lang === 'en');

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    el.placeholder = t(key);
  });

  renderAuthNav();
  renderProducts();
  renderCart();

  // Açık olan modal varsa sayfadan ayrılmadan anında çevir
  if (document.getElementById('authOverlay').classList.contains('open')) {
    renderAuthModal();
  }
  if (document.getElementById('checkoutOverlay').classList.contains('open')) {
    if (state.lastOrderResult) {
      renderOrderResult(state.lastOrderResult);
    } else {
      renderCheckoutForm();
    }
  }
  if (document.getElementById('accountOverlay').classList.contains('open')) {
    loadAndRenderAccount();
  }
}

document.getElementById('langTrBtn').addEventListener('click', () => {
  setLang('tr');
  applyLanguage();
});

document.getElementById('langEnBtn').addEventListener('click', () => {
  setLang('en');
  applyLanguage();
});

// Mobil menü
document.getElementById('mobileMenuBtn').addEventListener('click', () => {
  document.getElementById('navLinks').classList.toggle('open');
});
document.querySelectorAll('#navLinks a').forEach((link) => {
  link.addEventListener('click', () => {
    document.getElementById('navLinks').classList.remove('open');
  });
});

// ==================== ÜRÜNLER VE FİLTRELEME ====================
async function loadProducts() {
  const params = new URLSearchParams();
  if (state.category && state.category !== 'all') params.set('category', state.category);
  if (state.search.trim()) params.set('search', state.search.trim());

  const res = await fetch(`/api/products?${params.toString()}`);
  const data = await res.json();
  state.products = data.products || [];
  renderProducts();
}

function renderProducts() {
  const grid = document.getElementById('productsGrid');
  if (!state.products.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">${escapeHtml(t('noProducts'))}</div>`;
    return;
  }

  grid.innerHTML = state.products
    .map((p) => {
      const name = state.lang === 'en' ? p.name_en : p.name_tr;
      const desc = state.lang === 'en' ? p.desc_en : p.desc_tr;
      return `
        <article class="product-card">
          <div class="product-img-wrap">
            <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(name)}" loading="lazy" />
            <span class="product-cat-badge">${escapeHtml(getCategoryLabel(p.category))}</span>
          </div>
          <div class="product-body">
            <h3>${escapeHtml(name)}</h3>
            <p class="product-desc">${escapeHtml(desc)}</p>
            <div class="product-footer">
              <span class="product-price">${formatPrice(p.price)}</span>
              <button class="btn btn-primary btn-sm" onclick="addToCart(${p.id})">
                + ${escapeHtml(t('addToCart'))}
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

document.querySelectorAll('.cat-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.cat-pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.category = btn.getAttribute('data-cat');
    loadProducts();
  });
});

let searchTimer = null;
document.getElementById('searchInput').addEventListener('input', (e) => {
  state.search = e.target.value;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadProducts, 200);
});

// ==================== SEPET İŞLEMLERİ ====================
async function loadCart() {
  const res = await fetch('/api/cart');
  state.cart = await res.json();
  renderCart();
}

async function addToCart(productId) {
  const res = await fetch('/api/cart', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ product_id: productId, quantity: 1 })
  });
  if (res.ok) {
    state.cart = await res.json();
    renderCart();
    showToast('🌸 ' + t('addedToast'));
  }
}

async function updateCartQty(productId, quantity) {
  const res = await fetch(`/api/cart/${productId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ quantity })
  });
  if (res.ok) {
    state.cart = await res.json();
    renderCart();
  }
}

async function removeFromCart(productId) {
  const res = await fetch(`/api/cart/${productId}`, { method: 'DELETE' });
  if (res.ok) {
    state.cart = await res.json();
    renderCart();
  }
}

async function clearCart() {
  const res = await fetch('/api/cart', { method: 'DELETE' });
  if (res.ok) {
    state.cart = await res.json();
    renderCart();
  }
}

function renderCart() {
  document.getElementById('cartBadge').textContent = state.cart.item_count || 0;
  const body = document.getElementById('cartBody');
  const footer = document.getElementById('cartFooter');

  if (!state.cart.items || !state.cart.items.length) {
    body.innerHTML = `<div class="empty-state">${escapeHtml(t('cartEmpty'))}</div>`;
    footer.innerHTML = '';
    return;
  }

  body.innerHTML = state.cart.items
    .map((item) => {
      const name = state.lang === 'en' ? item.name_en : item.name_tr;
      return `
        <div class="cart-item">
          <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(name)}" />
          <div class="cart-item-info">
            <h4>${escapeHtml(name)}</h4>
            <div class="cart-item-price">${formatPrice(item.price)}</div>
            <div style="margin-top: 6px; display: flex; align-items: center; gap: 10px;">
              <div class="qty-controls">
                <button onclick="updateCartQty(${item.product_id}, ${item.quantity - 1})">−</button>
                <span>${item.quantity}</span>
                <button onclick="updateCartQty(${item.product_id}, ${item.quantity + 1})">+</button>
              </div>
              <button class="btn btn-danger btn-sm" onclick="removeFromCart(${item.product_id})">${escapeHtml(t('cartRemove'))}</button>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  footer.innerHTML = `
    <div class="cart-total-row">
      <span>${escapeHtml(t('cartTotal'))}</span>
      <span style="color: var(--pink-600);">${formatPrice(state.cart.total_amount)}</span>
    </div>
    <div style="display: flex; gap: 10px;">
      <button class="btn btn-outline" style="flex: 0.45;" onclick="clearCart()">${escapeHtml(t('cartClear'))}</button>
      <button class="btn btn-primary" style="flex: 1;" onclick="openCheckout()">${escapeHtml(t('cartCheckoutBtn'))}</button>
    </div>
  `;
}

const cartOverlay = document.getElementById('cartOverlay');
document.getElementById('openCartBtn').addEventListener('click', () => cartOverlay.classList.add('open'));
document.getElementById('closeCartBtn').addEventListener('click', () => cartOverlay.classList.remove('open'));

// ==================== SİPARİŞ VE ÖDEME ====================
const checkoutOverlay = document.getElementById('checkoutOverlay');
document.getElementById('closeCheckoutBtn').addEventListener('click', () => {
  checkoutOverlay.classList.remove('open');
  state.lastOrderResult = null;
});

function openCheckout() {
  cartOverlay.classList.remove('open');
  state.lastOrderResult = null;
  renderCheckoutForm();
  checkoutOverlay.classList.add('open');
}

function renderCheckoutForm(errorMsg = '') {
  const fullNameParts = state.user && state.user.full_name ? state.user.full_name.trim().split(' ') : [];
  const defaultFirst = fullNameParts[0] || '';
  const defaultLast = fullNameParts.slice(1).join(' ') || '';
  const defaultPhone = (state.user && state.user.phone) || '';

  const body = document.getElementById('checkoutBody');
  body.innerHTML = `
    ${errorMsg ? `<div class="alert alert-error">${escapeHtml(errorMsg)}</div>` : ''}
    <div class="alert alert-info" style="display: flex; justify-content: space-between; font-weight: 700;">
      <span>${escapeHtml(t('cartTotal'))}</span>
      <span>${formatPrice(state.cart.total_amount)}</span>
    </div>
    <form id="checkoutForm">
      <div class="form-row">
        <div class="form-group">
          <label for="coFirstName">${escapeHtml(t('firstName'))}</label>
          <input type="text" id="coFirstName" value="${escapeHtml(defaultFirst)}" required />
        </div>
        <div class="form-group">
          <label for="coLastName">${escapeHtml(t('lastName'))}</label>
          <input type="text" id="coLastName" value="${escapeHtml(defaultLast)}" required />
        </div>
      </div>

      <div class="form-group">
        <label for="coPhone">${escapeHtml(t('phone'))}</label>
        <input type="tel" id="coPhone" value="${escapeHtml(defaultPhone)}" placeholder="05xx xxx xx xx" required />
      </div>

      <div class="form-group">
        <label for="coAddress">${escapeHtml(t('address'))}</label>
        <textarea id="coAddress" rows="3" required></textarea>
      </div>

      <div class="form-group">
        <label for="coNote">${escapeHtml(t('orderNote'))}</label>
        <input type="text" id="coNote" />
      </div>

      <div class="form-group">
        <label>${escapeHtml(t('paymentMethodLabel'))}</label>

        <label class="payment-option">
          <input type="radio" name="payment_method" value="sandbox_card" checked />
          <div>
            <strong>💳 ${escapeHtml(t('paySandboxCard'))}</strong>
            <small>${escapeHtml(t('paySandboxNote'))}</small>
          </div>
        </label>

        <label class="payment-option">
          <input type="radio" name="payment_method" value="cash_on_delivery" />
          <div>
            <strong>🚪 ${escapeHtml(t('payCashOnDelivery'))}</strong>
            <small>${escapeHtml(t('payCashNote'))}</small>
          </div>
        </label>
      </div>

      <div style="display: flex; gap: 10px; margin-top: 16px;">
        <button type="button" class="btn btn-outline" onclick="backToCart()">${escapeHtml(t('backToCart'))}</button>
        <button type="submit" class="btn btn-primary" style="flex: 1;">${escapeHtml(t('placeOrderBtn'))}</button>
      </div>
    </form>
  `;

  document.getElementById('checkoutForm').addEventListener('submit', submitOrder);
}

function backToCart() {
  checkoutOverlay.classList.remove('open');
  cartOverlay.classList.add('open');
}

async function submitOrder(e) {
  e.preventDefault();
  const payload = {
    first_name: document.getElementById('coFirstName').value.trim(),
    last_name: document.getElementById('coLastName').value.trim(),
    phone: document.getElementById('coPhone').value.trim(),
    address: document.getElementById('coAddress').value.trim(),
    note: document.getElementById('coNote').value.trim(),
    payment_method: document.querySelector('input[name="payment_method"]:checked').value
  };

  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  if (!res.ok) {
    renderCheckoutForm(t('err_' + data.error) || t('err_server_error'));
    return;
  }

  // Sandbox ödeme seçildiyse güvenli test ödeme sayfasına yönlendir
  if (data.redirect_url) {
    window.location.href = data.redirect_url;
    return;
  }

  // Kapıda ödeme ise siparişi onayla ve sepeti güncelle
  await loadCart();
  state.lastOrderResult = { status: 'approved', orderId: data.order.id };
  renderOrderResult(state.lastOrderResult);
}

function renderOrderResult(result) {
  const body = document.getElementById('checkoutBody');
  if (result.status === 'cancelled') {
    body.innerHTML = `
      <div class="alert alert-error">${escapeHtml(t('orderCancelledMsg'))}</div>
      <button class="btn btn-primary" onclick="checkoutOverlay.classList.remove('open')">${escapeHtml(t('navHome'))}</button>
    `;
    return;
  }

  body.innerHTML = `
    <div style="text-align: center; padding: 14px 6px;">
      <div style="font-size: 3rem; margin-bottom: 10px;">💐</div>
      <h3 style="color: var(--pink-600); margin-bottom: 8px;">${escapeHtml(t('orderSuccessTitle'))}</h3>
      <p style="font-weight: 700; margin-bottom: 10px;">
        ${escapeHtml(t('orderSuccessText'))} #${escapeHtml(result.orderId)}
      </p>
      <p style="color: var(--text-muted); font-size: 0.92rem; margin-bottom: 20px;">
        ${escapeHtml(t('orderTrackNote'))}
      </p>
      <button class="btn btn-primary" onclick="closeOrderSuccess()">OK</button>
    </div>
  `;
}

function closeOrderSuccess() {
  checkoutOverlay.classList.remove('open');
  state.lastOrderResult = null;
}

// ==================== ÜYELİK VE HESAP ====================
async function loadCurrentUser() {
  const res = await fetch('/api/auth/me');
  const data = await res.json();
  state.user = data.user || null;
  renderAuthNav();
}

function renderAuthNav() {
  const box = document.getElementById('authNavButtons');
  if (state.user) {
    box.innerHTML = `
      <button class="btn btn-outline btn-sm" onclick="openAccountModal()">
        👤 ${escapeHtml(state.user.username)}
      </button>
      <button class="btn btn-ghost btn-sm" onclick="logoutUser()">${escapeHtml(t('navLogout'))}</button>
    `;
  } else {
    box.innerHTML = `
      <button class="btn btn-outline btn-sm" onclick="openAuthModal('login')">${escapeHtml(t('navLogin'))}</button>
      <button class="btn btn-ghost btn-sm" onclick="openAuthModal('register')">${escapeHtml(t('navRegister'))}</button>
    `;
  }
}

const authOverlay = document.getElementById('authOverlay');
document.getElementById('closeAuthBtn').addEventListener('click', () => authOverlay.classList.remove('open'));

function openAuthModal(mode = 'login') {
  state.authMode = mode;
  renderAuthModal();
  authOverlay.classList.add('open');
}

function renderAuthModal(errorMsg = '') {
  const isLogin = state.authMode === 'login';
  document.getElementById('authModalTitle').textContent = isLogin ? t('authLoginTitle') : t('authRegisterTitle');

  const body = document.getElementById('authModalBody');
  if (isLogin) {
    body.innerHTML = `
      ${errorMsg ? `<div class="alert alert-error">${escapeHtml(errorMsg)}</div>` : ''}
      <form id="loginForm">
        <div class="form-group">
          <label for="loginIdentifier">${escapeHtml(t('authIdentifier'))}</label>
          <input type="text" id="loginIdentifier" required />
        </div>
        <div class="form-group">
          <label for="loginPassword">${escapeHtml(t('authPassword'))}</label>
          <input type="password" id="loginPassword" required />
        </div>
        <button type="submit" class="btn btn-primary" style="width: 100%;">${escapeHtml(t('navLogin'))}</button>
      </form>
      <div style="text-align: center; margin-top: 14px;">
        <button class="btn btn-ghost btn-sm" onclick="openAuthModal('register')">${escapeHtml(t('authSwitchToReg'))}</button>
      </div>
    `;
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
  } else {
    body.innerHTML = `
      ${errorMsg ? `<div class="alert alert-error">${escapeHtml(errorMsg)}</div>` : ''}
      <form id="registerForm">
        <div class="form-row">
          <div class="form-group">
            <label for="regUsername">${escapeHtml(t('authUsername'))}</label>
            <input type="text" id="regUsername" required />
          </div>
          <div class="form-group">
            <label for="regEmail">${escapeHtml(t('authEmail'))}</label>
            <input type="email" id="regEmail" required />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="regFullName">${escapeHtml(t('authFullName'))}</label>
            <input type="text" id="regFullName" />
          </div>
          <div class="form-group">
            <label for="regPhone">${escapeHtml(t('authPhone'))}</label>
            <input type="tel" id="regPhone" />
          </div>
        </div>
        <div class="form-group">
          <label for="regPassword">${escapeHtml(t('authPassword'))}</label>
          <input type="password" id="regPassword" minlength="6" required />
        </div>
        <button type="submit" class="btn btn-primary" style="width: 100%;">${escapeHtml(t('navRegister'))}</button>
      </form>
      <div style="text-align: center; margin-top: 14px;">
        <button class="btn btn-ghost btn-sm" onclick="openAuthModal('login')">${escapeHtml(t('authSwitchToLogin'))}</button>
      </div>
    `;
    document.getElementById('registerForm').addEventListener('submit', handleRegister);
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const identifier = document.getElementById('loginIdentifier').value.trim();
  const password = document.getElementById('loginPassword').value;

  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password })
  });

  const data = await res.json();
  if (!res.ok) {
    renderAuthModal(t('err_' + data.error) || t('err_server_error'));
    return;
  }

  state.user = data.user;
  authOverlay.classList.remove('open');
  renderAuthNav();
  await loadCart();
}

async function handleRegister(e) {
  e.preventDefault();
  const payload = {
    username: document.getElementById('regUsername').value.trim(),
    email: document.getElementById('regEmail').value.trim(),
    full_name: document.getElementById('regFullName').value.trim(),
    phone: document.getElementById('regPhone').value.trim(),
    password: document.getElementById('regPassword').value
  };

  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  if (!res.ok) {
    renderAuthModal(t('err_' + data.error) || t('err_server_error'));
    return;
  }

  state.user = data.user;
  authOverlay.classList.remove('open');
  renderAuthNav();
  await loadCart();
}

async function logoutUser() {
  await fetch('/api/auth/logout', { method: 'POST' });
  state.user = null;
  renderAuthNav();
  await loadCart();
  document.getElementById('accountOverlay').classList.remove('open');
}

// ==================== HESABIM & GEÇMİŞ SİPARİŞLER ====================
const accountOverlay = document.getElementById('accountOverlay');
document.getElementById('closeAccountBtn').addEventListener('click', () => accountOverlay.classList.remove('open'));

async function openAccountModal() {
  accountOverlay.classList.add('open');
  await loadAndRenderAccount();
}

async function loadAndRenderAccount(profileMsg = '') {
  if (!state.user) return;
  const res = await fetch('/api/orders/my');
  const data = res.ok ? await res.json() : { orders: [] };
  const orders = data.orders || [];

  const body = document.getElementById('accountModalBody');
  body.innerHTML = `
    <div style="margin-bottom: 24px;">
      <h4 style="margin-bottom: 10px; color: var(--pink-700);">${escapeHtml(t('profileSection'))}</h4>
      ${profileMsg ? `<div class="alert alert-success">${escapeHtml(profileMsg)}</div>` : ''}
      <form id="profileForm">
        <div class="form-row">
          <div class="form-group">
            <label>${escapeHtml(t('authUsername'))}</label>
            <input type="text" value="${escapeHtml(state.user.username)}" disabled />
          </div>
          <div class="form-group">
            <label>${escapeHtml(t('authEmail'))}</label>
            <input type="email" value="${escapeHtml(state.user.email)}" disabled />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="profFullName">${escapeHtml(t('authFullName'))}</label>
            <input type="text" id="profFullName" value="${escapeHtml(state.user.full_name || '')}" />
          </div>
          <div class="form-group">
            <label for="profPhone">${escapeHtml(t('authPhone'))}</label>
            <input type="tel" id="profPhone" value="${escapeHtml(state.user.phone || '')}" />
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-sm">${escapeHtml(t('saveProfileBtn'))}</button>
      </form>
    </div>

    <div>
      <h4 style="margin-bottom: 12px; color: var(--pink-700);">${escapeHtml(t('myOrdersSection'))}</h4>
      ${
        !orders.length
          ? `<div class="empty-state">${escapeHtml(t('noOrdersYet'))}</div>`
          : orders
              .map((o) => {
                const itemsHtml = (o.items || [])
                  .map((i) => {
                    const name = state.lang === 'en' ? i.product_name_en : i.product_name_tr;
                    return `<li>${escapeHtml(name)} × ${i.quantity} (${formatPrice(i.unit_price * i.quantity)})</li>`;
                  })
                  .join('');
                return `
                  <div class="order-card">
                    <div class="order-card-head">
                      <strong>${escapeHtml(t('orderNo'))}${o.id}</strong>
                      <span class="badge badge-${escapeHtml(o.status)}">${escapeHtml(t('status_' + o.status))}</span>
                    </div>
                    <p style="font-size: 0.86rem; color: var(--text-muted); margin-bottom: 6px;">
                      ${escapeHtml(t('orderDate'))}: ${escapeHtml(o.created_at)} |
                      ${escapeHtml(t('paymentStatus'))}: <strong>${escapeHtml(t('pay_' + o.payment_status))}</strong>
                    </p>
                    <p style="font-size: 0.86rem; margin-bottom: 6px;">
                      ${escapeHtml(o.first_name)} ${escapeHtml(o.last_name)} — ${escapeHtml(o.address)}
                    </p>
                    <ul style="padding-left: 18px; font-size: 0.86rem; margin-bottom: 8px;">${itemsHtml}</ul>
                    <div style="text-align: right; font-weight: 800; color: var(--pink-600);">
                      ${escapeHtml(t('cartTotal'))}: ${formatPrice(o.total_amount)}
                    </div>
                  </div>
                `;
              })
              .join('')
      }
    </div>
  `;

  document.getElementById('profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const resUpd = await fetch('/api/auth/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: document.getElementById('profFullName').value.trim(),
        phone: document.getElementById('profPhone').value.trim()
      })
    });
    if (resUpd.ok) {
      const updData = await resUpd.json();
      state.user = updData.user;
      loadAndRenderAccount(t('profileUpdated'));
    }
  });
}

// ==================== İLETİŞİM FORMU ====================
document.getElementById('contactForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const alertBox = document.getElementById('contactAlert');
  const payload = {
    name: document.getElementById('contactName').value.trim(),
    email: document.getElementById('contactEmail').value.trim(),
    message: document.getElementById('contactMessage').value.trim()
  };

  const res = await fetch('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (res.ok) {
    alertBox.innerHTML = `<div class="alert alert-success">${escapeHtml(t('contactSuccess'))}</div>`;
    e.target.reset();
  } else {
    alertBox.innerHTML = `<div class="alert alert-error">${escapeHtml(t('contactError'))}</div>`;
  }
});

// ==================== BAŞLATMA ====================
async function init() {
  applyLanguage();

  const banner = document.getElementById('serverWarningBanner');
  if (window.location.protocol === 'file:') {
    if (banner) banner.style.display = 'block';
    return;
  }

  try {
    await Promise.all([loadCurrentUser(), loadProducts(), loadCart()]);
  } catch (err) {
    if (banner) banner.style.display = 'block';
    return;
  }

  // Sandbox ödeme sayfasından dönüş kontrolü
  const params = new URLSearchParams(window.location.search);
  const paymentStatus = params.get('payment');
  const orderId = params.get('orderId');
  if (paymentStatus === 'approved' && orderId) {
    state.lastOrderResult = { status: 'approved', orderId };
    renderOrderResult(state.lastOrderResult);
    checkoutOverlay.classList.add('open');
    window.history.replaceState({}, '', '/');
  } else if (paymentStatus === 'cancelled') {
    state.lastOrderResult = { status: 'cancelled' };
    renderOrderResult(state.lastOrderResult);
    checkoutOverlay.classList.add('open');
    window.history.replaceState({}, '', '/');
  }
}

init();
