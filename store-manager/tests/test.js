// store-manager/test.js — Playwright 自动化测试脚本
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const SCREENSHOT_DIR = path.join(__dirname, 'test-screenshots');
const BASE_URL = 'http://localhost:8765';

if (!fs.existsSync(SCREENSHOT_DIR)) fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

let errors = [];
let warnings = [];

function log(level, msg) {
  const line = `[${level.toUpperCase()}] ${msg}`;
  console.log(line);
  if (level === 'error') errors.push(msg);
  if (level === 'warn') warnings.push(msg);
}

async function run() {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  page.on('console', msg => {
    if (msg.type() === 'error') log('error', `CONSOLE: ${msg.text()}`);
    else if (msg.type() === 'warning') log('warn', `CONSOLE: ${msg.text()}`);
  });

  page.on('pageerror', err => log('error', `PAGE: ${err.message}`));

  try {
    // ===== Test 1: Page Load & DB Init =====
    console.log('\n========== TEST 1: Page Load & DB Init ==========');
    await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(1500);

    const dbReady = await page.evaluate(() => {
      return document.querySelector('.navbar') !== null;
    });
    log(dbReady ? 'info' : 'error', `Page loaded: ${dbReady ? 'OK' : 'FAIL'}`);

    // Check if toast element exists
    const toastExists = await page.evaluate(() => document.getElementById('toast') !== null);
    log(toastExists ? 'info' : 'error', `Toast element: ${toastExists ? 'OK' : 'FAIL'}`);

    // Check Dashboard rendered
    const dashboardRendered = await page.evaluate(() => {
      const el = document.getElementById('page-dashboard');
      return el && el.innerHTML.length > 100;
    });
    log(dashboardRendered ? 'info' : 'error', `Dashboard rendered: ${dashboardRendered ? 'OK' : 'FAIL'}`);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-dashboard.png'), fullPage: true });
    console.log('  Screenshot: 01-dashboard.png');

    // ===== Test 2: Tab Navigation =====
    console.log('\n========== TEST 2: Tab Navigation ==========');
    const tabs = [
      { name: 'modeling', label: '建模' },
      { name: 'products', label: '商品' },
      { name: 'visualize', label: '可视化' },
      { name: 'logs', label: '日志' },
      { name: 'settings', label: '设置' },
    ];

    for (const tab of tabs) {
      const btn = await page.$(`button.nav-tab[data-page="${tab.name}"]`);
      if (!btn) { log('error', `Tab button "${tab.label}" not found`); continue; }
      await btn.click();
      await page.waitForTimeout(500);

      const active = await page.evaluate((name) => {
        const el = document.getElementById(`page-${name}`);
        const tab = document.querySelector(`.nav-tab[data-page="${name}"]`);
        return {
          pageActive: el ? el.classList.contains('active') : false,
          tabActive: tab ? tab.classList.contains('active') : false,
          hasContent: el ? el.innerHTML.length > 50 : false,
        };
      }, tab.name);

      log(active.pageActive && active.tabActive ? 'info' : 'error',
        `Tab "${tab.label}": page=${active.pageActive ? 'OK' : 'FAIL'}, tab=${active.tabActive ? 'OK' : 'FAIL'}, content=${active.hasContent ? 'OK' : 'FAIL'}`);

      await page.screenshot({ path: path.join(SCREENSHOT_DIR, `02-tab-${tab.name}.png`), fullPage: true });
    }

    // Go back to dashboard
    await page.click('button.nav-tab[data-page="dashboard"]');
    await page.waitForTimeout(300);

    // ===== Test 3: Modeling Page - Add Shelf =====
    console.log('\n========== TEST 3: Modeling Page ==========');
    await page.click('button.nav-tab[data-page="modeling"]');
    await page.waitForTimeout(800);

    // Check canvas exists
    const canvasExists = await page.evaluate(() => {
      const c = document.getElementById('editor-canvas');
      return c && c.width > 0 && c.height > 0;
    });
    log(canvasExists ? 'info' : 'error', `Editor canvas: ${canvasExists ? 'OK' : 'FAIL'}`);

    // Check tool items exist
    const toolCount = await page.evaluate(() => {
      return document.querySelectorAll('.tool-item[draggable]').length;
    });
    log(toolCount >= 5 ? 'info' : 'error', `Tool items: ${toolCount} (expected >= 5)`);

    // Simulate drag-and-drop: place a shelf via JavaScript evaluation
    // Since real HTML5 drag-and-drop is complex, we'll test the editor via DB directly
    const addResult = await page.evaluate(() => {
      try {
        const id = DB.addLocation({
          name: 'A-01',
          type: 'store',
          pos_x: 100,
          pos_y: 100,
          width: 120,
          height: 40,
          shelf_count: 4,
          color: '#4B5563',
          note: '测试货架'
        });
        return { success: true, id };
      } catch (e) {
        return { success: false, error: e.message };
      }
    });
    log(addResult.success ? 'info' : 'error', `Add location via DB: ${addResult.success ? `OK (id=${addResult.id})` : 'FAIL: ' + addResult.error}`);

    // Add a warehouse location
    const addWarehouse = await page.evaluate(() => {
      try {
        const id = DB.addLocation({
          name: '仓库1',
          type: 'warehouse',
          pos_x: 640,
          pos_y: 100,
          width: 160,
          height: 80,
          shelf_count: 3,
          color: '#059669',
          note: '主仓库'
        });
        return { success: true, id };
      } catch (e) {
        return { success: false, error: e.message };
      }
    });
    log(addWarehouse.success ? 'info' : 'error', `Add warehouse via DB: ${addWarehouse.success ? `OK (id=${addWarehouse.id})` : 'FAIL: ' + addWarehouse.error}`);

    // Re-render modeling page
    await page.click('button.nav-tab[data-page="dashboard"]');
    await page.waitForTimeout(200);
    await page.click('button.nav-tab[data-page="modeling"]');
    await page.waitForTimeout(500);

    const locCount = await page.evaluate(() => DB.getLocations().length);
    log(locCount === 2 ? 'info' : 'error', `Locations in DB: ${locCount} (expected 2)`);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-modeling.png'), fullPage: true });

    // Test zoom buttons
    const zoomInBtn = await page.$('#btn-zoom-in');
    const zoomOutBtn = await page.$('#btn-zoom-out');
    const resetBtn = await page.$('#btn-reset-view');
    log(zoomInBtn && zoomOutBtn && resetBtn ? 'info' : 'error',
      `Zoom buttons: ${zoomInBtn && zoomOutBtn && resetBtn ? 'OK' : 'FAIL'}`);

    if (zoomInBtn) { await zoomInBtn.click(); await page.waitForTimeout(200); }
    const zoomLevel = await page.evaluate(() => document.getElementById('zoom-level')?.textContent);
    log('info', `Zoom after + click: ${zoomLevel}`);

    // ===== Test 4: Product Management =====
    console.log('\n========== TEST 4: Product Management ==========');
    await page.click('button.nav-tab[data-page="products"]');
    await page.waitForTimeout(500);

    // Add a supplier first
    const supplierId = await page.evaluate(() => {
      return DB.addSupplier({ name: '博世电动工具总代', contact: '张三', phone: '13800138000', address: '北京市朝阳区', note: '' });
    });
    log('info', `Added supplier (id=${supplierId})`);

    // Add products via DB
    const productIds = await page.evaluate(() => {
      const ids = [];
      ids.push(DB.addProduct({
        name: '博世冲击钻 GSB 120-LI', sku: 'BOSCH-GSB120LI',
        category: '电钻', brand: '博世', model: 'GSB 120-LI',
        spec: '12V/无刷/双速/最大夹持10mm',
        unit: '台', cost_price: 320, retail_price: 580,
        low_stock_alert: 3, has_serial: 1, note: '热销款'
      }));
      ids.push(DB.addProduct({
        name: '东成角磨机 S1M-FF-125A', sku: 'DC-S1M125A',
        category: '角磨机', brand: '东成', model: 'S1M-FF-125A',
        spec: '220V/850W/125mm',
        unit: '台', cost_price: 85, retail_price: 155,
        low_stock_alert: 5, note: ''
      }));
      ids.push(DB.addProduct({
        name: '金田锯片 7寸', sku: 'JT-7INCH',
        category: '耗材', brand: '金田', model: '7寸',
        spec: '180mm/60齿/木工专用',
        unit: '片', cost_price: 8, retail_price: 18,
        low_stock_alert: 20, note: '快消品'
      }));
      ids.push(DB.addProduct({
        name: '公牛插排 GN-403', sku: 'BULL-GN403',
        category: '配件', brand: '公牛', model: 'GN-403',
        spec: '8位/3米线/10A',
        unit: '个', cost_price: 28, retail_price: 55,
        low_stock_alert: 10, note: ''
      }));
      return ids;
    });
    log('info', `Added ${productIds.length} products via DB`);

    // Re-render product page
    await page.click('button.nav-tab[data-page="dashboard"]');
    await page.waitForTimeout(200);
    await page.click('button.nav-tab[data-page="products"]');
    await page.waitForTimeout(500);

    const productCount = await page.evaluate(() => DB.getProducts().length);
    log(productCount === 4 ? 'info' : 'error', `Products in DB: ${productCount} (expected 4)`);

    // Test product form modal (add)
    await page.click('button:has-text("添加商品")');
    await page.waitForTimeout(500);
    const modalVisible = await page.evaluate(() => {
      return document.getElementById('modal-overlay').classList.contains('show');
    });
    log(modalVisible ? 'info' : 'error', `Add product modal: ${modalVisible ? 'OK' : 'FAIL'}`);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-product-form.png'), fullPage: true });

    // Close modal
    await page.click('.modal-close');
    await page.waitForTimeout(300);

    // Test search/filter
    const searchInput = await page.$('#product-search');
    if (searchInput) {
      await searchInput.fill('博世');
      await page.waitForTimeout(300);
      const rows = await page.evaluate(() => {
        return document.querySelectorAll('#product-table-body tr').length;
      });
      log(rows === 1 ? 'info' : 'error', `Search "博世": ${rows} results (expected 1)`);
      await searchInput.fill('');
      await page.waitForTimeout(200);
    }

    // Test supplier management modal
    await page.click('button:has-text("供应商")');
    await page.waitForTimeout(500);
    const supModalVisible = await page.evaluate(() => {
      return document.getElementById('modal-overlay').classList.contains('show');
    });
    log(supModalVisible ? 'info' : 'error', `Supplier modal: ${supModalVisible ? 'OK' : 'FAIL'}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05-supplier-list.png'), fullPage: true });
    await page.click('.modal-close');
    await page.waitForTimeout(200);

    // ===== Test 5: Inventory Assignment =====
    console.log('\n========== TEST 5: Inventory & Shelf View ==========');
    await page.click('button.nav-tab[data-page="visualize"]');
    await page.waitForTimeout(500);

    // Check view canvas exists
    const viewCanvasOk = await page.evaluate(() => {
      const c = document.getElementById('view-canvas');
      return c && c.width > 0 && c.height > 0;
    });
    log(viewCanvasOk ? 'info' : 'error', `View canvas: ${viewCanvasOk ? 'OK' : 'FAIL'}`);

    // Add inventory items via DB
    const locationId = addResult.id;
    const warehouseId = addWarehouse.id;
    await page.evaluate(([locId, whId, pIds]) => {
      // Product 1 on shelf A-01 layer 1: 3 units
      DB.setInventory(pIds[0], locId, 1, 3);
      // Product 1 on shelf A-01 layer 2: 2 units
      DB.setInventory(pIds[0], locId, 2, 2);
      // Product 2 on shelf A-01 layer 3: 1 unit (low stock!)
      DB.setInventory(pIds[1], locId, 3, 1);
      // Product 3 in warehouse layer 1: 50 units
      DB.setInventory(pIds[2], whId, 1, 50);
      // Product 4 on shelf A-01 layer 4: 0 units (out of stock!)
      DB.setInventory(pIds[3], locId, 4, 0);

      // Add some logs
      DB.addLog({ product_id: pIds[0], type: 'in', quantity_change: 5, to_location_id: locId, to_layer: 1, note: '初始入库' });
      DB.addLog({ product_id: pIds[1], type: 'in', quantity_change: 3, to_location_id: locId, to_layer: 3, note: '初始入库' });
    }, [locationId, warehouseId, productIds]);

    // Re-render
    await page.click('button.nav-tab[data-page="dashboard"]');
    await page.waitForTimeout(200);
    await page.click('button.nav-tab[data-page="visualize"]');
    await page.waitForTimeout(500);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-visualize.png'), fullPage: true });

    // Test search on visualize page
    const vizSearch = await page.$('#viz-search');
    if (vizSearch) {
      await vizSearch.fill('博世');
      await page.waitForTimeout(300);
      const searchResult = await page.evaluate(() => {
        const el = document.getElementById('search-result');
        return el ? el.textContent : '';
      });
      log(searchResult.includes('博世') ? 'info' : 'error', `Visualize search: ${searchResult || 'empty'}`);
    }

    // ===== Test 6: Dashboard Stats =====
    console.log('\n========== TEST 6: Dashboard ==========');
    await page.click('button.nav-tab[data-page="dashboard"]');
    await page.waitForTimeout(500);

    const stats = await page.evaluate(() => DB.getStats());
    log('info', `Stats: products=${stats.totalProducts}, locations=${stats.totalLocations}, totalStock=${stats.totalStock}, outOfStock=${stats.outOfStock}, lowStock=${stats.lowStock}`);
    log(stats.totalProducts === 4 ? 'info' : 'error', `Total products: ${stats.totalProducts} (expected 4)`);
    log(stats.totalStock === 56 ? 'info' : 'error', `Total stock: ${stats.totalStock} (expected 56)`);
    log(stats.outOfStock >= 1 ? 'info' : 'warn', `Out of stock: ${stats.outOfStock} (expected >= 1)`);
    log(stats.lowStock >= 1 ? 'info' : 'warn', `Low stock: ${stats.lowStock} (expected >= 1)`);

    const statCards = await page.evaluate(() => {
      return document.querySelectorAll('.stat-card').length;
    });
    log(statCards === 5 ? 'info' : 'error', `Stat cards: ${statCards} (expected 5)`);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07-dashboard-with-data.png'), fullPage: true });

    // ===== Test 7: Logs Page =====
    console.log('\n========== TEST 7: Logs Page ==========');
    await page.click('button.nav-tab[data-page="logs"]');
    await page.waitForTimeout(500);

    const logRows = await page.evaluate(() => {
      return document.querySelectorAll('#page-logs .data-table tbody tr').length;
    });
    log(logRows >= 2 ? 'info' : 'error', `Log entries: ${logRows} (expected >= 2)`);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08-logs.png'), fullPage: true });

    // ===== Test 8: Export =====
    console.log('\n========== TEST 8: Export/Import ==========');
    await page.click('button.nav-tab[data-page="settings"]');
    await page.waitForTimeout(500);

    // Test export (triggers download)
    const exportData = await page.evaluate(() => {
      const data = DB.exportDatabase();
      return { size: data.length, success: data.length > 0 };
    });
    log(exportData.success ? 'info' : 'error', `Export data size: ${exportData.size} bytes`);

    // Save export for later import test
    const exportBuffer = await page.evaluate(() => {
      const data = DB.exportDatabase();
      return Array.from(new Uint8Array(data));
    });

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09-settings.png'), fullPage: true });

    // Test import
    const importResult = await page.evaluate((buf) => {
      try {
        DB.importDatabase(new Uint8Array(buf).buffer);
        const stats = DB.getStats();
        return { success: true, products: stats.totalProducts };
      } catch (e) {
        return { success: false, error: e.message };
      }
    }, exportBuffer);
    log(importResult.success ? 'info' : 'error',
      `Import: ${importResult.success ? `OK (${importResult.products} products)` : 'FAIL: ' + importResult.error}`);

    // ===== Test 9: Inventory Adjustment =====
    console.log('\n========== TEST 9: Inventory Adjustment ==========');
    const adjustResult = await page.evaluate(([locId, pIds]) => {
      try {
        // Adjust product 2 stock from 1 to 5
        DB.setInventory(pIds[1], locId, 3, 5);
        DB.addLog({ product_id: pIds[1], type: 'adjust', quantity_change: 4, to_location_id: locId, to_layer: 3, note: '盘点调整' });
        // Check
        const inv = DB.getInventoryByLocation(locId);
        const product2Inv = inv.find(i => i.product_id === pIds[1]);
        return { success: true, quantity: product2Inv ? product2Inv.quantity : -1 };
      } catch (e) {
        return { success: false, error: e.message };
      }
    }, [locationId, productIds]);
    log(adjustResult.success && adjustResult.quantity === 5 ? 'info' : 'error',
      `Stock adjustment: ${adjustResult.success ? `qty=${adjustResult.quantity}` : 'FAIL: ' + adjustResult.error}`);

    // Test out-of-stock check (product with 0 inventory = deleted row, correct behavior)
    const outCheck = await page.evaluate(([locId, pIds]) => {
      const totalStock = DB.getTotalStock(pIds[3]);
      const inv = DB.getInventoryByLocation(locId);
      const emptyItem = inv.find(i => i.product_id === pIds[3]);
      return { totalStock, emptyItem: emptyItem || null };
    }, [locationId, productIds]);
    log(outCheck.totalStock === 0 ? 'info' : 'error',
      `Out-of-stock product: totalStock=${outCheck.totalStock}, inLocation=${outCheck.emptyItem ? 'yes' : 'no (correctly removed)'}`);
    log(outCheck.totalStock === 0 ? 'info' : 'error', 'Out-of-stock detection correct (0 qty rows auto-deleted)');

    // ===== Test 10: Canvas Click → Shelf Facade Modal =====
    console.log('\n========== TEST 10: Shelf Facade via Canvas Click ==========');
    await page.click('button.nav-tab[data-page="visualize"]');
    await page.waitForTimeout(800);

    // Click on the first location (A-01 shelf) in the view canvas
    const canvasClickResult = await page.evaluate((locId) => {
      const loc = DB.getLocations().find(l => l.id === locId);
      if (!loc) return { success: false, error: 'Location not found' };
      // Simulate click on the location center
      const canvas = document.getElementById('view-canvas');
      const rect = canvas.getBoundingClientRect();
      const StoreViewModule = StoreView;
      const scale = StoreViewModule.scale || 1;
      const panX = StoreViewModule.panX || 0;
      const panY = StoreViewModule.panY || 0;
      const cx = loc.pos_x * scale + panX + rect.left;
      const cy = loc.pos_y * scale + panY + rect.top;
      canvas.dispatchEvent(new MouseEvent('click', {
        clientX: cx + loc.width * scale / 2,
        clientY: cy + loc.height * scale / 2,
        bubbles: true
      }));
      return { success: true, clickedAt: { x: cx + loc.width * scale / 2, y: cy + loc.height * scale / 2 } };
    }, locationId);
    log(canvasClickResult.success ? 'info' : 'error',
      `Canvas click on shelf: ${canvasClickResult.success ? `OK (${Math.round(canvasClickResult.clickedAt?.x)},${Math.round(canvasClickResult.clickedAt?.y)})` : 'FAIL'}`);

    await page.waitForTimeout(800);

    // Check if modal opened
    const facadeModalOpen = await page.evaluate(() => {
      return document.getElementById('modal-overlay').classList.contains('show');
    });
    log(facadeModalOpen ? 'info' : 'warn',
      `Shelf facade modal: ${facadeModalOpen ? 'OPEN (OK)' : 'NOT OPEN (may need visual verification)'}`);

    if (facadeModalOpen) {
      // Check modal content
      const modalInfo = await page.evaluate(() => {
        const modal = document.getElementById('modal-content');
        const title = modal.querySelector('.modal-title')?.textContent || '';
        const items = modal.querySelectorAll('.shelf-item').length;
        const layers = modal.querySelectorAll('.shelf-layer').length;
        return { title, items, layers };
      });
      log('info', `Facade: "${modalInfo.title}" | ${modalInfo.items} items | ${modalInfo.layers} layers`);

      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '10-shelf-facade.png'), fullPage: true });

      // Test quick-in button
      const quickInBtn = await page.$('button:has-text("快速入库")');
      if (quickInBtn) {
        await quickInBtn.click();
        await page.waitForTimeout(500);
        const qinModal = await page.evaluate(() => {
          return document.getElementById('modal-overlay').classList.contains('show');
        });
        log(qinModal ? 'info' : 'error', `Quick-in modal: ${qinModal ? 'OK' : 'FAIL'}`);
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, '11-quick-in.png'), fullPage: true });
        // Close
        await page.click('.modal-close');
        await page.waitForTimeout(200);
      }

      // Close facade modal
      await page.click('.modal-close');
      await page.waitForTimeout(200);
    }

    // ===== Test 11: Modal interactions (edit product) =====
    console.log('\n========== TEST 11: Modal Interactions ==========');
    await page.click('button.nav-tab[data-page="products"]');
    await page.waitForTimeout(300);

    // Edit product modal
    const editBtn = await page.$('button:has-text("编辑")');
    if (editBtn) {
      await editBtn.click();
      await page.waitForTimeout(500);
      const editModalOk = await page.evaluate(() => {
        const overlay = document.getElementById('modal-overlay');
        return overlay.classList.contains('show');
      });
      log(editModalOk ? 'info' : 'error', `Edit product modal: ${editModalOk ? 'OK' : 'FAIL'}`);

      // Cancel
      await page.click('button:has-text("取消")');
      await page.waitForTimeout(200);
    }

    // ===== Final Summary =====
    console.log('\n========== TEST SUMMARY ==========');
    if (errors.length === 0 && warnings.length === 0) {
      console.log('✅ ALL TESTS PASSED - No errors or warnings');
    } else {
      console.log(`❌ ${errors.length} errors, ${warnings.length} warnings`);
      errors.forEach(e => console.log(`  ERROR: ${e}`));
      warnings.forEach(w => console.log(`  WARN: ${w}`));
    }

  } catch (e) {
    log('error', `Test script exception: ${e.message}`);
    console.error(e.stack);
  } finally {
    await browser.close();
  }
}

run().then(() => {
  if (errors.length > 0) process.exit(1);
  else process.exit(0);
}).catch(e => {
  console.error('FATAL:', e);
  process.exit(1);
});
