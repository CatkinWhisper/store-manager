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

      let borderColor = loc.color;
      if (status === 'warning') borderColor = '#f59e0b';

      ctx.fillStyle = loc.color + '25';
      ctx.fillRect(loc.pos_x, loc.pos_y, loc.width, loc.height);

      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(loc.pos_x, loc.pos_y, loc.width, loc.height);

      const layerH = loc.height / loc.shelf_count;
      for (let i = 1; i < loc.shelf_count; i++) {
        ctx.strokeStyle = '#ddd';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(loc.pos_x, loc.pos_y + layerH * i);
        ctx.lineTo(loc.pos_x + loc.width, loc.pos_y + layerH * i);
        ctx.stroke();
      }

      ctx.fillStyle = loc.color;
      ctx.font = 'bold 11px "Microsoft YaHei"';
      ctx.textAlign = 'center';
      const isStore = loc.type === 'store';
      ctx.fillText(`${isStore ? '🗄️' : '🏭'} ${loc.name}`, loc.pos_x + loc.width / 2, loc.pos_y + loc.height / 2 + 4);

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
