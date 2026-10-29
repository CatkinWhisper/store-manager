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
            <p style="font-size:13px;color:var(--text-secondary);margin-bottom:8px">
              支持 .db（数据库备份）、.csv（商品列表）格式。<br>
              <strong>.db 文件</strong>：覆盖全部数据 | <strong>.csv 文件</strong>：根据 SKU 自动匹配，新增或更新商品
            </p>
            <input type="file" id="import-file" accept=".db,.sqlite,.csv" style="display:none" onchange="ExportImport.handleImport(event)">
            <button class="btn btn-primary" onclick="document.getElementById('import-file').click()">📥 选择文件并导入</button>
            <button class="btn" onclick="ExportImport.downloadCSVTemplate()" style="margin-top:8px;font-size:12px">📄 下载 CSV 模板</button>
          </div>
          <div style="border-top:1px solid var(--border)"></div>
          <div>
            <h4 style="margin-bottom:8px;color:var(--danger)">⚠️ 清空数据</h4>
            <p style="font-size:13px;color:var(--text-secondary);margin-bottom:8px">删除所有商品、货架、库存和操作记录，恢复到初始状态。此操作不可撤销。</p>
            <button class="btn" style="background:var(--danger);color:#fff" onclick="ExportImport.confirmClearAll()">🗑 清空全部数据</button>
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

  confirmClearAll() {
    App.openModal(`
      <div class="modal-header"><span class="modal-title">⚠️ 确认清空数据</span><button class="modal-close" onclick="App.closeModal()">×</button></div>
      <div style="padding:16px 0">
        <p style="color:var(--danger);font-weight:600;margin-bottom:12px">此操作不可撤销，建议先导出备份！</p>
        <p style="color:var(--text-secondary);margin-bottom:8px">将删除：所有商品、库存记录、操作日志、供应商信息</p>
        <p style="color:var(--success);margin-bottom:12px">保留：货架布局（商店建模）不会被清除</p>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">
        <button class="btn" onclick="App.closeModal()">取消</button>
        <button class="btn" style="background:var(--danger);color:#fff" onclick="ExportImport.doClearAll(false)">清空商品+库存</button>
        <button class="btn" style="background:var(--danger);color:#fff" onclick="ExportImport.doClearAll(true)">清空全部（含布局）</button>
      </div>`);
  },

  doClearAll(includeLocations) {
    DB.run('DELETE FROM stock_logs');
    DB.run('DELETE FROM inventory');
    DB.run('DELETE FROM products');
    DB.run('DELETE FROM suppliers');
    if (includeLocations) {
      DB.run('DELETE FROM locations');
    }
    const msg = includeLocations ? '全部数据已清空' : '商品和库存已清空（布局保留）';
    Utils.showToast(msg + '，即将刷新页面', 'success');
    App.closeModal();
    setTimeout(() => location.reload(), 800);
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

  async handleImport(event) {
    const file = event.target.files[0];
    if (!file) return;

    const ext = file.name.split('.').pop().toLowerCase();

    if (ext === 'db' || ext === 'sqlite' || ext === 'bin') {
      // .db 文件 → 覆盖式整库恢复（保持原有逻辑）
      if (!await Utils.confirm('导入 .db 文件将【覆盖】当前全部数据（商品、布局、库存、日志），确定继续？\n建议先导出备份。')) {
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
      return;
    }

    if (ext === 'csv') {
      // CSV 文件 → 预览 + Upsert
      await this.previewCSV(file);
      event.target.value = '';
      return;
    }

    Utils.showToast('不支持的文件格式，请选择 .db 或 .csv 文件', 'error');
    event.target.value = '';
  },

  downloadCSVTemplate() {
    const bom = '﻿';
    const header = '名称,SKU,分类,品牌,型号,规格,单位,成本价,售价,低库存预警,备注';
    const example = '示例商品,DZJ-001,电动工具,博世,GBH 2-28,钻孔直径28mm,台,1500,2199,5,';
    const content = bom + header + '\n' + example;
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'import-template.csv';
    a.click();
    URL.revokeObjectURL(url);
    Utils.showToast('CSV 模板已下载', 'success');
  },

  async previewCSV(file) {
    const text = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file, 'UTF-8');
    });

    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) {
      Utils.showToast('CSV 文件为空或只有表头', 'error');
      return;
    }

    // 解析表头，确定列
    const header = lines[0].split(',').map(h => h.trim());

    // 构建 列名→索引 映射（支持中英文表头，大小写不敏感）
    const COLUMN_ALIASES = {
      name:         ['名称', 'name'],
      sku:          ['sku'],
      category:     ['分类', 'category'],
      brand:        ['品牌', 'brand'],
      model:        ['型号', 'model'],
      spec:         ['规格', 'spec'],
      unit:         ['单位', 'unit'],
      cost_price:   ['成本价', 'cost_price'],
      retail_price: ['售价', '零售价', 'retail_price'],
      low_stock_alert: ['低库存预警', 'low_stock_alert'],
      note:         ['备注', 'note'],
    };
    const colMap = {};
    for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
      for (let i = 0; i < header.length; i++) {
        if (aliases.some(a => a.toLowerCase() === header[i].toLowerCase())) {
          colMap[field] = i;
          break;
        }
      }
    }
    function getCol(cols, field, fallbackIdx) {
      const idx = colMap[field] !== undefined ? colMap[field] : fallbackIdx;
      return (cols[idx] || '').trim();
    }

    // 解析数据行
    const rows = [];
    const skuSet = new Set();
    const duplicateSKUs = new Set();

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',');
      const name = getCol(cols, 'name', 0);
      if (!name) continue;

      const sku = getCol(cols, 'sku', 1);
      // SKU 格式校验（仅允许字母、数字、连字符、下划线、点号）
      let skuWarning = null;
      if (sku && !/^[A-Za-z0-9\-_\.]+$/.test(sku)) {
        skuWarning = `SKU "${sku}" 含特殊字符，可能影响后续匹配`;
      }

      // 检查文件内重复 SKU
      if (sku && skuSet.has(sku)) {
        duplicateSKUs.add(sku);
      }
      if (sku) skuSet.add(sku);

      const existing = sku ? DB.queryOne('SELECT id, name FROM products WHERE sku = ?', [sku]) : null;

      rows.push({
        name,
        sku: sku || null,
        category: getCol(cols, 'category', 2) || null,
        brand: getCol(cols, 'brand', 3) || null,
        model: getCol(cols, 'model', 4) || null,
        spec: getCol(cols, 'spec', 5) || null,
        unit: getCol(cols, 'unit', 6) || '台',
        cost_price: parseFloat(getCol(cols, 'cost_price', 7)) || 0,
        retail_price: parseFloat(getCol(cols, 'retail_price', 8)) || 0,
        low_stock_alert: parseInt(getCol(cols, 'low_stock_alert', 9)) || 5,
        note: getCol(cols, 'note', 10) || null,
        exists: !!existing,
        existingId: existing ? existing.id : null,
        existingName: existing ? existing.name : null,
        skuWarning,
      });
    }

    // 文件内存在重复 SKU，拒绝导入
    if (duplicateSKUs.size > 0) {
      const dupList = [...duplicateSKUs].join(', ');
      Utils.showToast(`CSV 文件中存在重复 SKU：${dupList}，请清理后重新导入`, 'error');
      return;
    }

    // 构建预览弹窗
    const newCount = rows.filter(r => !r.exists).length;
    const updateCount = rows.filter(r => r.exists).length;

    let previewHtml = `
    <div class="modal-header">
      <span class="modal-title">📥 导入预览 — ${Utils.escapeHtml(file.name)}</span>
      <button class="modal-close" onclick="App.closeModal()">×</button>
    </div>
    <div style="display:flex;gap:16px;margin-bottom:12px;font-size:13px">
      <span style="color:var(--success)">🆕 新增 ${newCount} 款</span>
      <span style="color:var(--accent)">🔄 更新 ${updateCount} 款</span>
      <span>📋 共 ${rows.length} 行</span>
    </div>
    <div style="max-height:300px;overflow-y:auto;margin-bottom:12px">
    <table class="data-table">
      <thead><tr><th>状态</th><th>名称</th><th>SKU</th><th>分类</th><th>售价</th></tr></thead>
      <tbody>`;

    for (const r of rows) {
      const status = r.exists
        ? `<span style="color:var(--accent)" title="将更新: ${Utils.escapeHtml(r.existingName || '')}">🔄 更新</span>`
        : '<span style="color:var(--success)">🆕 新增</span>';
      const skuWarnHtml = r.skuWarning
        ? ` <span style="color:var(--danger);font-size:11px;cursor:help" title="${Utils.escapeHtml(r.skuWarning)}">⚠️</span>`
        : '';
      previewHtml += `<tr>
      <td>${status}</td>
      <td>${Utils.escapeHtml(r.name)}</td>
      <td>${Utils.escapeHtml(r.sku || '-')}${skuWarnHtml}</td>
      <td>${Utils.escapeHtml(r.category || '-')}</td>
      <td>¥${(r.retail_price || 0).toFixed(2)}</td>
    </tr>`;
    }

    previewHtml += `</tbody></table></div>
    <div style="display:flex;gap:8px;justify-content:space-between;align-items:center">
      <span style="font-size:12px;color:var(--text-secondary)">💡 已有 SKU 将更新商品信息，不存在的 SKU 将新增</span>
      <div style="display:flex;gap:8px">
        <button class="btn" onclick="App.closeModal()">取消</button>
        <button class="btn btn-primary" id="btn-confirm-import">确认导入</button>
      </div>
    </div>`;

    App.openModal(previewHtml);

    // 绑定确认按钮
    document.getElementById('btn-confirm-import').addEventListener('click', () => {
      this.doImportCSV(rows);
    });
  },

  doImportCSV(rows) {
    let added = 0;
    let updated = 0;
    const failed = [];

    for (const r of rows) {
      if (r.exists) {
        // 更新已有商品
        try {
          DB.updateProduct(r.existingId, {
            name: r.name,
            category: r.category,
            brand: r.brand,
            model: r.model,
            spec: r.spec,
            unit: r.unit,
            cost_price: r.cost_price,
            retail_price: r.retail_price,
            low_stock_alert: r.low_stock_alert,
            note: r.note,
          });
          updated++;
        } catch (e) {
          failed.push({ name: r.name, sku: r.sku, action: '更新', error: e.message });
        }
      } else {
        // 新增商品
        try {
          DB.addProduct({
            name: r.name,
            sku: r.sku,
            category: r.category,
            brand: r.brand,
            model: r.model,
            spec: r.spec,
            unit: r.unit,
            cost_price: r.cost_price,
            retail_price: r.retail_price,
            low_stock_alert: r.low_stock_alert,
            note: r.note,
          });
          added++;
        } catch (e) {
          failed.push({ name: r.name, sku: r.sku, action: '新增', error: e.message });
        }
      }
    }

    App.closeModal();
    let msg = `导入完成：新增 ${added} 款，更新 ${updated} 款`;
    if (failed.length > 0) {
      msg += `，${failed.length} 行失败`;
      const failDetail = failed.map(f => `• ${f.name}（${f.sku || '无SKU'}）- ${f.action}失败: ${f.error}`).join('\n');
      Utils.showToast(msg, 'warning');
      console.warn('CSV 导入失败详情:\n' + failDetail);
    } else {
      Utils.showToast(msg, 'success');
    }

    // 如果当前在商品页，刷新列表
    if (App.currentPage === 'products') ProductManager.render();
  }
};
