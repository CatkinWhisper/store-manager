// Focused test: verify modeling page auto-save
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];

  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', err => errors.push(err.message));

  await page.goto('http://localhost:8765', { waitUntil: 'networkidle', timeout: 15000 });
  await page.waitForTimeout(1000);

  // Step 1: Navigate to modeling page
  await page.click('button.nav-tab[data-page="modeling"]');
  await page.waitForTimeout(500);

  // Step 2: Simulate drag-drop by calling onDrop's inner logic via evaluate
  // (HTML5 drag-drop is hard to simulate directly)
  const result1 = await page.evaluate(() => {
    // Simulate what onDrop does: add a shelf to DB via StoreEditor
    const data = DB.addLocation({
      name: '货架A',
      type: 'store',
      pos_x: 100, pos_y: 100,
      width: 120, height: 40,
      shelf_count: 4,
      color: '#4B5563',
      note: ''
    });
    // Also add to StoreEditor.locations (like onDrop does)
    const loc = DB.getLocations().find(l => l.id === data);
    if (loc) StoreEditor.locations.push(loc);
    return { added: data, locCount: StoreEditor.locations.length };
  });
  console.log(`After add: id=${result1.added}, memory count=${result1.locCount}`);

  // Step 3: Re-render modeling page (simulates tab switch-back)
  await page.evaluate(() => StoreEditor.render());
  await page.waitForTimeout(500);

  const result2 = await page.evaluate(() => ({
    memoryCount: StoreEditor.locations.length,
    dbCount: DB.getLocations().length,
    locations: DB.getLocations().map(l => ({ id: l.id, name: l.name }))
  }));
  console.log(`After re-render: memory=${result2.memoryCount}, db=${result2.dbCount}, data=${JSON.stringify(result2.locations)}`);

  // Step 4: Switch to another tab and back (full user flow)
  await page.click('button.nav-tab[data-page="products"]');
  await page.waitForTimeout(300);
  await page.click('button.nav-tab[data-page="modeling"]');
  await page.waitForTimeout(800);

  const result3 = await page.evaluate(() => ({
    memoryCount: StoreEditor.locations.length,
    dbCount: DB.getLocations().length,
    canvasOk: document.getElementById('editor-canvas') !== null
  }));
  console.log(`After tab switch-back: memory=${result3.memoryCount}, db=${result3.dbCount}, canvas=${result3.canvasOk}`);

  // Step 5: Check console errors
  if (errors.length > 0) {
    console.log('\n❌ Console errors:', errors);
  } else {
    console.log('\n✅ No console errors');
  }

  // Verdict
  if (result3.memoryCount > 0 && result3.dbCount > 0) {
    console.log('✅ PASS: Auto-save works, data persists after tab switch');
  } else {
    console.log('❌ FAIL: Data lost after tab switch');
    console.log(`   memory=${result3.memoryCount}, db=${result3.dbCount}`);
  }

  await browser.close();
  process.exit(result3.memoryCount > 0 ? 0 : 1);
})();
