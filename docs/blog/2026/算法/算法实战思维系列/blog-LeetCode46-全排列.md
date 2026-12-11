---
title: LeetCode 46：全排列 —— 回溯算法的核心范式，一次搞懂"试错→回退"
date: 2026-11-21T19:00:00
banner: /images/algo-series1-banner.webp
description: 从暴力枚举到回溯剪枝，拆解"做选择→递归→撤销选择"的通用模板，顺带讲清回溯和普通递归的区别。
category: 算法
categories:
  - LeetCode
tags:
  - 刷题笔记
  - 回溯
  - 递归
  - 进阶
---

# LeetCode 46：全排列 —— 回溯算法的核心范式，一次搞懂"试错→回退"

> 上一篇 N 数之和递归模板里有一行 `current.RemoveAt(current.Count - 1)` —— 那就是回溯的雏形。这一篇来把它正式化：**做选择 → 递归 → 撤销选择**。

## 先讲一个概念：什么是回溯？

回溯（Backtracking）是一种**在所有可能的解中搜索符合条件的解**的算法框架。它的核心思路是：

1. **做一个选择**（比如"我选数字 1 放在第一位"）
2. **递归下去**，看这个选择能不能导出一个完整解
3. **撤销刚才的选择**，换下一个选择再试

就像走迷宫：
- 你走到一个岔路口，选了左边
- 发现左边走不通，**退回来**，选右边
- 这就是回溯 —— 回头试别的路

回溯和普通 DFS 的区别在于：**回溯需要恢复现场** —— 你做过的选择在递归返回后要**手动撤销**，才能让下一个选择看到干净的状态。

## 题目速览

> 给定一个不含重复数字的数组 `nums`，返回其所有可能的全排列。你可以按**任意顺序**返回答案。

**示例**：

```
输入：nums = [1,2,3]
输出：[[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]]
```

**约束**：`1 <= nums.length <= 6`

n=6 时全排列有 720 种，所以回溯是必须的 —— 不可能暴力枚举所有情况再检查。

## 全排列的决策树

全排列的每一步都是"从剩余数字中挑一个放在当前位置"。以 `[1,2,3]` 为例：

```mermaid
graph TD
    Root["开始"]

    Root --> C1_1["选 1"]
    Root --> C1_2["选 2"]
    Root --> C1_3["选 3"]

    C1_1 --> C2_1["1, 选 2"]
    C1_1 --> C2_2["1, 选 3"]
    C1_2 --> C2_3["2, 选 1"]
    C1_2 --> C2_4["2, 选 3"]
    C1_3 --> C2_5["3, 选 1"]
    C1_3 --> C2_6["3, 选 2"]

    C2_1 --> L1["1,2,3 ✅"]
    C2_2 --> L2["1,3,2 ✅"]
    C2_3 --> L3["2,1,3 ✅"]
    C2_4 --> L4["2,3,1 ✅"]
    C2_5 --> L5["3,1,2 ✅"]
    C2_6 --> L6["3,2,1 ✅"]

    style L1 fill:#e8f5e9,stroke:#2e7d32
    style L2 fill:#e8f5e9,stroke:#2e7d32
    style L3 fill:#e8f5e9,stroke:#2e7d32
    style L4 fill:#e8f5e9,stroke:#2e7d32
    style L5 fill:#e8f5e9,stroke:#2e7d32
    style L6 fill:#e8f5e9,stroke:#2e7d32
```

**这就是回溯要做的事 —— 遍历这棵决策树的所有叶子节点。**

## 方法一：HashSet 标记已用 —— 最直观的回溯

### 核心思路

- `path` 记录当前排列
- `used` HashSet 标记哪些数字已经用过了
- 每一层：遍历所有没用过的数字，选一个加入 path，递归，然后撤销

### 代码示例（C#）

```csharp
public class Solution {
    public IList<IList<int>> Permute(int[] nums) {
        IList<IList<int>> result = new List<IList<int>>();
        List<int> path = new List<int>();
        HashSet<int> used = new HashSet<int>();
        Backtrack(nums, path, used, result);
        return result;
    }

    private void Backtrack(int[] nums, List<int> path, HashSet<int> used, IList<IList<int>> result) {
        int n = nums.Length;

        // 终止条件：path 长度等于 n，得到一个完整排列
        if (path.Count == n) {
            result.Add(new List<int>(path)); // ⚠️ 必须拷贝！
            return;
        }

        for (int i = 0; i < n; i++) {
            if (used.Contains(nums[i])) continue; // 跳过已使用的

            // ① 做选择
            path.Add(nums[i]);
            used.Add(nums[i]);

            // ② 递归
            Backtrack(nums, path, used, result);

            // ③ 撤销选择（回溯的核心！）
            path.RemoveAt(path.Count - 1);
            used.Remove(nums[i]);
        }
    }
}
```

### 代码示例（JavaScript）

```javascript
/**
 * @param {number[]} nums
 * @return {number[][]}
 */
var permute = function(nums) {
    const result = [];
    const path = [];
    const used = new Set();

    const backtrack = () => {
        if (path.length === nums.length) {
            result.push([...path]); // ⚠️ 必须拷贝！
            return;
        }

        for (let i = 0; i < nums.length; i++) {
            if (used.has(nums[i])) continue;

            // ① 做选择
            path.push(nums[i]);
            used.add(nums[i]);

            // ② 递归
            backtrack();

            // ③ 撤销选择
            path.pop();
            used.delete(nums[i]);
        }
    };

    backtrack();
    return result;
};
```

### ⚠️ 两个容易踩的坑

**坑 1：`result.Add(new List<int>(path))` 必须拷贝**

直接 `result.Add(path)` 会导致 result 里存的是**同一个 path 对象的引用**。回溯结束后 path 被清空了，result 里全是空列表。

**坑 2：撤销选择不能忘**

这是回溯和普通递归最根本的区别。忘了撤销，path 里会积累越来越多的数字，used 里的标记也不会清掉。

### 复杂度分析

| 维度 | 复杂度 | 说明 |
|------|--------|------|
| **时间复杂度** | `O(n × n!)` | 决策树有 n! 个叶子，每个叶子拷贝一次 path（O(n)）。总节点数 ≈ n! |
| **空间复杂度** | `O(n)` | 递归栈深度 n + path 的 n 个元素 |

## 方法二：原地交换 —— 不用额外 HashSet

上面用 `used` HashSet 标记"哪些用过了"。有没有更省空间的方式？

### 核心洞察

**可以直接在原数组上交换，把"当前位置"和"后面的位置"交换。** 这样：
- `[0, level)` 范围是已使用的（在 path 里）
- `[level, n)` 范围是可用的（还没用到）

不需要额外的 `used` 数组了。

### 交换过程可视化

以 `nums = [1,2,3]` 为例：

```mermaid
graph TD
    subgraph L0["level=0, 选第 0 个位置"]
        E0["[1,2,3]"]
        E0_1["选 1（不换）→ 进入 level=1"]
        E0_2["swap 0,1 → [2,1,3] → 选 2"]
        E0_3["swap 0,2 → [3,1,2] → 选 3"]
        E0 --> E0_1
        E0 --> E0_2
        E0 --> E0_3
    end

    subgraph L1["level=1, 选第 1 个位置"]
        E1["[1,2,3]（从 E0_1 来）"]
        E1_1["选 2（不换）"]
        E1_2["swap 1,2 → [1,3,2]"]
        E1 --> E1_1
        E1 --> E1_2
    end

    subgraph L2["level=2, 最后一个位置<br/>直接记录"]
        E2["[1,2,3] ✅"]
    end

    L0 --> L1 --> L2
    style E2 fill:#e8f5e9,stroke:#2e7d32
```

### 代码示例（C#）

```csharp
public class Solution {
    public IList<IList<int>> Permute(int[] nums) {
        IList<IList<int>> result = new List<IList<int>>();
        Backtrack(nums, 0, result);
        return result;
    }

    private void Backtrack(int[] nums, int level, IList<IList<int>> result) {
        int n = nums.Length;

        // 终止：level == n，一个完整排列
        if (level == n) {
            result.Add(nums.ToList());
            return;
        }

        for (int i = level; i < n; i++) {
            // ① 做选择：把 nums[level] 和 nums[i] 交换
            (nums[level], nums[i]) = (nums[i], nums[level]);

            // ② 递归到下一层
            Backtrack(nums, level + 1, result);

            // ③ 撤销选择：换回来
            (nums[level], nums[i]) = (nums[i], nums[level]);
        }
    }
}
```

### 代码示例（JavaScript）

```javascript
/**
 * @param {number[]} nums
 * @return {number[][]}
 */
var permute = function(nums) {
    const result = [];
    const backtrack = (level) => {
        if (level === nums.length) {
            result.push([...nums]); // 拷贝
            return;
        }

        for (let i = level; i < nums.length; i++) {
            // ① 交换
            [nums[level], nums[i]] = [nums[i], nums[level]];
            // ② 递归
            backtrack(level + 1);
            // ③ 撤销交换
            [nums[level], nums[i]] = [nums[i], nums[level]];
        }
    };

    backtrack(0);
    return result;
};
```

### 复杂度分析

| 维度 | HashSet 版 | 原地交换版 |
|------|-----------|-----------|
| **时间复杂度** | O(n × n!) | O(n × n!) |
| **空间复杂度** | O(n) path + O(n) HashSet = O(n) | **O(n)** 只有递归栈 |
| **优点** | 思路直观 | 最省空间 |
| **缺点** | 用了额外 HashSet | 修改了原数组 |

## 回溯的通用模板

从这道题可以提炼出**所有回溯题的统一模板** —— 以后遇到子集、组合、N 皇后、数独都能套：

### 模板骨架

```
function Backtrack(当前状态, 选择列表):
    if 满足终止条件:
        记录一个解
        return

    for 每个可能的选择 in 选择列表:
        做选择:
            将当前选择加入路径
            标记已使用（如果需要）

        递归:
            Backtrack(新状态, 新选择列表)

        撤销选择:
            从路径移除当前选择
            恢复标记（如果需要）
```

### 三种经典回溯变形

| 类型 | 终止条件 | 选择列表 | 代表性题目 |
|------|----------|----------|------------|
| **排列** | path 长度 == n | 所有未使用的 | LeetCode 46（本篇） |
| **组合** | path 长度 == k | start 之后的数（不能重复选） | LeetCode 77 |
| **子集** | 每次都记录 | start 之后的数 | LeetCode 78 |

排列和组合的区别在于：**排列关心顺序，组合不关心**。所以组合的 `选择列表` 从 `start` 开始，不能回头（避免 `[1,2]` 和 `[2,1]` 同时出现）。

## 回溯 vs DFS：到底什么关系？

很多人混淆这两个概念。其实：

> **回溯是 DFS 的一种 —— DFS 是"走到底再回头"，回溯是"走到底回头时还要恢复现场"。**

| 对比 | DFS | 回溯 |
|------|-----|------|
| **本质** | 搜索算法 | 在搜索过程中构建解 |
| **是否需要恢复现场** | 不一定 | ✅ 必须 |
| **典型用途** | 遍历所有节点 | 找所有符合条件的解 |
| **恢复原因** | 树/图的遍历不需要（子节点天然隔离） | 同一层的其他选择需要看到干净的状态 |

第 7 篇翻转二叉树的 DFS 为什么不需要恢复？因为**每个节点的子树是天然隔离的** —— 你处理完左子树，左子树的状态已经不影响右子树了。

而回溯中，同一层的不同选择**共享同一个状态空间** —— 你选了 `nums[0]` 然后撤销，接下来选 `nums[1]` 时必须看到和选 `nums[0]` 之前一模一样的状态。

## 延伸思考

### 进阶挑战：带重复元素的全排列

LeetCode 47 是本篇的进阶版 —— `nums` 可能包含重复数字，需要去重。核心技巧是：**排序 + 在同一层跳过重复数字**。

```csharp
// 同一层（同一 level）跳过重复的
if (i > start && nums[i] == nums[i - 1]) continue;
```

这和第 10 篇三数之和的去重思路完全一致 —— 排序后相同值挨在一起，跳过重复的。

### 回溯的剪枝

剪枝是回溯的优化手段 —— 在做选择之前就判断"这条分支不可能导出有效解"，提前剪掉。

以 N 皇后为例：
- 在某一行放皇后时，如果当前列已经被其他皇后攻击了，直接跳过
- 不用等放下去再发现冲突

剪枝能把 n! 的搜索空间大幅缩减。

### 再进阶：数独求解

LeetCode 37 数独是回溯的经典应用 —— 每个空格子有 1-9 九个选择，约束条件是行、列、3×3 宫格都不能有重复数字。回溯 + 剪枝直接秒解。

## 给你的一点启发

回溯看起来是"暴力枚举所有可能"，但它是**必须的暴力** —— 全排列就是 n! 种，没什么捷径可走。回溯做的是：

> **把解空间组织成一棵树，然后 DFS 遍历这棵树。**

关键不是"遍历"，而是**"恢复现场"** —— 这是回溯区别于普通 DFS 的核心。你做过的选择（加进 path、标记 used、交换数组）在递归返回后必须撤销，否则下一个选择看到的就是"被污染"的状态。

### 还有一个更深层的关联

第 10 篇 N 数之和递归模板里有 `current.Add(nums[i]) → 递归 → current.RemoveAt(...)` —— 那就是回溯！只不过那篇叫"递归降维"，本质上和本篇的"做选择→递归→撤销选择"是同一个模式。

**算法思想不是孤立的 —— 回溯、递归、DP、贪心，都是在解空间中搜索最优解，只是策略不同。**

## 行动建议

1. **亲手写一遍原地交换版**：这是空间最省、思路最清晰的解法。写完你会发现"交换 → 递归 → 换回来"的节奏太漂亮了。
2. **试试 HashSet 版**：对比两种写法的内存消耗 —— 原地交换只需要递归栈空间。
3. **做 LeetCode 77 组合**：用同一套回溯模板，只需要把选择列表改成从 `start` 开始。
4. **做 LeetCode 47 带重复元素的全排列**：练一下"同一层去重"的技巧。
5. **回忆第 10 篇**：N 数之和的递归降维模板用了 `current.Add → 递归 → RemoveAt` —— 那就是回溯，只是没叫这个名字。
6. **预习 DP 两篇**：回溯和动态规划是"暴力搜索 vs 记忆化优化"的关系 —— DP 会把重叠子问题的结果存起来，避免重复计算。
