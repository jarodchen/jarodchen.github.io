---
banner: /images/banner-database.webp
title: SQL 执行计划 & 成本优化器
description: EXPLAIN 看懂了，但优化器是怎么决定"用哪个索引"、"先 JOIN 哪张表"的？成本模型是什么？基数估计不准会让优化器选错索引？这篇把 MySQL 8.0 的优化器核心逻辑讲透。
date: 2027-01-19T10:00:00
pub-blog: true
status: published
created: 2027-01-19T10:00:00
modified: 2027-01-19T10:00:00
category: 数据库
tags:
  - 深度解析
  - 优化器
  - EXPLAIN
  - 原理
---

> 📖 **本篇范围**：先讲**通用概念**（所有数据库共通），再讲 **MySQL InnoDB** 实现细节。通用部分不用标，进入 InnoDB 特有的实现章节时会用 🔧 标注，其他数据库（PG/Oracle/SQL Server）实现不同但原理相通。

# SQL 执行计划 & 成本优化器

> 写了 `SELECT * FROM orders WHERE user_id = 123`，优化器凭什么选 `idx_user` 而不是 `idx_status`？JOIN 三表时，先查 orders 还是先查 users？MySQL 内部有一个**成本优化器**，它给每个候选执行路径算个成本数，选最小的那个。但成本算不准的时候也会选错 —— 这篇把优化器怎么想、怎么算、怎么用 EXPLAIN 看它的思考过程。

---

## 一句话先说透

> **优化器的决策流程**：解析 SQL → 生成候选执行计划 → 给每个计划算成本 → 选成本最低的。成本的核心是**需要读多少页**（Buffer Pool 命中的算 0.1，不在 Buffer Pool 的算 1.0，磁盘 I/O 成本 10 倍于 CPU）。

---

## 完整流程

```text
SQL 进来
  │
  ▼
① 词法 + 语法解析 → 生成语法树
  │
  ▼
② 预处理
  - 检查表、列、权限
  - 名字解析（关联到具体的表和列）
  - 展开 *（SELECT * 变成具体列）
  - 常量折叠（WHERE 1=2 直接变成 false）
  - 子查询上拉（可能把子查询转成 JOIN）
  │
  ▼
③ 优化器（Cost-Based Optimizer）
  - 生成多个候选执行计划
  - 给每个计划算成本
  - 选最低成本的
  │
  ▼
④ 生成执行计划（QEP = Query Execution Plan）
  │
  ▼
⑤ 执行器调用存储引擎接口逐行执行
```

优化器的入口在第 ③ 步。重点就在这里。

---

## 成本 = I/O 成本 + CPU 成本

> 🔧 **以下为 InnoDB 特有实现**，其他数据库行为不同。

MySQL 8.0 优化器的成本模型（其他数据库如 PG/Oracle 也各有自己的模型，但原理类似）：

```text
总成本 = I/O 成本 × io_block_read_cost + CPU 成本 × row_evaluate_cost
```

| 参数 | 默认值 | 含义 |
|------|--------|------|
| `io_block_read_cost` | 1.0 | 读一个不在 Buffer Pool 的页（随机 I/O） |
| `io_block_read_cost` 顺序读 | ~0.5 | 顺序读页更便宜（全表扫描是顺序） |
| `row_evaluate_cost` | 0.2 | 引擎层评估一行条件的成本 |

Buffer Pool 命中率：`innodb_buffer_pool_size` 大，Buffer Pool 命中率高 → 大部分 I/O 成本按 0.1 算（MySQL 8.0 对 Buffer Pool 中已缓存的页有系数）。

### 例子：选索引

```sql
-- 表 orders: 500 万行
-- 索引 idx_user(user_id), idx_status(status)
SELECT * FROM orders WHERE user_id = 123 AND status = 'pending';
```

优化器生成候选：
- 计划 1：走 idx_user → 定位到 user_id=123 的 500 行 → 再过滤 status
- 计划 2：走 idx_status → 定位到 status='pending' 的 150 万行 → 再过滤 user_id
- 计划 3：联合索引 idx_user_status（如果有）→ 直接定位 → 覆盖查询

成本估算：

| 计划 | 读索引页 | 读数据页 | CPU 过滤 | 总成本 |
|------|---------|---------|---------|--------|
| 计划 1（idx_user） | 2 | 500（回表） | 500 | 低 |
| 计划 2（idx_status） | 2 | 150 万（回表） | 150 万 | 极高 |
| 计划 3（联合索引） | 2 | 0（覆盖） | 0 | **最低** |

优化器选计划 3（如果有）或计划 1。

---

## 基数（Cardinality）和统计信息

优化器怎么知道"user_id=123 命中 500 行"？它靠**统计信息**。

```sql
-- 看索引基数（估算值）
SHOW INDEX FROM orders;
-- Cardinaity 列 = 估算的唯一值数量

-- 更准确的
SELECT * FROM information_schema.STATISTICS
WHERE table_name = 'orders';

-- 手动更新统计信息
ANALYZE TABLE orders;
```

### 什么是基数

```text
orders 表 user_id 列：
  500 万行，user_id 有 1 万个不同值
  → 基数 = 10000
  → 每个 user_id 平均命中 500 行
  → WHERE user_id = 123 → 估算 500 行
```

**基数越高**（唯一值越多），索引区分度越好，走索引的收益越大。**基数越低**（唯一值越少，比如 gender 只有 'M'/'F'），走索引的收益越小，优化器可能干脆选全表扫。

### 基数不准怎么办

```sql
-- 方式 1：ANALYZE TABLE
ANALYZE TABLE orders;
-- 扫描部分叶子页重新估算基数

-- 方式 2：调整采样页数
SET GLOBAL innodb_stats_persistent_sample_pages = 100;
-- 默认 20，表很大时调大一点更准

-- 方式 3：MySQL 8.0 新功能 - 直方图
ANALYZE TABLE orders UPDATE HISTOGRAM ON user_id, status WITH 256 BUCKETS;
-- 直方图让优化器对不均匀分布（比如少数热点 user_id）也能估准
```

### 基数不准导致的经典问题

```sql
-- 90% 的 orders 的 status 都是 'pending'（数据严重倾斜）
-- 统计信息说 status 基数 = 3（三个值）
-- WHERE status = 'pending' → 优化器估算命中 1/3 ≈ 166 万行
-- 优化器判断：走索引 + 回表 166 万次 → 不如全表扫（顺序读）
-- → EXPLAIN type=ALL

-- 但实际上 WHERE status = 'paid'（只有 10%）
-- 如果用户查的是 'paid'，优化器还是选 ALL → 慢
```

**解决**：建直方图 + 建合适的联合索引：

```sql
ANALYZE TABLE orders UPDATE HISTOGRAM ON status WITH 256 BUCKETS;
CREATE INDEX idx_status_created ON orders(status, created_at);
```

---

## JOIN 顺序：为什么是先 A 后 B 后 C

三表 JOIN：

```sql
SELECT * FROM orders t1
JOIN users t2 ON t1.user_id = t2.id
JOIN products t3 ON t1.product_id = t3.id
WHERE t2.name = 'Tom';
```

优化器要决定**先查哪张，再查哪张**。顺序很重要 —— 驱动表（第一个）的过滤结果集越小越好。

### Nested Loop Join（NLJ）

MySQL 默认的 JOIN 算法（除了 Hash Join）。

```text
驱动表 t2（users）
  → 过滤 name = 'Tom' → 1 行
  → 对这 1 行的每个 id
    → 查被驱动表 t1（orders）ON t1.user_id = t2.id
    → 对 t1 的每一行
      → 查被驱动表 t3（products）ON t1.product_id = t3.id
```

驱动表的选择标准：**WHERE 过滤后结果集最小**。优化器给每个候选顺序算成本，选最小的。

### Block Nested Loop Join（BNL）

没有合适索引时，被驱动表会被读很多次。BNL 优化：把驱动表的结果集**块加载到内存**（join_buffer），然后和被驱动表做批量匹配，减少磁盘 I/O。

### Hash Join（MySQL 8.0+）

MySQL 8.0.18 引入。两表 JOIN 条件是等值条件、两边都没有可用索引时，用 Hash Join：把小表加载内存建 Hash 表，大表逐行 probe。

```sql
-- EXPLAIN 里能看到
EXPLAIN SELECT ... FROM t1 JOIN t2 ON t1.id = t2.id;
-- Extra: Using hash
```

---

## 8.0 优化器新特性

### Histogram（直方图）

上面讲的，解决数据倾斜问题。

### Invisible Index（不可见索引）

```sql
CREATE INDEX idx_test ON orders(user_id, status) INVISIBLE;
-- 索引正常维护（写操作还是要更新），但优化器不使用

-- 测试完可以恢复可见
ALTER TABLE orders ALTER INDEX idx_test VISIBLE;

-- 删掉
ALTER TABLE orders DROP INDEX idx_test;
```

**非常有用**：你想加一个索引但怕加错了影响线上性能 → 先加 INVISIBLE → 观察 EXPLAIN 行为 → 确认对了再改 VISIBLE。

### Descending Index（降序索引）

```sql
-- MySQL 8.0.8+ 支持
CREATE INDEX idx_created_desc ON orders(created_at DESC);
-- ORDER BY created_at DESC, id ASC 时可以用
```

以前降序排序要 filesort，现在降序索引直接支持。

### Window Functions（窗口函数）

```sql
SELECT id, user_id,
       ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC) AS rn
FROM orders;
```

---

## 怎么强制优化器的选择

### Hint

```sql
-- 强制走某个索引
SELECT * FROM orders FORCE INDEX (idx_user) WHERE user_id = 123;
SELECT * FROM orders USE INDEX (idx_user) WHERE user_id = 123;
SELECT * FROM orders IGNORE INDEX (idx_user) WHERE user_id = 123;

-- 强制 JOIN 顺序
SELECT * FROM orders STRAIGHT_JOIN users ON orders.user_id = users.id;

-- MySQL 8.0+ 的 Hint
SELECT /*+ INDEX(orders idx_user) */ * FROM orders WHERE user_id = 123;
SELECT /*+ JOIN_ORDER(orders, users, products) */ ...;
SELECT /*+ JOIN_FIXED_ORDER() */ ...;  -- 按 FROM 顺序
```

**慎用 Hint**。Hint 是补丁，正确的做法是**让优化器自己能选对**（建好索引、更新统计信息、检查数据分布）。Hint 用多了说明索引设计有问题。

### STRAIGHT_JOIN

等同于 `SELECT /*+ JOIN_FIXED_ORDER() */ ...` —— 强制驱动表 = FROM 里的第一个表。当你非常确定哪个表应该先查时用。

---

## 常见误区

| 误区 | 真相 |
|------|------|
| 优化器一定选最优 | ❌ 基数不准时可能选错，加 Hint 兜底 |
| EXPLAIN 的 rows 是精确值 | ❌ 估算，要对比 EXPLAIN ANALYZE 的 actual rows |
| 联合索引顺序随便排 | ❌ 联合索引 `(a, b, c)` 和 `(c, b, a)` 查 `WHERE a=?` 时效率完全不同 |
| 加 INVISIBLE 索引没成本 | ❌ 写操作还是要维护这个索引，只是优化器不读 |
| 8.0 才有 Hash Join | ❌ MariaDB 10+ 早有了，8.0 是跟上 |

---

## 下一篇

这篇讲了优化器选索引、选 JOIN 顺序、成本怎么算、基数不准会怎样。下一篇讲**慢查询定位与优化流程** —— 从慢查询日志到 EXPLAIN 到加索引到验证，一个完整的排查 + 优化方法论。

---

**系列导航**：[数据库实战系列 · 目录](./目录.md) | 上一篇：[12 · EXPLAIN 逐字段解读](./数据库实战-12-EXPLAIN逐字段解读.md) | 下一篇：[14 · 慢查询定位与优化流程](./数据库实战-14-慢查询定位与优化流程.md)
