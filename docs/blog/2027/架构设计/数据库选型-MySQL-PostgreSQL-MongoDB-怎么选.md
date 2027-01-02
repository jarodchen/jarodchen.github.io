---
banner: /images/banner-architecture.webp
title: 数据库选型：MySQL、PostgreSQL、MongoDB 到底怎么选，我每次都要纠结
description: 我每次新项目选数据库，都要纠结一遍——MySQL 还是 PostgreSQL？要不要上 MongoDB？后来发现，选型不是看"哪个牛逼"，是看"你的数据是什么形状"。
date: 2027-01-22T09:00:00
category: 架构设计
tags:
  - 数据库选型
  - MySQL
  - PostgreSQL
  - MongoDB
  - 实战
---

# 数据库选型：MySQL、PostgreSQL、MongoDB 到底怎么选，我每次都要纠结

我每次新项目选数据库，都要纠结一遍——MySQL 还是 PostgreSQL？要不要上 MongoDB？团队熟悉 MySQL，但 PostgreSQL 功能更强；MongoDB 灵活，但事务支持弱。

后来发现，**选型不是看"哪个牛逼"，是看"你的数据是什么形状"。** 关系型、文档型、时序型，各有各的适用场景。

## 先把三种数据库钉死

```text
MySQL：       关系型，表结构固定，生态最成熟
PostgreSQL：  关系型，功能更强（JSON、GIS、全文检索）
MongoDB：     文档型，Schema 灵活，适合半结构化数据
```

## MySQL：大多数场景的默认选择

### 适合

```text
① 业务系统（订单、用户、商品）
  ↓ 数据结构固定，关系明确
  ↓ MySQL 成熟稳定，运维经验多

② 团队熟悉 MySQL
  ↓ 大多数开发都会 MySQL
  ↓ 出问题好排查

③ 需要主从复制、读写分离
  ↓ MySQL 的主从方案最成熟
```

### 不适合

```text
① 复杂查询（多表 JOIN、窗口函数）
  ↓ MySQL 的优化器不如 PostgreSQL
  ↓ 复杂查询性能差

② JSON 字段多
  ↓ MySQL 支持 JSON，但操作不方便
  ↓ 不如 PostgreSQL / MongoDB
```

## PostgreSQL：功能更强的关系型

### 适合

```text
① 复杂查询多
  ↓ 窗口函数、CTE、复杂 JOIN
  ↓ PostgreSQL 的优化器更强

② 需要 GIS（地理位置）
  ↓ PostGIS 扩展是 GIS 领域的标杆

③ JSON 字段多，但还要关系查询
  ↓ PostgreSQL 的 JSONB 类型 + GIN 索引
  ↓ 既能存文档，又能按字段查询

④ 全文检索
  ↓ 内置全文检索，不用上 Elasticsearch
```

### 不适合

```text
① 团队不熟悉 PostgreSQL
  ↓ 运维经验少，出问题难排查

② 简单业务，用不上高级功能
  ↓ 杀鸡用牛刀
```

## MongoDB：半结构化数据的救星

### 适合

```text
① 数据结构不固定
  ↓ 每个用户的字段不一样
  ↓ 用 MongoDB 不用提前建表

② 日志、埋点数据
  ↓ 写入量大，结构多变
  ↓ MongoDB 的写入性能好

③ 实时分析
  ↓ MongoDB 的聚合管道
  ↓ 能做简单的数据分析
```

### 不适合

```text
① 需要复杂事务
  ↓ MongoDB 支持多文档事务，但性能差
  ↓ 不如关系型数据库

② 多表 JOIN
  ↓ MongoDB 的参考（$lookup）性能差
  ↓ 不适合复杂关联查询
```

## 一个简单的决策树

```text
你的数据是结构化的（表结构固定）？
  ├── 是
  │     ↓
  │   需要复杂查询 / GIS / JSONB？
  │     ├── 是 → PostgreSQL
  │     └── 否 → MySQL
  │
  └── 否（半结构化 / Schema 多变）
        ↓
      需要复杂事务 / 多表 JOIN？
        ├── 是 → 还是用关系型（MySQL / PG）
        └── 否 → MongoDB
```

## 一个实战踩过的坑

**我之前给一个新项目选了 MongoDB，因为"灵活"。**

```text
项目：电商系统
  ↓
  订单、商品、用户
  ↓
  我觉得"以后可能改字段"，用 MongoDB 灵活
  ↓
  结果：
  - 订单和商品的关联查询，MongoDB 的 $lookup 性能差
  - 事务支持弱，扣款场景出问题
  - 团队不熟悉 MongoDB，排查问题难
  ↓
  最后迁移回 MySQL
```

**教训：关系型数据就用关系型数据库。** "灵活"不是选 MongoDB 的理由，"数据结构不固定"才是。

## 一个反直觉的事实

**大多数互联网公司，80% 的场景用 MySQL 就够了。**

```text
MySQL 能解决：
  ├── 业务系统（订单、用户、商品）
  ├── 日志（量不大时）
  └── 简单分析

需要 PostgreSQL 的场景：
  ├── GIS（地图类应用）
  ├── 复杂分析（窗口函数多）
  └── JSONB（半结构化但要查询）

需要 MongoDB 的场景：
  ├── 日志埋点（写入量大）
  ├── Schema 多变（快速迭代的产品）
  └── 实时分析（聚合管道）
```

**别为了"技术先进"选数据库。** 选你团队最熟悉的、生态最成熟的。

## 我的判断标准

> **你的数据结构固定吗？**
> 固定 → MySQL / PostgreSQL
> 不固定 → MongoDB

> **你的查询复杂吗？**
> 简单 → MySQL
> 复杂（多表 JOIN、窗口函数、GIS）→ PostgreSQL

> **你的团队最熟悉哪个？**
> 熟悉哪个用哪个，别为了"学新技术"在生产上试。

> 📖 上一篇：[CI/CD：为什么你的部署还在手动敲命令](cicd-为什么你的部署还在手动敲命令)
