# 仪表盘修正 + 简易入库 — 设计文档

> 日期：2026-07-25 | 状态：待实现

## 1. 仪表盘库存状态区分

### 问题

`getStats().outOfStock` 把库存为 0 的商品统一计为"售空"，实际包含两种：
- **未入库**：商品已建档，inventory 表无任何记录
- **售空**：inventory 表有记录，但 SUM(quantity) = 0

### 数据层（db.js）

`getStats()` 拆分查询：

| 字段 | SQL | 语义 |
|------|-----|------|
| `unstocked` | `LEFT JOIN inventory ... HAVING COUNT(i.product_id) = 0` | 从未入库 |
| `outOfStock` | `HAVING COUNT(i.product_id) > 0 AND SUM(i.quantity) = 0` | 有记录已归零 |
| `lowStock` | 现有逻辑不变 | 低库存预警 |

新增 `getUnstockedProducts()` 方法，返回未入库商品列表。

### 展示层（dashboard.js）

KPI 卡片从 5 → 6 个，新增"待入库"卡片：

```
商品种类 | 货架位置 | 总库存 | 待入库(灰) | 已售空(红) | 低库存(橙)
```

补货列表区分：
- 售空商品 → 红色标签"已售空"
- 未入库商品 → 灰色标签"待入库"，提示语"尚未入库，请执行入库操作"

### 标准依据

- §1.1 商品建档与库存分离
- §4.2 库存汇总使用 COALESCE
- §6.1 预警区按严重程度排序

---

## 2. 简易入库功能

### 入口

仪表盘顶部 KPI 区旁"快捷入库"按钮（§6.1 操作区紧邻仪表盘）。

### 弹窗表单

```
商品：下拉搜索（必填）
供应商：自动关联，可改（必填）
入库货位：下拉选择（必填）
货架层号：数字，默认 1（必填）
数量：正整数（必填）
备注：选填
```

### 后端逻辑

1. 选商品 → 自动带出 `products.supplier_id` → 显示供应商名
2. 货位下拉来自 `locations` 表
3. 层号受货位 `shelf_count` 约束（超出警告不阻止）
4. 确认后：
   - `inventory` 表：INSERT 或 UPDATE（同 product+location+layer 则累加）
   - `stock_logs` 表：INSERT type='in', quantity_change=+N, to_location_id, to_layer
5. Toast 反馈结果

### 标准依据

- §1.5 入库必须关联供应商、正值、记录货位
- §6.3 操作结果即时反馈

---

## 3. 影响范围

| 文件 | 变更 |
|------|------|
| `js/db.js` | 修改 `getStats()`，新增 `getUnstockedProducts()`、`addStockIn()` |
| `js/dashboard.js` | 新增 KPI 卡片、修改补货列表、新增入库按钮和弹窗 |

不涉及 HTML/CSS 结构变更。

---

## 4. 自检

- [x] 无 TBD/占位符
- [x] 与 §1.1/§1.5/§4.2/§6.1/§6.3 一致
- [x] 范围聚焦，单次实现计划可覆盖
- [x] 未入库 ≠ 售空 的语义明确无歧义
