// store-manager/js/app.js

const App = {
  currentPage: 'dashboard',

  async init() {
    try {
      await DB.init();
      console.log('Database ready');
    } catch (e) {
      console.error('DB init failed:', e);
      document.body.innerHTML = '<div style="padding:40px;text-align:center"><h2>初始化失败</h2><p>请使用现代浏览器（Chrome/Edge）打开此页面</p><p style="color:#999">错误: ' + Utils.escapeHtml(e.message) + '</p></div>';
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
