---
banner: /images/banner-architecture.webp
title: Session vs JWT：登录状态到底怎么存，我被这个选型坑过一次
description: 我一开始觉得 Session 是老古董，JWT 才是现代方案。直到有次用 JWT 做了个系统，用户改了密码，老 token 还能继续用，差点出安全事故。后来才搞明白——Session 和 JWT 不是谁取代谁，是各有各的适用场景。
date: 2027-01-29T09:00:00
category: 架构设计
tags:
  - 登录
  - Session
  - JWT
  - 架构决策
  - 实战
---

# Session vs JWT：登录状态到底怎么存，我被这个选型坑过一次

我一开始觉得 Session 是老古董，JWT 才是现代方案——无状态、跨域、适合微服务。直到有次用 JWT 做了个系统，用户改了密码，老 token 还能继续用（因为 JWT 是自包含的，服务端不存状态），差点出安全事故。

那次之后我才明白——**Session 和 JWT 不是谁取代谁，是各有各的适用场景。** JWT 的"无状态"是优点也是缺点。

## 两种方案的核心区别

```text
Session（服务端存状态）：
  登录成功 → 服务端生成 sessionId
  ↓ sessionId 存在 Redis / 内存
  ↓ 用户信息存在服务端
  ↓ 每次请求带 sessionId
  ↓ 服务端根据 sessionId 查用户信息

JWT（客户端存状态）：
  登录成功 → 服务端生成 token
  ↓ token 里包含用户信息（加密签名）
  ↓ 服务端不存任何状态
  ↓ 每次请求带 token
  ↓ 服务端验证签名，解析用户信息
```

**核心区别：登录状态存在哪。** Session 存在服务端，JWT 存在客户端。

## Session 的优缺点

### 优点

```text
① 服务端可控：
  用户注销 → 删掉 session，立即失效
  ↓ 用户改密码 → 删掉旧 session，强制重新登录
  ↓ 安全可控

② 简单：
  传统服务端渲染的系统，天然支持
  ↓ 不用额外处理 token
```

### 缺点

```text
① 跨域麻烦：
  sessionId 存在 Cookie 里
  ↓ 跨域要处理 Cookie 的 domain
  ↓ 移动端 / 小程序不友好

② 扩展性：
  多实例部署，session 要共享（存 Redis）
  ↓ 每台服务器都要能查到 session
```

## JWT 的优缺点

### 优点

```text
① 无状态：
  服务端不存任何状态
  ↓ 多实例部署，随便扩
  ↓ 不用共享 session

② 跨域友好：
  token 放在 Header 里
  ↓ 移动端、小程序、Web 都能用
```

### 缺点（致命）

```text
① 不能主动失效：
  JWT 是自包含的，服务端不存状态
  ↓ 用户注销 → 服务端没法"删掉"token
  ↓ token 在过期前一直有效
  ↓ 用户改密码 → 老 token 还能用（安全事故）

② token 体积大：
  JWT 包含 header + payload + signature
  ↓ 每次请求都带，占带宽
  ↓ payload 太大，性能差

③ 续签麻烦：
  token 过期了怎么办？
  ↓ 要设计 refresh token 机制
  ↓ 复杂度翻倍
```

## 什么时候用 Session

```text
① 传统服务端渲染的系统（Web 后台）
  ↓ Cookie 天然支持
  ↓ 简单可靠

② 安全要求高的系统（银行、支付）
  ↓ 要能主动注销、强制下线
  ↓ Session 可控

③ 单域名、不跨域
  ↓ 不用折腾跨域 Cookie
```

## 什么时候用 JWT

```text
① 前后端分离 + 移动端
  ↓ 移动端没有 Cookie，用 Header 带 token
  ↓ 跨域友好

② 微服务架构
  ↓ 服务端不存状态，随便扩展
  ↓ 网关统一验证 token

③ 开放 API（给第三方用）
  ↓ 第三方不维护 session
  ↓ token 自包含，拿来就能用
```

## 一个实战踩过的坑

**我之前用 JWT，用户注销后 token 还能用。**

```text
用户点"退出登录"
  ↓ 前端删掉 token
  ↓ 但服务端没做任何处理
  ↓ 用户把旧 token 从历史记录里翻出来
  ↓ 还能继续调接口
  ↓ 安全隐患
```

**解法：JWT + 黑名单。**

```text
用户注销
  ↓ 把 token 加入黑名单（存 Redis，设过期时间 = token 剩余有效期）
  ↓ 每次请求，先查黑名单
  ↓ 黑名单里的 token，拒绝
```

**但这样 JWT 就不是"无状态"了。** 为了安全，放弃一点无状态。

## 一个反直觉的事实

**很多团队用 JWT，最后还是加了 Redis 黑名单，变成了"有状态的 JWT"。**

```text
用 JWT 的初衷：无状态，好扩展
  ↓ 实际：为了安全，加黑名单
  ↓ 为了续签，加 refresh token
  ↓ 为了踢人下线，加 session 存储
  ↓ 最后：跟 Session 没区别，还更复杂
```

**如果你的场景是"传统 Web 后台"，直接用 Session。** 别为了"现代"硬上 JWT。

## 我的判断标准

> **你的系统是传统 Web 后台吗？**
> 是 → Session（简单可靠）
> 不是（前后端分离 / 移动端 / 微服务）→ JWT

> **你的安全要求高吗？**
> 高（要能主动注销、强制下线）→ Session（或者 JWT + 黑名单）
> 不高 → JWT

> 📖 上一篇：[分库分表](分库分表-什么时候该拆拆了怎么查)
> 📖 下一篇：[分布式锁：为什么 synchronized 不管用了](分布式锁-为什么synchronized不管用了)
