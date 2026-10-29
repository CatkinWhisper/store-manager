// store-manager/js/product-manager.js

const ProductManager = {
  editingId: null,

  render() {
    const container = document.getElementById('page-products');
    const products = DB.getProducts();
    const categories = [...new Set(products.map(p => p.category).filter(Boolean))];
    const brands = [...new Set(products.map(p => p.brand).filter(Boolean))];

    let html = `
      <div class="card">
        <div class="card-title" style="display:flex;justify-content:space-between;align-items:center">
          <span>📦 商品列表 (${products.length})</span>
          <div style="display:flex;gap:8px">
            <input class="form-input" id="product-search" placeholder="搜索名称/SKU/型号..." style="width:200px" oninput="ProductManager.filter()">
            <select class="form-select" id="product-filter-category" onchange="ProductManager.filter()" style="width:120px">
              <option value="">全部分类</option>
              ${categories.map(c => `<option value="${Utils.escapeHtml(c)}">${Utils.escapeHtml(c)}</option>`).join('')}
            </select>
            <button class="btn" onclick="ProductManager.showSupplierManager()">🏢 供应商</button>
            <button class="btn btn-primary" onclick="ProductManager.showAddForm()">+ 添加商品</button>
          </div>
        </div>
        <table class="data-table">
          <thead><tr>
            <th>名称</th><th>SKU</th><th>分类</th><th>品牌/型号</th>
            <th>进价</th><th>售价</th><th>库存</th><th>操作</th>
          </tr></thead>
          <tbody id="product-table-body"></tbody>
        </table>
      </div>`;

    container.innerHTML = html;
    this.renderTable(products);
  },

  renderTable(products) {
    const tbody = document.getElementById('product-table-body');
    if (!tbody) return;
    if (products.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--text-secondary);padding:20px">暂无商品，点击"添加商品"开始录入</td></tr>';
      return;
    }
    tbody.innerHTML = products.map(p => {
      const totalStock = DB.getTotalStock(p.id);
      const stockClass = totalStock === 0 ? 'color:var(--danger);font-weight:600'
        : totalStock <= p.low_stock_alert ? 'color:var(--warning);font-weight:600' : '';
      return `<tr>
        <td>${Utils.escapeHtml(p.name)}</td>
        <td>${Utils.escapeHtml(p.sku || '-')}</td>
        <td>${Utils.escapeHtml(p.category || '-')}</td>
        <td>${Utils.escapeHtml(p.brand || '')} ${Utils.escapeHtml(p.model || '')}</td>
        <td>¥${(p.cost_price || 0).toFixed(2)}</td>
        <td>¥${(p.retail_price || 0).toFixed(2)}</td>
        <td style="${stockClass}">${totalStock}</td>
        <td>
          <button class="btn btn-sm" onclick="ProductManager.showEditForm(${p.id})">编辑</button>
          <button class="btn btn-sm" onclick="ProductManager.remove(${p.id})">删除</button>
        </td>
      </tr>`;
    }).join('');
  },

  filter() {
    const search = document.getElementById('product-search')?.value || '';
    const category = document.getElementById('product-filter-category')?.value || '';
    const products = DB.getProducts({ search, category: category || undefined });
    this.renderTable(products);
  },

  showAddForm() {
    this.editingId = null;
    const suppliers = DB.getSuppliers();
    App.openModal(this.formHtml({}, suppliers));
  },

  showEditForm(id) {
    this.editingId = id;
    const product = DB.getProduct(id);
    const suppliers = DB.getSuppliers();
    App.openModal(this.formHtml(product, suppliers));
  },

  formHtml(data, suppliers) {
    const isEdit = !!this.editingId;
    return `
      <div class="modal-header">
        <span class="modal-title">${isEdit ? '编辑商品' : '添加商品'}</span>
        <button class="modal-close" onclick="App.closeModal()">×</button>
      </div>
      <form onsubmit="ProductManager.save(event)">
        <div class="form-row">
          <div class="form-group"><label class="form-label">名称 *</label><input class="form-input" name="name" value="${Utils.escapeHtml(data.name || '')}" required></div>
          <div class="form-group"><label class="form-label">SKU/条码</label><input class="form-input" name="sku" value="${Utils.escapeHtml(data.sku || '')}"></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label class="form-label">分类</label><input class="form-input" name="category" value="${Utils.escapeHtml(data.category || '')}" placeholder="如：电钻、角磨机"></div>
          <div class="form-group"><label class="form-label">品牌</label><input class="form-input" name="brand" value="${Utils.escapeHtml(data.brand || '')}"></div>
          <div class="form-group"><label class="form-label">型号</label><input class="form-input" name="model" value="${Utils.escapeHtml(data.model || '')}"></div>
        </div>
        <div class="form-group"><label class="form-label">规格参数</label><input class="form-input" name="spec" value="${Utils.escapeHtml(data.spec || '')}" placeholder="如：220V/800W/最大钻孔26mm"></div>
        <div class="form-row">
          <div class="form-group"><label class="form-label">进价 (¥)</label><input class="form-input" type="number" step="0.01" name="cost_price" value="${data.cost_price || 0}"></div>
          <div class="form-group"><label class="form-label">售价 (¥)</label><input class="form-input" type="number" step="0.01" name="retail_price" value="${data.retail_price || 0}"></div>
          <div class="form-group"><label class="form-label">单位</label>
            <select class="form-select" name="unit">
              <option value="台" ${data.unit === '台' ? 'selected' : ''}>台</option>
              <option value="套" ${data.unit === '套' ? 'selected' : ''}>套</option>
              <option value="个" ${data.unit === '个' ? 'selected' : ''}>个</option>
              <option value="盒" ${data.unit === '盒' ? 'selected' : ''}>盒</option>
              <option value="包" ${data.unit === '包' ? 'selected' : ''}>包</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group"><label class="form-label">库存预警阈值</label><input class="form-input" type="number" name="low_stock_alert" value="${data.low_stock_alert || 5}"></div>
          <div class="form-group"><label class="form-label">供应商</label>
            <select class="form-select" name="supplier_id">
              <option value="">无</option>
              ${suppliers.map(s => `<option value="${s.id}" ${data.supplier_id === s.id ? 'selected' : ''}>${Utils.escapeHtml(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group" style="display:flex;align-items:flex-end;gap:8px">
            <label class="form-label" style="display:flex;align-items:center;gap:6px;cursor:pointer;margin-bottom:0;height:34px">
              <input type="checkbox" name="has_serial" value="1" ${data.has_serial ? 'checked' : ''}> 需序列号追踪
            </label>
          </div>
        </div>
        <div class="form-group"><label class="form-label">备注</label><input class="form-input" name="note" value="${Utils.escapeHtml(data.note || '')}"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px">
          <button type="button" class="btn" onclick="App.closeModal()">取消</button>
          <button type="submit" class="btn btn-primary">${isEdit ? '保存修改' : '添加'}</button>
        </div>
      </form>`;
  },

  save(event) {
    event.preventDefault();
    const form = event.target;
    const data = {
      name: form.name.value.trim(),
      sku: form.sku.value.trim() || null,
      category: form.category.value.trim() || null,
      brand: form.brand.value.trim() || null,
      model: form.model.value.trim() || null,
      spec: form.spec.value.trim() || null,
      unit: form.unit.value,
      cost_price: parseFloat(form.cost_price.value) || 0,
      retail_price: parseFloat(form.retail_price.value) || 0,
      has_serial: form.has_serial.checked ? 1 : 0,
      low_stock_alert: parseInt(form.low_stock_alert.value) || 5,
      supplier_id: form.supplier_id.value ? parseInt(form.supplier_id.value) : null,
      note: form.note.value.trim() || null,
    };

    if (!data.name) { Utils.showToast('请输入商品名称', 'error'); return; }

    if (this.editingId) {
      DB.updateProduct(this.editingId, data);
      Utils.showToast('商品已更新', 'success');
    } else {
      DB.addProduct(data);
      Utils.showToast('商品已添加', 'success');
    }
    App.closeModal();
    this.render();
  },

  async remove(id) {
    const product = DB.getProduct(id);
    if (!await Utils.confirm(`确定删除商品"${product.name}"吗？\n（仅标记为下架，数据不会丢失）`)) return;
    DB.deleteProduct(id);
    Utils.showToast('商品已下架', 'info');
    this.render();
  },

  showSupplierManager() {
    const suppliers = DB.getSuppliers();
    App.openModal(`
      <div class="modal-header">
        <span class="modal-title">🏢 供应商管理</span>
        <button class="modal-close" onclick="App.closeModal()">×</button>
      </div>
      <div style="margin-bottom:12px"><button class="btn btn-primary btn-sm" onclick="ProductManager.showSupplierForm()">+ 添加供应商</button></div>
      ${suppliers.length === 0 ? '<p style="color:var(--text-secondary);text-align:center;padding:20px">暂无供应商</p>' : `
      <table class="data-table">
        <thead><tr><th>名称</th><th>联系人</th><th>电话</th><th>地址</th><th>操作</th></tr></thead>
        <tbody>
          ${suppliers.map(s => `<tr>
            <td>${Utils.escapeHtml(s.name)}</td><td>${Utils.escapeHtml(s.contact || '-')}</td>
            <td>${Utils.escapeHtml(s.phone || '-')}</td><td>${Utils.escapeHtml(s.address || '-')}</td>
            <td>
              <button class="btn btn-sm" onclick="ProductManager.showSupplierForm(${s.id})">编辑</button>
              <button class="btn btn-sm" onclick="ProductManager.deleteSupplier(${s.id})">删除</button>
            </td>
          </tr>`).join('')}
        </tbody>
      </table>`}
    `);
  },

  showSupplierForm(id) {
    const s = id ? DB.queryOne('SELECT * FROM suppliers WHERE id=?', [id]) : {};
    App.openModal(`
      <div class="modal-header"><span class="modal-title">${id ? '编辑' : '添加'}供应商</span><button class="modal-close" onclick="ProductManager.showSupplierManager()">×</button></div>
      <form onsubmit="ProductManager.saveSupplier(event, ${id || 0})">
        <div class="form-group"><label class="form-label">名称 *</label><input class="form-input" name="name" value="${Utils.escapeHtml(s.name || '')}" required></div>
        <div class="form-row">
          <div class="form-group"><label class="form-label">联系人</label><input class="form-input" name="contact" value="${Utils.escapeHtml(s.contact || '')}"></div>
          <div class="form-group"><label class="form-label">电话</label><input class="form-input" name="phone" value="${Utils.escapeHtml(s.phone || '')}"></div>
        </div>
        <div class="form-group"><label class="form-label">地址</label><input class="form-input" name="address" value="${Utils.escapeHtml(s.address || '')}"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">
          <button type="button" class="btn" onclick="ProductManager.showSupplierManager()">取消</button>
          <button type="submit" class="btn btn-primary">保存</button>
        </div>
      </form>
    `);
  },

  saveSupplier(event, id) {
    event.preventDefault();
    const f = event.target;
    const data = { name: f.name.value.trim(), contact: f.contact.value.trim(), phone: f.phone.value.trim(), address: f.address.value.trim() };
    if (id) { DB.updateSupplier(id, data); } else { DB.addSupplier(data); }
    Utils.showToast('供应商已保存', 'success');
    this.showSupplierManager();
  },

  async deleteSupplier(id) {
    if (!await Utils.confirm('确定删除此供应商？')) return;
    DB.deleteSupplier(id);
    Utils.showToast('已删除', 'info');
    this.showSupplierManager();
  },
};
