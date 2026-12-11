---
title: LeetCode 102：二叉树层序遍历 —— 用队列"一层一层"地看世界
date: 2026-11-16T14:00:00
banner: /images/algo-series1-banner.webp
description: 从二叉树层序遍历入门 BFS，理解"广度优先"和"深度优先"的本质区别，为后续图的遍历打基础。
category: 算法
categories:
  - LeetCode
tags:
  - 刷题笔记
  - 树
  - BFS
  - 队列
  - 进阶
---

# LeetCode 102：二叉树层序遍历 —— 用队列"一层一层"地看世界

> 上一篇我们用了双端队列实现单调队列（特殊用途），这一篇回到队列最朴素的用法 —— BFS 广度优先搜索的核心武器。

树是我们第一次遇到的**非线性数据结构**。前面的数组、链表都是"一条线"，顺序走就行。但树有分叉，你从根节点出发，可以往左走，也可以往右走。这时候问题来了：**我怎么遍历这棵树？**

有两种根本不同的思路：

- **深度优先（DFS）**：一条路走到黑，再回头走另一条路 —— 就像探洞，一个洞钻到底再换下一个
- **广度优先（BFS）**：一层一层地扫 —— 就像扫地，先扫完第一排，再扫第二排

这道题要求的就是 BFS。让我们来看看队列是怎么帮我们做到"一层一层"的。

## 题目速览

> 给你二叉树的根节点 `root`，返回其节点值的 **层序遍历** （即逐层地，从左到右访问所有节点）。

**示例**：

```
输入：root = [3,9,20,null,null,15,7]
输出：[[3],[9,20],[15,7]]

        3
       / \
      9   20
         /  \
        15   7
```

**树节点定义**：

```csharp
// C#
public class TreeNode {
    public int val;
    public TreeNode left;
    public TreeNode right;
    public TreeNode(int val = 0, TreeNode left = null, TreeNode right = null) {
        this.val = val;
        this.left = left;
        this.right = right;
    }
}
```

```javascript
// JavaScript
function TreeNode(val, left, right) {
    this.val = (val === undefined ? 0 : val);
    this.left = (left === undefined ? null : left);
    this.right = (right === undefined ? null : right);
}
```

## 方法一：BFS + 队列 —— 最直观的层序遍历

### BFS 的核心机制

队列的 FIFO（先进先出）特性恰好能帮我们实现"一层一层"的顺序：

1. 把根节点入队
2. 记录当前队列长度 `size` —— 这就是**当前层的节点数**
3. 依次出队 `size` 个节点，同时把它们的子节点入队
4. 队列里剩下的就是下一层的所有节点
5. 重复，直到队列为空

### 遍历过程可视化

```mermaid
graph TD
    subgraph Tree["二叉树"]
        R[3] --> L[9]
        R --> RR[20]
        RR --> RL[15]
        RR --> RRR[7]
    end

    subgraph BFS["BFS 过程"]
        direction TB
        B1["初始队列: [3]"]
        B2["出队 3，子节点 9,20 入队<br/>当前层: [3] ✅"]
        B3["出队 9,20，子节点 15,7 入队<br/>当前层: [9, 20] ✅"]
        B4["出队 15,7，无子节点<br/>当前层: [15, 7] ✅"]
        B5["队列空，结束"]
        B1 --> B2 --> B3 --> B4 --> B5
    end
```

关键技巧：**用 `size` 锁定每一层的边界**。每一轮开始时 `size` 就是当前层的节点数量，出队 `size` 个后，队列里剩下的刚好是下一层。

### 代码示例（C#）

```csharp
public class Solution {
    public IList<IList<int>> LevelOrder(TreeNode root) {
        List<IList<int>> result = new List<IList<int>>();
        if (root == null) return result;

        Queue<TreeNode> queue = new Queue<TreeNode>();
        queue.Enqueue(root);

        while (queue.Count > 0) {
            // 锁定当前层的边界
            int size = queue.Count;
            List<int> level = new List<int>();

            for (int i = 0; i < size; i++) {
                TreeNode node = queue.Dequeue();
                level.Add(node.val);

                // 子节点入队（先左后右，保证同层左到右顺序）
                if (node.left != null) queue.Enqueue(node.left);
                if (node.right != null) queue.Enqueue(node.right);
            }

            result.Add(level);
        }

        return result;
    }
}
```

### 代码示例（JavaScript）

```javascript
/**
 * @param {TreeNode} root
 * @return {number[][]}
 */
var levelOrder = function(root) {
    const result = [];
    if (root === null) return result;

    const queue = [root]; // 用数组模拟队列
    // BFS 过程中用 index 指针代替 shift()，避免 O(n) 的性能开销
    let start = 0;

    while (start < queue.length) {
        const size = queue.length - start; // 当前层节点数
        const level = [];

        for (let i = 0; i < size; i++) {
            const node = queue[start++];
            level.push(node.val);

            if (node.left !== null) queue.push(node.left);
            if (node.right !== null) queue.push(node.right);
        }

        result.push(level);
    }

    return result;
};
```

### ⚠️ JavaScript 的队列性能坑

上面 JS 代码特意没用 `queue.shift()` —— 因为 `Array.shift()` 会把数组整体左移一位，是 O(n) 操作。当队列里有上万个节点时，性能会明显下降。

更好的做法是用**指针 `start`** 标记队头位置，用 `push` 入队，用 `start++` 出队。整个过程 O(n) 且不会触发数组整体移动。

C# 的 `Queue.Dequeue()` 是 O(1)，没有这个问题。

### 复杂度分析

| 维度 | 复杂度 | 说明 |
|------|--------|------|
| **时间复杂度** | `O(n)` | 每个节点入队出队各一次 |
| **空间复杂度** | `O(w)` | w 是树的最大层宽度。最坏情况（完全二叉树的最后一层）w ≈ n/2 |

## 方法二：DFS 递归 + 层号 —— 换一种视角

BFS 是"一层一层"看，DFS 是"一条路走到黑"。那 DFS 能不能做层序遍历？**可以，但需要记录每个节点属于第几层。**

### 核心思路

递归时带着"当前层号"往下走：
- 第一次到达某层，先在结果里创建一个空列表
- 把当前节点的值放进对应层的列表里
- 先递归左子树，再递归右子树

### 代码示例（C#）

```csharp
public class Solution {
    public IList<IList<int>> LevelOrder(TreeNode root) {
        List<IList<int>> result = new List<IList<int>>();
        if (root == null) return result;
        Dfs(root, 0, result);
        return result;
    }

    private void Dfs(TreeNode node, int level, List<IList<int>> result) {
        if (node == null) return;

        // 第一次到达这一层，先创建列表
        if (level == result.Count) {
            result.Add(new List<int>());
        }

        // 放入对应层
        result[level].Add(node.val);

        Dfs(node.left, level + 1, result);
        Dfs(node.right, level + 1, result);
    }
}
```

### 代码示例（JavaScript）

```javascript
/**
 * @param {TreeNode} root
 * @return {number[][]}
 */
var levelOrder = function(root) {
    const result = [];
    const dfs = (node, level) => {
        if (node === null) return;

        if (level === result.length) {
            result.push([]);
        }

        result[level].push(node.val);

        dfs(node.left, level + 1);
        dfs(node.right, level + 1);
    };

    dfs(root, 0);
    return result;
};
```

### 复杂度分析

| 维度 | 复杂度 | 说明 |
|------|--------|------|
| **时间复杂度** | `O(n)` | 每个节点访问一次 |
| **空间复杂度** | `O(h)` | h 是树的高度，递归调用栈。最坏情况（链表形树）h = n |

## BFS vs DFS：两种遍历思想的本质区别

```mermaid
graph TD
    subgraph Root["根"]
        A[3]
    end

    subgraph BFS_Style["广度优先（层序）"]
        B1["先看 3"]
        B2["再看 9, 20"]
        B3["再看 15, 7"]
        A --> B1 --> B2 --> B3
    end

    subgraph DFS_Style["深度优先（前序）"]
        D1["先看 3"]
        D2["再看 9（走到头）"]
        D3["回头看 20"]
        D4["再看 15"]
        D5["最后看 7"]
        A --> D1 --> D2 --> D3 --> D4 --> D5
    end

    style BFS_Style fill:#e3f2fd,stroke:#0288d1
    style DFS_Style fill:#fff3e0,stroke:#f57c00
```

### 三种解法对比表

| 对比维度 | BFS + 队列（迭代） | DFS + 递归 | DFS + 栈（迭代） |
|----------|-------------------|------------|------------------|
| **层序顺序** | ✅ 天然保证 | ✅ 靠层号记录 | ⚠️ 需要额外处理层号 |
| **时间复杂度** | O(n) | O(n) | O(n) |
| **空间复杂度** | O(w) 最大层宽 | O(h) 树高（递归栈） | O(h) 栈空间 |
| **写法简洁度** | 中等 | ✅ 最简洁 | 较繁琐 |
| **适用场景** | 层序、最短路径、图遍历 | 需要递归回溯的场景 | 怕爆栈时手动模拟递归 |

### 什么时候选 BFS？什么时候选 DFS？

- **层序遍历、最短路径问题** → BFS（层序就是天然的广度优先）
- **需要回溯、需要深入到底** → DFS（递归写法最自然）
- **树太深怕爆栈** → DFS 用栈手动模拟，或 BFS

> 注意：树的 BFS/DFS 和图的 BFS/DFS 是完全一样的思想 —— 树就是没有环的图。第 8 篇讲岛屿数量时会看到图的 BFS/DFS。

## 关键技巧总结

### 技巧 1：`size` 锁定层边界

BFS 的精髓就在这一行：

```csharp
int size = queue.Count; // 进入每层循环前先记下来
```

如果忘了记，直接用 `for (int i = 0; i < queue.Count; i++)`，内层会不断入队新节点，`queue.Count` 一直在变，循环就乱了。

### 技巧 2：先左后右入队

BFS 要保证"从左到右"的层序，就得**先入队左子节点，再入队右子节点**。反过来就是"从右到左"。

### 技巧 3：JS 不用 `shift()`

在大量节点场景下，用指针代替 `shift()`：

```javascript
let start = 0;
while (start < queue.length) {
    const node = queue[start++]; // 不用 shift
    // ...
}
```

## 延伸思考

### 和上一篇的队列有什么不同？

| 对比 | 上一篇：单调队列 | 本篇：普通队列（BFS） |
|------|------------------|----------------------|
| **类型** | 双端队列 | FIFO 队列 |
| **用途** | 维护内部单调性 | 保证先进先出顺序 |
| **操作** | 队头队尾都可弹出 | 只从队头出 |
| **关键** | 入队时踢掉"没用"的队尾 | 纯粹的入队出队 |

### 进阶挑战：层序遍历的变种

| 题目 | 核心变化 |
|------|----------|
| **LeetCode 107** 二叉树层序遍历 II | 从底部向上返回层（只需把结果反转一下） |
| **LeetCode 637** 二叉树的层平均值 | 每层算平均值，BFS 框架不变 |
| **LeetCode 513** 找树左下角的值 | BFS 记录每层最左节点，或 DFS 优先左子树 |
| **LeetCode 429** N 叉树的层序遍历 | 把二叉树的 left/right 换成 children 数组 |

### 再进阶：LeetCode 199 二叉树的右视图

这道题需要你"站在右侧看树，能看到哪些节点"。BFS 时每层最后一个节点就是右视图的节点。反过来看左视图就是每层第一个节点。

## 给你的一点启发

树的遍历是**图的遍历**的子集，而图的遍历是**搜索算法**的基础。你以后学的 Dijkstra（最短路径）、A*（启发式搜索）、拓扑排序 —— 底层全是 BFS/DFS 的变形。

所以不要只把这道题当成"遍历一下树"那么简单。它是你通向更高级算法的**关键台阶**。

还有一个细节值得记住：

> **BFS 用队列，DFS 用栈（或递归）。记住这一点，遍历类的问题就有了方向。**

## 行动建议

1. **亲手写一遍 BFS 版本**：用 `size` 锁定层边界的写法，别偷懒记下来。
2. **对比递归 DFS 版**：两种方法都写一遍，感受一下"队列"和"递归调用栈"其实是同一个东西 —— 都是帮你管理遍历顺序的容器。
3. **试试变种题**：LeetCode 107（自底向上）或 637（层平均值），你会发现 BFS 框架稍微改改就能套。
4. **回忆上一篇**：普通队列 vs 双端队列 vs 单调队列 —— 同样是队列，加了"单调性约束"就变成了完全不同的数据结构。
5. **预习第 7 篇**：下一篇翻转二叉树会重点讲 DFS 递归的本质 —— 你会发现"递归到底层再回溯"和"一层一层扫描"是解决树问题的两大套路。

队列真的是个好东西。它不只是 FIFO 的容器，它是 BFS 的灵魂，是图遍历的基石，甚至是单调队列这种高级数据结构的起点。把它用熟，后面的路会顺很多。
