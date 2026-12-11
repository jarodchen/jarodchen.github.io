---
title: LRU 缓存动手营 —— 不看答案能写对吗？（含完整踩坑复盘）
date: 2026-12-01T09:00:00
banner: /images/algo-series2-banner.webp
description: 不看任何资料，独立写一遍 LRU 缓存。真实记录我自己写的时候踩了 8 个坑，每一个都是"看懂了但动手必错"的经典。
category: 算法
categories:
  - LeetCode
tags:
  - 动手营
  - 设计题
  - 哈希表
  - 双向链表
  - 进阶
---

# LRU 缓存动手营 —— 不看答案能写对吗？（含完整踩坑复盘）

> 🔗 **关联上一系列第 15 篇**：《LeetCode 146：LRU 缓存 —— 设计题：为什么哈希表和双向链表必须一起用》
> 上一系列告诉你"为什么必须组合"和"完整代码长什么样"。现在关掉那篇，自己写一遍。

## 🧪 先做个测试：你真的能写出来吗？

现在，**合上 LeetCode、合上我上一系列的代码、只靠你自己**，独立写一遍 LRU 缓存的完整实现。

我来预测一下你会遇到的情况（因为我写这篇的时候自己也踩了这些坑）：

| 预测 | 大概率会发生 |
|------|--------------|
| 5 分钟内写出大致骨架？ | ✅ 是的，思路不复杂 |
| 第一次提交 Accept 了？ | ❌ 几乎不可能 |
| 哪个环节卡最久？ | `RemoveNode` 和 `AddToHead` 的指针顺序、或者 `put` 里淘汰逻辑的哈希表清理 |

**好，假装你现在写完了，提交了，然后 LeetCode 给了 Wrong Answer / Runtime Error。**

下面我带你走一遍「从零开始写 → 踩 8 个坑 → 全部调对」的完整流程。

---

## ✍️ 第一步：自己写（错误版本）

别笑，这就是我不看答案写出来的第一版 C# 代码：

```csharp
// ❌ 版本 1：我第一次写的，提交直接 Runtime Error
public class LRUCache {
    private Dictionary<int, Node> map;
    private Node head;
    private Node tail;
    private int capacity;
    private int count;

    private class Node {
        public int Key;
        public int Value;
        public Node Prev;
        public Node Next;
    }

    public LRUCache(int capacity) {
        this.capacity = capacity;
        map = new Dictionary<int, Node>();
        head = new Node();
        tail = new Node();
        head.Next = tail; // 我记得要连起来
        // ❌ 漏了 tail.Prev = head;
    }

    public int Get(int key) {
        if (!map.ContainsKey(key)) return -1;
        var node = map[key];
        MoveToHead(node);
        return node.Value;
    }

    public void Put(int key, int value) {
        if (map.ContainsKey(key)) {
            var node = map[key];
            node.Value = value;
            MoveToHead(node);
        } else {
            var newNode = new Node { Key = key, Value = value };
            map[key] = newNode;
            AddToHead(newNode);
            count++;

            if (count > capacity) {
                var tailNode = RemoveTail();
                map.Remove(tailNode.Key); // 这个我没忘
                count--;
            }
        }
    }

    // ❌ 版本 1 的 AddToHead —— 指针顺序错了
    private void AddToHead(Node node) {
        head.Next = node;       // 先改 head.Next
        node.Prev = head;
        node.Next = head.Next;  // ❌ head.Next 已经是 node 自己了！
        head.Next.Prev = node;  // ❌ 已经错了
    }

    // ❌ 版本 1 的 RemoveNode —— 边界没处理
    private void RemoveNode(Node node) {
        node.Prev.Next = node.Next;
        node.Next.Prev = node.Prev;
        // ❌ 没清 node.Prev 和 node.Next —— 留下悬垂指针
    }

    // ❌ 版本 1 的 RemoveTail —— 依赖 tail.Prev，但 tail.Prev 初始化漏了
    private Node RemoveTail() {
        var node = tail.Prev; // Runtime Exception: NullReferenceException
        RemoveNode(node);
        return node;
    }

    // MoveToHead 调用 RemoveNode + AddToHead —— 两个都有问题，结果可想而知
    private void MoveToHead(Node node) {
        RemoveNode(node);
        AddToHead(node);
    }
}
```

## 📋 第二步：列所有坑

我把第一版代码跑了几个测试用例，踩了 **8 个坑**。按类型分：

### 🔴 坑类型 A：初始化漏了（2 个）

| # | 坑 | 表现 | 根因 |
|---|----|------|------|
| 1 | 漏 `tail.Prev = head` | `RemoveTail()` 取 `tail.Prev` 时 NullReferenceException | 以为 `head.Next = tail` 就够了，双向链表必须两个方向都连 |
| 2 | Node 构造函数没写，用了 `new Node { Key=.., Value=.. }` 但没初始化 Prev/Next | 虽然不报错，但逻辑上容易混乱 | C# 的 Object Initializer 不会自动调用带参构造，Prev/Next 默认 null |

### 🔴 坑类型 B：指针操作顺序错了（3 个）

这是**最容易错、也最隐蔽**的 —— 指针改了就回不来了。

| # | 坑 | 为什么错 | 正确顺序 |
|---|----|----------|----------|
| 3 | AddToHead 先改 `head.Next`，再用 `head.Next` | 改完 `head.Next = node` 后，`node.Next = head.Next` 等于 `node.Next = node`（自指） | **先从右往左连**：先连 node 和 head.Next，再连 head 和 node |
| 4 | RemoveNode 没清 `node.Prev / node.Next` | 删完节点后它的指针还指着原来的位置，如果 MoveToHead 再操作就会出错 | 移除后必须 `node.Prev = null; node.Next = null;`（虽然哨兵模式下不一定报错，但这是好习惯） |
| 5 | MoveToHead 没考虑"节点已经在头了"的情况 | 如果 `node == head.Next`，RemoveNode + AddToHead 就是多余操作 | 加一个 `if (node == head.Next) return;` 快速返回（可选，不加也对） |

### 🔴 坑类型 C：业务逻辑漏了（2 个）

| # | 坑 | 场景 | 后果 |
|---|----|------|------|
| 6 | `put` 更新已有 key 时，忘了**也要 MoveToHead** | 同一个 key 被 put 两次：第一次 `put(1,1)`，第二次 `put(1,2)` | 这个 key 没有被标记为"最近使用"，缓存淘汰时会被误淘汰 |
| 7 | `put` 淘汰时，用 `map.Remove(tailNode.Key)` 而不是直接传 key | 还好我没忘，但很多人会写成 `map.Remove(/*???*/)` —— 因为**忘了 Node 里必须存 Key** | 删尾节点时你只知道"这是链表尾"，不知道"它对应哪个哈希表 key"，所以 Node 里必须存 Key |

### 🔴 坑类型 D：边界条件（1 个）

| # | 坑 | 场景 | 后果 |
|---|----|------|------|
| 8 | capacity = 1 时，淘汰逻辑 | `put(1,1)` → `put(2,2)` → `get(1)` 应该返回 -1 | 很多人淘汰逻辑写反（先淘汰再插入 vs 先插入再淘汰），capacity=1 就炸 |

### 完整错误 → 正确对照表

| # | 错误版本 | 正确版本 | 关键区别 |
|---|----------|----------|----------|
| 1 | `head.Next = tail;` | `head.Next = tail; tail.Prev = head;` | **双向链表两个方向都要连** |
| 3 | `head.Next = node; node.Next = head.Next;` | `node.Next = head.Next; node.Prev = head; head.Next.Prev = node; head.Next = node;` | **先从右往左连新节点，最后改 head** |
| 4 | 删完不管 | 删完清 `node.Prev = null; node.Next = null;` | **养成好习惯，不留悬垂指针** |
| 7 | —— | Node 里必须存 Key | **删尾节点时需要反向从哈希表删除** |

---

## 🔀 第三步：正确版本代码（C#）

```csharp
public class LRUCache {
    private class Node {
        public int Key;
        public int Value;
        public Node Prev;
        public Node Next;

        public Node(int key, int value) {
            Key = key;
            Value = value;
        }
    }

    private readonly Dictionary<int, Node> map;
    private readonly Node head;
    private readonly Node tail;
    private readonly int capacity;

    public LRUCache(int capacity) {
        this.capacity = capacity;
        map = new Dictionary<int, Node>();
        head = new Node(0, 0);
        tail = new Node(0, 0);
        head.Next = tail;  // 坑 1：
        tail.Prev = head;  // 坑 1：必须双向连接！
    }

    public int Get(int key) {
        if (!map.TryGetValue(key, out var node)) return -1;
        MoveToHead(node);
        return node.Value;
    }

    public void Put(int key, int value) {
        if (map.TryGetValue(key, out var node)) {
            // 已存在：更新值 + 移到表头（坑 6：别忘了移！）
            node.Value = value;
            MoveToHead(node);
        } else {
            var newNode = new Node(key, value);
            map[key] = newNode;
            AddToHead(newNode);

            // 超过容量 → 淘汰最久未使用的
            if (map.Count > capacity) {
                var tailNode = RemoveTail();
                map.Remove(tailNode.Key); // 坑 7：Node 里存的 Key 在这里用
            }
        }
    }

    // ========== 4 个辅助方法：指针顺序是核心 ==========

    private void AddToHead(Node node) {
        // 坑 3：先连右边，最后改 head —— 这个顺序不能乱！
        node.Next = head.Next;        // ① 新节点的 Next 指向原来的第一个
        node.Prev = head;             // ② 新节点的 Prev 指向 head
        head.Next.Prev = node;        // ③ 原来第一个的 Prev 指向新节点
        head.Next = node;             // ④ head 的 Next 指向新节点（最后改）
    }

    private void RemoveNode(Node node) {
        // 坑 4：清理节点自身的指针（好习惯）
        node.Prev.Next = node.Next;
        node.Next.Prev = node.Prev;
        node.Prev = null;
        node.Next = null;
    }

    private void MoveToHead(Node node) {
        RemoveNode(node);
        AddToHead(node);
    }

    private Node RemoveTail() {
        var node = tail.Prev;
        RemoveNode(node);
        return node;
    }
}
```

## 🔀 第四步：代码 diff（错误 vs 正确，标注每一处差异）

```diff
 // ===== 构造函数 =====
 public LRUCache(int capacity) {
     this.capacity = capacity;
     map = new Dictionary<int, Node>();
     head = new Node(0, 0);
     tail = new Node(0, 0);
     head.Next = tail;
+    tail.Prev = head;   // 坑 1 修复：双向链表必须两个方向都连
 }

 // ===== Node 类 =====
-  private class Node { public int Key; ... Prev/Next; }
+  private class Node {
+      public Node(int key, int value) { Key = key; Value = value; }
+  }
 // 坑 2 修复：显式构造函数，更清晰

 // ===== AddToHead =====
 private void AddToHead(Node node) {
-    head.Next = node;        // ❌ 先改 head.Next，后面用 head.Next 就错了
-    node.Prev = head;
-    node.Next = head.Next;   // ❌ 此时 head.Next 已经是 node 自己
-    head.Next.Prev = node;   // ❌ 连的是 node 自己
+    node.Next = head.Next;   // ✅ 先连右边
+    node.Prev = head;
+    head.Next.Prev = node;   // ✅ 原来第一个的 Prev 指向新节点
+    head.Next = node;        // ✅ 最后改 head
 }

 // ===== RemoveNode =====
 private void RemoveNode(Node node) {
     node.Prev.Next = node.Next;
     node.Next.Prev = node.Prev;
+    node.Prev = null;        // ✅ 坑 4 修复：清理自身指针
+    node.Next = null;
 }

 // ===== Put =====
 public void Put(int key, int value) {
     if (map.ContainsKey(key)) {
         var node = map[key];
         node.Value = value;
+        MoveToHead(node);     // ✅ 坑 6 修复：更新也要标记为"最近使用"
     } else {
         ...
         if (map.Count > capacity) {
             var tailNode = RemoveTail();
             map.Remove(tailNode.Key);
         }
     }
 }
```

## 🧪 第五步：边界测试用例集

写完别急着提交 LeetCode。先自己跑一遍这些 case —— 这些是线上事故的缩影：

### 基础测试

| 输入 | 操作 | 期望输出 | 考什么 |
|------|------|----------|--------|
| capacity=2 | `put(1,1)` → `put(2,2)` → `get(1)` → `put(3,3)` → `get(2)` | get(1)=1, get(2)=-1 | 基本淘汰逻辑 |
| capacity=2 | `put(1,1)` → `put(1,10)` → `put(2,2)` → `put(3,3)` → `get(1)` | get(1)=-1, get(3)=3 | **更新 key 也要 MoveToHead（坑 6）** |
| capacity=1 | `put(1,1)` → `put(2,2)` → `get(1)` | get(1)=-1 | **单元素边界（坑 8）** |
| capacity=1 | `put(1,1)` → `get(1)` → `get(1)` | get(1)=1, get(1)=1 | Get 同一个 key 不影响淘汰 |

### 进阶测试

| 输入 | 操作 | 期望输出 | 考什么 |
|------|------|----------|--------|
| capacity=3 | `put(1,1)` → `put(2,2)` → `put(3,3)` → `put(4,4)` → `get(1)` → `get(2)` | get(1)=-1, get(2)=2, get(3)=3, get(4)=4 | **淘汰最久没用的，不是最先插入的** |
| capacity=2 | `put(1,1)` → `put(2,2)` → `get(1)` → `put(3,3)` → `get(2)` | get(2)=-1 | **get(1) 把 1 标记为最近使用，2 才是最久的** |

### 极端测试

| 输入 | 操作 | 期望输出 | 考什么 |
|------|------|----------|--------|
| capacity=0 | —— | 理论上 capacity ≥ 1，但如果有人写成 0 呢？ | 防御性编程 |
| 大量重复 put | 同一 key put 100 次 | 最后一次的值，且不影响淘汰顺序 | 更新不重复创建节点 |

### JS 版额外测试

JS 版有个坑：**如果用 Map，删除中间元素后，`map.size` 和链表长度会不会不一致？**

```javascript
// ❌ 错误：淘汰时忘了 map.delete
if (this.map.size > this.capacity) {
    const tailNode = this.removeTail();
    // 漏了: this.map.delete(tailNode.key);
}
// → map.size > capacity 永远成立，无限循环，最后链表空了还在删 → Runtime Error
```

---

## 🧠 第六步：回顾上一系列 —— 为什么第 15 篇没讲这些坑？

上一系列第 15 篇的定位是**"看懂设计思路 + 看到完整代码"**。它做了这些事：

| 上一系列第 15 篇做了 | 这一篇才需要讲 |
|---------------------|----------------|
| 讲清"为什么哈希表和双向链表必须组合" | —— |
| 给出完整 C# / JS 代码 | 代码里没标坑、没讲为什么指针顺序不能乱 |
| 讲了 Node 里存 Key 的必要性 | —— |
| 讲了四个辅助方法 | 没讲"如果指针顺序错了会怎么样" |
| 讲了复杂度 O(1) | —— |
| 讲了 LRU vs LFU | —— |

上一系列的读者看完会说"哦，原来 LRU 是这么做的"。

但关掉上一系列的代码，让他独立写：
- 指针顺序可能反（坑 3）
- 可能忘了 `tail.Prev = head`（坑 1）
- 可能忘了 Put 更新已有 key 也要 MoveToHead（坑 6）
- 可能忘了 Node 里要存 Key（坑 7）

**这就是"看懂"和"能写"的差距 —— 上一系列跨过了这个差距。这一篇来补。**

---

## 🎯 真通检验（Part 1 第 1 篇过关标准）

| 检验项 | 状态 |
|--------|------|
| ✅ 不看任何笔记，独立写一遍完整 C# 版 | 自己打勾 |
| ✅ 提交 LeetCode 146，Accept | 自己打勾 |
| ✅ 能一口气说清 4 个辅助方法每个的指针顺序为什么是那样 | 自己打勾 |
| ✅ 能解释"为什么 Node 里必须存 Key" | 自己打勾 |
| ✅ 跑过本篇列的所有边界测试用例 | 自己打勾 |

5 条全打勾，你就真通了 LRU。

有任何一条卡壳？回去读上一系列第 15 篇 + 再写一遍。

---

## ⚡ 快速回忆：把这 8 个坑做成肌肉记忆

下次写 LRU，先按这个 checklist 过一遍：

```mermaid
graph TD
    Q1["① 双向链表两个方向都连了吗？<br/>tail.Prev = head ✅"]
    Q2["② AddToHead 先连右边还是先改 head？<br/>先连右边 ✅"]
    Q3["③ RemoveNode 清了自身指针吗？<br/>Prev/Next 置 null ✅"]
    Q4["④ Put 更新已有 key 时 MoveToHead 了吗？<br/>是的 ✅"]
    Q5["⑤ 淘汰时用 Node 里的 Key 从 map 删了吗？<br/>是的 ✅"]
    Q6["⑥ 边界测试跑过了吗？<br/>capacity=1 / 更新 / 淘汰顺序 ✅"]

    style Q1 fill:#c8e6c9,color:#333
    style Q2 fill:#c8e6c9,color:#333
    style Q3 fill:#c8e6c9,color:#333
    style Q4 fill:#c8e6c9,color:#333
    style Q5 fill:#c8e6c9,color:#333
    style Q6 fill:#c8e6c9,color:#333
```

**写完先过 checklist，再提交 LeetCode —— 能帮你省掉 80% 的 Wrong Answer。**

---

## 下一篇

Part 1 第 2 篇：**全排列动手营** —— 关联上一系列第 11 篇。全排列的坑在**撤销位置容易错**（做选择时加在了 list 末尾，撤销时 `RemoveAt(list.Count - 1)` 就对了，但如果你加在了中间位置...）和**带重复元素的去重**（用 HashSet 还是用排序 + skip？两种写法差异在哪？）。

写完那篇，你会对"回溯 = 做选择 → 递归 → 撤销选择"这个范式有真正的肌肉记忆。
