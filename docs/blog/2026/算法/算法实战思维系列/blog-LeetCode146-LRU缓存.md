---
title: LeetCode 146：LRU 缓存 —— 设计题：为什么哈希表和双向链表必须一起用
date: 2026-11-25T11:00:00
banner: /images/algo-series1-banner.webp
description: 从"单独用哈希表"和"单独用链表"的缺陷出发，讲清为什么 LRU 缓存必须把两者组合起来，以及每个操作为什么是 O(1)。
category: 算法
categories:
  - LeetCode
tags:
  - 刷题笔记
  - 哈希表
  - 双向链表
  - 设计题
  - 进阶
---

# LeetCode 146：LRU 缓存 —— 设计题：为什么哈希表和双向链表必须一起用

> 前面 14 篇一直在"用"数据结构解题。这一篇反过来 —— **设计一个数据结构**。它会把你前 3 篇学的哈希表（第 3 篇）和链表（第 4 篇）完美组合起来。

## 先讲 LRU 是什么

LRU = **Least Recently Used**（最近最少使用）。缓存满了以后，要淘汰"最久没被用过"的那条数据。

这和真实场景完全一致：
- **CPU 缓存**：把最近常用的指令缓存起来，满了就淘汰最久没用的
- **数据库缓存**：Redis 用的就是 LRU
- **浏览器缓存**：经常访问的页面缓存起来
- **接口响应缓存**：减少数据库查询

**核心规则**：
1. `get(key)` —— 取值，并且把这条数据标记为"最近使用"
2. `put(key, value)` —— 存值。如果 key 已存在就更新；如果满了，先淘汰最久没用的，再插入
3. 两个操作都必须 **O(1)**

## 题目速览

> 请你设计并实现一个满足 **LRU（最近最少使用）** 缓存约束的数据结构。实现 `LRUCache` 类：
> - `LRUCache(int capacity)` —— 以正整数作为容量 `capacity` 初始化 LRU 缓存
> - `int get(int key)` —— 如果关键字 `key` 存在于缓存中，则返回关键字的值，否则返回 `-1`
> - `void put(int key, int value)` —— 如果关键字 `key` 已经存在，则变更其数据值 `value`；如果不存在，则向缓存中插入该组 `key-value`。如果插入操作导致关键字数量超过 `capacity`，则应该**逐出**最久未使用的关键字。

`get` 和 `put` 必须以 **O(1)** 的平均时间复杂度运行。

## 单独用哈希表？不行。单独用链表？也不行。

### ❌ 只用哈希表 —— 查找快，但不知道谁久没用

```
Dictionary<int, int> cache; // key → value
```

- `get(key)` —— O(1) 查找 ✅
- `put(key, value)` —— O(1) 插入 ✅
- **问题**：哈希表**不知道访问顺序**。当缓存满了，你不知道该淘汰谁。

### ❌ 只用链表 —— 知道顺序，但查找太慢

用双向链表维护访问顺序，最近用的放链表头，最久没用的放链表尾。

- `get(key)` —— 必须遍历链表找 key，**O(n)** ❌
- `put(key, value)` —— 插入 O(1)，但查找还是 O(n) ❌

### ✅ 哈希表 + 双向链表 —— 正好互补

```mermaid
graph LR
    subgraph Hash["哈希表 O(1) 查找"]
        H["key → 链表节点引用"]
    end

    subgraph List["双向链表 O(1) 维护顺序"]
        L["head ↔ node1 ↔ node2 ↔ ... ↔ tail"]
    end

    H -->|"存每个 key 对应的节点"| L
    L -->|"节点里也存着 key"| H

    style H fill:#e3f2fd,stroke:#0288d1
    style L fill:#e8f5e9,stroke:#2e7d32
```

| 操作 | 哈希表负责 | 双向链表负责 | 总复杂度 |
|------|-----------|-------------|----------|
| `get(key)` | O(1) 找到节点 | O(1) 把节点移到表头 | **O(1)** |
| `put(key, value)` 已存在 | O(1) 找到节点 | O(1) 更新值 + 移到表头 | **O(1)** |
| `put(key, value)` 满了 | O(1) 删尾节点的 key | O(1) 删尾节点 | **O(1)** |
| `put(key, value)` 新 key | O(1) 插入 key → 节点 | O(1) 在表头插入节点 | **O(1)** |

**这就是"为什么必须两个一起用" —— 哈希表解决快速查找，链表解决顺序维护。缺一不可。**

## 数据结构设计

### 双向链表节点

```csharp
// C#
public class Node {
    public int Key;
    public int Value;
    public Node Prev;
    public Node Next;
}
```

每个节点存 `key` 是为了**删除尾节点时，能反向从哈希表里删掉对应的 key**。不然你只知道"要删链表尾的那个节点"，但不知道它的 key 是什么。

### 完整结构

```mermaid
graph TD
    subgraph LRUCache
        subgraph DoublyLinkedList["双向链表"]
            head["head (dummy)"] --> N1["node(1, value1)"]
            N1 --> N2["node(2, value2)"]
            N2 --> N3["node(3, value3)"]
            N3 --> tail["tail (dummy)"]
            tail --> head
        end

        subgraph Dictionary["哈希表"]
            D1["key=1 → node(1,...)"]
            D2["key=2 → node(2,...)"]
            D3["key=3 → node(3,...)"]
        end
    end

    N1 <--> D1
    N2 <--> D2
    N3 <--> D3

    style head fill:#ffc107,color:#333
    style tail fill:#ffc107,color:#333
```

> 使用两个 dummy 节点（head 和 tail）可以让链表操作不用处理"第一个节点就是 null"的边界情况 —— 所有节点都在 head 和 tail 之间插入/删除，统一操作。

## 完整实现

### C# 版

```csharp
public class LRUCache {
    // 双向链表节点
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
    private readonly Node head; // dummy 头
    private readonly Node tail; // dummy 尾
    private readonly int capacity;
    private int count;

    public LRUCache(int capacity) {
        this.capacity = capacity;
        map = new Dictionary<int, Node>();
        head = new Node(0, 0);
        tail = new Node(0, 0);
        head.Next = tail;
        tail.Prev = head;
        count = 0;
    }

    public int Get(int key) {
        if (!map.ContainsKey(key)) return -1;

        Node node = map[key];
        // 把节点移到表头（标记为最近使用）
        MoveToHead(node);
        return node.Value;
    }

    public void Put(int key, int value) {
        if (map.ContainsKey(key)) {
            // key 已存在：更新值 + 移到表头
            Node node = map[key];
            node.Value = value;
            MoveToHead(node);
        } else {
            // 新 key：创建节点 → 插到表头 → 加入哈希表
            Node newNode = new Node(key, value);
            map[key] = newNode;
            AddToHead(newNode);
            count++;

            // 如果超过容量，淘汰最久未使用的（链表尾）
            if (count > capacity) {
                Node tailNode = RemoveTail();
                map.Remove(tailNode.Key); // ⚠️ 用节点里存的 key 从哈希表删除
                count--;
            }
        }
    }

    // ========== 链表辅助方法（都是 O(1)） ==========

    private void AddToHead(Node node) {
        // 在 head 和 head.Next 之间插入
        node.Next = head.Next;
        node.Prev = head;
        head.Next.Prev = node;
        head.Next = node;
    }

    private void RemoveNode(Node node) {
        // 把 node 从链表中摘出来
        node.Prev.Next = node.Next;
        node.Next.Prev = node.Prev;
    }

    private void MoveToHead(Node node) {
        RemoveNode(node);
        AddToHead(node);
    }

    private Node RemoveTail() {
        // 移除 tail.Prev（真正的尾节点）
        Node node = tail.Prev;
        RemoveNode(node);
        return node;
    }
}
```

### JavaScript 版

```javascript
/**
 * 用 Map + 手动实现的双向链表（数组模拟）
 * 注：JavaScript 的 Map 本身就是按插入顺序迭代的
 * 但删除中间元素不是 O(1)，所以还是需要手动链表
 */

class Node {
    constructor(key, value) {
        this.key = key;
        this.value = value;
        this.prev = null;
        this.next = null;
    }
}

class LRUCache {
    constructor(capacity) {
        this.capacity = capacity;
        this.map = new Map(); // key → Node
        this.head = new Node(0, 0); // dummy
        this.tail = new Node(0, 0); // dummy
        this.head.next = this.tail;
        this.tail.prev = this.head;
    }

    get(key) {
        if (!this.map.has(key)) return -1;
        const node = this.map.get(key);
        this.moveToHead(node);
        return node.value;
    }

    put(key, value) {
        if (this.map.has(key)) {
            const node = this.map.get(key);
            node.value = value;
            this.moveToHead(node);
        } else {
            const newNode = new Node(key, value);
            this.map.set(key, newNode);
            this.addToHead(newNode);

            if (this.map.size > this.capacity) {
                const tailNode = this.removeTail();
                this.map.delete(tailNode.key); // ⚠️ 用节点里存的 key
            }
        }
    }

    // ========== 链表辅助方法 ==========

    addToHead(node) {
        node.next = this.head.next;
        node.prev = this.head;
        this.head.next.prev = node;
        this.head.next = node;
    }

    removeNode(node) {
        node.prev.next = node.next;
        node.next.prev = node.prev;
    }

    moveToHead(node) {
        this.removeNode(node);
        this.addToHead(node);
    }

    removeTail() {
        const node = this.tail.prev;
        this.removeNode(node);
        return node;
    }
}
```

### ⚠️ JS 的一个坑：Map 不是真正的 O(1) 链表操作

JavaScript 的 `Map` 虽然能按插入顺序迭代，但**删除中间节点仍然需要 O(n)**（内部可能是哈希表 + 有序链表的实现，但链表部分不是真正暴露给你的）。上面的实现用手动双向链表解决了这个问题。

### 复杂度分析

| 操作 | 时间复杂度 | 空间复杂度 |
|------|-----------|-----------|
| `get` | **O(1)** | —— |
| `put`（已存在） | **O(1)** | —— |
| `put`（淘汰） | **O(1)** | —— |
| **整体** | | **O(capacity)** 缓存容量 |

## 四个链表辅助方法 —— 把它们记牢

整个 LRU 的核心其实就是 4 个辅助方法，`get` 和 `put` 只是调用它们：

```mermaid
graph TD
    subgraph Core["4 个链表辅助方法"]
        A["AddToHead(node)<br/>插到 head 后面"]
        B["RemoveNode(node)<br/>从链表中摘除"]
        C["MoveToHead(node)<br/>RemoveNode → AddToHead"]
        D["RemoveTail()<br/>摘除 tail.Prev"]
    end

    subgraph API["两个公开操作"]
        E["Get(key)<br/>map[key] → MoveToHead → 返回"]
        F["Put(key, value)<br/>map[key] 存在? → MoveToHead<br/>不存在? → AddToHead → 满了? → RemoveTail"]
    end

    API --> Core
    style Core fill:#fff3e0,stroke:#f57c00
    style API fill:#e8f5e9,stroke:#2e7d32
```

> 💡 **记忆技巧**：把 `RemoveNode` 和 `AddToHead` 写好，`MoveToHead` 就是一行调用。剩下就是用两个 dummy 节点避免空指针。

## 和前面系列的关联

这道题完美串联了前 14 篇的核心知识：

| 用到的概念 | 来自哪篇 | 在 LRU 中的体现 |
|-----------|----------|----------------|
| **哈希表 O(1) 查找** | 第 3 篇 两数之和 | `Dictionary<int, Node>` 快速定位 key |
| **链表指针操作** | 第 4 篇 反转链表 | prev/next 指针的双向连接 |
| **双向链表 vs 单链表** | —— | LRU 必须用双向：删尾节点时能直接删（单链表要遍历） |
| **空间换时间** | 第 1、2、3 篇 | 用 O(capacity) 空间换 O(1) 操作 |
| **设计模式** | —— | 两个 dummy 节点统一边界处理（哨兵模式） |

**这道题就是前面所有数据结构的"毕业设计题"** —— 你要真的理解哈希表和链表才能做出来，而不是套个模板。

## 进阶：LFU 缓存

LeetCode 460 是 LFU（Least Frequently Used，最不经常使用）—— 淘汰访问次数最少的。如果次数相同，再淘汰最久没用的。LFU 比 LRU 难一个量级，但核心组件一样：哈希表 + 有序数据结构。

### LRU vs LFU

| 对比 | LRU | LFU |
|------|-----|-----|
| **淘汰策略** | 最久没用的 | 使用次数最少的 |
| **相同次数时** | —— | 淘汰最久没用的（退化为 LRU） |
| **数据结构** | 哈希表 + 双向链表 | 哈希表 × 2 + 多个双向链表 |
| **实现难度** | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ |
| **场景** | 页面缓存、接口缓存 | CPU 缓存、算法题 |

## 给你的一点启发

LRU 是算法面试中"设计题"的经典代表。这类题和普通算法题的区别在于：

> **普通算法题是"给你数据结构，让你用它解题"**
> **设计题是"给你一个需求，让你设计数据结构"**

设计题的核心思路是**拆解需求 → 匹配数据结构 → 组合优化**：

1. 需求 1：快速查找 key → 哈希表
2. 需求 2：快速维护访问顺序 → 双向链表
3. 需求 3：O(1) 淘汰 → 两者组合（哈希表指向链表节点）

### 两个 dummy 节点（哨兵）的启发

很多人写链表操作时纠结"如果 node 是头节点怎么办"、"如果 node 是尾节点怎么办" —— 两个 dummy 节点就把这些边界全消掉了。这是工程中非常常用的技巧（也叫"哨兵模式"）。

## 行动建议

1. **亲手写一遍**：不用记完整代码，先把 4 个辅助方法写对，其他都是调用它们。
2. **试试手写双向链表**：不用 C# 的 LinkedList，自己实现节点 + prev/next + 插入/删除。
3. **做 LeetCode 146**：写完在 LeetCode 上提交，测试用例会帮你找出边界 bug。
4. **试试 LFU（LeetCode 460）**：如果你想看真正的数据结构设计挑战，这道题是终极大 boss。
5. **回忆系列前几篇**：哈希表（第 3 篇）、链表（第 4 篇）、复杂度分析（第 1、2 篇）—— 这道题是它们的集大成。
