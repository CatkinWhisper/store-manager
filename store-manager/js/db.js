// store-manager/js/db.js

const DB = (() => {
  let db = null;
  const DB_NAME = 'store-data';

  /** 初始化：从OPFS加载已有数据库，或创建新库 */
  async function init() {
    const SQL = await initSqlJs({
      locateFile: file => `lib/${file}`
    });
    window.__sqlModule = SQL;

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

  window.addEventListener('beforeunload', () => {
    if (saveTimer) { clearTimeout(saveTimer); save(); }
  });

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
      FROM products p INNER JOIN inventory i ON p.id = i.product_id
      WHERE p.is_active = 1
      GROUP BY p.id
      HAVING total_stock <= p.low_stock_alert
      ORDER BY total_stock ASC
    `);
  }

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

  // ---- 导出/导入 ----

  function exportDatabase() {
    return db.export();
  }

  function importDatabase(buffer) {
    db.close();
    const SQL = window.__sqlModule;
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
    getUnstockedProducts,
    addLog, getLogs, addStockIn,
    getSuppliers, addSupplier, updateSupplier, deleteSupplier,
    getStats,
    exportDatabase, importDatabase,
  };
})();
