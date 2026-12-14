---
banner: /images/banner-database.webp
title: COUNT、分页、OR、子查询的坑
description: 高频 SQL 写法里藏着不少陷阱。COUNT(*) 和 COUNT(1) 有没有区别？LIMIT offset 为什么越翻越慢？OR 会让索引怎么失效？子查询什么时候比 JOIN 好？这篇把四个常见坑逐个讲透。
date: 2027-01-19T12:00:00
pub-blog: true
status: published
created: 2027-01-19T12:00:00
modified: 2027-01-19T12:00:00
category: 数据库
tags:
  - 深度解析
  - 调优
  - SQL
  - 常见坑
---

> 📖 **本篇范围**：先讲**通用概念**（所有数据库共通），再讲 **MySQL InnoDB** 实现细节。通用部分不用标，进入 InnoDB 特有的实现章节时会用 🔧 标注，其他数据库（PG/Oracle/SQL Server）实现不同但原理相通。

# COUNT、分页、OR、子查询的坑

> 你每天写 `COUNT(*)` 和 `LIMIT 10`，但你真的懂它们的坑吗？InnoDB 下 COUNT(\*) 和 COUNT(1) 到底谁快？分页第 100000 页为什么越来越慢？OR 什么时候会让两边的索引都废掉？子查询一定比 JOIN 差吗？这篇四个高频 SQL 场景的陷阱逐个讲透。

---

## 一句话先说透

> **性能问题很多时候不是数据库"不行"，是我们写 SQL 的方式没踩对数据库的长处。** 这四个坑：COUNT 要覆盖索引、分页要延迟关联、OR 要加索引、子查询要按场景选。

---

## 一、COUNT(\*) vs COUNT(1) vs COUNT(col)

### InnoDB 下

**三者速度一样**（在主键索引覆盖的情况下）。别再纠结了。

```sql
SELECT COUNT(*) FROM orders;      -- ✅ 一样快
SELECT COUNT(1) FROM orders;      -- ✅ 一样快
SELECT COUNT(id) FROM orders;     -- ✅ 一样快（id 是主键）
SELECT COUNT(name) FROM orders;   -- ❌ 可能慢（name 没索引）
```

为什么？InnoDB 下 `COUNT(*)` 的执行路径：

```text
1. 找到最小的可用索引树（不是聚簇！聚簇叶子存完整行大，二级索引叶子小）
2. 遍历这个索引的所有叶子节点
3. 数有多少行 → 返回
```

如果表上有 `idx_user(user_id)`，InnoDB 会选它（叶子 = [user_id, id]，比聚簇叶子小很多）。如果没有任何二级索引，只能扫聚簇索引（叶子 = 完整行，重）。

### COUNT(col) 有 NULL 的坑

```sql
-- name 列有一半是 NULL
SELECT COUNT(name) FROM users;      -- 只数非 NULL 的，50 万
SELECT COUNT(*) FROM users;         -- 数所有行，100 万
SELECT COUNT(1) FROM users;         -- 数所有行，100 万
```

**COUNT(col) 跳过 NULL**，结果可能和预期不一样。业务上只要表行数，直接用 `COUNT(*)`。

### 怎么加速 COUNT

```sql
-- ✅ 有覆盖索引时，COUNT 极快
CREATE INDEX idx_status ON orders(status);
SELECT COUNT(*) FROM orders WHERE status = 'pending';
-- 直接数 idx_status 的叶子节点行数，不用回表

-- ❌ 没索引时
SELECT COUNT(*) FROM big_table;
-- 只能扫聚簇索引（叶子存完整行），很慢
-- 加一个"最窄的二级索引"（比如最小的 INT 列）就能大幅加速
```

### MyISAM vs InnoDB

> 🔧 **以下为 InnoDB 特有实现**，其他数据库行为不同。

MyISAM 表引擎存了**表总行数计数**，`SELECT COUNT(*)` 直接返回计数。InnoDB 每执行一次 COUNT 都要扫索引（支持事务，行数可能变）。

---

## 二、分页：LIMIT offset 为什么越翻越慢

### 现象

```sql
SELECT * FROM orders ORDER BY created_at DESC LIMIT 0, 10;     -- 快，10ms
SELECT * FROM orders ORDER BY created_at DESC LIMIT 10000, 10; -- 中，50ms
SELECT * FROM orders ORDER BY created_at DESC LIMIT 100000, 10; -- 慢，500ms
SELECT * FROM orders ORDER BY created_at DESC LIMIT 500000, 10; -- 巨慢，2s
```

**offset 越大越慢**。为什么？

### 原理

```sql
-- LIMIT 500000, 10
-- 意思是：跳过前 500000 行，取接下来 10 行

-- InnoDB 实际执行路径：
-- 1. 按 ORDER BY created_at DESC 扫
-- 2. 一行一行往后数：第 1 行、第 2 行...第 500000 行 → 跳过
-- 3. 第 500001~500010 行 → 返回
```

引擎必须**完整遍历 offset + limit 行**才能知道"跳过了"。500000 行全部回表（取完整数据）后发现"哦，原来 offset 500000"，白跑了 499990 次回表。

### 解法 1：延迟关联（Deferred Join）

```sql
-- ❌ 原写法
SELECT * FROM orders ORDER BY created_at DESC LIMIT 100000, 10;

-- ✅ 延迟关联改写
SELECT t1.* FROM orders t1
JOIN (
  SELECT id FROM orders ORDER BY created_at DESC LIMIT 100000, 10
) t2 ON t1.id = t2.id;
```

内层子查询 `SELECT id` → **覆盖索引**（假设 `idx_created(created_at)`，叶子 = `[created_at, id]`）→ 不用回表，直接在索引树上数。offset 100000 次操作全在覆盖索引里发生（极快），最后只对 10 行回表。

### 解法 2：游标分页（Keyset Pagination）

```sql
-- ❌ 传统 offset 分页
SELECT * FROM orders ORDER BY created_at DESC LIMIT 100000, 10;

-- ✅ 游标分页：直接定位到"上一页最后一行之后"
-- 第一页
SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 10;
-- 返回 10 行，最后一行的 created_at = '2026-12-01', id = 500000

-- 第二页（游标 = 上一页最后一行）
SELECT * FROM orders
WHERE (created_at < '2026-12-01' OR (created_at = '2026-12-01' AND id < 500000))
ORDER BY created_at DESC, id DESC LIMIT 10;
```

游标分页的好处：**WHERE 条件直接走索引定位，引擎不需要"跳过"任何行**。直接从游标位置开始取 10 行。永远快，不管翻到第几页。

代价：**不能跳页**（比如用户输"跳到第 10 页"做不到），只能上一页 / 下一页。

### 对比表

| 方案 | 实现 | 能跳页 | 永远快 | 复杂度 |
|------|------|--------|--------|--------|
| LIMIT offset | 简单 | ✅ | ❌ offset 大会慢 | 低 |
| 延迟关联 | 覆盖索引 + JOIN | ✅ | ⚠️ 还是扫 offset 但比原写法快很多 | 中 |
| 游标分页 | 存上一页最后的键值 | ❌ | ✅ 永远快 | 中 |

---

## 三、OR 的坑

### 什么时候 OR 会让索引失效

```sql
-- ❌ 两边都有索引 → 可能用 Index Merge，也可能干脆全表扫
SELECT * FROM users WHERE name = 'Tom' OR age = 25;

-- EXPLAIN：
-- type: ALL（优化器判断 Index Merge 还不如全表扫）
```

原因：两边命中行数都多（比如 `name='Tom'` 命中 5%，`age=25` 命中 10%），Index Merge 要合并两个有序结果集 + 去重 + 回表，成本可能比全表扫还高。

### 解决方案

```sql
-- 方案 1：拆成 UNION
(SELECT * FROM users WHERE name = 'Tom')
UNION  -- 自动去重
(SELECT * FROM users WHERE age = 25);
-- UNION 能分别走两个索引

-- 方案 2：确保两边命中行数都少（基数高的列建索引）
CREATE INDEX idx_name ON users(name);    -- name 基数高
CREATE INDEX idx_phone ON users(phone);  -- phone 基数高
SELECT * FROM users WHERE name = 'Tom' OR phone = '138...';
-- 两边基数都高 → 每个条件命中几行 → Index Merge 收益大
```

### OR 的另一个坑：隐式类型转换

```sql
-- phone 是 VARCHAR，数字列转字符串 OR 可能触发隐式转换
SELECT * FROM users WHERE phone = 13800000000 OR name = 'Tom';
-- phone = 138... → CAST(phone AS SIGNED) = 138... → 索引失效
```

---

## 四、子查询 vs JOIN

### 什么时候子查询好

```sql
-- ✅ 单列值 IN 子查询，MySQL 会自动转成 semi-join（8.0+）
SELECT * FROM users
WHERE id IN (SELECT user_id FROM orders WHERE status = 'pending');
-- 优化器自动转成 JOIN：users JOIN orders ON users.id = orders.user_id
-- EXPLAIN 你可能看不到子查询，已经被上拉了

-- ❌ 相关子查询（DEPENDENT SUBQUERY），每一行都执行一次子查询
SELECT * FROM users u
WHERE EXISTS (
  SELECT 1 FROM orders o WHERE o.user_id = u.id AND o.status = 'pending'
);
-- 这个反而是好的！相关子查询用 EXISTS，找到第一个匹配就停
-- 比 IN 子查询（可能先算完整列表再过滤）在数据量大时更快
```

### 什么时候 JOIN 好

```sql
-- ✅ JOIN 适合多表条件组合
SELECT * FROM users u
JOIN orders o ON u.id = o.user_id
JOIN products p ON o.product_id = p.id
WHERE u.name = 'Tom' AND p.price > 100;

-- ❌ 把这种写成子查询会很绕，优化器也难优化
```

### 一句话选择：**MySQL 8.0+ 下，写 IN 子查询也没事，优化器会自动转。但业务语义上表达"关系"用 JOIN 更清晰。EXISTS 适合"只判断存在性"。**

### 坑：NOT IN vs LEFT JOIN ... WHERE ... IS NULL

```sql
-- ❌ NOT IN 有 NULL 陷阱
SELECT * FROM users
WHERE id NOT IN (SELECT user_id FROM orders WHERE status = 'cancelled');
-- 如果 orders 里 user_id 有 NULL → 整个 NOT IN 返回空！
-- NULL 和任何值做 IN/NOT IN 都返回 UNKNOWN（不是 TRUE 也不是 FALSE）

-- ✅ 改成 LEFT JOIN
SELECT u.* FROM users u
LEFT JOIN orders o ON u.id = o.user_id AND o.status = 'cancelled'
WHERE o.user_id IS NULL;
-- 语义更明确，也不会被 NULL 坑
```

---

## 一张表总结

| 场景 | 正确做法 | 错误做法 |
|------|---------|---------|
| 表行数 | `COUNT(*)` 直接用，InnoDB 下和 COUNT(1) 一样 | `COUNT(col)`（跳过 NULL 可能结果不同） |
| 覆盖 COUNT | 给查询条件建最窄的二级索引 | 扫聚簇索引（叶子存完整行，重） |
| 深分页 | 延迟关联或游标分页 | `LIMIT offset, 10`（offset 大会慢） |
| OR 条件 | 两边都加索引，或拆 UNION | 一边有一边没 → 大概率全表扫 |
| 子查询 | 8.0+ 下 IN 子查询没事（自动转 semi-join） | NOT IN（有 NULL 陷阱） |
| 存在性判断 | `EXISTS`（找到第一个就停） | `IN`（先算完整列表） |

---

## 数据库实战系列 · 查询优化部分到此结束

第三部分（查询优化）4 篇写完：

| 部分 | 篇数 | 编号 |
|------|------|------|
| **一、存储与索引** | 6 | 01-06 ✅ |
| **二、事务与锁** | 5 | 07-11 ✅ |
| **三、查询优化** | 4 | 12-15 ✅ |
| **四、复制与扩展** | 3 | 16 主从复制 / 17 读写分离 / 18 分库分表 |

继续写 16-18 吗？

---

**系列导航**：[数据库实战系列 · 目录](./目录.md) | 上一篇：[14 · 慢查询定位与优化流程](./数据库实战-14-慢查询定位与优化流程.md) | 下一篇：[16 · 主从复制原理 & 延迟问题](./数据库实战-16-主从复制原理与延迟.md)
