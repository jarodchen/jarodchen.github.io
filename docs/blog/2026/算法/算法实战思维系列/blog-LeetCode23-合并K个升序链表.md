---
title: LeetCode 23：合并 K 个升序链表 —— 优先队列（堆），Top K 问题的通用解法
date: 2026-11-27T13:00:00
banner: /images/algo-series1-banner.webp
description: 从朴素 O(k×n) 到分治 O(n log k) 再到堆 O(n log k)，讲清堆是什么、为什么快、以及 Top K 问题的通用套路。
category: 算法
categories:
  - LeetCode
tags:
  - 刷题笔记
  - 堆
  - 优先队列
  - 进阶
---

# LeetCode 23：合并 K 个升序链表 —— 优先队列（堆），Top K 问题的通用解法

> 第 5 篇单调队列是"滑动窗口内找最大值"的特化方案。这篇来讲**通用版** —— 堆（Heap），也叫优先队列。不局限于固定窗口，任何"动态维护 Top K"的场景都能甩堆。

## 先讲：堆是什么？

堆（Heap）是一种**完全二叉树**，每个节点的值都**大于等于**其子节点（大顶堆），或者都**小于等于**其子节点（小顶堆）。

```mermaid
graph TD
    subgraph MaxHeap["大顶堆：父 ≥ 子"]
        A1[50] --> B1[20]
        A1 --> B2[40]
        B1 --> C1[10]
        B1 --> C2[15]
        B2 --> C3[30]
        B2 --> C4[25]
    end

    subgraph MinHeap["小顶堆：父 ≤ 子"]
        A2[10] --> D1[20]
        A2 --> D2[15]
        D1 --> E1[30]
        D1 --> E2[40]
        D2 --> E3[25]
        D2 --> E4[50]
    end

    style A1 fill:#ffc107,color:#333
    style A2 fill:#28a745,color:#fff
```

### 堆的核心操作

| 操作 | 时间复杂度 | 说明 |
|------|-----------|------|
| **插入** O(log h) | O(log n) | 插到末尾，然后上浮到正确位置 |
| **弹出堆顶** O(log h) | O(log n) | 拿走堆顶，末尾元素下沉 |
| **查看堆顶** O(1) | O(1) | 直接返回根节点 |
| **构建堆** O(n) | O(n) | 从最后一个非叶子节点开始下沉 |

h 是堆高，完全二叉树高 = log n。

> **堆的本质**：用 O(log n) 的代价维护"当前 Top 1"。每次插入/弹出后，堆顶依然是全局最小（或最大）。

### 堆 vs 单调队列（第 5 篇）

| 对比 | 堆（优先队列） | 单调队列 |
|------|---------------|----------|
| **适用性** | 通用：任何 Top K 场景 | 特化：固定滑动窗口内 |
| **约束** | 无约束 | 必须是滑动窗口 |
| **维护** | O(log k) 每次操作 | O(1) 摊销 |
| **空间** | O(k) | O(k) |
| **哪个更强** | 堆更通用 | 单调队列更快但场景有限 |

**单调队列是堆的"固定窗口特化版" —— 更快，但仅限滑动窗口场景。堆是通用版，什么场景都能用。**

## 题目速览

> 给你一个链表数组 `lists`，每个链表都已经按升序排列。请你将所有链表合并到一个升序链表中，返回合并后的链表。

**示例**：

```
输入：lists = [[1,4,5],[1,3,4],[2,6]]
输出：[1,1,2,3,4,4,5,6]

解释：链表数组如下：
[
  1→4→5,
  1→3→4,
  2→6
]
将它们合并到一个有序链表中得到：
1→1→2→3→4→4→5→6
```

**约束**：`k == lists.length`，`0 <= k <= 10^4`，每个链表长度 `0 <= n <= 500`

## 方法一：一个个合并 —— O(k × n)

### 直觉思路

合并链表 1 和 2，再合并结果和 3，再合并结果和 4…… 每次合并两个有序链表是 O(n)，但合并 k-1 次，每次链表越来越长。

### 复杂度分析

| 步骤 | 合并链表的长度 |
|------|---------------|
| 第 1 次 | n + n = 2n |
| 第 2 次 | 2n + n = 3n |
| ... | ... |
| 第 k-1 次 | (k-1)n + n = kn |

总工作量 = 2n + 3n + ... + kn = **O(k² × n)**

当 k 大时，这个复杂度不可接受。

## 方法二：分治两两合并 —— O(n log k)

### 核心思路

两两合并像归并排序那样 —— 每一轮合并成对的链表，每轮工作量都是 O(n)（所有节点加起来一次），共 log k 轮。

```mermaid
graph TD
    subgraph Round1["第 1 轮：k/2 次合并"]
        L1["[1,4,5] + [1,3,4] → [1,1,3,4,4,5]"]
        L2["[2,6] + 空 → [2,6]"]
    end

    subgraph Round2["第 2 轮：k/4 次合并"]
        L3["[1,1,3,4,4,5] + [2,6] → [1,1,2,3,4,4,5,6]"]
    end

    Round1 --> Round2

    style Round1 fill:#e3f2fd,stroke:#0288d1
    style Round2 fill:#e8f5e9,stroke:#2e7d32
```

### 代码示例（C#）

```csharp
public class Solution {
    public ListNode MergeKLists(ListNode[] lists) {
        if (lists == null || lists.Length == 0) return null;
        return MergeRange(lists, 0, lists.Length - 1);
    }

    private ListNode MergeRange(ListNode[] lists, int l, int r) {
        if (l == r) return lists[l]; // 只剩一个
        int mid = l + (r - l) / 2;
        ListNode left = MergeRange(lists, l, mid);
        ListNode right = MergeRange(lists, mid + 1, r);
        return MergeTwoLists(left, right);
    }

    private ListNode MergeTwoLists(ListNode l1, ListNode l2) {
        // 经典合并两个有序链表
        ListNode dummy = new ListNode(0);
        ListNode curr = dummy;
        while (l1 != null && l2 != null) {
            if (l1.val <= l2.val) { curr.next = l1; l1 = l1.next; }
            else { curr.next = l2; l2 = l2.next; }
            curr = curr.next;
        }
        curr.next = l1 ?? l2;
        return dummy.next;
    }
}
```

### 复杂度分析

| 维度 | 复杂度 | 说明 |
|------|--------|------|
| **时间复杂度** | `O(n log k)` | 每轮 O(n)，共 log k 轮 |
| **空间复杂度** | `O(log k)` | 递归栈 |

## 方法三：堆（优先队列）—— O(n log k) + O(k) 空间

### 核心思路

堆能快速告诉你"当前最小的那个节点是谁"：

1. 把每个链表的头节点入堆（**小顶堆**，堆顶是最小的）
2. 弹出堆顶（当前最小的节点），接到结果链表后面
3. 把弹出节点的**下一个节点**入堆（如果有的话）
4. 重复，直到堆空

### 过程可视化

以 `lists = [[1,4,5],[1,3,4],[2,6]]` 为例：

```mermaid
graph TD
    subgraph Step1["初始：每个链表头入堆"]
        S1["堆: [1(①), 1(②), 2(③)]<br/>结果:"]
    end

    subgraph Step2["弹出 1(①)，下一个 4 入堆"]
        S2["堆: [1(②), 2(③), 4(①)]<br/>结果: 1"]
    end

    subgraph Step3["弹出 1(②)，下一个 3 入堆"]
        S3["堆: [2(③), 3(②), 4(①)]<br/>结果: 1 → 1"]
    end

    subgraph Step4["弹出 2(③)，下一个 6 入堆"]
        S4["堆: [3(②), 4(①), 6(③)]<br/>结果: 1 → 1 → 2"]
    end

    subgraph Step5["弹出 3(②)，下一个 4 入堆"]
        S5["堆: [4(①), 4(②), 6(③)]<br/>结果: 1 → 1 → 2 → 3"]
    end

    subgraph Final["继续...最终结果"]
        F["堆空<br/>结果: 1 → 1 → 2 → 3 → 4 → 4 → 5 → 6 ✅"]
    end

    Step1 --> Step2 --> Step3 --> Step4 --> Step5 --> Final
    style Final fill:#e8f5e9,stroke:#2e7d32
```

> 括号里的 ①②③ 表示属于哪个链表。堆里的元素是**每个链表的当前头节点**，堆顶永远是全局最小的那个。

### 代码示例（C#）

```csharp
// .NET 6+ 有内置 PriorityQueue<TElement, TPriority>
public class Solution {
    public ListNode MergeKLists(ListNode[] lists) {
        // 小顶堆：按 val 升序
        var heap = new PriorityQueue<ListNode, int>();

        // 每个链表的头节点入堆
        foreach (var head in lists) {
            if (head != null) heap.Enqueue(head, head.val);
        }

        ListNode dummy = new ListNode(0);
        ListNode curr = dummy;

        while (heap.Count > 0) {
            // 弹出最小节点
            var node = heap.Dequeue();
            curr.next = node;
            curr = curr.next;

            // 下一个节点入堆
            if (node.next != null) {
                heap.Enqueue(node.next, node.next.val);
            }
        }

        return dummy.next;
    }
}
```

### 代码示例（JavaScript）

JavaScript 没有内置堆，手动实现一个：

```javascript
/**
 * @param {ListNode[]} lists
 * @return {ListNode}
 */
var mergeKLists = function(lists) {
    // 手动实现小顶堆
    class MinHeap {
        constructor() { this.data = []; }
        get size() { return this.data.length; }

        push(node) {
            this.data.push(node);
            this._bubbleUp(this.data.length - 1);
        }

        pop() {
            if (this.data.length === 0) return null;
            const top = this.data[0];
            const last = this.data.pop();
            if (this.data.length > 0) {
                this.data[0] = last;
                this._sinkDown(0);
            }
            return top;
        }

        _bubbleUp(i) {
            while (i > 0) {
                const parent = Math.floor((i - 1) / 2);
                if (this.data[i].val < this.data[parent].val) {
                    [this.data[i], this.data[parent]] = [this.data[parent], this.data[i]];
                    i = parent;
                } else break;
            }
        }

        _sinkDown(i) {
            const n = this.data.length;
            while (true) {
                let smallest = i;
                const left = 2 * i + 1;
                const right = 2 * i + 2;
                if (left < n && this.data[left].val < this.data[smallest].val) smallest = left;
                if (right < n && this.data[right].val < this.data[smallest].val) smallest = right;
                if (smallest !== i) {
                    [this.data[i], this.data[smallest]] = [this.data[smallest], this.data[i]];
                    i = smallest;
                } else break;
            }
        }
    }

    const heap = new MinHeap();
    for (const head of lists) {
        if (head !== null) heap.push(head);
    }

    const dummy = new ListNode(0);
    let curr = dummy;

    while (heap.size > 0) {
        const node = heap.pop();
        curr.next = node;
        curr = curr.next;
        if (node.next !== null) heap.push(node.next);
    }

    return dummy.next;
};
```

### 复杂度分析

| 维度 | 分治 | 堆 |
|------|------|-----|
| **时间复杂度** | O(n log k) | **O(n log k)** |
| **空间复杂度** | O(log k) 递归栈 | **O(k)** 堆 |
| **额外依赖** | 递归栈深度 | 需要堆数据结构 |

## 三种解法完整对比

```mermaid
graph TD
    A["暴力: 一个个合并<br/>O(k²×n)"] --> B["❌ 太慢"]
    C["分治: 两两合并<br/>O(n log k)"] --> D["✅ 递归<br/>空间 O(log k)"]
    E["堆: 优先队列<br/>O(n log k)"] --> F["✅ 迭代<br/>空间 O(k)"]

    C --> E["两种最优解时间一样<br/>空间和写法不同"]

    style B fill:#dc3545,color:#fff
    style D fill:#007bff,color:#fff
    style F fill:#28a745,color:#fff
```

| 方法 | 时间 | 空间 | 写法 |
|------|------|------|------|
| 暴力一个个 | O(k²×n) | O(1) | 最简单 |
| 分治两两合并 | O(n log k) | O(log k) 栈 | 递归 |
| 堆 | O(n log k) | O(k) | 迭代 + 堆 |

**堆是这道题最常用的解法 —— 代码最清晰，而且和 Top K 问题通用套路一致。**

## Top K 问题通用套路

这道题其实就是一个**"多路归并"**的变体 —— 从 k 个有序链表中不断取最小的那个。这个套路可以推广到所有 Top K 问题：

### 通用模板

```
维护一个大小为 k 的小顶堆：
    初始化：把每个数据源的第一个元素入堆
    while 堆不空：
        弹出堆顶（当前全局最小）
        处理它（加入结果 / 输出）
        把这个元素的"下一个"入堆
```

### 常见 Top K 问题

| 题目 | 堆里存什么 | 弹出条件 |
|------|-----------|----------|
| **合并 K 个升序链表**（本篇） | 每个链表的头节点 | 堆空 |
| **LeetCode 373 查找和最小的 K 对数字** | 数组下标对 + 和 | 弹出 k 次 |
| **LeetCode 378 有序矩阵中第 K 小的元素** | 矩阵下标 + 值 | 弹出 k 次 |
| **LeetCode 719 第 K 小的距离对** | 距离 + 下标对 | 弹出 k 次（这题堆不是最优，但可以用） |
| **LeetCode 215 数组中的第 K 个最大元素** | 前 k 大的元素 | 堆满时弹最小的 |

### Top K 用大顶堆还是小顶堆？

**找前 K 大** → 维护一个**大小为 K 的小顶堆**（堆顶是前 K 大中最小的）
- 新元素比堆顶大 → 弹堆顶，入新元素
- 最后堆里就是前 K 大

**找前 K 小** → 维护一个**大小为 K 的大顶堆**（堆顶是前 K 小中最大的）
- 新元素比堆顶小 → 弹堆顶，入新元素

**多路归并** → 用**小顶堆**（堆顶永远是全局最小）

```mermaid
graph TD
    subgraph TopK["Top K 堆选择"]
        A["找前 K 大"] --> B["大小为 K 的小顶堆<br/>堆顶 = 前 K 中最小的"]
        C["找前 K 小"] --> D["大小为 K 的大顶堆<br/>堆顶 = 前 K 中最大的"]
        E["多路归并"] --> F["小顶堆<br/>堆顶 = 全局最小"]
    end
```

## 进阶挑战

| 题目 | 和本篇的关系 |
|------|------------|
| **LeetCode 215** 数组中的第 K 个最大元素 | Top K 经典：大小为 k 的小顶堆 |
| **LeetCode 973** 最接近原点的 K 个点 | 前 K 小 → 大小为 K 的大顶堆 |
| **LeetCode 347** 前 K 个高频元素 | 先统计频率，再 Top K |
| **LeetCode 373** 查找和最小的 K 对数字 | 多路归并堆的变体 |

## 给你的一点启发

堆看起来是一个"高级数据结构"，但背后的思想很朴素：

> **维护一个有序的集合，每次 O(log n) 插入/弹出，O(1) 查看极值。**

它和之前学的单调队列、哈希表一样，都是**"用额外空间换时间"**。区别只在于它们维护的有序性不同：

| 数据结构 | 维护什么有序性 | 场景 |
|----------|--------------|------|
| **哈希表** | 无序（但 O(1) 查找） | 按键值快速查找（第 3 篇） |
| **单调队列** | 窗口内单调有序 | 固定滑动窗口内找最值（第 5 篇） |
| **堆** | 全局有序（堆顶是极值） | Top K、多路归并、动态维护最值（本篇） |

### 堆与单调队列的边界

- **固定窗口内找最值** → 单调队列更快 O(1)（摊销）
- **任意场景** → 堆 O(log k) 更通用
- **窗口滑动 + 维护单调性** → 单调队列（第 5 篇）
- **多路归并 / Top K** → 堆（本篇）

### 算法范式的通用脉络

```
暴力枚举 → 利用单调性剪枝（双指针、单调队列）→ 存结果避免重复计算（DP）→ 每次做最优选择（贪心）→ 维护有序集合（堆）
```

每一种范式都是在"暴力"的基础上，**利用某种性质**（单调性、重叠子问题、贪心选择性质）来减少计算量。理解了这条脉络，你遇到新题时就知道往哪个方向想。

## 行动建议

1. **亲手写一遍堆解法**：C# 有内置 PriorityQueue 很方便，JS 需要手动实现堆。
2. **试试分治解法**：递归分治两两合并，对比两种解法的代码量和思路。
3. **做 LeetCode 215 第 K 大元素**：大小为 k 的小顶堆，Top K 的经典入门。
4. **做 LeetCode 973 最接近原点的 K 个点**：Top K 的另一经典 —— 前 K 小用大顶堆。
5. **对比第 5 篇**：单调队列（固定窗口）vs 堆（通用）—— 理解它们的适用边界。
6. **准备看最后一篇总结**：这是第 17 篇，最后一篇第 18 篇会用一张图串起全部内容。
