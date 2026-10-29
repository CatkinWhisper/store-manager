# 电动工具商店库存可视化管理系统 — 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个浏览器本地运行的电动工具商店库存可视化管理系统，支持拖拽建模、2D 俯视图+立面展开、SQLite 本地存储、数据导出导入。

**Architecture:** 纯静态 HTML/JS/CSS 应用，sql.js (SQLite WASM) 作为浏览器内数据库，Canvas 2D 渲染商店平面图，无后端无构建工具，浏览器直接打开 index.html 即用。

**Tech Stack:** HTML5, CSS3, Vanilla JS (ES6+), Canvas 2D API, sql.js 1.10+, OPFS (Origin Private File System) 持久化

---

## 文件结构

```
D:\AI\CURSOR\Project\second-cc\store-manager\
├── index.html                  ← 入口页面，加载所有资源
├── css\
│   └── style.css               ← 全局样式（~300行）
├── js\
│   ├── app.js                  ← 主入口、Tab导航、初始化
│   ├── db.js                   ← 数据库初始化、表创建、通用查询
│   ├── product-manager.js      ← 商品CRUD + 列表UI
│   ├── store-editor.js         ← 拖拽建模编辑器
│   ├── store-view.js           ← 2D俯视图 Canvas渲染
│   ├── shelf-view.js           ← 货架立面展开（模态弹窗）
│   ├── inventory.js            ← 入库/出库/调拨操作
│   ├── dashboard.js            ← 首页仪表盘
│   ├── export-import.js        ← 数据导出/导入
│   └── utils.js                ← 工具函数（日期格式化、DOM辅助等）
├── lib\
│   ├── sql-wasm.js             ← sql.js JS胶水层
│   └── sql-wasm.wasm           ← SQLite WASM二进制
└── README.md
```

---

### Task 1: 项目脚手架 + sql.js 环境

**Files:**
- Create: `store-manager/index.html`
- Create: `store-manager/css/style.css`
- Create: `store-manager/js/utils.js`
- Create: `store-manager/lib/` (下载 sql.js)
- Create: `store-manager/README.md`

- [ ] **Step 1: 创建目录结构**

```powershell
New-Item -ItemType Directory -Force -Path "D:\AI\CURSOR\Project\second-cc\store-manager\css"
New-Item -ItemType Directory -Force -Path "D:\AI\CURSOR\Project\second-cc\store-manager\js"
New-Item -ItemType Directory -Force -Path "D:\AI\CURSOR\Project\second-cc\store-manager\lib"
```

- [ ] **Step 2: 下载 sql.js 文件到 lib/**

使用 curl 下载 CDN 上的 sql.js 文件：

```powershell
curl -L -o "D:\AI\CURSOR\Project\second-cc\store-manager\lib\sql-wasm.js" "https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.0/sql-wasm.js"
curl -L -o "D:\AI\CURSOR\Project\second-cc\store-manager\lib\sql-wasm.wasm" "https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.0/sql-wasm.wasm"
```

- [ ] **Step 3: 创建 utils.js 工具函数**

```javascript
// store-manager/js/utils.js

const Utils = {
  /** 格式化日期为本地字符串 "2026-07-23 14:30:00" */
  formatDateTime(date) {
    const d = date || new Date();
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  },

  /** 安全的HTML转义 */
  escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },

  /** DOM创建辅助 */
  el(tag, attrs = {}, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'className') e.className = v;
      else if (k === 'innerHTML') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2).toLowerCase(), v);
      else e.setAttribute(k, v);
    }
    children.forEach(c => {
      if (typeof c === 'string') e.appendChild(document.createTextNode(c));
      else if (c instanceof Node) e.appendChild(c);
    });
    return e;
  },

  /** 显示简短通知 */
  showToast(msg, type = 'info') {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.className = `toast toast-${type} show`;
    setTimeout(() => toast.className = 'toast', 2000);
  },

  /** 确认对话框 */
  async confirm(msg) {
    return window.confirm(msg);
  }
};
```

- [ ] **Step 4: 创建 style.css 全局样式**

```css
/* store-manager/css/style.css */

:root {
  --bg: #f5f5f5;
  --bg-card: #ffffff;
  --text: #333333;
  --text-secondary: #666666;
  --accent: #2563eb;
  --accent-hover: #1d4ed8;
  --danger: #dc2626;
  --warning: #f59e0b;
  --success: #16a34a;
  --border: #e5e7eb;
  --shadow: 0 1px 3px rgba(0,0,0,0.1);
  --radius: 6px;
}

* { margin: 0; padding: 0; box-sizing: border-box; }

body {
  font-family: "Microsoft YaHei", "PingFang SC", sans-serif;
  background: var(--bg);
  color: var(--text);
  min-height: 100vh;
}

/* 顶部导航栏 */
.navbar {
  display: flex; align-items: center; gap: 4px;
  background: var(--bg-card); padding: 0 16px;
  border-bottom: 1px solid var(--border); height: 48px;
  box-shadow: var(--shadow); position: sticky; top: 0; z-index: 100;
}
.navbar .logo { font-size: 16px; font-weight: 700; margin-right: 24px; color: var(--accent); }
.nav-tab {
  padding: 12px 16px; border: none; background: none;
  cursor: pointer; font-size: 14px; color: var(--text-secondary);
  border-bottom: 2px solid transparent; transition: all 0.15s;
}
.nav-tab:hover { color: var(--text); }
.nav-tab.active { color: var(--accent); border-bottom-color: var(--accent); font-weight: 600; }

/* 主内容区 */
.main-content { max-width: 1400px; margin: 0 auto; padding: 16px; }
.page { display: none; }
.page.active { display: block; }

/* 卡片 */
.card {
  background: var(--bg-card); border-radius: var(--radius);
  padding: 16px; box-shadow: var(--shadow); margin-bottom: 16px;
}
.card-title { font-size: 15px; font-weight: 600; margin-bottom: 12px; }

/* 按钮 */
.btn {
  padding: 6px 14px; border: 1px solid var(--border); border-radius: var(--radius);
  background: var(--bg-card); cursor: pointer; font-size: 13px;
  transition: all 0.15s; display: inline-flex; align-items: center; gap: 4px;
}
.btn:hover { background: #f0f0f0; }
.btn-primary { background: var(--accent); color: #fff; border-color: var(--accent); }
.btn-primary:hover { background: var(--accent-hover); }
.btn-danger { background: var(--danger); color: #fff; border-color: var(--danger); }
.btn-sm { padding: 3px 10px; font-size: 12px; }

/* 表单 */
.form-group { margin-bottom: 12px; }
.form-label { display: block; font-size: 13px; font-weight: 500; margin-bottom: 4px; color: var(--text-secondary); }
.form-input, .form-select {
  width: 100%; padding: 7px 10px; border: 1px solid var(--border);
  border-radius: var(--radius); font-size: 13px; font-family: inherit;
}
.form-input:focus, .form-select:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 2px rgba(37,99,235,0.1); }
.form-row { display: flex; gap: 12px; }
.form-row > * { flex: 1; }

/* 表格 */
.data-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.data-table th { text-align: left; padding: 8px 10px; background: #f9fafb; border-bottom: 2px solid var(--border); font-weight: 600; color: var(--text-secondary); }
.data-table td { padding: 7px 10px; border-bottom: 1px solid var(--border); }
.data-table tr:hover td { background: #f9fafb; }

/* Toast通知 */
.toast {
  position: fixed; top: 60px; right: 20px; z-index: 9999;
  padding: 10px 20px; border-radius: var(--radius); font-size: 13px;
  color: #fff; opacity: 0; transform: translateX(20px);
  transition: all 0.3s; pointer-events: none;
}
.toast.show { opacity: 1; transform: translateX(0); }
.toast-info { background: var(--accent); }
.toast-success { background: var(--success); }
.toast-error { background: var(--danger); }

/* 模态弹窗 */
.modal-overlay {
  display: none; position: fixed; inset: 0; z-index: 1000;
  background: rgba(0,0,0,0.4); justify-content: center; align-items: center;
}
.modal-overlay.show { display: flex; }
.modal {
  background: var(--bg-card); border-radius: 8px; padding: 24px;
  max-width: 800px; max-height: 80vh; overflow-y: auto;
  box-shadow: 0 8px 30px rgba(0,0,0,0.15); width: 90%;
}
.modal-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.modal-title { font-size: 17px; font-weight: 600; }
.modal-close { background: none; border: none; font-size: 20px; cursor: pointer; color: var(--text-secondary); }

/* 工具面板 */
.tool-panel {
  display: flex; flex-wrap: wrap; gap: 8px; padding: 12px;
  background: var(--bg-card); border-radius: var(--radius);
  box-shadow: var(--shadow); margin-bottom: 12px;
}
.tool-item {
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  padding: 8px 12px; border: 2px solid var(--border); border-radius: var(--radius);
  cursor: grab; font-size: 12px; transition: all 0.15s; user-select: none;
}
.tool-item:hover { border-color: var(--accent); background: #eff6ff; }
.tool-item:active { cursor: grabbing; }
.tool-item .tool-icon { font-size: 24px; }

/* 搜索框 */
.search-box { display: flex; gap: 8px; align-items: center; }
.search-box .form-input { max-width: 300px; }

/* 仪表盘统计卡片 */
.stat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 20px; }
.stat-card {
  background: var(--bg-card); border-radius: var(--radius);
  padding: 16px; box-shadow: var(--shadow); text-align: center;
}
.stat-card .stat-value { font-size: 28px; font-weight: 700; color: var(--accent); }
.stat-card .stat-label { font-size: 12px; color: var(--text-secondary); margin-top: 4px; }
.stat-card.warning .stat-value { color: var(--warning); }
.stat-card.danger .stat-value { color: var(--danger); }

/* Canvas容器 */
.canvas-container {
  background: var(--bg-card); border-radius: var(--radius);
  box-shadow: var(--shadow); overflow: hidden; position: relative;
}
.canvas-container canvas { display: block; }

/* 货架立面 */
.shelf-facade { display: flex; flex-direction: column; gap: 8px; }
.shelf-layer {
  border: 1px solid var(--border); border-radius: var(--radius);
  padding: 10px; min-height: 60px;
}
.shelf-layer-title { font-size: 12px; color: var(--text-secondary); margin-bottom: 6px; }
.shelf-items { display: flex; flex-wrap: wrap; gap: 6px; }
.shelf-item {
  padding: 6px 10px; border-radius: 4px; font-size: 12px;
  border: 1px solid var(--border); cursor: pointer; transition: all 0.15s;
  min-width: 80px; text-align: center;
}
.shelf-item:hover { border-color: var(--accent); }
.shelf-item.empty { background: #fef2f2; border-color: #fecaca; color: var(--danger); }
.shelf-item.has-quantity { background: #f0fdf4; border-color: #bbf7d0; }

/* 响应式 - 小屏幕提示 */
@media (max-width: 768px) {
  .navbar { overflow-x: auto; }
  .form-row { flex-direction: column; }
}
```

- [ ] **Step 5: 创建 README.md**

```markdown
# 电动工具商店库存管理系统

浏览器本地运行的库存可视化工具。零安装、零配置，双击 index.html 即可使用。

## 使用方法

1. 用浏览器打开 `index.html`
2. 首次使用：进入"建模"页，拖拽搭建商店布局
3. 在"商品"页录入商品信息
4. 在"可视化"页查看库存分布，点击货架查看详情

## 数据导出/导入

- 导出：设置 → 导出数据 → 下载 `.db` 文件
- 导入：设置 → 导入数据 → 选择之前导出的文件

## 技术

- 纯 HTML/CSS/JS，无框架
- SQLite (sql.js WASM) 浏览器内数据库
- Canvas 2D 渲染
```

- [ ] **Step 6: 验证**

打开 `index.html`，确认页面加载无控制台错误，导航栏可见。

---

### Task 2: 数据库层 (db.js)

**Files:**
- Create: `store-manager/js/db.js`

- [ ] **Step 1: 创建 db.js，包含数据库初始化、表创建和基础查询方法**

```javascript
// store-manager/js/db.js

const DB = (() => {
  let db = null;
  const DB_NAME = 'store-data';

  /** 初始化：从OPFS加载已有数据库，或创建新库 */
  async function init() {
    const SQL = await initSqlJs({
      locateFile: file => `lib/${file}`
    });

    // 尝试从OPFS加载已有数据库
    let buffer = null;
    try {
      const root = await navigator.storage.getDirectory();
      const fileHandle = await root.getFileHandle(DB_NAME, { create: false });
      const file = await fileHandle.getFile();
      buffer = new Uint8Array(await file.arrayBuffer());
    } catch (e) {
      // 首次使用，没有已有数据库
    }

    if (buffer && buffer.length > 0) {
      db = new SQL.Database(buffer);
    } else {
      db = new SQL.Database();
    }

    db.run('PRAGMA foreign_keys = ON');
    createTables();
    console.log('DB initialized, tables ready');
    return true;
  }

  /** 创建所有表（IF NOT EXISTS） */
  function createTables() {
    db.run(`
      CREATE TABLE IF NOT EXISTS suppliers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        contact TEXT,
        phone TEXT,
        address TEXT,
        note TEXT
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        sku TEXT UNIQUE,
        category TEXT,
        brand TEXT,
        model TEXT,
        spec TEXT,
        unit TEXT DEFAULT '台',
        cost_price REAL DEFAULT 0,
        retail_price REAL DEFAULT 0,
        has_serial INTEGER DEFAULT 0,
        low_stock_alert INTEGER DEFAULT 5,
        supplier_id INTEGER,
        is_active INTEGER DEFAULT 1,
        note TEXT,
        created_at TEXT DEFAULT (datetime('now','localtime')),
        updated_at TEXT,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS locations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('store','warehouse')),
        pos_x REAL NOT NULL,
        pos_y REAL NOT NULL,
        width REAL NOT NULL,
        height REAL NOT NULL,
        shelf_count INTEGER DEFAULT 3,
        color TEXT DEFAULT '#4B5563',
        note TEXT
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS inventory (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        location_id INTEGER NOT NULL,
        shelf_layer INTEGER NOT NULL CHECK(shelf_layer >= 1),
        quantity INTEGER DEFAULT 0,
        updated_at TEXT DEFAULT (datetime('now','localtime')),
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
        FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE CASCADE,
        UNIQUE(product_id, location_id, shelf_layer)
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS stock_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('in','out','transfer','adjust')),
        quantity_change INTEGER NOT NULL,
        from_location_id INTEGER,
        from_layer INTEGER,
        to_location_id INTEGER,
        to_layer INTEGER,
        note TEXT,
        created_at TEXT DEFAULT (datetime('now','localtime')),
        FOREIGN KEY (product_id) REFERENCES products(id)
      )
    `);
  }

  /** 持久化到OPFS */
  async function save() {
    if (!db) return;
    const data = db.export();
    try {
      const root = await navigator.storage.getDirectory();
      const fileHandle = await root.getFileHandle(DB_NAME, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(data);
      await writable.close();
    } catch (e) {
      console.error('Failed to persist DB:', e);
      // 降级到localStorage
      try {
        const base64 = arrayToBase64(data);
        localStorage.setItem('store-db-backup', base64);
      } catch (e2) {
        console.error('Failed to backup to localStorage:', e2);
      }
    }
  }

  function arrayToBase64(arr) {
    let binary = '';
    for (let i = 0; i < arr.length; i++) binary += String.fromCharCode(arr[i]);
    return btoa(binary);
  }

  /** 自动保存（防抖） */
  let saveTimer = null;
  function autoSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => save(), 500);
  }

  // ---- 通用查询方法 ----

  function run(sql, params = []) {
    db.run(sql, params);
    autoSave();
  }

  function query(sql, params = []) {
    const stmt = db.prepare(sql);
    stmt.bind(params);
    const results = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
  }

  function queryOne(sql, params = []) {
    const results = query(sql, params);
    return results.length > 0 ? results[0] : null;
  }

  function getLastId() {
    return queryOne('SELECT last_insert_rowid() as id').id;
  }

  // ---- 商品相关 ----

  function getProducts(filter = {}) {
    let sql = `SELECT p.*, s.name as supplier_name
               FROM products p LEFT JOIN suppliers s ON p.supplier_id = s.id
               WHERE p.is_active = 1`;
    const params = [];
    if (filter.category) { sql += ' AND p.category = ?'; params.push(filter.category); }
    if (filter.brand) { sql += ' AND p.brand = ?'; params.push(filter.brand); }
    if (filter.search) {
      sql += ' AND (p.name LIKE ? OR p.sku LIKE ? OR p.model LIKE ?)';
      const q = `%${filter.search}%`;
      params.push(q, q, q);
    }
    sql += ' ORDER BY p.name';
    return query(sql, params);
  }

  function getProduct(id) {
    return queryOne('SELECT p.*, s.name as supplier_name FROM products p LEFT JOIN suppliers s ON p.supplier_id = s.id WHERE p.id = ?', [id]);
  }

  function addProduct(data) {
    const fields = ['name','sku','category','brand','model','spec','unit','cost_price','retail_price','has_serial','low_stock_alert','supplier_id','note'];
    const placeholders = fields.map(() => '?').join(',');
    const values = fields.map(f => data[f] !== undefined ? data[f] : null);
    run(`INSERT INTO products (${fields.join(',')}) VALUES (${placeholders})`, values);
    return getLastId();
  }

  function updateProduct(id, data) {
    const sets = [];
    const values = [];
    for (const [k, v] of Object.entries(data)) {
      sets.push(`${k} = ?`);
      values.push(v);
    }
    values.push(id);
    run(`UPDATE products SET ${sets.join(',')}, updated_at = datetime('now','localtime') WHERE id = ?`, values);
  }

  function deleteProduct(id) {
    run('UPDATE products SET is_active = 0 WHERE id = ?', [id]);
  }

  // ---- 位置相关 ----

  function getLocations(type = null) {
    if (type) return query('SELECT * FROM locations WHERE type = ? ORDER BY name', [type]);
    return query('SELECT * FROM locations ORDER BY type, name');
  }

  function addLocation(data) {
    const fields = ['name','type','pos_x','pos_y','width','height','shelf_count','color','note'];
    const placeholders = fields.map(() => '?').join(',');
    const values = fields.map(f => data[f] !== undefined ? data[f] : null);
    run(`INSERT INTO locations (${fields.join(',')}) VALUES (${placeholders})`, values);
    return getLastId();
  }

  function updateLocation(id, data) {
    const sets = [];
    const values = [];
    for (const [k, v] of Object.entries(data)) {
      sets.push(`${k} = ?`);
      values.push(v);
    }
    values.push(id);
    run(`UPDATE locations SET ${sets.join(',')} WHERE id = ?`, values);
  }

  function deleteLocation(id) {
    // 先删除关联库存
    run('DELETE FROM inventory WHERE location_id = ?', [id]);
    run('DELETE FROM locations WHERE id = ?', [id]);
  }

  // ---- 库存相关 ----

  function getInventoryByLocation(locationId) {
    return query(`
      SELECT i.*, p.name as product_name, p.sku, p.brand, p.retail_price
      FROM inventory i JOIN products p ON i.product_id = p.id
      WHERE i.location_id = ? AND p.is_active = 1
      ORDER BY i.shelf_layer, p.name
    `, [locationId]);
  }

  function getInventoryByProduct(productId) {
    return query(`
      SELECT i.*, l.name as location_name, l.type as location_type
      FROM inventory i JOIN locations l ON i.location_id = l.id
      WHERE i.product_id = ?
      ORDER BY l.name, i.shelf_layer
    `, [productId]);
  }

  function getTotalStock(productId) {
    const result = queryOne('SELECT COALESCE(SUM(quantity), 0) as total FROM inventory WHERE product_id = ?', [productId]);
    return result ? result.total : 0;
  }

  function setInventory(productId, locationId, shelfLayer, quantity) {
    const existing = queryOne(
      'SELECT id, quantity FROM inventory WHERE product_id = ? AND location_id = ? AND shelf_layer = ?',
      [productId, locationId, shelfLayer]
    );
    if (existing) {
      if (quantity <= 0) {
        run('DELETE FROM inventory WHERE id = ?', [existing.id]);
      } else {
        run('UPDATE inventory SET quantity = ?, updated_at = datetime(\'now\',\'localtime\') WHERE id = ?', [quantity, existing.id]);
      }
    } else if (quantity > 0) {
      run('INSERT INTO inventory (product_id, location_id, shelf_layer, quantity) VALUES (?, ?, ?, ?)',
        [productId, locationId, shelfLayer, quantity]);
    }
  }

  function getLowStockProducts() {
    return query(`
      SELECT p.id, p.name, p.sku, p.low_stock_alert,
             COALESCE(SUM(i.quantity), 0) as total_stock
      FROM products p LEFT JOIN inventory i ON p.id = i.product_id
      WHERE p.is_active = 1
      GROUP BY p.id
      HAVING total_stock <= p.low_stock_alert
      ORDER BY total_stock ASC
    `);
  }

  // ---- 日志相关 ----

  function addLog(data) {
    const fields = ['product_id','type','quantity_change','from_location_id','from_layer','to_location_id','to_layer','note'];
    const placeholders = fields.map(() => '?').join(',');
    const values = fields.map(f => data[f] !== undefined ? data[f] : null);
    run(`INSERT INTO stock_logs (${fields.join(',')}) VALUES (${placeholders})`, values);
  }

  function getLogs(limit = 100) {
    return query(`
      SELECT l.*, p.name as product_name
      FROM stock_logs l JOIN products p ON l.product_id = p.id
      ORDER BY l.created_at DESC LIMIT ?
    `, [limit]);
  }

  // ---- 供应商相关 ----

  function getSuppliers() {
    return query('SELECT * FROM suppliers ORDER BY name');
  }

  function addSupplier(data) {
    run('INSERT INTO suppliers (name, contact, phone, address, note) VALUES (?, ?, ?, ?, ?)',
      [data.name, data.contact || '', data.phone || '', data.address || '', data.note || '']);
    return getLastId();
  }

  function updateSupplier(id, data) {
    run('UPDATE suppliers SET name=?, contact=?, phone=?, address=?, note=? WHERE id=?',
      [data.name, data.contact, data.phone, data.address, data.note, id]);
  }

  function deleteSupplier(id) {
    run('DELETE FROM suppliers WHERE id = ?', [id]);
  }

  // ---- 统计 ----

  function getStats() {
    const totalProducts = queryOne('SELECT COUNT(*) as count FROM products WHERE is_active = 1').count;
    const totalLocations = queryOne('SELECT COUNT(*) as count FROM locations').count;
    const totalStock = queryOne('SELECT COALESCE(SUM(quantity), 0) as total FROM inventory').total;
    const outOfStock = query(`
      SELECT p.id FROM products p LEFT JOIN inventory i ON p.id = i.product_id
      WHERE p.is_active = 1 GROUP BY p.id HAVING COALESCE(SUM(i.quantity), 0) = 0
    `).length;
    const lowStock = getLowStockProducts().length;
    return { totalProducts, totalLocations, totalStock, outOfStock, lowStock };
  }

  // ---- 导出/导入 ----

  function exportDatabase() {
    return db.export();
  }

  function importDatabase(buffer) {
    db.close();
    const SQL = window.initSqlJs; // 需要已初始化
    db = new SQL.Database(new Uint8Array(buffer));
    db.run('PRAGMA foreign_keys = ON');
    autoSave();
  }

  return {
    init, save, run, query, queryOne,
    getProducts, getProduct, addProduct, updateProduct, deleteProduct,
    getLocations, addLocation, updateLocation, deleteLocation,
    getInventoryByLocation, getInventoryByProduct, getTotalStock, setInventory,
    getLowStockProducts,
    addLog, getLogs,
    getSuppliers, addSupplier, updateSupplier, deleteSupplier,
    getStats,
    exportDatabase, importDatabase,
  };
})();
```

- [ ] **Step 2: 验证数据库初始化**

创建临时测试页或后续在 app.js 中调用 `DB.init()`，确认控制台输出 "DB initialized, tables ready"。

---

### Task 3: 主入口 + Tab导航 (app.js)

**Files:**
- Create: `store-manager/js/app.js`
- Modify: `store-manager/index.html` (完善结构)

- [ ] **Step 1: 更新 index.html 完整结构**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>电动工具商店管理系统</title>
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <nav class="navbar">
    <span class="logo">🔧 工具商店</span>
    <button class="nav-tab active" data-page="dashboard">📊 总览</button>
    <button class="nav-tab" data-page="modeling">🏗️ 建模</button>
    <button class="nav-tab" data-page="products">📦 商品</button>
    <button class="nav-tab" data-page="visualize">🗺️ 可视化</button>
    <button class="nav-tab" data-page="logs">📋 日志</button>
    <button class="nav-tab" data-page="settings">⚙️ 设置</button>
  </nav>

  <div class="main-content">
    <div id="page-dashboard" class="page active"></div>
    <div id="page-modeling" class="page"></div>
    <div id="page-products" class="page"></div>
    <div id="page-visualize" class="page"></div>
    <div id="page-logs" class="page"></div>
    <div id="page-settings" class="page"></div>
  </div>

  <div class="toast" id="toast"></div>
  <div class="modal-overlay" id="modal-overlay">
    <div class="modal" id="modal-content"></div>
  </div>

  <script src="lib/sql-wasm.js"></script>
  <script src="js/utils.js"></script>
  <script src="js/db.js"></script>
  <script src="js/product-manager.js"></script>
  <script src="js/store-editor.js"></script>
  <script src="js/store-view.js"></script>
  <script src="js/shelf-view.js"></script>
  <script src="js/inventory.js"></script>
  <script src="js/dashboard.js"></script>
  <script src="js/export-import.js"></script>
  <script src="js/app.js"></script>
</body>
</html>
```

- [ ] **Step 2: 创建 app.js**

```javascript
// store-manager/js/app.js

const App = {
  currentPage: 'dashboard',

  async init() {
    try {
      await DB.init();
      console.log('Database ready');
    } catch (e) {
      console.error('DB init failed:', e);
      document.body.innerHTML = '<div style="padding:40px;text-align:center"><h2>初始化失败</h2><p>请使用现代浏览器（Chrome/Edge）打开此页面</p><p style="color:#999">错误: ' + e.message + '</p></div>';
      return;
    }

    this.setupNavigation();
    this.setupModal();
    await this.showPage('dashboard');
  },

  setupNavigation() {
    document.querySelectorAll('.nav-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        this.showPage(tab.dataset.page);
      });
    });
  },

  async showPage(name) {
    // 更新导航激活状态
    document.querySelectorAll('.nav-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.page === name);
    });

    // 更新页面可见性
    document.querySelectorAll('.page').forEach(p => {
      p.classList.toggle('active', p.id === `page-${name}`);
    });

    this.currentPage = name;

    // 按需加载页面内容
    switch (name) {
      case 'dashboard': Dashboard.render(); break;
      case 'modeling':    StoreEditor.render(); break;
      case 'products':    ProductManager.render(); break;
      case 'visualize':   StoreView.render(); break;
      case 'logs':        this.renderLogs(); break;
      case 'settings':    ExportImport.render(); break;
    }
  },

  // ---- 模态弹窗 ----

  setupModal() {
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.closeModal();
    });
  },

  openModal(html) {
    document.getElementById('modal-content').innerHTML = html;
    document.getElementById('modal-overlay').classList.add('show');
  },

  closeModal() {
    document.getElementById('modal-overlay').classList.remove('show');
  },

  // ---- 日志页 ----

  renderLogs() {
    const logs = DB.getLogs(100);
    let html = '<div class="card"><div class="card-title">📋 最近操作记录</div>';
    if (logs.length === 0) {
      html += '<p style="color:var(--text-secondary);text-align:center;padding:20px">暂无记录</p>';
    } else {
      html += `<table class="data-table">
        <thead><tr><th>时间</th><th>商品</th><th>类型</th><th>数量变化</th><th>备注</th></tr></thead><tbody>`;
      logs.forEach(l => {
        const typeLabel = {'in':'入库','out':'出库','transfer':'调拨','adjust':'盘点'}[l.type] || l.type;
        const qtyClass = l.quantity_change >= 0 ? 'color:var(--success)' : 'color:var(--danger)';
        html += `<tr>
          <td>${l.created_at}</td><td>${Utils.escapeHtml(l.product_name)}</td>
          <td>${typeLabel}</td>
          <td style="${qtyClass}">${l.quantity_change > 0 ? '+' : ''}${l.quantity_change}</td>
          <td>${Utils.escapeHtml(l.note || '')}</td>
        </tr>`;
      });
      html += '</tbody></table>';
    }
    html += '</div>';
    document.getElementById('page-logs').innerHTML = html;
  }
};

// 启动
document.addEventListener('DOMContentLoaded', () => App.init());
```

- [ ] **Step 3: 验证**

用浏览器打开 `index.html`，确认：
- 控制台无错误
- 导航栏可见，点击 Tab 切换页面
- 控制台输出 "DB initialized, tables ready"

---

### Task 4: 商品管理 (product-manager.js)

**Files:**
- Create: `store-manager/js/product-manager.js`

- [ ] **Step 1: 创建 product-manager.js**

```javascript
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
  }
};
```

- [ ] **Step 2: 验证**

浏览器打开 index.html → 切换到"商品"Tab → 点击"添加商品" → 填写信息 → 保存 → 确认列表中出现新商品。

---

### Task 5: 商店建模编辑器 (store-editor.js)

**Files:**
- Create: `store-manager/js/store-editor.js`

- [ ] **Step 1: 创建 store-editor.js（拖拽 + Canvas编辑）**

```javascript
// store-manager/js/store-editor.js

const StoreEditor = {
  canvas: null,
  ctx: null,
  locations: [],
  dragging: null,      // 正在拖拽的location对象（已存在的）
  placing: null,       // 正在放置的新location（从工具面板拖出）
  selectedId: null,
  offsetX: 0, offsetY: 0,
  scale: 1,
  panX: 0, panY: 0,
  isPanning: false,
  panStartX: 0, panStartY: 0,
  gridSize: 20,

  render() {
    const container = document.getElementById('page-modeling');
    this.locations = DB.getLocations();

    container.innerHTML = `
      <div class="tool-panel" id="tool-panel">
        <div class="tool-item" draggable="true" data-type="store" data-width="120" data-height="40" data-shelf="4">
          <span class="tool-icon">🗄️</span>货架(4层)
        </div>
        <div class="tool-item" draggable="true" data-type="store" data-width="120" data-height="40" data-shelf="3">
          <span class="tool-icon">🗄️</span>货架(3层)
        </div>
        <div class="tool-item" draggable="true" data-type="store" data-width="180" data-height="40" data-shelf="5">
          <span class="tool-icon">🗄️</span>长货架(5层)
        </div>
        <div class="tool-item" draggable="true" data-type="warehouse" data-width="160" data-height="80" data-shelf="3">
          <span class="tool-icon">🏭</span>仓库区
        </div>
        <div class="tool-item" draggable="true" data-type="store" data-width="80" data-height="40" data-shelf="1">
          <span class="tool-icon">🪟</span>展示台
        </div>
        <div style="border-left:1px solid var(--border);margin:0 8px"></div>
        <button class="btn btn-sm" id="btn-zoom-in" title="放大">🔍+</button>
        <button class="btn btn-sm" id="btn-zoom-out" title="缩小">🔍-</button>
        <button class="btn btn-sm" id="btn-reset-view" title="重置视图">↺</button>
        <span id="zoom-level" style="font-size:12px;color:var(--text-secondary);line-height:28px;margin-left:4px">100%</span>
        <div style="border-left:1px solid var(--border);margin:0 8px"></div>
        <span style="font-size:11px;color:var(--text-secondary);line-height:28px">💡 从上方拖到画布 | 右键拖拽平移 | 滚轮缩放 | 双击编辑</span>
      </div>
      <div class="canvas-container" id="editor-canvas-container">
        <canvas id="editor-canvas"></canvas>
      </div>
      <div style="display:flex;gap:8px;margin-top:12px;justify-content:flex-end">
        <span style="color:var(--text-secondary);font-size:12px;line-height:28px;margin-right:auto">网格: ${this.gridSize}px | 总位置: ${this.locations.length}</span>
        <button class="btn" onclick="StoreEditor.saveAll()">💾 保存布局</button>
        <button class="btn btn-danger btn-sm" onclick="StoreEditor.clearAll()">清空全部</button>
      </div>`;

    this.setupCanvas();
    this.setupToolDrag();
    this.setupButtons();
  },

  setupCanvas() {
    this.canvas = document.getElementById('editor-canvas');
    this.ctx = this.canvas.getContext('2d');
    const container = document.getElementById('editor-canvas-container');

    this.canvas.width = container.clientWidth;
    this.canvas.height = 600;
    this.canvas.style.width = '100%';
    this.canvas.style.height = '600px';

    this.canvas.addEventListener('mousedown', e => this.onMouseDown(e));
    this.canvas.addEventListener('mousemove', e => this.onMouseMove(e));
    this.canvas.addEventListener('mouseup', e => this.onMouseUp(e));
    this.canvas.addEventListener('dblclick', e => this.onDblClick(e));
    this.canvas.addEventListener('wheel', e => { e.preventDefault(); this.onWheel(e); });
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());

    this.canvas.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
    this.canvas.addEventListener('drop', e => this.onDrop(e));

    this.draw();
  },

  setupToolDrag() {
    document.querySelectorAll('.tool-item[draggable]').forEach(item => {
      item.addEventListener('dragstart', e => {
        e.dataTransfer.setData('text/plain', JSON.stringify({
          type: item.dataset.type,
          width: parseFloat(item.dataset.width),
          height: parseFloat(item.dataset.height),
          shelf: parseInt(item.dataset.shelf),
        }));
        e.dataTransfer.effectAllowed = 'copy';
      });
    });
  },

  setupButtons() {
    document.getElementById('btn-zoom-in').addEventListener('click', () => { this.scale = Math.min(3, this.scale + 0.1); this.draw(); });
    document.getElementById('btn-zoom-out').addEventListener('click', () => { this.scale = Math.max(0.3, this.scale - 0.1); this.draw(); });
    document.getElementById('btn-reset-view').addEventListener('click', () => {
      this.scale = 1; this.panX = 0; this.panY = 0; this.draw();
    });
  },

  // 坐标转换：屏幕 → 画布
  screenToWorld(sx, sy) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (sx - rect.left - this.panX) / this.scale,
      y: (sy - rect.top - this.panY) / this.scale,
    };
  },

  // 找点击位置最近的location
  hitTest(wx, wy) {
    for (let i = this.locations.length - 1; i >= 0; i--) {
      const loc = this.locations[i];
      if (wx >= loc.pos_x && wx <= loc.pos_x + loc.width &&
          wy >= loc.pos_y && wy <= loc.pos_y + loc.height) {
        return loc;
      }
    }
    return null;
  },

  onMouseDown(e) {
    if (e.button === 2) { // 右键平移
      this.isPanning = true;
      this.panStartX = e.clientX - this.panX;
      this.panStartY = e.clientY - this.panY;
      return;
    }
    if (e.button !== 0) return;
    const world = this.screenToWorld(e.clientX, e.clientY);
    const hit = this.hitTest(world.x, world.y);
    if (hit) {
      this.dragging = hit;
      this.selectedId = hit.id;
      this.offsetX = world.x - hit.pos_x;
      this.offsetY = world.y - hit.pos_y;
      this.draw();
    } else {
      this.selectedId = null;
      this.draw();
    }
  },

  onMouseMove(e) {
    if (this.isPanning) {
      this.panX = e.clientX - this.panStartX;
      this.panY = e.clientY - this.panStartY;
      this.draw();
      return;
    }
    if (this.dragging) {
      const world = this.screenToWorld(e.clientX, e.clientY);
      this.dragging.pos_x = Math.round((world.x - this.offsetX) / this.gridSize) * this.gridSize;
      this.dragging.pos_y = Math.round((world.y - this.offsetY) / this.gridSize) * this.gridSize;
      this.draw();
    }
  },

  onMouseUp(e) {
    this.dragging = null;
    this.isPanning = false;
  },

  onWheel(e) {
    const delta = e.deltaY > 0 ? -0.05 : 0.05;
    this.scale = Math.max(0.3, Math.min(3, this.scale + delta));
    this.draw();
  },

  onDrop(e) {
    e.preventDefault();
    const data = JSON.parse(e.dataTransfer.getData('text/plain'));
    const world = this.screenToWorld(e.clientX, e.clientY);

    const name = data.type === 'warehouse'
      ? `仓库${this.locations.filter(l => l.type === 'warehouse').length + 1}`
      : `货架${String.fromCharCode(65 + this.locations.filter(l => l.type === 'store').length)}`;

    const colors = ['#4B5563','#059669','#7C3AED','#DB2777','#2563EB','#D97706','#0891B2','#BE185D'];
    const colorIdx = this.locations.length % colors.length;

    const newLoc = {
      id: -Date.now(), // 临时ID
      name,
      type: data.type,
      pos_x: Math.round(world.x / this.gridSize) * this.gridSize,
      pos_y: Math.round(world.y / this.gridSize) * this.gridSize,
      width: data.width,
      height: data.height,
      shelf_count: data.shelf,
      color: colors[colorIdx],
      note: '',
    };

    // 检查重叠
    const overlaps = this.locations.some(loc =>
      newLoc.pos_x < loc.pos_x + loc.width &&
      newLoc.pos_x + newLoc.width > loc.pos_x &&
      newLoc.pos_y < loc.pos_y + loc.height &&
      newLoc.pos_y + newLoc.height > loc.pos_y
    );
    if (overlaps) {
      // 自动偏移
      newLoc.pos_x += 20;
      newLoc.pos_y += 20;
    }

    this.locations.push(newLoc);
    this.selectedId = newLoc.id;
    this.draw();
  },

  onDblClick(e) {
    const world = this.screenToWorld(e.clientX, e.clientY);
    const hit = this.hitTest(world.x, world.y);
    if (hit) this.editLocation(hit);
  },

  editLocation(loc) {
    const colors = ['#4B5563','#059669','#7C3AED','#DB2777','#2563EB','#D97706','#0891B2','#BE185D'];
    App.openModal(`
      <div class="modal-header">
        <span class="modal-title">编辑位置</span>
        <button class="modal-close" onclick="App.closeModal()">×</button>
      </div>
      <form onsubmit="StoreEditor.saveLocation(event, ${loc.id})">
        <div class="form-row">
          <div class="form-group"><label class="form-label">名称</label><input class="form-input" id="eloc-name" value="${Utils.escapeHtml(loc.name)}" required></div>
          <div class="form-group"><label class="form-label">类型</label>
            <select class="form-select" id="eloc-type">
              <option value="store" ${loc.type === 'store' ? 'selected' : ''}>货架区</option>
              <option value="warehouse" ${loc.type === 'warehouse' ? 'selected' : ''}>仓库区</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group"><label class="form-label">层数</label><input class="form-input" type="number" id="eloc-shelf" value="${loc.shelf_count}" min="1" max="10"></div>
          <div class="form-group"><label class="form-label">颜色</label>
            <select class="form-select" id="eloc-color">
              ${colors.map(c => `<option value="${c}" ${loc.color === c ? 'selected' : ''} style="background:${c};color:#fff">${c}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group"><label class="form-label">宽 (px)</label><input class="form-input" type="number" id="eloc-w" value="${loc.width}" min="40" max="400"></div>
          <div class="form-group"><label class="form-label">高 (px)</label><input class="form-input" type="number" id="eloc-h" value="${loc.height}" min="20" max="200"></div>
        </div>
        <div class="form-group"><label class="form-label">备注</label><input class="form-input" id="eloc-note" value="${Utils.escapeHtml(loc.note || '')}"></div>
        <div style="display:flex;gap:8px;justify-content:space-between;margin-top:16px">
          <button type="button" class="btn btn-danger btn-sm" onclick="StoreEditor.deleteLocation(${loc.id})">删除此位置</button>
          <div>
            <button type="button" class="btn" onclick="App.closeModal()">取消</button>
            <button type="submit" class="btn btn-primary">保存</button>
          </div>
        </div>
      </form>`);
  },

  saveLocation(event, id) {
    event.preventDefault();
    const data = {
      name: document.getElementById('eloc-name').value.trim(),
      type: document.getElementById('eloc-type').value,
      shelf_count: parseInt(document.getElementById('eloc-shelf').value),
      color: document.getElementById('eloc-color').value,
      width: parseFloat(document.getElementById('eloc-w').value),
      height: parseFloat(document.getElementById('eloc-h').value),
      note: document.getElementById('eloc-note').value.trim(),
    };
    const loc = this.locations.find(l => l.id === id);
    if (loc) Object.assign(loc, data);
    App.closeModal();
    this.draw();
  },

  deleteLocation(id) {
    if (!confirm('确定删除此位置？关联的库存数据也会被清除。')) return;
    const idx = this.locations.findIndex(l => l.id === id);
    if (idx >= 0) {
      if (id > 0) DB.deleteLocation(id); // 已持久化的
      this.locations.splice(idx, 1);
    }
    App.closeModal();
    this.draw();
  },

  async saveAll() {
    // 删除不再存在的已持久化location
    const existingIds = DB.getLocations().map(l => l.id);
    const currentTempIds = new Set(this.locations.filter(l => l.id < 0).map(l => l.id));
    // 找到需要删除的（之前持久化的，但不在当前列表中的）
    const currentPersistedIds = new Set(this.locations.filter(l => l.id > 0).map(l => l.id));
    for (const id of existingIds) {
      if (!currentPersistedIds.has(id)) DB.deleteLocation(id);
    }

    // 保存所有location
    for (const loc of this.locations) {
      const data = {
        name: loc.name, type: loc.type, pos_x: loc.pos_x, pos_y: loc.pos_y,
        width: loc.width, height: loc.height, shelf_count: loc.shelf_count,
        color: loc.color, note: loc.note,
      };
      if (loc.id > 0) {
        DB.updateLocation(loc.id, data);
      } else {
        const newId = DB.addLocation(data);
        loc.id = newId; // 更新临时ID为真实ID
      }
    }
    Utils.showToast('布局已保存', 'success');
  },

  async clearAll() {
    if (!await Utils.confirm('确定清空全部位置？此操作不可恢复。')) return;
    for (const loc of DB.getLocations()) DB.deleteLocation(loc.id);
    this.locations = [];
    this.draw();
    Utils.showToast('已清空', 'info');
  },

  draw() {
    const { canvas, ctx } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 背景
    ctx.fillStyle = '#fafafa';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 网格
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    const gs = this.gridSize * this.scale;
    const startX = this.panX % gs;
    const startY = this.panY % gs;
    for (let x = startX; x < canvas.width; x += gs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
    for (let y = startY; y < canvas.height; y += gs) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }

    ctx.save();
    ctx.translate(this.panX, this.panY);
    ctx.scale(this.scale, this.scale);

    // 商店区域标注
    ctx.fillStyle = '#e8f5e9';
    ctx.fillRect(0, 0, 600, 500);
    ctx.strokeStyle = '#a5d6a7';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 4]);
    ctx.strokeRect(0, 0, 600, 500);
    ctx.setLineDash([]);
    ctx.fillStyle = '#81c784';
    ctx.font = '14px "Microsoft YaHei"';
    ctx.fillText('商店区域', 10, 16);

    // 仓库区域标注
    ctx.fillStyle = '#fff3e0';
    ctx.fillRect(620, 0, 400, 500);
    ctx.strokeStyle = '#ffcc80';
    ctx.setLineDash([8, 4]);
    ctx.strokeRect(620, 0, 400, 500);
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffb74d';
    ctx.fillText('仓库区域', 630, 16);

    // 绘制每个位置
    this.locations.forEach(loc => {
      const isSelected = loc.id === this.selectedId;
      const isStore = loc.type === 'store';

      // 主体
      ctx.fillStyle = loc.color + '30';
      ctx.fillRect(loc.pos_x, loc.pos_y, loc.width, loc.height);
      ctx.strokeStyle = isSelected ? '#2563eb' : loc.color;
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.strokeRect(loc.pos_x, loc.pos_y, loc.width, loc.height);

      // 层分隔线
      const layerH = loc.height / loc.shelf_count;
      for (let i = 1; i < loc.shelf_count; i++) {
        ctx.strokeStyle = loc.color + '50';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(loc.pos_x, loc.pos_y + layerH * i);
        ctx.lineTo(loc.pos_x + loc.width, loc.pos_y + layerH * i);
        ctx.stroke();
      }

      // 图标 + 名称
      ctx.fillStyle = loc.color;
      ctx.font = 'bold 12px "Microsoft YaHei"';
      ctx.textAlign = 'center';
      const icon = isStore ? '🗄️' : '🏭';
      ctx.fillText(`${icon} ${loc.name}`, loc.pos_x + loc.width / 2, loc.pos_y + loc.height / 2 + 5);

      // 选中时显示拖拽手柄
      if (isSelected) {
        ['nw','ne','sw','se'].forEach(corner => {
          const cx = corner.includes('e') ? loc.pos_x + loc.width : loc.pos_x;
          const cy = corner.includes('s') ? loc.pos_y + loc.height : loc.pos_y;
          ctx.fillStyle = '#2563eb';
          ctx.fillRect(cx - 4, cy - 4, 8, 8);
        });
      }
    });

    ctx.restore();

    // 缩放级别
    document.getElementById('zoom-level') && (document.getElementById('zoom-level').textContent = Math.round(this.scale * 100) + '%');
  },

  // 暴露给 StoreView
  getAllLocations() { return this.locations; }
};
```

- [ ] **Step 2: 验证**

切换到"建模"Tab → 从工具面板拖拽货架到画布 → 货架出现在画布上 → 右键拖拽平移 → 滚轮缩放 → 双击编辑属性 → 点击"保存布局"。

---

### Task 6: 2D 商店视图 (store-view.js)

**Files:**
- Create: `store-manager/js/store-view.js`

- [ ] **Step 1: 创建 store-view.js**

```javascript
// store-manager/js/store-view.js

const StoreView = {
  canvas: null, ctx: null,
  scale: 1, panX: 0, panY: 0,
  isPanning: false, panStartX: 0, panStartY: 0,

  render() {
    const container = document.getElementById('page-visualize');
    const locations = DB.getLocations();
    const lowStockProducts = DB.getLowStockProducts();
    const lowStockProductIds = new Set(lowStockProducts.map(p => p.id));

    // 找出哪些位置有低库存/售空商品
    const locationStatus = {};
    for (const loc of locations) {
      const inv = DB.getInventoryByLocation(loc.id);
      const hasLowOrEmpty = inv.some(i => i.quantity === 0 || (lowStockProductIds.has(i.product_id) && i.quantity <= 5));
      locationStatus[loc.id] = hasLowOrEmpty ? 'warning' : 'normal';
    }

    container.innerHTML = `
      <div style="display:flex;gap:8px;align-items:center;margin-bottom:12px">
        <div class="search-box">
          <input class="form-input" id="viz-search" placeholder="搜索商品名/SKU..." oninput="StoreView.search()" style="width:240px">
          <span id="search-result" style="font-size:12px;color:var(--text-secondary)"></span>
        </div>
        <div style="flex:1"></div>
        <span style="font-size:11px;color:var(--text-secondary)">🟢 正常 | 🟡 低库存 | 🔴 售空 | 点击货架查看详情</span>
        <button class="btn btn-sm" onclick="StoreView.fitView()">📐 适应窗口</button>
      </div>
      <div class="canvas-container">
        <canvas id="view-canvas"></canvas>
      </div>
      <div style="margin-top:8px;font-size:12px;color:var(--text-secondary)">
        💡 点击货架查看立面详情 | 滚轮缩放 | 右键拖拽平移
      </div>`;

    this.setupCanvas(locations, locationStatus);
  },

  setupCanvas(locations, locationStatus) {
    this.canvas = document.getElementById('view-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.canvas.width = this.canvas.parentElement.clientWidth;
    this.canvas.height = 550;
    this.canvas.style.width = '100%';
    this.canvas.style.height = '550px';

    this.canvas.addEventListener('click', e => this.onClick(e, locations));
    this.canvas.addEventListener('wheel', e => { e.preventDefault(); this.onWheel(e); });
    this.canvas.addEventListener('mousedown', e => this.onMDown(e));
    this.canvas.addEventListener('mousemove', e => this.onMMove(e));
    this.canvas.addEventListener('mouseup', () => this.isPanning = false);
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());

    this.locationStatus = locationStatus;
    this.locations = locations;
    this.draw();
  },

  draw() {
    const { canvas, ctx } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fafafa';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(this.panX, this.panY);
    ctx.scale(this.scale, this.scale);

    // 区域标签
    ctx.fillStyle = '#e8f5e9';
    ctx.fillRect(0, 0, 600, 500);
    ctx.fillStyle = '#81c784';
    ctx.font = '14px "Microsoft YaHei"';
    ctx.fillText('商店区域', 10, 16);

    ctx.fillStyle = '#fff3e0';
    ctx.fillRect(620, 0, 400, 500);
    ctx.fillStyle = '#ffb74d';
    ctx.fillText('仓库区域', 630, 16);

    this.locations.forEach(loc => {
      const status = this.locationStatus[loc.id] || 'normal';
      const isStore = loc.type === 'store';

      // 状态边框颜色
      let borderColor = loc.color;
      if (status === 'warning') borderColor = '#f59e0b';

      // 主体填充
      ctx.fillStyle = loc.color + '25';
      ctx.fillRect(loc.pos_x, loc.pos_y, loc.width, loc.height);

      // 边框
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(loc.pos_x, loc.pos_y, loc.width, loc.height);

      // 层线
      const layerH = loc.height / loc.shelf_count;
      for (let i = 1; i < loc.shelf_count; i++) {
        ctx.strokeStyle = '#ddd';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(loc.pos_x, loc.pos_y + layerH * i);
        ctx.lineTo(loc.pos_x + loc.width, loc.pos_y + layerH * i);
        ctx.stroke();
      }

      // 标签
      ctx.fillStyle = loc.color;
      ctx.font = 'bold 11px "Microsoft YaHei"';
      ctx.textAlign = 'center';
      ctx.fillText(`${isStore ? '🗄️' : '🏭'} ${loc.name}`, loc.pos_x + loc.width / 2, loc.pos_y + loc.height / 2 + 4);

      // 库存概览数字
      const inv = DB.getInventoryByLocation(loc.id);
      const totalQty = inv.reduce((s, i) => s + i.quantity, 0);
      const emptyCount = inv.filter(i => i.quantity === 0).length;
      ctx.fillStyle = emptyCount > 0 ? '#dc2626' : (totalQty < 5 ? '#f59e0b' : '#666');
      ctx.font = '10px "Microsoft YaHei"';
      ctx.fillText(`共${totalQty}件`, loc.pos_x + loc.width / 2, loc.pos_y + loc.height / 2 - 10);
    });

    ctx.restore();
  },

  onClick(e, locations) {
    const rect = this.canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left - this.panX) / this.scale;
    const my = (e.clientY - rect.top - this.panY) / this.scale;

    for (let i = locations.length - 1; i >= 0; i--) {
      const loc = locations[i];
      if (mx >= loc.pos_x && mx <= loc.pos_x + loc.width &&
          my >= loc.pos_y && my <= loc.pos_y + loc.height) {
        ShelfView.show(loc);
        return;
      }
    }
  },

  fitView() {
    this.scale = 1;
    this.panX = 20; this.panY = 20;
    this.draw();
  },

  onWheel(e) {
    this.scale = Math.max(0.3, Math.min(3, this.scale + (e.deltaY > 0 ? -0.05 : 0.05)));
    this.draw();
  },

  onMDown(e) {
    if (e.button === 2 || e.button === 1) {
      this.isPanning = true;
      this.panStartX = e.clientX - this.panX;
      this.panStartY = e.clientY - this.panY;
    }
  },

  onMMove(e) {
    if (this.isPanning) {
      this.panX = e.clientX - this.panStartX;
      this.panY = e.clientY - this.panStartY;
      this.draw();
    }
  },

  search() {
    const q = document.getElementById('viz-search')?.value?.trim();
    const resultEl = document.getElementById('search-result');
    if (!q || q.length < 1) {
      resultEl.textContent = '';
      if (this._highlighted) { this._highlighted = null; this.draw(); }
      return;
    }
    const products = DB.getProducts({ search: q });
    if (products.length === 0) {
      resultEl.innerHTML = '<span style="color:var(--danger)">未找到</span>';
      return;
    }
    const p = products[0];
    const totalStock = DB.getTotalStock(p.id);
    const locations = DB.getInventoryByProduct(p.id);
    if (locations.length === 0) {
      resultEl.innerHTML = `<span style="color:var(--warning)">"${Utils.escapeHtml(p.name)}" 未分配到任何位置</span>`;
      return;
    }
    const locNames = locations.map(l => `${l.location_name} 第${l.shelf_layer}层 (${l.quantity}件)`).join(', ');
    resultEl.innerHTML = `<span style="color:var(--success)">✅ ${Utils.escapeHtml(p.name)} → ${Utils.escapeHtml(locNames)}</span>`;
  }
};
```

- [ ] **Step 2: 验证**

确保已保存布局后，切换到"可视化"Tab → 看到画布上的货架 → 搜索框输入商品名测试。

---

### Task 7: 货架立面展开 (shelf-view.js)

**Files:**
- Create: `store-manager/js/shelf-view.js`

- [ ] **Step 1: 创建 shelf-view.js**

```javascript
// store-manager/js/shelf-view.js

const ShelfView = {
  show(location) {
    const inventory = DB.getInventoryByLocation(location.id);

    // 按层分组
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

    App.openModal(`
      <div class="modal-header">
        <span class="modal-title">📦 ${Utils.escapeHtml(product.name)}</span>
        <button class="modal-close" onclick="ShelfView.show(${JSON.stringify(StoreView.locations?.find(l => locations[0]?.location_id === l.id) || {id: locations[0]?.location_id}).replace(/"/g, '&quot;')})">← 返回货架</button>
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
    // 刷新立面视图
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
            <select class="form-select" name="pid">${inv.map(i => `<option value="${i.product_id}">${Utils.escapeHtml(i.product_name)} (${i.quantity}件)</option>`).join('')}</select>
          </div>
          <div class="form-group"><label class="form-label">层</label><input class="form-input" type="number" name="layer" min="1" max="${location?.shelf_count||5}" value="1"></div>
          <div class="form-group"><label class="form-label">数量</label><input class="form-input" type="number" name="qty" min="1" value="1" required></div>
        </div>
        <button type="submit" class="btn btn-primary" style="margin-top:8px">确认出库</button>
      </form>`);
  },

  doQuickOut(event, locationId) {
    event.preventDefault();
    const f = event.target;
    const pid = parseInt(f.pid.value), layer = parseInt(f.layer.value), qty = parseInt(f.qty.value);
    const cur = DB.queryOne('SELECT quantity FROM inventory WHERE product_id=? AND location_id=? AND shelf_layer=?', [pid, locationId, layer]);
    const newQty = Math.max(0, (cur?.quantity || 0) - qty);
    DB.setInventory(pid, locationId, layer, newQty);
    DB.addLog({ product_id: pid, type: 'out', quantity_change: -qty, from_location_id: locationId, from_layer: layer, note: '快速出库' });
    Utils.showToast(`已出库 -${qty}`, 'success');
    const loc = DB.getLocations().find(l => l.id === locationId);
    if (loc) this.show(loc); else App.closeModal();
    // 刷新仪表盘
    if (App.currentPage === 'dashboard') Dashboard.render();
  }
};
```

- [ ] **Step 2: 验证**

可视化页 → 点击一个货架 → 弹出立面展开 → 添加商品到某个位置的某层 → 确认数量正确显示。

---

### Task 8: 库存操作 + 仪表盘 + 导入导出

**Files:**
- Create: `store-manager/js/inventory.js`
- Create: `store-manager/js/dashboard.js`
- Create: `store-manager/js/export-import.js`

- [ ] **Step 1: 创建 inventory.js**

```javascript
// store-manager/js/inventory.js

const Inventory = {
  adjustStock(productId, locationId, layer, currentQty) {
    App.openModal(`
      <div class="modal-header"><span class="modal-title">调整库存</span><button class="modal-close" onclick="App.closeModal()">×</button></div>
      <form onsubmit="Inventory.doAdjust(event, ${productId}, ${locationId}, ${layer})">
        <p style="margin-bottom:8px;color:var(--text-secondary)">当前: ${currentQty} 件</p>
        <div class="form-row">
          <div class="form-group"><label class="form-label">新数量</label><input class="form-input" type="number" name="newQty" value="${currentQty}" min="0" required></div>
          <div class="form-group"><label class="form-label">备注</label><input class="form-input" name="note" placeholder="调整原因"></div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">
          <button type="button" class="btn" onclick="App.closeModal()">取消</button>
          <button type="submit" class="btn btn-primary">确认</button>
        </div>
      </form>`);
  },

  doAdjust(event, productId, locationId, layer) {
    event.preventDefault();
    const newQty = parseInt(event.target.newQty.value);
    const note = event.target.note.value.trim();
    const cur = DB.queryOne('SELECT quantity FROM inventory WHERE product_id=? AND location_id=? AND shelf_layer=?', [productId, locationId, layer]);
    const diff = newQty - (cur?.quantity || 0);
    DB.setInventory(productId, locationId, layer, newQty);
    DB.addLog({ product_id: productId, type: 'adjust', quantity_change: diff, to_location_id: locationId, to_layer: layer, note: note || '手动调整' });
    Utils.showToast('库存已更新', 'success');
    App.closeModal();
    // 刷新可视化
    if (App.currentPage === 'visualize') StoreView.render();
  }
};
```

- [ ] **Step 2: 创建 dashboard.js**

```javascript
// store-manager/js/dashboard.js

const Dashboard = {
  render() {
    const stats = DB.getStats();
    const lowStock = DB.getLowStockProducts();
    const recentLogs = DB.getLogs(10);

    document.getElementById('page-dashboard').innerHTML = `
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-value">${stats.totalProducts}</div><div class="stat-label">商品种类</div></div>
        <div class="stat-card"><div class="stat-value">${stats.totalLocations}</div><div class="stat-label">货架/仓库位置</div></div>
        <div class="stat-card"><div class="stat-value">${stats.totalStock}</div><div class="stat-label">总库存数量</div></div>
        <div class="stat-card ${stats.outOfStock > 0 ? 'danger' : ''}">
          <div class="stat-value">${stats.outOfStock}</div><div class="stat-label">售空商品</div>
        </div>
        <div class="stat-card ${stats.lowStock > 0 ? 'warning' : ''}">
          <div class="stat-value">${stats.lowStock}</div><div class="stat-label">低库存预警</div>
        </div>
      </div>

      ${lowStock.length > 0 ? `
      <div class="card">
        <div class="card-title" style="color:var(--warning)">⚠️ 需要补货的商品</div>
        <table class="data-table">
          <thead><tr><th>商品</th><th>SKU</th><th>当前库存</th><th>预警线</th></tr></thead>
          <tbody>
            ${lowStock.map(p => `<tr>
              <td>${Utils.escapeHtml(p.name)}</td>
              <td>${Utils.escapeHtml(p.sku || '-')}</td>
              <td style="color:${p.total_stock === 0 ? 'var(--danger)' : 'var(--warning)'};font-weight:600">${p.total_stock}</td>
              <td>${p.low_stock_alert}</td>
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
  }
};
```

- [ ] **Step 3: 创建 export-import.js**

```javascript
// store-manager/js/export-import.js

const ExportImport = {
  render() {
    document.getElementById('page-settings').innerHTML = `
      <div class="card">
        <div class="card-title">💾 数据管理</div>
        <div style="display:flex;flex-direction:column;gap:16px;max-width:500px">
          <div>
            <h4 style="margin-bottom:8px">导出数据</h4>
            <p style="font-size:13px;color:var(--text-secondary);margin-bottom:8px">将所有数据（商品、布局、库存、日志）导出为一个文件，可在其他电脑上导入。</p>
            <button class="btn btn-primary" onclick="ExportImport.doExport()">📥 导出数据库文件</button>
          </div>
          <div style="border-top:1px solid var(--border)"></div>
          <div>
            <h4 style="margin-bottom:8px">导入数据</h4>
            <p style="font-size:13px;color:var(--text-secondary);margin-bottom:8px">从之前导出的文件恢复数据。<strong style="color:var(--danger)">注意：会覆盖当前所有数据！</strong></p>
            <input type="file" id="import-file" accept=".db,.sqlite,.bin" style="display:none" onchange="ExportImport.doImport(event)">
            <button class="btn" onclick="document.getElementById('import-file').click()">📤 选择文件并导入</button>
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-title">🔧 关于</div>
        <div style="font-size:13px;color:var(--text-secondary);line-height:1.8">
          <p><strong>电动工具商店库存管理系统</strong> v1.0</p>
          <p>浏览器本地运行，数据存储在您的电脑上，不上传到任何服务器。</p>
          <p>技术：HTML5 + Canvas + SQLite (WebAssembly)</p>
        </div>
      </div>`;
  },

  async doExport() {
    try {
      const data = DB.exportDatabase();
      const blob = new Blob([data], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const now = new Date();
      a.download = `store-backup-${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}.db`;
      a.click();
      URL.revokeObjectURL(url);
      Utils.showToast('导出成功', 'success');
    } catch (e) {
      Utils.showToast('导出失败: ' + e.message, 'error');
    }
  },

  async doImport(event) {
    const file = event.target.files[0];
    if (!file) return;
    if (!await Utils.confirm('导入将覆盖当前所有数据，确定继续？\n建议先导出备份。')) {
      event.target.value = '';
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      DB.importDatabase(buffer);
      Utils.showToast('数据导入成功！请刷新页面', 'success');
      setTimeout(() => location.reload(), 1500);
    } catch (e) {
      Utils.showToast('导入失败: ' + e.message, 'error');
    }
    event.target.value = '';
  }
};
```

- [ ] **Step 4: 验证**

仪表盘：打开首页看到统计卡片
导入导出：切换到设置页，点击导出 → 下载 .db 文件 → 重新导入

---

### Task 9: 供应商管理 + 集成完善

**Files:**
- Modify: `store-manager/js/product-manager.js` (添加供应商管理入口)
- Modify: `store-manager/js/app.js` (无重大修改，已支持)
- Modify: `store-manager/index.html` (如需)

- [ ] **Step 1: 在商品管理页添加供应商管理入口**

在 `ProductManager.render()` 方法的标题行右侧按钮组中，添加供应商管理按钮。修改 `product-manager.js` 中 `render()` 的按钮部分：

将：
```javascript
<button class="btn btn-primary" onclick="ProductManager.showAddForm()">+ 添加商品</button>
```

改为：
```javascript
<button class="btn" onclick="ProductManager.showSupplierManager()">🏢 供应商</button>
<button class="btn btn-primary" onclick="ProductManager.showAddForm()">+ 添加商品</button>
```

- [ ] **Step 2: 添加供应商管理弹窗方法**

在 `ProductManager` 对象中添加：

```javascript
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
```

- [ ] **Step 3: 全流程验证**

1. 打开 index.html → 仪表盘显示（空状态）
2. 切换到建模 → 拖拽几个货架和一个仓库区 → 保存布局
3. 切换到商品 → 添加供应商 → 添加几个商品（电钻、角磨机、锯片等）
4. 切换到可视化 → 点击货架 → 添加商品到不同层 → 分配数量
5. 回到仪表盘 → 确认统计正确
6. 切换到日志 → 确认操作记录完整
7. 切换到设置 → 导出数据库 → 确认文件下载

---

### Task 10: 最终检查

- [ ] **Step 1: 代码一致性检查**

检查所有 JS 文件之间相互引用的函数名是否正确：
- `DB.*` 方法在 db.js 中全部存在
- `Utils.*` 方法在 utils.js 中全部存在
- `ProductManager.*`, `StoreEditor.*`, `StoreView.*`, `ShelfView.*`, `Inventory.*`, `Dashboard.*`, `ExportImport.*` 各自方法完整
- `App.openModal()`, `App.closeModal()`, `App.currentPage` 在 app.js 中存在

- [ ] **Step 2: HTML 脚本加载顺序检查**

index.html 中 `<script>` 标签顺序必须是：
1. sql-wasm.js
2. utils.js
3. db.js
4. product-manager.js
5. store-editor.js
6. store-view.js
7. shelf-view.js
8. inventory.js
9. dashboard.js
10. export-import.js
11. app.js

- [ ] **Step 3: 浏览器兼容性测试**

用 Chrome/Edge 打开 index.html，执行全流程：
- 建模、商品管理、可视化、导入导出
- 关闭浏览器 → 重新打开 → 确认数据持久化（OPFS）

- [ ] **Step 4: 提交**

```bash
git add .
git commit -m "feat: 电动工具商店库存可视化管理系统 v1.0"
```
