---
title: LeetCode 226：翻转二叉树 —— 一行递归让你彻底搞懂"递"和"归"
date: 2026-11-17T15:00:00
banner: /images/algo-series1-banner.webp
description: 翻转二叉树为什么只要三行代码？拆解 DFS 递归的"递到底层、归回来做事"本质，对比递归和迭代两种写法。
category: 算法
categories:
  - LeetCode
tags:
  - 刷题笔记
  - 树
  - DFS
  - 递归
  - 进阶
---

# LeetCode 226：翻转二叉树 —— 一行递归让你彻底搞懂"递"和"归"

> 还记得第 4 篇反转链表的递归解法吗？那时候你可能觉得"递归好神奇"。这道题只有 3 行代码，读完你会说："哦，递归原来就这么回事。"

## 先讲一个小故事

这道题在技术圈出名，很大程度上因为 Google。

据说 Google 面试出了这道题（当时叫"反转二叉树"），Homebrew 的作者 Max Howell 做不出来，在推特上吐槽：

> "Google: 90% of our engineers use the software you wrote (Homebrew), but you can't invert a binary tree on a whiteboard so f*** off."

这条推文在技术圈炸了，LeetCode 于是专门收录了这道题，编号 226。

后来有人问 Max Howell："现在会了吗？"

他说："会了。但我觉得面试写白板代码这件事本身就很蠢。"

不管面试蠢不蠢，这道题真的是理解 DFS 递归的绝佳载体。

## 题目速览

> 给你一棵二叉树的根节点 `root`，翻转这棵二叉树，并返回其根节点。翻转就是**把每个节点的左右子节点交换**。

**示例**：

```
输入：        输出：
      4           4
    /   \       /   \
   2     7  →  7     2
  / \   / \   / \   / \
 1   3 6   9 9   6 3   1
```

## 方法一：DFS 递归 —— 最短也最优雅

### 先给你代码

```csharp
public class Solution {
    public TreeNode InvertTree(TreeNode root) {
        if (root == null) return null;
        (root.left, root.right) = (root.right, root.left);
        InvertTree(root.left);
        InvertTree(root.right);
        return root;
    }
}
```

5 行代码（其中 1 行是终止条件，1 行是返回）。这就是递归的力量 —— 你只需要描述"**我当前这一步该做什么**"，剩下的交给递归帮你做。

### 递归到底在做什么？

很多人说递归就是"自己调自己"，这等于没说。让我们拆解这 5 行的**每一步**：

```mermaid
graph TB
    Start["InvertTree(4) 被调用"]
    Check{"root == null?"}
    Swap["交换 4 的左右子节点<br/>2 ↔ 7"]
    RecurseL["递归调用 InvertTree(7)"]
    RecurseR["递归调用 InvertTree(2)"]
    Back["回到当前调用"]
    End["返回 root"]

    Start --> Check
    Check -->|否| Swap
    Swap --> RecurseL
    RecurseL --> Check
    Check -->|否| Swap
    Swap --> RecurseL
    RecurseL --> Check
    Check -->|否| Swap
    Swap --> RecurseL
    RecurseL --> Check
    Check -->|是| Back
    Back --> RecurseR
    RecurseR --> Check
    Check -->|否| Swap
    Swap --> RecurseL
    RecurseL --> Check
    Check -->|是| End

    style Check fill:#ffc107,color:#333
    style Swap fill:#28a745,color:#fff
    style Start fill:#007bff,color:#fff
    style End fill:#6c757d,color:#fff
```

### "递"和"归"到底是什么？

递归的每一层调用可以拆成**两个阶段**：

**递（Recursion）阶段**：从上往下走
- 遇到非空节点：先交换左右，然后**继续往下**（递归调用左子树）
- 遇到空节点（终止条件）：停下来，开始归

**归（Backtracking）阶段**：从下往上回来
- 空节点返回后，当前层继续调用另一个子树（右子树）
- 所有子树处理完后，当前层返回

> ⚠️ **关键点**：交换左右的时机很重要 —— 是**先交换再递归**（前序），还是**先递归再交换**（后序）？
> 这道题其实两种都能做，因为"交换"操作不依赖子树的状态。但很多其他 DFS 题，顺序很重要。

### 用"前序"还是"后序"？

```mermaid
graph LR
    subgraph PreOrder["前序（先交换再递归）"]
        A1["交换当前节点"] --> A2["递归左子树"] --> A3["递归右子树"]
    end

    subgraph PostOrder["后序（先递归再交换）"]
        B1["递归左子树"] --> B2["递归右子树"] --> B3["交换当前节点"]
    end

    style PreOrder fill:#e3f2fd,stroke:#0288d1
    style PostOrder fill:#fff3e0,stroke:#f57c00
```

翻转二叉树两种都对，因为交换只需要左右子树的引用，不依赖它们的值。但：

- **求最大深度** → 后序（需要子树的深度才能算当前节点的深度）
- **判断对称树** → 后序（需要先递归到底再比较）
- **这道题** → 随便

## 方法二：迭代 + 栈 —— 手动模拟递归

递归本质上就是"系统帮你维护一个调用栈"。那我们能不能自己用栈来模拟？当然可以。

### 核心思路

用一个栈存待处理的节点。每次弹出一个节点，交换它的左右子节点，然后把非空子节点压栈 —— 和递归的逻辑完全一样，只是"递"变成了"压栈"，"归"变成了"出栈"。

### 代码示例（C#）

```csharp
public class Solution {
    public TreeNode InvertTree(TreeNode root) {
        if (root == null) return null;

        Stack<TreeNode> stack = new Stack<TreeNode>();
        stack.Push(root);

        while (stack.Count > 0) {
            TreeNode node = stack.Pop();

            // 交换左右
            TreeNode temp = node.left;
            node.left = node.right;
            node.right = temp;

            // 非空子节点压栈（注意先压右再压左，这样弹出顺序是左先）
            if (node.left != null) stack.Push(node.left);
            if (node.right != null) stack.Push(node.right);
        }

        return root;
    }
}
```

### 代码示例（JavaScript）

```javascript
/**
 * @param {TreeNode} root
 * @return {TreeNode}
 */
var invertTree = function(root) {
    if (root === null) return null;

    const stack = [root];

    while (stack.length > 0) {
        const node = stack.pop();

        // 交换左右
        [node.left, node.right] = [node.right, node.left];

        // 压栈（先右后左，模拟递归的调用顺序）
        if (node.left !== null) stack.push(node.left);
        if (node.right !== null) stack.push(node.right);
    }

    return root;
};
```

### ⚠️ 压栈顺序的细节

先压 `node.right` 再压 `node.left` —— 为什么？因为栈是 LIFO（后进先出），先压的后弹。我们希望下一个处理的是左子树（和递归的顺序一致），就得先把右子树压下去。

### 复杂度分析（两种方法）

| 维度 | 递归 | 迭代 + 栈 |
|------|------|-----------|
| **时间复杂度** | O(n) 每个节点访问一次 | O(n) 每个节点访问一次 |
| **空间复杂度** | O(h) 递归调用栈 | O(h) 手动栈空间 |
| **h 的含义** | 树的高度，最坏情况 h = n | 同上 |

递归和迭代的复杂度一模一样！区别只在于**栈是谁帮你维护的** —— 递归是编译器帮你做，迭代是自己做。

## 方法三：BFS + 队列 —— 层序翻转

上一篇刚讲过 BFS，这道题也能用 BFS 做 —— 每层每个节点都交换左右子节点。逻辑完全一样，只是遍历顺序从深度优先变成了广度优先。

### 代码示例（C#）

```csharp
public class Solution {
    public TreeNode InvertTree(TreeNode root) {
        if (root == null) return null;

        Queue<TreeNode> queue = new Queue<TreeNode>();
        queue.Enqueue(root);

        while (queue.Count > 0) {
            TreeNode node = queue.Dequeue();

            // 交换左右
            TreeNode temp = node.left;
            node.left = node.right;
            node.right = temp;

            if (node.left != null) queue.Enqueue(node.left);
            if (node.right != null) queue.Enqueue(node.right);
        }

        return root;
    }
}
```

### 三种解法对比

```mermaid
graph TD
    subgraph DFS_Recursion["DFS 递归"]
        A1["最简洁 ✅<br/>系统自动维护调用栈"]
    end

    subgraph DFS_Iteration["DFS 迭代 + 栈"]
        A2["手动模拟递归<br/>怕爆栈时用"]
    end

    subgraph BFS_Iteration["BFS + 队列"]
        A3["层序遍历<br/>和递归复杂度一样"]
    end

    DFS_Recursion -->|本质相同| DFS_Iteration
    DFS_Iteration -->|遍历顺序不同| BFS_Iteration

    style A1 fill:#28a745,color:#fff
    style A2 fill:#007bff,color:#fff
    style A3 fill:#ffc107,color:#333
```

| 解法 | 时间 | 空间 | 适用场景 |
|------|------|------|----------|
| DFS 递归 | O(n) | O(h) | 树浅、写法最简洁 |
| DFS 迭代 + 栈 | O(n) | O(h) | 树深（避免爆栈）、手动控制 |
| BFS + 队列 | O(n) | O(w) 最大层宽 | 和 BFS 层序遍历一起用、偏好非递归 |

## 和反转链表的递归对比

还记得第 4 篇反转链表的递归吗？它们的思路**完全一样**：

| 对比 | 反转链表 | 翻转二叉树 |
|------|----------|------------|
| **递归终止** | `head.next == null`（走到底） | `root == null`（走到底） |
| **递阶段** | 递归 `head.next` | 递归 `root.left` 和 `root.right` |
| **归阶段** | 回溯时反转指针 `head.next.next = head` | 回溯时交换 `root.left` 和 `root.right` |
| **空间** | O(n) 调用栈 | O(h) 调用栈 |

**同一个模式，换个载体而已。** 这就是为什么说"掌握了递归，递归题都一样"。

## 关键技巧总结

### 技巧 1：终止条件写前面

递归的终止条件**必须写在最前面** —— 这是"递"的起点，也是"归"的终点。没有它，递归会无限调下去直到爆栈。

```csharp
if (root == null) return null; // ✅ 永远在第一行
```

### 技巧 2：先写终止条件，再写逻辑

遇到任何递归题，先想清楚：
1. **终止条件是什么？** （base case）
2. **当前层要做什么？** （do something）
3. **递下去** （recurse on children）

### 技巧 3：交换的顺序（前序 vs 后序）

- **这道题无所谓**：交换操作不依赖子树状态
- **很多题很关键**：求深度用后序（子树结果才能算当前层），构造二叉树用前序（先处理根再处理子树）

### 技巧 4：C# 元组交换

C# 支持 Python 风格的元组交换：

```csharp
(root.left, root.right) = (root.right, root.left);
```

比传统写法简洁：

```csharp
var temp = root.left;
root.left = root.right;
root.right = temp;
```

## 延伸思考

### 递归 ≠ 玄学

很多人觉得递归"好神奇"，甚至带点玄学色彩。其实递归就是：

> **把大问题拆解成同类型的小问题，直到小到可以直接解决（终止条件）。**

它不是"神奇的自我调用"，它是**分治思想**的具体实现 —— 把问题拆、拆、拆，拆到底，然后从下往上把结果拼起来。

### 进阶挑战

| 题目 | 和本篇的关联 |
|------|------------|
| **LeetCode 104** 二叉树的最大深度 | 后序 DFS：子树深度 → 当前深度 |
| **LeetCode 543** 二叉树的直径 | 后序 DFS：在求深度的过程中顺便更新直径 |
| **LeetCode 101** 对称二叉树 | 同时递归左子树和右子树，后序比较 |
| **LeetCode 124** 二叉树中的最大路径和 | 后序 DFS 的经典进阶 |

### 树的遍历四大经典

| 顺序 | 递归顺序 | 典型场景 |
|------|----------|----------|
| 前序 | 根 → 左 → 右 | 构造二叉树、复制二叉树 |
| 中序 | 左 → 根 → 右 | 二叉搜索树的有序输出 |
| 后序 | 左 → 右 → 根 | 求高度、求直径、释放节点 |
| 层序 | 一层一层 | 层序遍历、求宽度 |

翻转二叉树的递归写法，用前序、中序、后序**都能做**（交换操作顺序不影响）。但求深度只能用后序 —— 因为你必须先知道子树的高度，才能算当前节点的。

## 给你的一点启发

这道题让你看到了递归最纯粹的形态：

> **三行代码解决一个"看起来有点复杂"的问题。**

但这三行背后，你需要理解：
- 终止条件在哪
- 递归调用顺序意味着什么
- 为什么可以"放心地把小问题交给递归"

一旦把这些想通，递归就不再是"玄学"，而是你的工具。

还有一个有意思的关联：这篇和第 4 篇反转链表（递归 O(n) 栈）、第 2 篇空间复杂度（递归栈是隐形消耗）、第 6 篇 BFS 树遍历 —— **四篇串起来，你对树的遍历和递归的理解就完整了**。

下一篇（第 8 篇）岛屿数量会把 BFS/DFS 从树推广到图 —— 树就是没有环的图，框架完全一样，只是多了"标记已访问"这一步。让我们继续把这条线拉通。

## 行动建议

1. **亲手写一遍递归版**：就 5 行，写出来感受一下"递归的力量"。
2. **试试迭代版**：手动用栈模拟递归，对比两种写法的对应关系 —— 压栈就是"递"，出栈就是"归"。
3. **改改顺序**：把"先交换再递归"改成"先递归再交换"，看看结果是否一样。
4. **尝试 LeetCode 104 最大深度**：这道题必须用后序 DFS，对比一下"顺序什么时候重要"。
5. **回忆空间复杂度那篇**：递归栈深度是 O(h) —— 树越深，递归越危险，这也是迭代版存在的意义。
