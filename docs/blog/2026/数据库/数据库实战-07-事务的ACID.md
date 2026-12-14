---
banner: /images/banner-database.webp
title: 事务的 ACID
description: 你可能背过 ACID，但每个字母到底是谁在保证？原子性是 undo log？持久性是 redo log？隔离性是锁 + MVCC？一致性是什么？这篇逐个拆开。
date: 2027-01-18T09:00:00
pub-blog: true
status: published
created: 2027-01-18T09:00:00
modified: 2027-01-18T09:00:00
category: 数据库
tags:
  - 深度解析
  - 事务
  - InnoDB
  - 原理
---

> 📖 **本篇范围**：先讲**通用概念**（所有数据库共通），再讲 **MySQL InnoDB** 实现细节。通用部分不用标，进入 InnoDB 特有的实现章节时会用 🔧 标注，其他数据库（PG/Oracle/SQL Server）实现不同但原理相通。

# 事务的 ACID

> 学数据库的人大概率背过 ACID —— Atomicity、Consistency、Isolation、Durability。但大部分人背完就没深究：A 是谁保证的？D 是谁保证的？C 到底是什么意思？我之前也懵，直到我去翻了 InnoDB 的源码和事务日志。

---

## 一句话先说透

| 字母 | 含义 | 谁保证 |
|------|------|-------|
| **A** | 要么全成功，要么全失败 | **undo log**（回滚日志） |
| **C** | 事务前后数据都满足约束 | A + I + D 共同保证 + 数据库约束 |
| **I** | 并发事务互不干扰 | **锁 + MVCC**（快照读） |
| **D** | 提交后数据不丢 | **redo log**（重做日志） |

C 比较特殊，它不是独立一个机制在保证，而是 A + I + D 都成立时的自然结果，再加数据库层面的约束（主键、唯一、外键、CHECK）。

---

## A —— Atomicity（原子性）

### 含义

事务里的所有操作，要么全部成功，要么全部回滚。不可能出现"扣了钱但没发货"这种中间状态。

```sql
BEGIN;
UPDATE account SET balance = balance - 100 WHERE id = 1;  -- 操作 1
UPDATE account SET balance = balance + 100 WHERE id = 2;  -- 操作 2
COMMIT;
```

如果操作 2 失败（比如 id=2 不存在），整个事务要回滚 —— 操作 1 也得撤掉。

### 谁保证？undo log

**undo log（回滚日志）**。每个事务开始修改数据前，InnoDB 会把修改前的值写到 undo log 里。回滚时，把 undo log 里的值放回去。

```text
Undo Log 保证原子性（回滚）：
  UPDATE 前 → 写 undo log 存旧值
  UPDATE 后 → Buffer Pool 改值
  
  回滚时：undo log 里的旧值 → Buffer Pool 改回去
```

```mermaid
sequenceDiagram
    participant T as 事务
    participant U as Undo Log
    participant BP as Buffer Pool

    T->>BP: UPDATE account SET balance=balance-100 WHERE id=1
    BP->>U: ① 写旧值 balance=1000 到 Undo Log
    BP->>BP: ② Buffer Pool 改 balance=900

    T->>BP: UPDATE account SET balance=balance+100 WHERE id=2
    BP->>U: ③ 写旧值 balance=500 到 Undo Log
    BP->>BP: ④ Buffer Pool 改 balance=600

    alt 正常 COMMIT
        T->>T: COMMIT ✅
    else 要回滚
        T->>U: 读 Undo Log 旧值
        U->>BP: id=1 改回 1000, id=2 改回 500
        BP-->>T: 回滚完成 ← 保证原子性
    end
```

undo log 本身也是页，存放在 Buffer Pool 里，最终刷到磁盘的 undo log 文件。

### 注意：原子性是逻辑回滚，不是物理回滚

事务回滚时，InnoDB 不会把 Buffer Pool 里的脏页"恢复成原状"（那样太慢）。它是把 undo log 里的旧值**再次写回 Buffer Pool**。也就是说，回滚 = 一次额外的写操作。

所以长事务（事务没 commit 挂了好几个小时）回滚会很慢 —— undo log 里堆了太多操作，得一个一个反向执行。

---

## D —— Durability（持久性）

> 🔧 **以下为 InnoDB 特有实现**，其他数据库行为不同。

### 含义

事务一旦 COMMIT，修改就永久保存了。即使数据库立刻宕机（电源拔了），重启后数据还在。

### 谁保证？redo log

**redo log（重做日志）**。这就是 01 讲 Buffer Pool 时提到的 WAL（Write-Ahead Log）。

```text
事务 COMMIT 时：
  1. Buffer Pool 里的脏页还没刷盘
  2. 把"哪个页的哪个偏移量改了什么"写到 redo log 文件（顺序追加，极快）
  3. redo log 刷到磁盘（fsync 或 group commit）
  4. 返回 COMMIT 成功给客户端
  5. 脏页稍后由 Page Cleaner 异步刷回 ibd 文件
```

为什么能保证持久性？

数据库重启时，InnoDB 检查 redo log 的最后位置。redo log 里记录的所有修改，不管脏页有没有刷盘，都**重放一遍** —— 把 Buffer Pool 里缺失的修改补回来。

### redo log 循环写 + checkpoint

redo log 是**循环写**的（不像 binlog 是追加写，写满了归档再起新文件）。写到末尾了就回到开头覆盖 —— 但前提是被覆盖的那段 redo log 对应的脏页已经刷到数据文件了。这个"脏页刷到哪了"的位置叫 **checkpoint**。

```mermaid
flowchart LR
    E1["LSN=1000<br/>page 523"] --> E2["LSN=1001<br/>page 524"]
    E2 --> E3[...] --> CKP["checkpoint<br/>LSN=2000"]
    CKP --> E4["LSN=2001"] --> E5[...]
    E5 -->|"写满了<br/>回到 checkpoint 覆盖"| CKP
    style CKP fill:#ff9,stroke:#333
```

**checkpoint** = Page Cleaner 已经刷到哪个 LSN 了。redo log 只能覆盖 checkpoint 之前的 entry。如果脏页刷盘慢、redo log 要写新 entry 了但前面还没到 checkpoint —— **用户线程会被阻塞，等 Page Cleaner 刷完才能继续**。

### 为什么 redo log 比直接写数据文件好

顺序写 vs 随机写。redo log 是**顺序追加**到文件末尾，磁盘顺序写比随机写快 100 倍。直接写 ibd 文件是随机写（页在文件里东一块西一块）。

所以 redo log = 把大量随机写转换成顺序写，提升了写入吞吐。

---

## I —— Isolation（隔离性）

### 含义

并发执行多个事务时，它们的操作互相看不到，就像串行执行一样。一个事务的中间结果不能被其他事务看到。

### 谁保证？锁 + MVCC

隔离性分两层：
- **写隔离**：两个事务同时写同一行数据 —— 用**锁**保证串行化
- **读隔离**：一个事务读数据，另一个正在改 —— 用 **MVCC（快照读）** 保证读的是一致的数据

```text
两个并发事务：

时间线    事务 A（转账）                事务 B（查余额）
─────────────────────────────────────────────────────────
T1        BEGIN                        BEGIN
T2        UPDATE balance = 900
          （加行锁在 id=1 上）
T3                                     SELECT * FROM ...
                                       （没加锁 → 快照读，
                                        看到的是旧值 1000）
T4        COMMIT
          （释放行锁）
T5                                     SELECT * FROM ...
                                       （快照推进，
                                        现在看到新值 900）
```

具体锁和 MVCC 怎么配合，后面事务篇（08、09、10）分别讲隔离级别、MVCC 原理、锁机制。

---

## C —— Consistency（一致性）

### 含义

事务的开始和结束，数据必须满足数据库定义的**所有约束**。

- 主键不能重复
- 唯一索引不能重复
- 外键引用必须存在
- CHECK 约束必须满足
- 业务上的"总和守恒"（扣的钱 = 加的钱）

### 谁保证？

**C 是 A + I + D 的结果**，再加数据库层面的约束。

如果 A 成立（要么全成要么全败）、I 成立（并发不互相干扰）、D 成立（提交了不丢），那么数据从一个合法状态 → 事务执行 → 必然还是一个合法状态。

**数据库约束负责把守边界**：主键约束、唯一索引、外键、CHECK —— 这些在事务执行过程中如果被违反，会直接报错阻止 COMMIT，强制回滚。

### 注意：C 是 A/I/D 的交集，不是额外机制

举个反例：如果没有 A（原子性），事务执行到一半崩了，数据处于中间状态 —— 这就违反了 C。如果没有 I（隔离性），并发事务互相干扰，数据可能被非法覆盖 —— 也违反 C。如果没有 D（持久性），commit 后宕机丢数据 —— 还是违反 C。

**C 不是一个独立的"保证者"，是 A + I + D 同时成立时的自然结果**。外加数据库约束做最后一道防线。

---

## redo log vs undo log vs binlog —— 别搞混了

这三个日志最容易搞混，一张表说清：

| 日志 | 谁写 | 什么时候写 | 顺序 / 随机 | 作用 | 对应 ACID |
|------|------|----------|------------|------|----------|
| **undo log** | InnoDB | 修改数据**之前**写 | 随机（跟着页走） | 回滚 + MVCC | **A**（原子性） |
| **redo log** | InnoDB | 修改数据**之后**写 | **顺序**追加 | 崩溃恢复（重放） | **D**（持久性） |
| **binlog** | MySQL Server | COMMIT 时写 | 顺序追加（可多格式） | 主从复制 + 归档 | **D** 的补充 + 复制 |

binlog 和 redo log 容易搞混：
- redo log 是 **InnoDB 引擎层**的，存的是"物理页改了什么"
- binlog 是 **MySQL Server 层**的，存的是"逻辑上执行了什么 SQL / 行变更"
- redo log 用来崩溃恢复，binlog 用来主从复制和归档
- COMMIT 时两者**都**要刷盘（两阶段提交）

---

## 常见误区

| 误区 | 真相 |
|------|------|
| undo log 只用来回滚 | ❌ MVCC 也依赖 undo log —— 快照读需要往 undo log 里找旧版本 |
| redo log 刷盘 = data file 刷盘 | ❌ redo log 刷了就可以 commit，data file 稍后异步刷 |
| binlog = redo log | ❌ 一个是逻辑日志（Server 层），一个是物理日志（引擎层） |
| COMMIT 就一定安全 | ⚠️ 看 `innodb_flush_log_at_trx_commit` 设置。默认 1（每次 commit 刷盘）最安全但最慢。设成 2 或 0 会丢最近几个事务 |
| ACID 四个字母各对应一个机制 | ❌ C 不是，C 是 A+I+D 共同成立的结果 |

---

## 总结

| 字母 | 含义 | 保证者 |
|------|------|-------|
| **A** | 原子性 | undo log —— 修改前存旧值，回滚时放回去 |
| **C** | 一致性 | A + I + D 共同保证 + 数据库约束 |
| **I** | 隔离性 | 锁（写隔离）+ MVCC（读隔离） |
| **D** | 持久性 | redo log —— WAL 机制，顺序追加 |

三个日志别搞混：undo log（回滚/MVCC）、redo log（崩溃恢复，物理日志）、binlog（复制，逻辑日志）。

下一篇讲隔离级别 —— 四个隔离级别到底差在哪？什么是脏读、不可重复读、幻读？为什么 RR 级别下还有幻读？

---

**系列导航**：[数据库实战系列 · 目录](./目录.md) | 上一篇：[06 · 覆盖索引、延迟关联、索引下推](./数据库实战-06-覆盖索引-延迟关联-索引下推.md) | 下一篇：[08 · 隔离级别 & MVCC 全景图](./数据库实战-08-隔离级别与MVCC.md)
