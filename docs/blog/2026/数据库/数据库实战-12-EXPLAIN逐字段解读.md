---
banner: /images/banner-database.webp
title: EXPLAIN 逐字段解读
description: EXPLAIN 输出的 12 个字段每个都代表什么？type 从 system 到 ALL 怎么排序？Extra 里的 Using filesort / Using temporary / Using index 是什么意思？这篇把 EXPLAIN 输出表彻底读透。
date: 2027-01-19T09:00:00
pub-blog: true
status: published
created: 2027-01-19T09:00:00
modified: 2027-01-19T09:00:00
category: 数据库
tags:
  - 深度解析
  - EXPLAIN
  - 调优
  - 查询优化
---

> 📖 **本篇范围**：先讲**通用概念**（所有数据库共通），再讲 **MySQL InnoDB** 实现细节。通用部分不用标，进入 InnoDB 特有的实现章节时会用 🔧 标注，其他数据库（PG/Oracle/SQL Server）实现不同但原理相通。

> 本篇几乎全是 MySQL / InnoDB 特有实现：`EXPLAIN` 命令本身 MySQL 特有（PG 用 `EXPLAIN ANALYZE`，Oracle 用 `EXPLAIN PLAN`），`type` 列、`key`、`Extra` 等字段的含义也对应 MySQL 优化器。

# EXPLAIN 逐字段解读

> 这篇把 EXPLAIN 的输出表从左到右每个字段都讲一遍。很多人只会看 type 和 Extra 里有没有 ALL，但剩下 10 个字段同样藏着信息 —— 什么时候用了索引、用的哪个索引、估算会扫多少行、有没有临时表、有没有 filesort。读完这篇，你拿到 EXPLAIN 输出一眼就能判断查询问题在哪。

---

## 一句话先说透

> **EXPLAIN = MySQL 优化器对你的 SQL 做了静态分析，告诉你它打算怎么执行。** 它不会真的执行 SQL（用 `EXPLAIN ANALYZE` 才会真跑并对比实际时间），所以 `rows` 字段是**估算值**，不是精确值。

---

## 怎么用

```sql
-- 最基础
EXPLAIN SELECT * FROM users WHERE name = 'Tom';

-- MySQL 8.0+ 推荐
EXPLAIN ANALYZE SELECT * FROM users WHERE name = 'Tom';
-- EXPLAIN ANALYZE 会真的执行 SQL（会改数据！别对 INSERT/UPDATE/DELETE 用）
-- 输出里多了 actual time / actual rows，能对比优化器估算和实际

-- 按 JSON 格式看（更详细，含成本估算）
EXPLAIN FORMAT=JSON SELECT ...;
```

---

## 12 个字段逐个讲

下面拿一个有代表性的查询举例：

```sql
EXPLAIN SELECT t1.*
FROM orders t1
JOIN users t2 ON t1.user_id = t2.id
WHERE t2.name = 'Tom' AND t1.status = 'pending'
ORDER BY t1.created_at DESC
LIMIT 10;
```

输出：

```text
+----+-------------+-------+--------+-------------------+---------+---------+----------------------+------+----------+------------------------------------+
| id | select_type | table | type   | possible_keys     | key     | key_len | ref                  | rows | filtered | Extra                              |
+----+-------------+-------+--------+-------------------+---------+---------+----------------------+------+----------+------------------------------------+
|  1 | SIMPLE      | t2    | ref    | PRIMARY,idx_name  | idx_name| 152     | const                |    1 |   100.00 | Using index condition; Using where |
|  1 | SIMPLE      | t1    | ref    | idx_user_status   | idx_user_status | 8     | t2.id,const          |   50 |   100.00 | Using filesort                     |
+----+-------------+-------+--------+-------------------+---------+---------+----------------------+------+----------+------------------------------------+
```

### 1. id

查询块标识。**每个 SELECT 一个 id**，id 从 1 开始递增。

- 简单查询（无子查询、无 UNION）：**全是 1**
- 有子查询：**子查询的 id 是外层 id+1**
- `UNION RESULT`：id 是 NULL

```text
EXPLAIN SELECT * FROM users
WHERE id IN (SELECT user_id FROM orders WHERE status = 'pending');

+----+------------------+
| id | select_type      |
+----+------------------+
|  1 | PRIMARY          |  ← 外层查询
|  2 | DEPENDENT SUBQUERY | ← 子查询
+----+------------------+
```

### 2. select_type

查询类型。

| select_type | 含义 |
|-------------|------|
| **SIMPLE** | 简单查询（无 UNION、无子查询） |
| **PRIMARY** | 子查询里的外层查询 |
| **SUBQUERY** | 子查询（不在 FROM 子句里） |
| **DEPENDENT SUBQUERY** | 子查询依赖外层（相关子查询） |
| **DERIVED** | 派生表（FROM 里的子查询） |
| **UNION** | UNION 的第二部分及以后 |
| **UNION RESULT** | UNION 结果集合并 |
| **MATERIALIZED** | 物化子查询（MySQL 8.0 优化器可能把子查询转成临时表再 JOIN） |

### 3. table

这一行的查询涉及**哪张表**。JOIN 时会有多行，每行对应一张表。

**顺序很重要** —— 优化器决定先查哪张后查哪张。上例里先查 t2（users），再查 t1（orders）。

### 4. type ← **最关键的字段**

**优化器用什么方式访问这张表的数据**。从好到坏排序：

| type | 含义 | 速度 | 什么时候出现 |
|------|------|------|------------|
| **system** | 表只有一行，const 的特例 | 极快 | `COUNT(*)` 子查询、单行物化视图 |
| **const** | 主键 / 唯一索引等值查询 | 极快 | `WHERE id = 42` |
| **eq_ref** | JOIN 用唯一索引匹配 | 快 | JOIN 的被驱动表用主键匹配 |
| **ref** | 普通索引等值查询 | 快 | `WHERE name = 'Tom'`（name 有索引） |
| **fulltext** | 全文索引查询 | 中 | `MATCH ... AGAINST` |
| **ref_or_null** | ref + 额外查 NULL | 中 | `WHERE name = 'Tom' OR name IS NULL` |
| **index_merge** | 多个索引合并 | 中 | `WHERE name = 'Tom' OR age = 25`（两边各有索引） |
| **range** | 索引范围查询 | 中 | `WHERE id > 100`、`LIKE 'Tom%'` |
| **index** | 扫整个索引树 | 中 | 覆盖索引 + 要扫描全部索引项 |
| **ALL** | **全表扫描** | **慢** | **要警惕！** |

**判断标准**：至少要 ref 或 range，低于 ref（index、ALL）就要审视。

### 5. possible_keys

**可能用到的索引**（优化器分析出来的候选）。NULL = 没有任何可用索引。

```text
possible_keys: PRIMARY,idx_name,idx_email
```

列出了所有可能的候选，但不代表最终会用。最终用哪个看 key 字段。

### 6. key ← **实际用了哪个索引**

最终选中的索引名。NULL = 没用到任何索引（type 会是 ALL）。

```text
key: idx_name    ← 实际用了 idx_name
```

### 7. key_len

**实际使用的索引长度（字节）**。可以用来判断联合索引用了多少列。

联合索引 `idx_user_status_created(user_id, status, created_at)`：

| 查询条件 | key_len | 用了几列 |
|---------|---------|---------|
| `WHERE user_id = 123` | 8（BIGINT） | 1 列 |
| `WHERE user_id = 123 AND status = 'pending'` | 8 + 3（VARCHAR(20) utf8mb3 ≈ 3B/char） | 2 列 |
| `WHERE user_id = 123 AND status = 'pending' AND created_at > ...` | 8 + 60 + 5（DATETIME） | 3 列（但 created_at 只部分用了） |

**注意 utf8mb4 = 4B/char，utf8mb3 = 3B/char，latin1 = 1B/char**。计算 key_len 时要考虑字符集。

### 8. ref

**索引的比较条件**。就是索引列和什么做比较。

| ref 值 | 含义 |
|--------|------|
| `const` | 和常量比较 |
| 另一个表的列名 | JOIN，和那个表的某列比较 |
| NULL | 自己单独用（范围查询 / 全索引扫描） |

```text
ref: t2.id,const
-- 联合索引 (user_id, status) 分别和 t2.id（JOIN）及 'pending'（常量）比较
```

### 9. rows ← **估算会扫描多少行**

优化器估算**要扫描多少行才能找到目标行**。注意是估算，不是精确值。

| rows | 含义 |
|------|------|
| 1 | 主键 / 唯一索引等值（const） |
| 几十 / 几百 | ref / range，好 |
| 几万 / 几十万 | 警惕！可能要调索引 |
| 表总行数 | ALL（全表扫描） |

### 10. filtered

**估算过滤比例（%）**。`rows * filtered / 100` = 这张表贡献给上一张表的行数（JOIN 的中间结果集大小）。

```text
rows: 1000, filtered: 50.00
→ 1000 * 50% = 500 行传给 JOIN 的下一张表
```

### 11. Extra ← **第二关键的字段**

**额外信息**。最容易出问题的字段，值非常多。挑常见的讲：

| Extra 值 | 含义 | 要不要警惕 |
|----------|------|----------|
| **Using index** | 覆盖索引，不用回表 | ✅ 好 |
| **Using index condition** | 索引下推（ICP），部分条件在索引层过滤 | ✅ 好 |
| **Using where** | 回表后逐行检查 WHERE | ⚠️ 看 rows 大不大 |
| **Using filesort** | 需要额外排序（没走索引顺序） | ⚠️ 要警惕 |
| **Using temporary** | 需要临时表（GROUP BY / ORDER BY 多列） | ⚠️ 要警惕 |
| **Using index for group-by** | GROUP BY 用索引完成（不用临时表） | ✅ 好 |
| **Using intersect / union / sort_union** | 索引合并 | ⚠️ 看是否比单索引好 |
| **Using time** | 用到了时间列的范围优化 | 正常 |
| NULL | 啥都没额外做 | 正常（通常 type 好时） |

---

## 两个最该警惕的 Extra

### Using filesort

```sql
-- ❌ 没走索引排序
SELECT * FROM users WHERE name = 'Tom' ORDER BY age DESC;
-- Extra: Using filesort

-- ✅ 让索引覆盖 WHERE + ORDER BY
CREATE INDEX idx_name_age ON users(name, age);
SELECT * FROM users WHERE name = 'Tom' ORDER BY age DESC;
-- Extra: NULL（索引本身就是 age 有序的）
```

**filesort 不真的在磁盘上 filesort**，大多数情况在内存里排。但如果排序量大，内存不够会溢出到磁盘。

### Using temporary

```sql
-- ❌ 需要临时表
SELECT user_id, COUNT(*) FROM orders
GROUP BY user_id, status, created_at;
-- Extra: Using temporary

-- ✅ 让索引覆盖 GROUP BY
CREATE INDEX idx_user_status_created ON orders(user_id, status, created_at);
SELECT user_id, status, created_at, COUNT(*) FROM orders
GROUP BY user_id, status, created_at;
-- Extra: Using index for group-by
```

**临时表可能在内存（小表）也可能在磁盘（大表）**。磁盘临时表 = I/O 暴涨。

---

## EXPLAIN ANALYZE（MySQL 8.0+）

比 EXPLAIN 强的一点：**真执行 + 实际时间 + 实际行数 + 循环次数**。

```sql
EXPLAIN ANALYZE SELECT * FROM users WHERE name = 'Tom';
```

输出（节选）：

```text
-> Index lookup on users using idx_name (name='Tom')
   (cost=0.35 rows=1)
   (actual time=0.05..0.05 rows=1 loops=1)
```

`cost=0.35 rows=1` 是优化器估算，`actual time=0.05 rows=1 loops=1` 是实际。**估算和实际差很多时**，说明统计信息不准（`ANALYZE TABLE` 刷新）或成本模型需要调。

---

## 一张表总结：EXPLAIN 快速诊断

| 看哪个 | 值是什么 | 诊断 |
|--------|---------|------|
| type | ALL | 紧急！全表扫描 |
| type | index | 扫整个索引，可能要加 WHERE |
| type | ref / range / eq_ref | 好 |
| key | NULL | 没用到索引 |
| Extra | Using filesort | ORDER BY 没走索引 |
| Extra | Using temporary | GROUP BY 没走索引 |
| Extra | Using index | 完美覆盖 |
| rows | > 10000 | 可能索引区分度不够 |

---

## 下一篇

EXPLAIN 看懂了，现在讲**优化器** —— 它是怎么决定"用哪个索引"、"先 JOIN 哪张表"的？成本模型是什么？基数估计不准会怎样？

---

**系列导航**：[数据库实战系列 · 目录](./目录.md) | 上一篇：[11 · 死锁](./数据库实战-11-死锁.md) | 下一篇：[13 · SQL 执行计划 & 成本优化器](./数据库实战-13-SQL执行计划与优化器.md)
