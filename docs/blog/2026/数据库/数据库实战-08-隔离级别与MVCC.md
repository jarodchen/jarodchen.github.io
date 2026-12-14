---
banner: /images/banner-database.webp
title: 隔离级别 & MVCC 全景图
description: Read Uncommitted → Read Committed → Repeatable Read → Serializable，四个隔离级别到底差在哪？脏读、不可重复读、幻读怎么产生的？MVCC 怎么用 undo log 版本链 + Read View 保证 RC 和 RR 的读一致性？
date: 2027-01-18T10:00:00
pub-blog: true
status: published
created: 2027-01-18T10:00:00
modified: 2027-01-18T10:00:00
category: 数据库
tags:
  - 深度解析
  - 事务
  - MVCC
  - 原理
---

> 📖 **本篇范围**：先讲**通用概念**（所有数据库共通），再讲 **MySQL InnoDB** 实现细节。通用部分不用标，进入 InnoDB 特有的实现章节时会用 🔧 标注，其他数据库（PG/Oracle/SQL Server）实现不同但原理相通。

# 隔离级别 & MVCC 全景图

> 四个隔离级别你可能背过：RU → RC → RR → Serializable。但大部分人背完就懵：幻读和不可重复读到底差在哪？RC 和 RR 引擎层怎么实现的？MVCC 那个 undo log 版本链 + Read View 到底怎么玩？这篇把四个隔离级别按"能看见什么脏东西"来排，再把 MVCC 的引擎层实现讲透。

---

## 一句话先说透

> **隔离级别越高，并发度越低，代价越大。** InnoDB 默认用 Repeatable Read —— 兼顾隔离性和性能。

四种隔离级别按能看到的脏东西排列：

| 隔离级别 | 脏读 | 不可重复读 | 幻读 | InnoDB 实现 |
|---------|------|----------|------|------------|
| Read Uncommitted | ✅ 能看到 | ✅ 有 | ✅ 有 | 极少用 |
| **Read Committed** | ❌ | ✅ 有 | ✅ 有 | MVCC（每次 SELECT 生成新 Read View） |
| **Repeatable Read**（默认） | ❌ | ❌ | **大部分没有** | MVCC（事务第一次 SELECT 固定 Read View）+ 间隙锁补漏 |
| Serializable | ❌ | ❌ | ❌ | 所有 SELECT 升级为共享锁，等同串行 |

---

## 先搞懂三个"读的问题"

### 脏读（Dirty Read）

事务 A 改了数据但还没 commit，事务 B 读到了这个未提交的值。如果 A 后来 rollback 了，B 读到的值就是脏的。

```text
时间线    事务 A                       事务 B
───────────────────────────────────────────────────────
T1        BEGIN                        BEGIN
T2        UPDATE balance = 900
          （还没 COMMIT）
T3                                     SELECT balance
                                       → 读到 900 ← 脏读！
T4        ROLLBACK
          balance 变回 1000
T5                                     SELECT balance
                                       → 读到 1000
```

### 不可重复读（Non-Repeatable Read）

事务 B 两次 SELECT 同一行数据，中间事务 A 改了并提交。B 两次读到的值不一样。

```text
时间线    事务 A                       事务 B
───────────────────────────────────────────────────────
T1        BEGIN                        BEGIN
T2                                     SELECT balance → 1000
T3        UPDATE balance = 900
          COMMIT
T4                                     SELECT balance → 900 ← 变了！
T5                                     COMMIT
```

### 幻读（Phantom Read）

事务 B 两次执行**同样条件的范围查询**，中间事务 A 插入/删除了满足条件的行。B 两次查到的行数不一样（多了/少了一行）。

```text
时间线    事务 A                       事务 B
───────────────────────────────────────────────────────
T1        BEGIN                        BEGIN
T2                                     SELECT * FROM users WHERE age > 20
                                       → 5 行
T3        INSERT INTO users (age) VALUES (25)
          COMMIT
T4                                     SELECT * FROM users WHERE age > 20
                                       → 6 行 ← 多了一行！幻读！
T5                                     COMMIT
```

### 三者区别

| 问题 | 针对什么 | 场景 |
|------|---------|------|
| 脏读 | 未提交的值 | 读到还没 commit 的修改 |
| 不可重复读 | 同一行数据 | 同一行两次 SELECT 结果不一样 |
| 幻读 | 多行数据 | 同样条件两次 SELECT 行数不一样 |

**幻读和不可重复读的区别**：不可重复读是"同一行的值变了"，幻读是"符合条件的行数变了"。

---

## 四个隔离级别逐个讲

### Read Uncommitted（RU）

最低隔离级别。一个事务能看到其他事务**还没提交**的修改。

```sql
SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;
```

几乎没人用。除了少数极端场景（比如统计估算、允许读到脏数据换性能）。

### Read Committed（RC）

一个事务只能看到其他事务**已经提交**的修改。每次 SELECT 都生成一个新的 Read View。

```sql
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
```

能防止脏读，但不可重复读和幻读还是有。

### Repeatable Read（RR）—— InnoDB 默认

同一个事务里，多次 SELECT 读到的数据是一致的。

```sql
-- MySQL 默认就是这个，不用改
SHOW VARIABLES LIKE 'tx_isolation';  -- REPEATABLE-READ
```

能防止脏读和不可重复读。幻读？大部分情况下 MVCC 能解决，但有一个漏洞（后面讲 Next-Key Lock 补）。

### Serializable

最高隔离级别。所有事务串行执行。InnoDB 的实现是：**所有 SELECT 都自动升级为共享锁**（`SELECT ... LOCK IN SHARE MODE`），读写互相阻塞。

```sql
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
```

极少用。并发性能极差。

---

## MVCC：引擎层怎么做到 RC 和 RR 的读一致性

> 🔧 **以下为 InnoDB 特有实现**，其他数据库行为不同。

### 一句话先说透

> **MVCC = Multi-Version Concurrency Control**（多版本并发控制，通用概念）。核心思路：每行数据不止一个版本，undo log 里记录了所有历史版本。SELECT 时不是去读最新值，而是根据 Read View 去 undo log 里找"我应该看到的那个版本"。InnoDB 用 undo log 版本链 + trx_id + read_view 实现（PG 用 Snapshot + xmin/xmax，Oracle 用 undo segment + SCN）

### 每行数据有两列隐藏字段

InnoDB 在聚簇索引每行里自动加两个隐藏列：

| 隐藏列 | 类型 | 含义 |
|--------|------|------|
| `DB_TRX_ID` | 6 字节 | 最后修改这行数据的事务 ID |
| `DB_ROLL_PTR` | 7 字节 | 指向 undo log 里这行的旧版本 |

```text
users 表的一行数据（聚簇索引叶子）：

┌──────┬─────────┬─────────┬──────────┬────────────────────┐
│ id   │ name    │ DB_TRX_ID│ DB_ROLL_PTR│ ...               │
├──────┼─────────┼─────────┼──────────┼────────────────────┤
│  1   │  Tom    │ 1002    │ ────────→│ undo log 旧版本    │
│      │         │         │          │                    │
│      │         │         │          │ undo log:          │
│      │         │         │          │ TRX_ID=1001        │
│      │         │         │          │ name='Jerry'       │ ← 更旧的版本
│      │         │         │          │ ROLL_PTR → ...     │
└──────┴─────────┴─────────┴──────────┴────────────────────┘
```

undo log 把一行的所有历史版本串成一个**版本链**：最新值 → undo log 里的旧值 → 更旧的值 → ... → 最初插入的值。

### Read View：我该看到哪个版本

每个 SELECT（RC 是每次生成，RR 是事务第一次生成）会生成一个 **Read View**，里面存了四个东西：

```text
Read View {
  m_ids:          [1001, 1003, 1005]    // 当前活跃的事务 ID
  min_trx_id:     1001                  // 活跃事务里最小的 ID
  max_trx_id:     1006                  // 下一个要分配的事务 ID
  creator_trx_id: 1004                  // 生成 Read View 的那个事务自己的 ID
}
```

判断规则（按 DB_TRX_ID 和 Read View 比）：

| DB_TRX_ID 位置 | 可见？ |
|---------------|--------|
| `< min_trx_id` | ✅ 可见（在所有活跃事务之前提交了） |
| `> max_trx_id` | ❌ 不可见（Read View 创建时还没开始的事务，晚于当前） |
| `在 m_ids 里` | ❌ 不可见（活跃事务，还没提交） |
| `不在 m_ids 里` | ✅ 可见（虽然在 min~max 之间但已经提交了） |

### RC vs RR 的核心区别：Read View 什么时候生成

```
RC（Read Committed）：
  事务里的每次 SELECT → 生成新的 Read View
  → 两次 SELECT 中间其他事务 COMMIT 了 → 新 Read View 能看到
  → 不可重复读发生

RR（Repeatable Read）：
  事务里的**第一次** SELECT → 生成 Read View
  后续所有 SELECT → 复用同一个 Read View
  → 不管中间其他事务怎么 COMMIT，Read View 都不变
  → 不可重复读消失
```

### 举个完整例子

```text
事务 T0（自己的 ID = 200），隔离级别 RR

第一次 SELECT（生成 Read View）：
  m_ids = [201, 203]
  min = 201, max = 204
  creator = 200

查到行：DB_TRX_ID = 150
  150 < min(201) → ✅ 可见 → 读到旧值 name='Tom'

其他事务 T201 改了 name='Jerry' 并 COMMIT
  → 该行 DB_TRX_ID 变成 201

事务 T0 第二次 SELECT（复用同一个 Read View）：
  查到行：DB_TRX_ID = 201
  201 在 m_ids 里（201, 203）→ ❌ 不可见！
  → 沿着 ROLL_PTR 找 undo log 旧版本
  → undo log 里 DB_TRX_ID = 150 → 150 < min → ✅ 可见
  → 读到 name='Tom'（和第一次一样！）

这就是 Repeatable Read：两次 SELECT 结果一致。
```

---

## 快照读 vs 当前读

上面讲的 SELECT 都是**快照读（Snapshot Read）** —— 不加锁，用 MVCC 读一致视图。

但下面这些是**当前读（Current Read）**：

```sql
-- 当前读：读最新值 + 加锁
SELECT ... FOR UPDATE
SELECT ... LOCK IN SHARE MODE
UPDATE ...
DELETE ...
```

当前读不走 MVCC，直接读最新版本，并且对行加锁。

### 幻读的真正来源

幻读只发生在**当前读**！

```sql
BEGIN;
-- 快照读，MVCC 保护：
SELECT * FROM users WHERE age > 20;   -- 5 行

-- 其他事务 INSERT 一行 age=25 并 COMMIT

-- 当前读，Read View 不管用了：
SELECT * FROM users WHERE age > 20 FOR UPDATE;  -- 6 行！
```

MVCC（快照读）能防幻读 —— 因为 Read View 是固定的，新插入的行 DB_TRX_ID 在 Read View 里不可见。但**当前读走最新版本，MVCC 管不了**。

InnoDB 在 RR 级别下用**Next-Key Lock（间隙锁 + 记录锁）** 来防幻读 —— 这个下一篇锁机制讲。

---

## 一张表总结

| 隔离级别 | 脏读 | 不可重复读 | 幻读 | 引擎实现 |
|---------|------|----------|------|---------|
| RU | ✅ | ✅ | ✅ | —— |
| **RC** | ❌ | ✅ | ✅ | MVCC（每次 SELECT 新 Read View） |
| **RR**（默认） | ❌ | ❌ | 快照读 ✅ 防 / 当前读 ❌ 靠间隙锁补 | MVCC（第一次 SELECT 固定 Read View） |
| Serializable | ❌ | ❌ | ❌ | 所有 SELECT 升级为共享锁 |

---

## 下一篇

这篇搞懂了隔离级别和 MVCC。但 MVCC 只解决了**读隔离**。**写隔离**怎么办？两个事务同时写同一行数据 —— 谁先写、谁等谁？锁！下一篇讲锁机制：表锁、行锁、间隙锁、Next-Key Lock，以及为什么 RR 级别还需要间隙锁。

---

**系列导航**：[数据库实战系列 · 目录](./目录.md) | 上一篇：[07 · 事务的 ACID](./数据库实战-07-事务的ACID.md) | 下一篇：[09 · 快照读 vs 当前读：为什么 RR 级别还会幻读](./数据库实战-09-快照读-vs-当前读.md)
