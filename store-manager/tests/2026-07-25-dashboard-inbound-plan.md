# 仪表盘修正 + 简易入库 — 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 区分仪表盘"未入库/售空/低库存"三种状态，新增快捷入库弹窗入口

**Architecture:** 数据层（db.js）新增 `getUnstockedProducts()` + `addStockIn()`，修正 `getStats()` 的 outOfStock 口径；展示层（dashboard.js）新增 KPI 卡片和入库弹窗。不改 HTML/CSS。

**Tech Stack:** 原生 JS + SQLite WASM (sql.js)，浏览器端运行

**Spec:** `tests/2026-07-25-dashboard-inbound-design.md`

---

### Task 1: db.js — 修正 getStats() + 新增 getUnstockedProducts()

**Files:**
- Modify: `js/db.js:356-366` (getStats 函数)
- Modify: `js/db.js:304-314` 附近 (新增 getUnstockedProducts)
- Modify: `js/db.js:382-392` (export 对象)

- [ ] **Step 1: 重写 `getStats()`，拆分为 unstocked / outOfStock**

定位到 `js/db.js` 第 356 行的 `getStats()` 函数（在 `// ---- 统计 ----` 注释下方）。将整个函数体替换为：

```javascript
  function getStats() {
    const totalProducts = queryOne('SELECT COUNT(*) as count FROM products WHERE is_active = 1').count;
    const totalLocations = queryOne('SELECT COUNT(*) as count FROM locations').count;
    const totalStock = queryOne('SELECT COALESCE(SUM(quantity), 0) as total FROM inventory').total;

    // 未入库：商品已建档但 inventory 表无任何记录
    const unstocked = query(`
      SELECT p.id FROM products p LEFT JOIN inventory i ON p.id = i.product_id
      WHERE p.is_active = 1 GROUP BY p.id HAVING COUNT(i.product_id) = 0
    `).length;

    // 售空：inventory 表有记录但总量归零
    const outOfStock = query(`
      SELECT p.id FROM products p
      INNER JOIN inventory i ON p.id = i.product_id
      WHERE p.is_active = 1 GROUP BY p.id HAVING SUM(i.quantity) = 0
    `).length;

    const lowStock = getLowStockProducts().length;
    return { totalProducts, totalLocations, totalStock, unstocked, outOfStock, lowStock };
  }
```

- [ ] **Step 2: 在 `getLowStockProducts()` 下方新增 `getUnstockedProducts()`**

在 `js/db.js` 第 313 行（`getLowStockProducts` 函数的结束 `;` 之后，`// ---- 日志相关 ----` 注释之前）插入：

```javascript

  function getUnstockedProducts() {
    return query(`
      SELECT p.id, p.name, p.sku, p.low_stock_alert,
             s.name as supplier_name
      FROM products p
      LEFT JOIN inventory i ON p.id = i.product_id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE p.is_active = 1
      GROUP BY p.id
      HAVING COUNT(i.product_id) = 0
      ORDER BY p.name
    `);
  }
```

- [ ] **Step 3: 在 return 导出对象中添加 `getUnstockedProducts`**

在 `js/db.js` 第 387 行 `getLowStockProducts,` 下方插入一行：

```javascript
    getUnstockedProducts,
```

- [ ] **Step 4: 验证 — 浏览器控制台检查**

启动服务器后，打开浏览器控制台执行：

```javascript
DB.getStats()
// 预期返回 { totalProducts, totalLocations, totalStock, unstocked, outOfStock, lowStock }
// unstocked + outOfStock 应等于之前旧 outOfStock 的值（如果存在售空商品）
// 如果从未入库过任何商品，则 unstocked = totalProducts, outOfStock = 0

DB.getUnstockedProducts()
// 预期返回未入库商品数组，含 name/sku/supplier_name
```

---

### Task 2: dashboard.js — KPI 卡片 + 补货列表改造

**Files:**
- Modify: `js/dashboard.js:3-57` (整个 render 函数)

- [ ] **Step 1: 替换 `Dashboard.render()` — KPI 卡片区**

将 `js/dashboard.js` 第 3-57 行整个 `render()` 函数替换为：

```javascript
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
        <div class="stat-card ${stats.unstocked > 0 ? '' : ''}" style="${stats.unstocked > 0 ? 'border-left: 3px solid var(--text-secondary)' : ''}">
          <div class="stat-value" style="color:var(--text-secondary)">${stats.unstocked}</div><div class="stat-label">待入库</div>
        </div>
        <div class="stat-card ${stats.outOfStock > 0 ? 'danger' : ''}">
          <div class="stat-value">${stats.outOfStock}</div><div class="stat-label">已售空</div>
        </div>
        <div class="stat-card ${stats.lowStock > 0 ? 'warning' : ''}">
          <div class="stat-value">${stats.lowStock}</div><div class="stat-label">低库存预警</div>
        </div>
      </div>

      <!-- 快捷入库按钮 -->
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
```

- [ ] **Step 2: 验证 — 浏览器查看仪表盘**

启动服务器，浏览器打开仪表盘：
- 应看到 6 个 KPI 卡片（新增"待入库"）
- "快捷入库"按钮出现在 KPI 下方
- 未入库商品显示灰色"待入库"标签
- 低库存/售空商品显示红色/橙色标签

---

### Task 3: db.js — 新增 addStockIn()

**Files:**
- Modify: `js/db.js`（在日志相关区域新增函数）
- Modify: `js/db.js:382-392`（export 对象）

- [ ] **Step 1: 新增 `addStockIn()` 函数**

在 `js/db.js` 第 323 行（`addLog` 函数结束的 `}` 之后，`// ---- 供应商相关 ----` 注释之前）插入：

```javascript

  function addStockIn(productId, locationId, layer, quantity, note) {
    // 更新或插入 inventory 记录（同货位同层则累加）
    const existing = queryOne(
      'SELECT id, quantity FROM inventory WHERE product_id=? AND location_id=? AND shelf_layer=?',
      [productId, locationId, layer]
    );
    if (existing) {
      run('UPDATE inventory SET quantity = quantity + ?, updated_at = datetime(\'now\',\'localtime\') WHERE id = ?',
        [quantity, existing.id]);
    } else {
      run('INSERT INTO inventory (product_id, location_id, shelf_layer, quantity) VALUES (?, ?, ?, ?)',
        [productId, locationId, layer, quantity]);
    }

    // 写入不可变审计日志
    addLog({
      product_id: productId,
      type: 'in',
      quantity_change: quantity,
      to_location_id: locationId,
      to_layer: layer,
      note: note || '快捷入库'
    });
  }
```

- [ ] **Step 2: 在 return 导出对象中添加 `addStockIn`**

在 `js/db.js` 第 387 行 `getUnstockedProducts,`（Task 1 已插入）下方插入：

```javascript
    addStockIn,
```

- [ ] **Step 3: 验证 — 浏览器控制台测试**

```javascript
// 先查一个商品和一个货位
const prods = DB.getProducts();
const locs = DB.getLocations();
const pid = prods[0].id;
const lid = locs[0].id;

// 入库 10 件
DB.addStockIn(pid, lid, 1, 10, '测试入库');

// 验证 inventory 记录
DB.getInventoryByProduct(pid);
// 预期出现 { product_id: pid, location_id: lid, shelf_layer: 1, quantity: 10 }

// 验证日志记录
DB.getLogs(1);
// 预期第一条为 type='in', quantity_change=10

// 再次入库同货位同层 5 件
DB.addStockIn(pid, lid, 1, 5, '追加入库');
// quantity 应变为 15
```

---

### Task 4: dashboard.js — 快捷入库弹窗

**Files:**
- Modify: `js/dashboard.js`（在 render 函数之后新增方法）

- [ ] **Step 1: 新增 `showInboundModal()` 弹窗方法**

在 `js/dashboard.js` 的 `Dashboard` 对象末尾（`render()` 的 `},` 之后，`};` 之前）插入：

```javascript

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

    // 存储 supplier map 供 onProductChange 使用
    this._supplierMap = supplierMap;
    this._products = products;
  },
```

- [ ] **Step 2: 新增 `onProductChange()` 和 `onLocationChange()` 辅助方法**

在上述方法之后继续插入：

```javascript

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
```

- [ ] **Step 3: 新增 `doInbound()` 提交处理方法**

继续插入：

```javascript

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
```

- [ ] **Step 4: 验证 — 浏览器端到端测试**

1. 打开仪表盘，点击"快捷入库"按钮
2. 选择一个商品 → 供应商应自动带出
3. 选择一个货位 → 层号上限应为该货位 shelf_count
4. 输入数量 10，点击"确认入库"
5. 仪表盘刷新 → 该商品的库存状态应从"待入库"变为正常或低库存
6. 库存数量卡片应增加 10
7. 最近操作列表应出现该入库记录

---

## 自检

- [x] Spec 覆盖：4 个 Task 完整覆盖 design.md 所有需求
- [x] 无占位符：所有步骤含完整代码
- [x] 类型一致性：`getUnstockedProducts`/`addStockIn`/`showInboundModal` 命名在 db.js 和 dashboard.js 中一致
- [x] 标准对齐：§1.1 商品/库存分离、§1.5 入库关联供应商、§4.2 COALESCE、§6.1 KPI 排序、§6.3 即时反馈
