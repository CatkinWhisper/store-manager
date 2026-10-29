// store-manager/js/store-editor.js

const StoreEditor = {
  canvas: null,
  ctx: null,
  locations: [],
  dragging: null,
  placing: null,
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
    this.zoomLabel = document.getElementById('zoom-level');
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

  screenToWorld(sx, sy) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (sx - rect.left - this.panX) / this.scale,
      y: (sy - rect.top - this.panY) / this.scale,
    };
  },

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
    if (e.button === 2) {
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
    if (this.dragging && this.dragging.id > 0) {
      DB.updateLocation(this.dragging.id, { pos_x: this.dragging.pos_x, pos_y: this.dragging.pos_y });
    }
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
    let data;
    try { data = JSON.parse(e.dataTransfer.getData('text/plain')); } catch (ex) { return; }
    const world = this.screenToWorld(e.clientX, e.clientY);

    const name = data.type === 'warehouse'
      ? `仓库${this.locations.filter(l => l.type === 'warehouse').length + 1}`
      : `货架${String.fromCharCode(65 + this.locations.filter(l => l.type === 'store').length)}`;

    const colors = ['#4B5563','#059669','#7C3AED','#DB2777','#2563EB','#D97706','#0891B2','#BE185D'];
    const colorIdx = this.locations.length % colors.length;

    const newLoc = {
      id: -Date.now(),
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

    const overlaps = this.locations.some(loc =>
      newLoc.pos_x < loc.pos_x + loc.width &&
      newLoc.pos_x + newLoc.width > loc.pos_x &&
      newLoc.pos_y < loc.pos_y + loc.height &&
      newLoc.pos_y + newLoc.height > loc.pos_y
    );
    if (overlaps) {
      newLoc.pos_x += 20;
      newLoc.pos_y += 20;
    }

    this.locations.push(newLoc);
    newLoc.id = DB.addLocation(newLoc);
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
    if (loc) {
      Object.assign(loc, data);
      if (id > 0) DB.updateLocation(id, data);
    }
    App.closeModal();
    this.draw();
  },

  deleteLocation(id) {
    if (!confirm('确定删除此位置？关联的库存数据也会被清除。')) return;
    const idx = this.locations.findIndex(l => l.id === id);
    if (idx >= 0) {
      if (id > 0) {
        try { DB.deleteLocation(id); }
        catch (ex) { Utils.showToast('删除失败: ' + ex.message, 'error'); return; }
      }
      this.locations.splice(idx, 1);
    }
    App.closeModal();
    this.draw();
  },

  saveAll() {
    for (const loc of this.locations) {
      const data = {
        name: loc.name, type: loc.type, pos_x: loc.pos_x, pos_y: loc.pos_y,
        width: loc.width, height: loc.height, shelf_count: loc.shelf_count,
        color: loc.color, note: loc.note,
      };
      if (loc.id > 0) {
        DB.updateLocation(loc.id, data);
      } else {
        loc.id = DB.addLocation(data);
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

    ctx.fillStyle = '#fafafa';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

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

    ctx.fillStyle = '#fff3e0';
    ctx.fillRect(620, 0, 400, 500);
    ctx.strokeStyle = '#ffcc80';
    ctx.setLineDash([8, 4]);
    ctx.strokeRect(620, 0, 400, 500);
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffb74d';
    ctx.fillText('仓库区域', 630, 16);

    this.locations.forEach(loc => {
      const isSelected = loc.id === this.selectedId;
      const isStore = loc.type === 'store';

      ctx.fillStyle = loc.color + '30';
      ctx.fillRect(loc.pos_x, loc.pos_y, loc.width, loc.height);
      ctx.strokeStyle = isSelected ? '#2563eb' : loc.color;
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.strokeRect(loc.pos_x, loc.pos_y, loc.width, loc.height);

      const layerH = loc.height / loc.shelf_count;
      for (let i = 1; i < loc.shelf_count; i++) {
        ctx.strokeStyle = loc.color + '50';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(loc.pos_x, loc.pos_y + layerH * i);
        ctx.lineTo(loc.pos_x + loc.width, loc.pos_y + layerH * i);
        ctx.stroke();
      }

      ctx.fillStyle = loc.color;
      ctx.font = 'bold 12px "Microsoft YaHei"';
      ctx.textAlign = 'center';
      const icon = isStore ? '🗄️' : '🏭';
      ctx.fillText(`${icon} ${loc.name}`, loc.pos_x + loc.width / 2, loc.pos_y + loc.height / 2 + 5);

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

    this.zoomLabel && (this.zoomLabel.textContent = Math.round(this.scale * 100) + '%');
  },

  getAllLocations() { return this.locations; }
};
