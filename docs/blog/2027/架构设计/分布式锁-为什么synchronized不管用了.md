---
banner: /images/banner-architecture.webp
title: 分布式锁：为什么 synchronized 不管用了，我被这个并发坑过一次
description: 我一开始觉得并发控制就是 synchronized，Java 内置的，够用。直到有次部署了 3 个实例，synchronized 只锁了单个 JVM，3 个实例同时扣库存，超卖了 100 件。
date: 2027-01-30T09:00:00
category: 架构设计
tags:
  - 分布式锁
  - 并发
  - Redis
  - 实战
---

# 分布式锁：为什么 synchronized 不管用了，我被这个并发坑过一次

我一开始觉得并发控制就是 `synchronized`，Java 内置的，够用。直到有次库存扣减，部署了 3 个实例，`synchronized` 只锁了单个 JVM 进程内的线程，3 个实例同时扣同一个商品的库存，超卖了 100 件。

那次之后我才明白——**`synchronized` 是单进程的锁，分布式环境下它只锁得住自己。** 多实例部署，就要用分布式锁。

## 为什么 synchronized 不管用了

```text
单实例部署：
  JVM 里有 100 个线程
  ↓ synchronized 锁住对象
  ↓ 同一时刻只有一个线程执行
  ↓ 没问题

多实例部署（3 个实例）：
  实例 A 的 JVM：synchronized 锁住了 A 的线程
  实例 B 的 JVM：synchronized 锁住了 B 的线程
  实例 C 的 JVM：synchronized 锁住了 C 的线程
  ↓
  三个 JVM 是独立的
  ↓ synchronized 管不到其他 JVM
  ↓ 三个实例同时扣库存
  ↓ 超卖
```

**核心：`synchronized` 是 JVM 进程内的锁，跨进程就失效了。**

## 分布式锁的三个要求

```text
① 互斥：
  同一时刻，只有一个实例能拿到锁

② 不死锁：
  拿到锁的实例挂了，锁要能自动释放
  ↓ 不能永远占着

③ 谁解锁谁：
  只能解锁自己加的锁
  ↓ 不能把别人的锁解了
```

## 方案 1：Redis 分布式锁（最常用）

```text
加锁：
  SET lock:order:123 "instance-A" NX EX 10
  ↓ NX：key 不存在才设置（互斥）
  ↓ EX 10：10 秒后自动过期（不死锁）

解锁：
  先判断 lock:order:123 的值是不是 "instance-A"
  ↓ 是自己加的锁，才删
  ↓ 不是自己的，不能删（谁解锁谁）
```

**关键：解锁要用 Lua 脚本保证原子性。**

```lua
-- 解锁脚本
if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1])
else
    return 0
end
```

**为什么用 Lua？** 因为"判断值 + 删除"是两步操作，中间可能有并发问题。Lua 脚本在 Redis 里是原子执行的。

## 方案 2：ZooKeeper 分布式锁

```text
创建临时节点：/lock/order/123
  ↓ 临时节点：实例挂了，节点自动删除（不死锁）
  ↓ 按创建顺序排队
  ↓ 序号最小的拿到锁
```

**优点：** 强一致，可靠性高。
**缺点：** 运维 ZooKeeper 成本高。

## 方案 3：数据库分布式锁

```text
建一张锁表：
  lock_key（唯一索引）
  ↓ 加锁：insert into lock_table (lock_key) values ('order:123')
  ↓ 唯一索引冲突 = 没拿到锁
  ↓ 解锁：delete from lock_table where lock_key = 'order:123'
```

**优点：** 简单，不用引入新组件。
**缺点：** 性能差，数据库成瓶颈。

## 三种方案怎么选

| 方案 | 性能 | 可靠性 | 运维成本 | 适用场景 |
|------|------|--------|---------|---------|
| Redis | 高 | 中（锁过期时间要设好） | 低 | 大多数互联网场景 |
| ZooKeeper | 中 | 高 | 高 | 对可靠性要求极高 |
| 数据库 | 低 | 高 | 低 | 小系统，不想引入新组件 |

**大多数团队用 Redis。** 性能好，运维简单。

## 一个实战踩过的坑

**我之前用 Redis 锁，锁过期时间设太短了。**

```text
加锁，EX 5（5 秒过期）
  ↓
业务逻辑要跑 10 秒（扣库存 + 发 MQ + 调下游）
  ↓
5 秒到了，锁自动释放
  ↓
另一个实例拿到锁，开始执行
  ↓
两个实例同时在跑 → 超卖
```

**解法：锁过期时间要大于业务执行时间。** 或者用"看门狗"机制（自动续期）。

```text
Redisson 的看门狗：
  加锁时默认 30 秒过期
  ↓ 后台线程每 10 秒检查一次
  ↓ 业务还在跑，自动续期到 30 秒
  ↓ 业务跑完，释放锁
```

**用 Redisson，别自己手写 Redis 锁。** 看门狗、可重入、Lua 脚本都封装好了。

## 一个反直觉的事实

**很多场景，根本不需要分布式锁。**

```text
扣库存：
  方案 A：分布式锁 + 查库存 + 扣库存
  方案 B：UPDATE stock SET count = count - 1 WHERE sku = 123 AND count > 0
  ↓
  方案 B 是数据库的原子操作
  ↓ 数据库行锁天然保证并发安全
  ↓ 不用分布式锁
```

**能用数据库原子操作解决的，别上分布式锁。** 分布式锁是"最后手段"。

## 我的判断标准

> **这个并发问题，数据库能解决吗？**
> 能（原子 UPDATE、唯一索引）→ 别上分布式锁
> 不能 → 继续问

> **你的锁要锁多久？**
> < 5 秒 → Redis 锁够用
> > 30 秒 → 要考虑看门狗，或者重新设计（别让锁持有太久）

> 📖 上一篇：[Session vs JWT](session-vs-jwt-登录状态到底怎么存)
