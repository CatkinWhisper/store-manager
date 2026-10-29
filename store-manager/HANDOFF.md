# 电动工具商店库存管理系统 — 项目状态

> 最后更新：2026-07-25 | v1.1 仪表盘修正 + 简易入库完成

## 启动

```powershell
cd store-manager && python -m http.server 8765
# 浏览器打开 http://localhost:8765
```

**强制刷新**：`Ctrl+Shift+R`（文件更新后必须，否则浏览器缓存旧 JS）

## 文件结构

```
store-manager/
├── index.html              ← 入口
├── css/style.css           ← 全局样式
├── js/
│   ├── app.js              ← 主入口、Tab导航、模态弹窗
│   ├── db.js               ← SQLite CRUD（5张表）
│   ├── utils.js            ← 工具函数
│   ├── product-manager.js  ← 商品管理 + 供应商管理
│   ├── store-editor.js     ← 拖拽建模（已改为操作即保存）
│   ├── store-view.js       ← 2D 俯视图
│   ├── shelf-view.js       ← 货架立面展开
│   ├── inventory.js        ← 库存调整
│   ├── dashboard.js        ← 仪表盘/预警
│   └── export-import.js    ← 统一导入(.db/.csv) + 导出
├── lib/
│   ├── sql-wasm.js / sql-wasm.wasm  ← SQLite WASM
├── docs/
│   ├── industry-standards.md        ← 6领域28条行业标准 + 31项审查清单
│   ├── import-standards.md          ← CSV/DB导入7项标准
│   └── superpowers/                  ← 设计文档(design.md)和实现计划(plan.md)
└── tests/
    ├── seed-products.csv            ← 77款真实电动工具种子数据
    ├── test.js, debug-modeling.js   ← Playwright 测试脚本
    └── test-screenshots/
```

## 数据库：5 张表

products → locations → inventory（商品×位置×层）← 库存
products → stock_logs（不可变审计日志）
suppliers → products

## 上次会话完成

- ✅ 仪表盘库存状态三分类（未入库 / 售空 / 低库存），KPI 卡片 5→6
- ✅ 快捷入库弹窗（选商品→自动带出供应商→选货位→入库，写 inventory + stock_logs）
- ✅ db.js 新增 `getUnstockedProducts()`、`addStockIn()` 方法

## 往期完成

- ✅ 建模页面自动保存（拖放/编辑/移动立即写 DB）
- ✅ 统一导入（.db覆盖还原 / .csv Upsert预览确认）
- ✅ 77 款真实电动工具 CSV 种子数据
- ✅ 全领域行业标准文档化（docs/industry-standards.md、import-standards.md）

## 已知问题 / 待做

| 优先级 | 问题 | 方向 |
|--------|------|------|
| ~~高~~ | ~~仪表盘把"未入库"当"售空"报~~ | ✅ 已修复：三状态区分 |
| ~~高~~ | ~~无简易入库功能~~ | ✅ 已完成：快捷入库弹窗 |
| 中 | 电动工具分类未对齐国标 GB/T 9088 | 参考 docs/industry-standards.md §3 |
| 低 | 无暗色模式 | 参考 docs/industry-standards.md §6.4 |

## 开发规则

- **子 agent 做修改**：涉及逻辑变更的文件必须派子 agent（参见 CLAUDE.md 决策矩阵）
- **改前读 docs/industry-standards.md**：对照审查清单
- **改后清理**：删除 node_modules/、package.json 等临时文件
- **测试脚本在 tests/ 中**，不在项目根目录放测试文件

## 重要：不要全读

接手时只需读完这个文件 + `docs/industry-standards.md` 的附录审查清单即可。
不要一次性加载 design.md 和 plan.md（它们各 2000+ 行），需要时再按需查阅。
