---
title: 一行 React 参数里藏着两门语言
date: 2026-12-01
banner: /images/banner-frontend.webp
description: 一行 React 参数里藏着两门语言
category: 前端开发
pub-blog: true
ai: true
status: published
---

# 一行 React 参数里，藏着两门语言

第一次看到这行代码的时候，我盯着那个冒号看了好一会儿：

```tsx
export function ProtectedRoute({ children }: { children: ReactNode }) {
```

`{ children }` 我还认得，是从参数里解构出来的东西。可后面冒号又接一个 `{ children: ReactNode }`，同样的字段名写了两遍，这算什么写法？是笔误，还是什么我没见过的语法？

后来想明白了：**这一行其实是两门语言拼起来的**。前半截属于 JavaScript，后半截属于 TypeScript，它们各自负责一件事，只是恰好写在了一起。这篇就把这件事拆开讲清楚。

## 这段代码是干什么的

先给个上下文。它来自一个 React 路由守卫组件，作用是「登录了才能看这个页面」：

```tsx
import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'

export function ProtectedRoute({ children }: { children: ReactNode }) {
  if (!authed) {
    const redirect = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?redirect=${redirect}`} replace />
  }
  return <>{children}</>
}
```

逻辑很直白：没登录，就跳去 `/login`，顺便把当前地址塞进 `redirect`，登录完还能跳回来；登录了，就把包在里面的内容原样渲染出来。

用法是这样的：

```tsx
<ProtectedRoute>
  <Dashboard />
</ProtectedRoute>
```

标签中间那个 `<Dashboard />`，就是参数里的 `children`。

我们要看的，只是函数签名里那一段：

```tsx
export function ProtectedRoute({ children }: { children: ReactNode }) {
//                          └── ① 解构 ──┘  └──── ② 类型注解 ────┘
```

拆成两半，各归各的语言：

| | 写法 | 属于哪门语言 | 在做什么 |
|---|------|------|------|
| ① | `{ children }` | **JavaScript (ES6)** | 从参数对象里解构出 `children` 字段 |
| ② | `: { children: ReactNode }` | **TypeScript** | 声明这个参数的类型：一个含 `children: ReactNode` 的对象 |

一句话概括：**左边 JS 在取值，右边 TS 在说明类型，编译之后右边整个消失。**

## 左边那一半：解构

React 调用组件时，会把 JSX 上的所有属性打包成一个对象传进去：

```tsx
<ProtectedRoute><Dashboard /></ProtectedRoute>

// 等价于：
ProtectedRoute({ children: <Dashboard /> })
```

所以组件函数收到的本来就是**一个对象**。不写解构的话，得这么写：

```tsx
function ProtectedRoute(props) {
  return props.children
}
```

ES6 的对象解构允许直接把字段从参数里掏出来，省掉 `props.` 这一串前缀：

```tsx
function ProtectedRoute({ children }) {
  return children
}
```

这部分**纯粹是 JavaScript**，和 TypeScript 一点关系都没有，你不装 TS 也能这么写。

## 右边那一半：类型注解

JavaScript 没有类型系统。字段名拼错、参数类型传歪，都得等到运行时才炸。TypeScript 做的就是在这上面加一层标注，语法是用冒号：

```tsx
const age: number = 18          // 变量类型
function fn(x: string): void {} // 参数类型、返回值类型
```

回到我们的代码，冒号后面的 `{ children: ReactNode }` 是一个**内联的对象类型**。读法是：

> 这个参数是一个对象，对象里有个 `children` 字段，它的类型是 `ReactNode`。

`ReactNode` 是 React 提供的类型，含义是「任何可以被渲染的东西」——JSX 元素、字符串、数字、数组、`null` 都算。`<Dashboard />` 只是其中一种。

这部分**纯 JavaScript 写不出来**，丢进浏览器会直接语法报错。

## 编译之后，类型就不在了

TypeScript 只负责检查，不参与运行。经过 `tsc`、Vite 或 Babel 编译后，所有类型注解都会被擦掉：

```js
// 编译前（TS + JSX）
export function ProtectedRoute({ children }: { children: ReactNode }) { ... }

// 编译后（JS，类型没了）
export function ProtectedRoute({ children }) { ... }
```

所以准确的说法是：**语法上它属于 TypeScript，运行时它只是 JavaScript**。浏览器看到的永远是下面那版。

## 同样的意思，有四种写法

下面四种写法效果完全一致，只是风格不同，实际项目里都能见到：

```tsx
// A. 内联类型 + 解构（参数少时用，紧凑）
function ProtectedRoute({ children }: { children: ReactNode }) {}

// B. 先定义 Props 类型，再解构（推荐，prop 一多就该用这个）
type Props = { children: ReactNode }
function ProtectedRoute({ children }: Props) {}

// C. 不解构，手动取（函数体里要频繁用 props 时反而清楚）
function ProtectedRoute(props: Props) {
  const { children } = props
}

// D. 编译后的最终形态（纯 JS）
function ProtectedRoute({ children }) {}
```

本文这种写法属于 A，`children` 只有一个 prop，内联最省事。但只要 prop 加到两个以上，我一般会切到 B——加字段时只改 `Props` 一处，不用在函数签名里翻来翻去。

## 换个场景也认得出

掌握了 `{ x }: { x: T }` 这个模式，下面这些写法就能一眼读懂了：

```tsx
// 可选 prop（加 ?）
function Card({ title }: { title?: string }) {}

// 解构时给默认值
function Button({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {}

// 多个 prop
function Header({ title, count }: { title: string; count: number }) {}
```

读法永远是同一套：**左边取字段，右边写对象形状**。

## 最后收个尾

回到开头那行让人发懵的参数，现在应该清楚了：

- 花括号解构是 JS 的，冒号后面是 TS 的，两门语言各写一半；
- TS 的类型注解只做检查，编译后完全消失，运行时不存在；
- 以后再看到 `{ x }: { x: T }`，就是「解构一个对象，同时声明它的形状」，没什么特别的。

我现在看这行代码已经觉得很自然了。倒是当初那种「同一句话里塞了两门语言」的别扭感，还挺值得记一笔——很多看起来奇怪的语法，拆开之后都只是几个普通东西叠在一起而已。