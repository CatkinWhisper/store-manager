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
    if (App.currentPage === 'visualize') StoreView.render();
  }
};
