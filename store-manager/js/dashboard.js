// store-manager/js/dashboard.js

const Dashboard = {
  render() {
    const stats = DB.getStats();
    const lowStock = DB.getLowStockProducts();
    const unstocked = DB.getUnstockedProducts();
    const recentLogs = DB.getLogs(10);

    document.getElementById('page-dashboard').innerHTML = `
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-value">${stats.totalProducts}</div><div class="stat-label">商品种类</div></div>
        <div class="stat-card"><div class="stat-value">${stats.totalLocations}</div><div class="stat-label">货架/仓库位置</div></div>
        <div class="stat-card"><div class="stat-value">${stats.totalStock}</div><div class="stat-label">总库存数量</div></div>
        <div class="stat-card" style="${stats.unstocked > 0 ? 'border-left: 3px solid var(--text-secondary)' : ''}">
          <div class="stat-value" style="color:${stats.unstocked > 0 ? 'var(--text-secondary)' : 'inherit'}">${stats.unstocked}</div>
          <div class="stat-label">待入库</div>
        </div>
        <div class="stat-card ${stats.outOfStock > 0 ? 'danger' : ''}">
          <div class="stat-value">${stats.outOfStock}</div><div class="stat-label">已售空</div>
        </div>
        <div class="stat-card ${stats.lowStock > 0 ? 'warning' : ''}">
          <div class="stat-value">${stats.lowStock}</div><div class="stat-label">低库存预警</div>
        </div>
      </div>

      <div style="margin-bottom:16px">
        <button class="btn btn-primary" onclick="Dashboard.showInboundModal()">📥 快捷入库</button>
      </div>

      ${(unstocked.length > 0 || lowStock.length > 0) ? `
      <div class="card">
        <div class="card-title" style="color:var(--warning)">⚠️ 需要处理的商品</div>
        <table class="data-table">
          <thead><tr><th>商品</th><th>SKU</th><th>状态</th><th>当前库存</th><th>预警线</th><th>供应商</th></tr></thead>
          <tbody>
            ${unstocked.map(p => `<tr>
              <td>${Utils.escapeHtml(p.name)}</td>
              <td>${Utils.escapeHtml(p.sku || '-')}</td>
              <td><span style="color:var(--text-secondary);font-weight:600">待入库</span></td>
              <td style="color:var(--text-secondary)">0</td>
              <td>${p.low_stock_alert}</td>
              <td>${Utils.escapeHtml(p.supplier_name || '-')}</td>
            </tr>`).join('')}
            ${lowStock.map(p => `<tr>
              <td>${Utils.escapeHtml(p.name)}</td>
              <td>${Utils.escapeHtml(p.sku || '-')}</td>
              <td><span style="color:${p.total_stock === 0 ? 'var(--danger)' : 'var(--warning)'};font-weight:600">${p.total_stock === 0 ? '已售空' : '低库存'}</span></td>
              <td style="color:${p.total_stock === 0 ? 'var(--danger)' : 'var(--warning)'};font-weight:600">${p.total_stock}</td>
              <td>${p.low_stock_alert}</td>
              <td>-</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>` : '<div class="card"><p style="color:var(--success);text-align:center;padding:20px">✅ 所有商品库存充足</p></div>'}

      <div class="card">
        <div class="card-title">📋 最近操作</div>
        ${recentLogs.length === 0 ? '<p style="color:var(--text-secondary);text-align:center;padding:20px">暂无记录</p>' : `
        <table class="data-table">
          <thead><tr><th>时间</th><th>商品</th><th>类型</th><th>数量</th><th>备注</th></tr></thead>
          <tbody>
            ${recentLogs.map(l => {
              const typeLabel = {'in':'入库','out':'出库','transfer':'调拨','adjust':'盘点'}[l.type] || l.type;
              return `<tr>
                <td>${l.created_at}</td><td>${Utils.escapeHtml(l.product_name)}</td>
                <td>${typeLabel}</td>
                <td style="color:${l.quantity_change >= 0 ? 'var(--success)' : 'var(--danger)'}">${l.quantity_change > 0 ? '+' : ''}${l.quantity_change}</td>
                <td>${Utils.escapeHtml(l.note || '')}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>`}
      </div>`;
  },

  showInboundModal() {
    const products = DB.getProducts();
    const locations = DB.getLocations();
    const suppliers = DB.getSuppliers();

    const productOptions = products.map(p =>
      `<option value="${p.id}" data-supplier="${p.supplier_id || ''}">${Utils.escapeHtml(p.name)}${p.sku ? ' (' + Utils.escapeHtml(p.sku) + ')' : ''}</option>`
    ).join('');

    const locationOptions = locations.map(l =>
      `<option value="${l.id}" data-shelf="${l.shelf_count || 3}">${Utils.escapeHtml(l.name)} (${l.type === 'store' ? '店面' : '仓库'}, ${l.shelf_count || 3}层)</option>`
    ).join('');

    const supplierMap = {};
    suppliers.forEach(s => { supplierMap[s.id] = s.name; });
    this._supplierMap = supplierMap;

    App.openModal(`
      <div class="modal-header"><span class="modal-title">📥 快捷入库</span><button class="modal-close" onclick="App.closeModal()">×</button></div>
      <form onsubmit="Dashboard.doInbound(event)">
        <div class="form-row">
          <div class="form-group" style="flex:2">
            <label class="form-label">商品 <span style="color:var(--danger)">*</span></label>
            <select class="form-input" name="product" required onchange="Dashboard.onProductChange(this)">
              <option value="">-- 请选择商品 --</option>
              ${productOptions}
            </select>
          </div>
          <div class="form-group" style="flex:1">
            <label class="form-label">数量 <span style="color:var(--danger)">*</span></label>
            <input class="form-input" type="number" name="quantity" min="1" value="1" required placeholder="入库件数">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group" style="flex:1">
            <label class="form-label">供应商</label>
            <input class="form-input" name="supplier_display" id="inbound-supplier-display" readonly style="background:var(--bg-secondary);color:var(--text-secondary)" placeholder="选商品后自动带出">
            <input type="hidden" name="supplier_id" id="inbound-supplier-id">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group" style="flex:2">
            <label class="form-label">入库货位 <span style="color:var(--danger)">*</span></label>
            <select class="form-input" name="location" required onchange="Dashboard.onLocationChange(this)">
              <option value="">-- 请选择货位 --</option>
              ${locationOptions}
            </select>
          </div>
          <div class="form-group" style="flex:1">
            <label class="form-label">货架层号 <span style="color:var(--danger)">*</span></label>
            <input class="form-input" type="number" name="layer" id="inbound-layer" min="1" value="1" required placeholder="层号">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group" style="flex:1">
            <label class="form-label">备注</label>
            <input class="form-input" name="note" placeholder="批次号/采购单号（选填）">
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">
          <button type="button" class="btn" onclick="App.closeModal()">取消</button>
          <button type="submit" class="btn btn-primary">确认入库</button>
        </div>
      </form>`);
  },

  onProductChange(selectEl) {
    const supplierId = selectEl.selectedOptions[0]?.dataset?.supplier || '';
    document.getElementById('inbound-supplier-id').value = supplierId;
    const name = supplierId ? (this._supplierMap[parseInt(supplierId)] || '未知供应商') : '';
    document.getElementById('inbound-supplier-display').value = name;
  },

  onLocationChange(selectEl) {
    const shelfCount = parseInt(selectEl.selectedOptions[0]?.dataset?.shelf) || 3;
    const layerInput = document.getElementById('inbound-layer');
    layerInput.max = shelfCount;
    if (parseInt(layerInput.value) > shelfCount) layerInput.value = shelfCount;
  },

  doInbound(event) {
    event.preventDefault();
    const f = event.target;
    const productId = parseInt(f.product.value);
    const locationId = parseInt(f.location.value);
    const layer = parseInt(f.layer.value);
    const quantity = parseInt(f.quantity.value);
    const note = f.note.value.trim();

    if (!productId || !locationId || !layer || !quantity || quantity <= 0) {
      Utils.showToast('请填写所有必填项', 'error');
      return;
    }

    DB.addStockIn(productId, locationId, layer, quantity, note || '快捷入库');
    Utils.showToast(`成功入库 ${quantity} 件`, 'success');
    App.closeModal();
    this.render(); // 刷新仪表盘
  },
};
