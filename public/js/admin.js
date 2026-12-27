// 43Çiçek Yönetici Paneli Uygulaması

const adminState = {
  admin: null,
  tab: 'products', // 'products' | 'orders' | 'users' | 'messages'
  products: [],
  orders: [],
  users: [],
  messages: [],
  editingProduct: null
};

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2300);
}

function applyAdminLanguage() {
  const lang = getLang();
  document.documentElement.lang = lang;
  document.title = t('adminTitle');

  document.getElementById('langTrBtn').classList.toggle('active', lang === 'tr');
  document.getElementById('langEnBtn').classList.toggle('active', lang === 'en');

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.getAttribute('data-i18n'));
  });

  renderAdminRoot();
}

document.getElementById('langTrBtn').addEventListener('click', () => {
  setLang('tr');
  applyAdminLanguage();
});

document.getElementById('langEnBtn').addEventListener('click', () => {
  setLang('en');
  applyAdminLanguage();
});

async function checkAdminSession() {
  const res = await fetch('/api/admin/me');
  if (res.ok) {
    const data = await res.json();
    adminState.admin = data.admin;
    await loadAllAdminData();
  } else {
    adminState.admin = null;
  }
  renderAdminRoot();
}

async function loadAllAdminData() {
  const [pRes, oRes, uRes, mRes] = await Promise.all([
    fetch('/api/products'),
    fetch('/api/admin/orders'),
    fetch('/api/admin/users'),
    fetch('/api/admin/messages')
  ]);
  if (pRes.ok) adminState.products = (await pRes.json()).products || [];
  if (oRes.ok) adminState.orders = (await oRes.json()).orders || [];
  if (uRes.ok) adminState.users = (await uRes.json()).users || [];
  if (mRes.ok) adminState.messages = (await mRes.json()).messages || [];
}

function renderAdminRoot(loginError = '') {
  const authActions = document.getElementById('adminAuthActions');
  const root = document.getElementById('adminRoot');

  if (!adminState.admin) {
    authActions.innerHTML = '';
    root.innerHTML = `
      <div class="card" style="max-width: 440px; margin: 20px auto;">
        <h2 style="margin-bottom: 6px; color: var(--pink-600);">${escapeHtml(t('adminLoginHeading'))}</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem; margin-bottom: 18px;">${escapeHtml(t('adminLoginSub'))}</p>
        ${loginError ? `<div class="alert alert-error">${escapeHtml(loginError)}</div>` : ''}
        <form id="adminLoginForm">
          <div class="form-group">
            <label for="adminId">${escapeHtml(t('authIdentifier'))}</label>
            <input type="text" id="adminId" placeholder="admin@43cicek.com" required />
          </div>
          <div class="form-group">
            <label for="adminPass">${escapeHtml(t('authPassword'))}</label>
            <input type="password" id="adminPass" required />
          </div>
          <button type="submit" class="btn btn-primary" style="width: 100%;">${escapeHtml(t('adminLoginBtn'))}</button>
        </form>
      </div>
    `;
    document.getElementById('adminLoginForm').addEventListener('submit', handleAdminLogin);
    return;
  }

  authActions.innerHTML = `
    <span style="font-size: 0.88rem; font-weight: 700; color: var(--pink-700);">👤 ${escapeHtml(adminState.admin.username)}</span>
    <button class="btn btn-ghost btn-sm" onclick="adminLogout()">${escapeHtml(t('navLogout'))}</button>
  `;

  root.innerHTML = `
    <div class="admin-tabs">
      <button class="cat-pill ${adminState.tab === 'products' ? 'active' : ''}" onclick="switchAdminTab('products')">
        🌸 ${escapeHtml(t('adminTabProducts'))} (${adminState.products.length})
      </button>
      <button class="cat-pill ${adminState.tab === 'orders' ? 'active' : ''}" onclick="switchAdminTab('orders')">
        📦 ${escapeHtml(t('adminTabOrders'))} (${adminState.orders.length})
      </button>
      <button class="cat-pill ${adminState.tab === 'users' ? 'active' : ''}" onclick="switchAdminTab('users')">
        👥 ${escapeHtml(t('adminTabUsers'))} (${adminState.users.length})
      </button>
      <button class="cat-pill ${adminState.tab === 'messages' ? 'active' : ''}" onclick="switchAdminTab('messages')">
        ✉️ ${escapeHtml(t('adminTabMessages'))} (${adminState.messages.length})
      </button>
    </div>
    <div id="adminTabContent"></div>
  `;

  if (adminState.tab === 'products') renderProductsTab();
  else if (adminState.tab === 'orders') renderOrdersTab();
  else if (adminState.tab === 'users') renderUsersTab();
  else renderMessagesTab();
}

async function handleAdminLogin(e) {
  e.preventDefault();
  const identifier = document.getElementById('adminId').value.trim();
  const password = document.getElementById('adminPass').value;

  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password })
  });
  const data = await res.json();
  if (!res.ok) {
    renderAdminRoot(t('err_' + data.error) || t('err_server_error'));
    return;
  }
  adminState.admin = data.admin;
  await loadAllAdminData();
  renderAdminRoot();
}

async function adminLogout() {
  await fetch('/api/auth/logout', { method: 'POST' });
  adminState.admin = null;
  renderAdminRoot();
}

function switchAdminTab(tab) {
  adminState.tab = tab;
  renderAdminRoot();
}

// ==================== ÜRÜN YÖNETİMİ ====================
function renderProductsTab() {
  const container = document.getElementById('adminTabContent');
  const ep = adminState.editingProduct;
  const lang = getLang();

  container.innerHTML = `
    <div class="card" style="margin-bottom: 24px;">
      <h3 style="margin-bottom: 14px; color: var(--pink-700);">
        ${escapeHtml(ep ? t('adminEditProduct') + ' #' + ep.id : t('adminAddProduct'))}
      </h3>
      <form id="productForm" enctype="multipart/form-data">
        <div class="form-row">
          <div class="form-group">
            <label for="pNameTr">${escapeHtml(t('adminNameTr'))}</label>
            <input type="text" id="pNameTr" value="${escapeHtml(ep ? ep.name_tr : '')}" required />
          </div>
          <div class="form-group">
            <label for="pNameEn">${escapeHtml(t('adminNameEn'))}</label>
            <input type="text" id="pNameEn" value="${escapeHtml(ep ? ep.name_en : '')}" required />
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="pDescTr">${escapeHtml(t('adminDescTr'))}</label>
            <textarea id="pDescTr" rows="2" required>${escapeHtml(ep ? ep.desc_tr : '')}</textarea>
          </div>
          <div class="form-group">
            <label for="pDescEn">${escapeHtml(t('adminDescEn'))}</label>
            <textarea id="pDescEn" rows="2" required>${escapeHtml(ep ? ep.desc_en : '')}</textarea>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="pCategory">${escapeHtml(t('adminCategory'))}</label>
            <select id="pCategory">
              <option value="gul" ${ep && ep.category === 'gul' ? 'selected' : ''}>${escapeHtml(t('catGul'))}</option>
              <option value="lale" ${ep && ep.category === 'lale' ? 'selected' : ''}>${escapeHtml(t('catLale'))}</option>
              <option value="papatya" ${ep && ep.category === 'papatya' ? 'selected' : ''}>${escapeHtml(t('catPapatya'))}</option>
              <option value="orkide" ${ep && ep.category === 'orkide' ? 'selected' : ''}>${escapeHtml(t('catOrkide'))}</option>
              <option value="diger" ${ep && ep.category === 'diger' ? 'selected' : ''}>${escapeHtml(t('catDiger'))}</option>
            </select>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="pPrice">${escapeHtml(t('adminPrice'))}</label>
              <input type="number" step="0.01" min="1" id="pPrice" value="${ep ? ep.price : ''}" required />
            </div>
            <div class="form-group">
              <label for="pStock">${escapeHtml(t('adminStock'))}</label>
              <input type="number" min="0" id="pStock" value="${ep ? ep.stock : 20}" required />
            </div>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="pImageFile">${escapeHtml(t('adminPhotoUpload'))}</label>
            <input type="file" id="pImageFile" accept="image/*" />
          </div>
          <div class="form-group">
            <label for="pImageUrl">${escapeHtml(t('adminPhotoUrl'))}</label>
            <input type="text" id="pImageUrl" value="${escapeHtml(ep ? ep.image_url : '/images/pembe-luks-buket.webp')}" placeholder="/images/..." />
          </div>
        </div>

        <div style="display: flex; gap: 10px;">
          <button type="submit" class="btn btn-primary">${escapeHtml(t('adminSaveBtn'))}</button>
          ${ep ? `<button type="button" class="btn btn-outline" onclick="cancelEditProduct()">${escapeHtml(t('adminCancelEditBtn'))}</button>` : ''}
        </div>
      </form>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>${escapeHtml(t('adminColId'))}</th>
            <th>${escapeHtml(t('adminColPhoto'))}</th>
            <th>${escapeHtml(t('adminColName'))}</th>
            <th>${escapeHtml(t('adminColCategory'))}</th>
            <th>${escapeHtml(t('adminColPrice'))}</th>
            <th>${escapeHtml(t('adminColActions'))}</th>
          </tr>
        </thead>
        <tbody>
          ${adminState.products
            .map((p) => {
              const name = lang === 'en' ? p.name_en : p.name_tr;
              return `
                <tr>
                  <td>#${p.id}</td>
                  <td><img class="thumb-img" src="${escapeHtml(p.image_url)}" alt="${escapeHtml(name)}" /></td>
                  <td><strong>${escapeHtml(name)}</strong></td>
                  <td>${escapeHtml(getCategoryLabel(p.category))}</td>
                  <td><strong>${Number(p.price).toLocaleString('tr-TR')} ${t('currency')}</strong></td>
                  <td>
                    <div style="display: flex; gap: 6px;">
                      <button class="btn btn-outline btn-sm" onclick="startEditProduct(${p.id})">${escapeHtml(t('adminEditBtn'))}</button>
                      <button class="btn btn-danger btn-sm" onclick="deleteProduct(${p.id})">${escapeHtml(t('adminDeleteBtn'))}</button>
                    </div>
                  </td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  document.getElementById('productForm').addEventListener('submit', saveProduct);
}

function startEditProduct(id) {
  adminState.editingProduct = adminState.products.find((p) => p.id === id) || null;
  renderProductsTab();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelEditProduct() {
  adminState.editingProduct = null;
  renderProductsTab();
}

async function saveProduct(e) {
  e.preventDefault();
  const formData = new FormData();
  formData.append('name_tr', document.getElementById('pNameTr').value.trim());
  formData.append('name_en', document.getElementById('pNameEn').value.trim());
  formData.append('desc_tr', document.getElementById('pDescTr').value.trim());
  formData.append('desc_en', document.getElementById('pDescEn').value.trim());
  formData.append('category', document.getElementById('pCategory').value);
  formData.append('price', document.getElementById('pPrice').value);
  formData.append('stock', document.getElementById('pStock').value);
  formData.append('image_url', document.getElementById('pImageUrl').value.trim());

  const fileInput = document.getElementById('pImageFile');
  if (fileInput.files && fileInput.files[0]) {
    formData.append('image', fileInput.files[0]);
  }

  const ep = adminState.editingProduct;
  const url = ep ? `/api/admin/products/${ep.id}` : '/api/admin/products';
  const method = ep ? 'PUT' : 'POST';

  const res = await fetch(url, { method, body: formData });
  if (res.ok) {
    adminState.editingProduct = null;
    await loadAllAdminData();
    renderAdminRoot();
    showToast(t('adminProductSaved'));
  } else {
    showToast(t('err_server_error'));
  }
}

async function deleteProduct(id) {
  if (!confirm(t('adminDeleteConfirm'))) return;
  const res = await fetch(`/api/admin/products/${id}`, { method: 'DELETE' });
  if (res.ok) {
    await loadAllAdminData();
    renderAdminRoot();
    showToast(t('adminProductDeleted'));
  }
}

// ==================== SİPARİŞ YÖNETİMİ ====================
function renderOrdersTab() {
  const container = document.getElementById('adminTabContent');
  const lang = getLang();
  const statuses = ['pending', 'preparing', 'shipped', 'delivered', 'cancelled'];

  container.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>${escapeHtml(t('adminColId'))}</th>
            <th>${escapeHtml(t('adminColCustomer'))}</th>
            <th>${escapeHtml(t('adminColDelivery'))}</th>
            <th>${escapeHtml(t('orderItems'))}</th>
            <th>${escapeHtml(t('adminColTotal'))}</th>
            <th>${escapeHtml(t('adminColPayment'))}</th>
            <th>${escapeHtml(t('adminColStatus'))}</th>
          </tr>
        </thead>
        <tbody>
          ${adminState.orders
            .map((o) => {
              const itemsText = (o.items || [])
                .map((i) => `${lang === 'en' ? i.product_name_en : i.product_name_tr} ×${i.quantity}`)
                .join(', ');
              return `
                <tr>
                  <td>#${o.id}</td>
                  <td>
                    <strong>${escapeHtml(o.first_name)} ${escapeHtml(o.last_name)}</strong><br/>
                    <small>${escapeHtml(o.phone)}</small>
                  </td>
                  <td style="max-width: 220px;"><small>${escapeHtml(o.address)}</small></td>
                  <td style="max-width: 220px;"><small>${escapeHtml(itemsText)}</small></td>
                  <td><strong>${Number(o.total_amount).toLocaleString('tr-TR')} ${t('currency')}</strong></td>
                  <td><small>${escapeHtml(t('pay_' + o.payment_status))}</small></td>
                  <td>
                    <select onchange="updateOrderStatus(${o.id}, this.value)" style="padding: 6px 10px; border-radius: 8px; border: 1px solid var(--border);">
                      ${statuses
                        .map((st) => `<option value="${st}" ${o.status === st ? 'selected' : ''}>${escapeHtml(t('status_' + st))}</option>`)
                        .join('')}
                    </select>
                  </td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function updateOrderStatus(orderId, status) {
  const res = await fetch(`/api/admin/orders/${orderId}/status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status })
  });
  if (res.ok) {
    await loadAllAdminData();
    showToast(t('adminOrderUpdated'));
  }
}

// ==================== KULLANICILAR VE MESAJLAR ====================
function renderUsersTab() {
  const container = document.getElementById('adminTabContent');
  container.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>${escapeHtml(t('adminColId'))}</th>
            <th>${escapeHtml(t('adminColUsername'))}</th>
            <th>${escapeHtml(t('adminColEmail'))}</th>
            <th>${escapeHtml(t('authFullName'))}</th>
            <th>${escapeHtml(t('authPhone'))}</th>
            <th>${escapeHtml(t('adminColRole'))}</th>
            <th>${escapeHtml(t('adminColDate'))}</th>
          </tr>
        </thead>
        <tbody>
          ${adminState.users
            .map(
              (u) => `
              <tr>
                <td>#${u.id}</td>
                <td><strong>${escapeHtml(u.username)}</strong></td>
                <td>${escapeHtml(u.email)}</td>
                <td>${escapeHtml(u.full_name)}</td>
                <td>${escapeHtml(u.phone)}</td>
                <td><span class="badge ${u.role === 'admin' ? 'badge-shipped' : 'badge-delivered'}">${escapeHtml(u.role)}</span></td>
                <td><small>${escapeHtml(u.created_at)}</small></td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderMessagesTab() {
  const container = document.getElementById('adminTabContent');
  container.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>${escapeHtml(t('adminColId'))}</th>
            <th>${escapeHtml(t('authFullName'))}</th>
            <th>${escapeHtml(t('adminColEmail'))}</th>
            <th>${escapeHtml(t('adminColMessage'))}</th>
            <th>${escapeHtml(t('adminColDate'))}</th>
          </tr>
        </thead>
        <tbody>
          ${adminState.messages
            .map(
              (m) => `
              <tr>
                <td>#${m.id}</td>
                <td><strong>${escapeHtml(m.name)}</strong></td>
                <td>${escapeHtml(m.email)}</td>
                <td>${escapeHtml(m.message)}</td>
                <td><small>${escapeHtml(m.created_at)}</small></td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

applyAdminLanguage();
checkAdminSession();
