// store-manager/js/shelf-view.js

const ShelfView = {
  show(location) {
    const inventory = DB.getInventoryByLocation(location.id);

    const layers = {};
    for (let i = 1; i <= location.shelf_count; i++) layers[i] = [];
    inventory.forEach(item => {
      if (layers[item.shelf_layer]) layers[item.shelf_layer].push(item);
      else layers[item.shelf_layer] = [item];
    });

    let facadeHtml = '';
    for (let layer = location.shelf_count; layer >= 1; layer--) {
      const items = layers[layer] || [];
      facadeHtml += `
        <div class="shelf-layer">
          <div class="shelf-layer-title">第 ${layer} 层 (${items.length} 种商品)</div>
          <div class="shelf-items">`;
      if (items.length === 0) {
        facadeHtml += '<span style="color:var(--text-secondary);font-size:12px;padding:12px">空</span>';
      } else {
        items.forEach(item => {
          const cls = item.quantity === 0 ? 'empty' : 'has-quantity';
          facadeHtml += `<div class="shelf-item ${cls}" onclick="ShelfView.itemDetail(${item.product_id})">
            <div style="font-weight:600">${Utils.escapeHtml(item.product_name)}</div>
            <div style="font-size:10px;color:var(--text-secondary)">${Utils.escapeHtml(item.sku || '')}</div>
            <div style="font-size:11px;margin-top:2px">${item.quantity} 件</div>
            <div style="font-size:10px;color:var(--text-secondary)">¥${(item.retail_price || 0).toFixed(2)}</div>
          </div>`;
        });
      }
      facadeHtml += `</div></div>`;
    }

    const invTotal = inventory.reduce((s, i) => s + i.quantity, 0);
    const invTypes = inventory.length;
    const emptySlots = inventory.filter(i => i.quantity === 0).length;

    App.openModal(`
      <div class="modal-header">
        <span class="modal-title">🗄️ ${Utils.escapeHtml(location.name)} — ${location.type === 'store' ? '货架区' : '仓库区'}</span>
        <button class="modal-close" onclick="App.closeModal()">×</button>
      </div>
      <div style="display:flex;gap:16px;margin-bottom:16px;font-size:13px;color:var(--text-secondary)">
        <span>📦 ${invTypes} 种商品</span><span>📋 总计 ${invTotal} 件</span>
        ${emptySlots > 0 ? `<span style="color:var(--danger)">⚠️ ${emptySlots} 个售空</span>` : ''}
      </div>
      <div style="display:flex;gap:8px;margin-bottom:12px">
        <button class="btn btn-sm btn-primary" onclick="ShelfView.addToLocation(${location.id})">+ 添加商品到此位置</button>
        <button class="btn btn-sm" onclick="ShelfView.quickIn(${location.id})">📥 快速入库</button>
        <button class="btn btn-sm" onclick="ShelfView.quickOut(${location.id})">📤 快速出库</button>
      </div>
      <div class="shelf-facade">${facadeHtml}</div>`);
  },

  itemDetail(productId) {
    const product = DB.getProduct(productId);
    const totalStock = DB.getTotalStock(productId);
    const locations = DB.getInventoryByProduct(productId);

    const locId = locations[0]?.location_id;
    let backAction = locId ? `onclick="App.closeModal();ShelfView.show(DB.getLocations().find(l=>l.id===${locId}))"` : 'onclick="App.closeModal()"';

    App.openModal(`
      <div class="modal-header">
        <span class="modal-title">📦 ${Utils.escapeHtml(product.name)}</span>
        <button class="modal-close" ${backAction}>← 返回货架</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px;margin-bottom:16px">
        <div><strong>SKU:</strong> ${Utils.escapeHtml(product.sku || '-')}</div>
        <div><strong>品牌:</strong> ${Utils.escapeHtml(product.brand || '-')}</div>
        <div><strong>型号:</strong> ${Utils.escapeHtml(product.model || '-')}</div>
        <div><strong>分类:</strong> ${Utils.escapeHtml(product.category || '-')}</div>
        <div><strong>进价:</strong> ¥${(product.cost_price || 0).toFixed(2)}</div>
        <div><strong>售价:</strong> ¥${(product.retail_price || 0).toFixed(2)}</div>
        <div><strong>总库存:</strong> <span style="color:${totalStock === 0 ? 'var(--danger)' : 'var(--success)'};font-weight:600">${totalStock}</span></div>
        <div><strong>预警线:</strong> ${product.low_stock_alert}</div>
      </div>
      <div class="card-title">📋 存放位置</div>
      <table class="data-table">
        <thead><tr><th>位置</th><th>层</th><th>数量</th><th>操作</th></tr></thead>
        <tbody>
          ${locations.map(l => `<tr>
            <td>${Utils.escapeHtml(l.location_name)} (${l.location_type === 'store' ? '货架' : '仓库'})</td>
            <td>第${l.shelf_layer}层</td>
            <td>${l.quantity}</td>
            <td>
              <button class="btn btn-sm" onclick="Inventory.adjustStock(${productId}, ${l.location_id}, ${l.shelf_layer}, ${l.quantity})">调整</button>
            </td>
          </tr>`).join('')}
          ${locations.length === 0 ? '<tr><td colspan="4" style="text-align:center;color:var(--text-secondary)">未分配到任何位置</td></tr>' : ''}
        </tbody>
      </table>
    `);
  },

  addToLocation(locationId) {
    const location = DB.getLocations().find(l => l.id === locationId);
    const products = DB.getProducts();
    App.openModal(`
      <div class="modal-header">
        <span class="modal-title">添加商品到 ${Utils.escapeHtml(location?.name || '')}</span>
        <button class="modal-close" onclick="App.closeModal()">×</button>
      </div>
      <form onsubmit="ShelfView.doAdd(event, ${locationId})">
        <div class="form-row">
          <div class="form-group"><label class="form-label">商品</label>
            <select class="form-select" name="product_id" required>
              <option value="">请选择商品</option>
              ${products.map(p => `<option value="${p.id}">${Utils.escapeHtml(p.name)} (${Utils.escapeHtml(p.sku || '')})</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label class="form-label">第几层</label>
            <input class="form-input" type="number" name="layer" min="1" max="${location?.shelf_count || 5}" value="1" required>
          </div>
          <div class="form-group"><label class="form-label">数量</label>
            <input class="form-input" type="number" name="qty" min="1" value="1" required>
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">
          <button type="button" class="btn" onclick="App.closeModal()">取消</button>
          <button type="submit" class="btn btn-primary">添加</button>
        </div>
      </form>
    `);
  },

  doAdd(event, locationId) {
    event.preventDefault();
    const f = event.target;
    const productId = parseInt(f.product_id.value);
    const layer = parseInt(f.layer.value);
    const qty = parseInt(f.qty.value);
    DB.setInventory(productId, locationId, layer, qty);
    DB.addLog({ product_id: productId, type: 'in', quantity_change: qty, to_location_id: locationId, to_layer: layer, note: '添加到货架位置' });
    Utils.showToast('已添加', 'success');
    const location = DB.getLocations().find(l => l.id === locationId);
    if (location) this.show(location);
    else App.closeModal();
  },

  quickIn(locationId) {
    const location = DB.getLocations().find(l => l.id === locationId);
    App.openModal(`
      <div class="modal-header"><span class="modal-title">📥 快速入库 — ${Utils.escapeHtml(location?.name || '')}</span><button class="modal-close" onclick="App.closeModal()">×</button></div>
      <form onsubmit="ShelfView.doQuickIn(event, ${locationId})">
        <div class="form-row">
          <div class="form-group"><label class="form-label">商品</label><select class="form-select" name="pid">${DB.getProducts().map(p => `<option value="${p.id}">${Utils.escapeHtml(p.name)}</option>`).join('')}</select></div>
          <div class="form-group"><label class="form-label">层</label><input class="form-input" type="number" name="layer" min="1" max="${location?.shelf_count||5}" value="1"></div>
          <div class="form-group"><label class="form-label">数量</label><input class="form-input" type="number" name="qty" min="1" value="1" required></div>
        </div>
        <button type="submit" class="btn btn-primary" style="margin-top:8px">确认入库</button>
      </form>`);
  },

  doQuickIn(event, locationId) {
    event.preventDefault();
    const f = event.target;
    const pid = parseInt(f.pid.value), layer = parseInt(f.layer.value), qty = parseInt(f.qty.value);
    const cur = DB.queryOne('SELECT quantity FROM inventory WHERE product_id=? AND location_id=? AND shelf_layer=?', [pid, locationId, layer]);
    DB.setInventory(pid, locationId, layer, (cur?.quantity || 0) + qty);
    DB.addLog({ product_id: pid, type: 'in', quantity_change: qty, to_location_id: locationId, to_layer: layer, note: '快速入库' });
    Utils.showToast(`已入库 +${qty}`, 'success');
    const loc = DB.getLocations().find(l => l.id === locationId);
    if (loc) this.show(loc); else App.closeModal();
  },

  quickOut(locationId) {
    const location = DB.getLocations().find(l => l.id === locationId);
    const inv = DB.getInventoryByLocation(locationId);
    App.openModal(`
      <div class="modal-header"><span class="modal-title">📤 快速出库 — ${Utils.escapeHtml(location?.name || '')}</span><button class="modal-close" onclick="App.closeModal()">×</button></div>
      <form onsubmit="ShelfView.doQuickOut(event, ${locationId})">
        <div class="form-row">
          <div class="form-group"><label class="form-label">商品</label>
            <select class="form-select" name="pid" onchange="ShelfView.onQuickOutProductChange(this)">
              ${inv.map(i => `<option value="${i.product_id}" data-layer="${i.shelf_layer}" data-qty="${i.quantity}">${Utils.escapeHtml(i.product_name)} — 第${i.shelf_layer}层 (${i.quantity}件)</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label class="form-label">层</label>
            <input class="form-input" type="number" name="layer" id="quickout-layer" min="1" max="${location?.shelf_count||5}" value="1" oninput="ShelfView.validateQuickOutLayer(this, ${location?.shelf_count||5})" required>
          </div>
          <div class="form-group"><label class="form-label">数量</label>
            <input class="form-input" type="number" name="qty" id="quickout-qty" min="1" value="1" required>
          </div>
        </div>
        <button type="submit" class="btn btn-primary" style="margin-top:8px">确认出库</button>
      </form>`);

    // 自动选中第一个选项的层号
    if (inv.length > 0) {
      setTimeout(() => {
        const layerInput = document.getElementById('quickout-layer');
        const firstOption = inv[0];
        if (layerInput && firstOption) layerInput.value = firstOption.shelf_layer;
      }, 0);
    }
  },

  onQuickOutProductChange(selectEl) {
    const option = selectEl.selectedOptions[0];
    if (!option) return;
    const layer = option.dataset.layer;
    const qty = option.dataset.qty;
    if (layer) {
      const layerInput = document.getElementById('quickout-layer');
      if (layerInput) layerInput.value = layer;
    }
    // 设置数量上限提示
    const qtyInput = document.getElementById('quickout-qty');
    if (qtyInput && qty) {
      qtyInput.max = qty;
      if (parseInt(qtyInput.value) > parseInt(qty)) qtyInput.value = qty;
    }
  },

  validateQuickOutLayer(input, maxLayer) {
    let val = parseInt(input.value);
    if (isNaN(val) || val < 1) input.value = 1;
    else if (val > maxLayer) input.value = maxLayer;
  },

  doQuickOut(event, locationId) {
    event.preventDefault();
    const f = event.target;
    const pid = parseInt(f.pid.value), layer = parseInt(f.layer.value), qty = parseInt(f.qty.value);

    if (!pid || !layer || !qty || qty <= 0) {
      Utils.showToast('请填写所有必填项', 'error');
      return;
    }

    const cur = DB.queryOne('SELECT quantity FROM inventory WHERE product_id=? AND location_id=? AND shelf_layer=?', [pid, locationId, layer]);
    const available = cur?.quantity || 0;

    if (qty > available) {
      Utils.showToast(`库存不足：第${layer}层仅有 ${available} 件，无法出库 ${qty} 件`, 'error');
      return;
    }

    const newQty = available - qty;
    DB.setInventory(pid, locationId, layer, newQty);
    DB.addLog({ product_id: pid, type: 'out', quantity_change: -qty, from_location_id: locationId, from_layer: layer, note: '快速出库' });
    Utils.showToast(`已出库 -${qty} 件（第${layer}层剩余 ${newQty} 件）`, 'success');
    const loc = DB.getLocations().find(l => l.id === locationId);
    if (loc) this.show(loc); else App.closeModal();
    if (App.currentPage === 'dashboard') Dashboard.render();
  }
};
