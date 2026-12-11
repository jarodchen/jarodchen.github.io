---
title: LeetCode 198：打家劫舍 —— DP 进阶：状态转移 + 空间压缩的双重爽点
date: 2026-11-23T09:00:00
banner: /images/algo-series1-banner.webp
description: 从暴力递归 O(2ⁿ) → DP O(n) → 状态压缩 O(1)，一篇搞定 DP 进阶的两大主题：转移方程推导和空间压缩。
category: 算法
categories:
  - LeetCode
tags:
  - 刷题笔记
  - 动态规划
  - 空间优化
  - 进阶
---

# LeetCode 198：打家劫舍 —— DP 进阶：状态转移 + 空间压缩的双重爽点

> 上一篇零钱兑换是"当前状态依赖所有之前的状态"（dp[i] 依赖 dp[i-coin]）。这一篇更简单 —— **当前状态只依赖紧挨着的前两个状态**。

## 题目速览

> 你是一个专业的小偷，计划偷窃沿街的房屋。每间房内都藏有一定的现金，影响你偷窃的唯一制约因素就是**相邻的房屋装有相互连通的防盗系统**，如果两间相邻的房屋在同一晚上被小偷闯入，系统会自动报警。
>
> 给定一个代表每个房屋存放金额的非负整数数组，计算你**不触动警报装置的情况下**，一夜之内能够偷窃到的最高金额。

**示例**：

```
输入：[1,2,3,1]
输出：4
解释：偷窃 1 号房屋（金额 = 1）+ 偷窃 3 号房屋（金额 = 3）= 4。
     不能偷窃 2 号房屋，因为它和 1 号房屋相邻。

输入：[2,7,9,3,1]
输出：12
解释：偷窃 1 号（2）+ 3 号（9）+ 5 号（1）= 12。
```

## 暴力递归 —— O(2ⁿ)，必超时

### 直觉思路

对于每间房子，你有两个选择：**偷** 或 **不偷**。偷了就不能偷下一间，不偷就能偷下一间。所以：

```
f(n) = max(偷第 n 间, 不偷第 n 间)
     = max(nums[n] + f(n+2), f(n+1))
```

### 递归树可视化

以 `nums = [1,2,3,1]` 为例：

```mermaid
graph TD
    Root["偷 1?<br/>max(1 + f(2), f(1))"]
    Root --> Rob1["偷 1, 跳过 2<br/>1 + max(3 + f(4), f(3))"]
    Root --> Skip1["不偷 1<br/>max(2 + f(3), f(2))"]

    Skip1 --> Rob2["偷 2, 跳过 3<br/>2 + f(4) = 2 + 1 = 3"]
    Skip1 --> Skip2["不偷 2<br/>max(3 + f(5), f(4)) = max(3+0, 1) = 3"]

    Rob1_result["1 + max(3+1, 3) = 1 + 4 = 5?<br/>不对，f(3) = 3, f(4) = 1"]
    Skip1_result["max(3, 3) = 3"]

    Root --> Answer["最终: max(5, 3) = 5? 不对!"]

    style Answer fill:#ffc107,color:#333
```

> 等等，答案应该是 4（偷 1 和 3），但按上面算出来是 5？因为我递归树画混了起点。正确的答案是 `max(1+3, 2+1) = 4`。但重点是 —— 递归树有**指数级的重复计算**（`f(3)` 和 `f(4)` 被算好几次）。

### 代码示例（C#）

```csharp
// ⚠️ 会超时，但能帮你理解 DP 的起点
public class Solution {
    public int Rob(int[] nums) {
        return Dfs(nums, 0);
    }

    private int Dfs(int[] nums, int i) {
        if (i >= nums.Length) return 0;
        // 偷当前，跳一个；或者不偷，继续下一个
        return Math.Max(nums[i] + Dfs(nums, i + 2), Dfs(nums, i + 1));
    }
}
```

### 复杂度分析

| 维度 | 复杂度 | 说明 |
|------|--------|------|
| **时间复杂度** | `O(2ⁿ)` | 每个房子两个选择，指数爆炸 |
| **空间复杂度** | `O(n)` | 递归栈深度 n |

## 自底向上 DP —— O(n) 时间 + O(n) 空间

### DP 三要素分析

用上一篇的三要素分析法来"猜"状态和转移：

**1. 状态定义**：`dp[i]` = 到第 i 间房子为止能偷到的最大金额

**2. 转移方程**：到第 i 间时，有两个选择：
- **偷第 i 间**：那就不能偷第 i-1 间，最大金额 = `nums[i] + dp[i-2]`
- **不偷第 i 间**：那第 i-1 间可以偷也可以不偷，最大金额 = `dp[i-1]`

取较大的那个：
```
dp[i] = max(dp[i-1], dp[i-2] + nums[i])
```

**3. 初始值**：
- `dp[0] = nums[0]`（只有一间房，直接偷）
- `dp[1] = max(nums[0], nums[1])`（两间房，偷金额大的那间）

### 填表过程可视化

以 `nums = [2,7,9,3,1]` 为例：

```mermaid
graph TD
    D0["dp[0] = 2<br/>只偷第 1 间"]
    D1["dp[1] = max(2, 7) = 7<br/>偷金额大的那间"]
    D2["dp[2] = max(dp[1]=7, dp[0]+9=11) = 11<br/>偷 1 和 3 号"]
    D3["dp[3] = max(dp[2]=11, dp[1]+3=10) = 11<br/>不偷 4 号"]
    D4["dp[4] = max(dp[3]=11, dp[2]+1=12) = 12<br/>偷 1+3+5 号"]

    D0 --> D1 --> D2 --> D3 --> D4
    style D4 fill:#28a745,color:#fff
```

### 代码示例（C#）

```csharp
public class Solution {
    public int Rob(int[] nums) {
        int n = nums.Length;
        if (n == 0) return 0;
        if (n == 1) return nums[0];

        int[] dp = new int[n];
        dp[0] = nums[0];
        dp[1] = Math.Max(nums[0], nums[1]);

        for (int i = 2; i < n; i++) {
            dp[i] = Math.Max(dp[i - 1], dp[i - 2] + nums[i]);
        }

        return dp[n - 1];
    }
}
```

### 代码示例（JavaScript）

```javascript
/**
 * @param {number[]} nums
 * @return {number}
 */
var rob = function(nums) {
    const n = nums.length;
    if (n === 0) return 0;
    if (n === 1) return nums[0];

    const dp = new Array(n);
    dp[0] = nums[0];
    dp[1] = Math.max(nums[0], nums[1]);

    for (let i = 2; i < n; i++) {
        dp[i] = Math.max(dp[i - 1], dp[i - 2] + nums[i]);
    }

    return dp[n - 1];
};
```

### 复杂度分析

| 维度 | 暴力递归 | DP |
|------|----------|-----|
| **时间复杂度** | O(2ⁿ) | **O(n)** |
| **空间复杂度** | O(n) 栈 | **O(n)** dp 数组 |

## 进阶：状态压缩 —— 从 O(n) 到 O(1)

### 核心洞察

你发现了吗？`dp[i]` 只依赖 `dp[i-1]` 和 `dp[i-2]` —— **更早的 dp 值（dp[i-3], dp[i-4]...）根本没被用到！**

那我们为什么要存整个 dp 数组？**只存前两个状态不就行了？**

```mermaid
graph LR
    subgraph Old["O(n) 空间"]
        A["dp[0]"] --> B["dp[1]"] --> C["dp[2]"] --> D["dp[3]"] --> E["dp[4]"]
    end

    subgraph New["O(1) 空间 —— 只存两个"]
        F["prev2"] --> G["prev1"]
        G --> H["curr"]
        H -->|"prev2 = prev1<br/>prev1 = curr"| I["循环继续"]
    end

    Old -->|"其实只用了两个"| New

    style New fill:#e8f5e9,stroke:#2e7d32
```

### 代码示例（C#）

```csharp
public class Solution {
    public int Rob(int[] nums) {
        int prev2 = 0; // dp[i-2]
        int prev1 = 0; // dp[i-1]

        foreach (int num in nums) {
            // 当前 = max(不偷, 偷)
            int curr = Math.Max(prev1, prev2 + num);
            // 更新：为下一轮做准备
            prev2 = prev1;
            prev1 = curr;
        }

        return prev1;
    }
}
```

### 代码示例（JavaScript）

```javascript
/**
 * @param {number[]} nums
 * @return {number}
 */
var rob = function(nums) {
    let prev2 = 0;
    let prev1 = 0;

    for (const num of nums) {
        const curr = Math.max(prev1, prev2 + num);
        prev2 = prev1;
        prev1 = curr;
    }

    return prev1;
};
```

### 复杂度分析

| 维度 | DP 数组版 | 状态压缩版 |
|------|----------|-----------|
| **时间复杂度** | O(n) | O(n) |
| **空间复杂度** | O(n) | **O(1)** |

### ⚠️ 初始化的细节

这里 `prev2 = 0, prev1 = 0` 就能跑 —— 为什么不需要处理边界情况？让我们走一遍 `nums = [2,7,9,3,1]`：

| num | curr = max(prev1, prev2+num) | prev2 | prev1 |
|-----|-------------------------------|-------|-------|
| 初始 | — | 0 | 0 |
| 2 | max(0, 0+2) = **2** | 0 | 2 |
| 7 | max(2, 0+7) = **7** | 2 | 7 |
| 9 | max(7, 2+9) = **11** | 7 | 11 |
| 3 | max(11, 7+3) = **11** | 11 | 11 |
| 1 | max(11, 11+1) = **12** | 11 | 12 |

`prev1 = 12` 就是答案。而且自动处理了边界情况 —— 空数组循环不执行返回 0，单元素也能正确。

## 两种状态压缩的写法

上面的写法是"**两个指针**"版。还有一种更直观的写法 —— "**偷/不偷**"双状态版：

### 偷/不偷双状态

```csharp
public int Rob(int[] nums) {
    int rob = 0;    // 上一间房偷了的最大金额
    int notRob = 0; // 上一间房没偷的最大金额

    foreach (int num in nums) {
        // 偷当前：上一间必须没偷
        int newRob = notRob + num;
        // 不偷当前：上一间可以偷或不偷
        int newNotRob = Math.Max(rob, notRob);

        rob = newRob;
        notRob = newNotRob;
    }

    return Math.Max(rob, notRob);
}
```

这种写法**更好理解** —— 每个房间只有"偷/不偷"两种状态，分别跟踪。

## 三种解法对比

```mermaid
graph TD
    A["暴力递归 O(2ⁿ)"] -->|"加缓存"| B["记忆化 DP O(n)"]
    B -->|"改填表方向"| C["自底向上 DP O(n) + O(n)空间"]
    C -->|"只存前两个状态"| D["状态压缩 O(n) + O(1)空间 ✅"]

    style A fill:#dc3545,color:#fff
    style B fill:#ffc107,color:#333
    style C fill:#007bff,color:#fff
    style D fill:#28a745,color:#fff
```

| 方法 | 时间 | 空间 | 适用场景 |
|------|------|------|----------|
| 暴力递归 | O(2ⁿ) | O(n) | 面试时先写出来再说 |
| 自底向上 DP | O(n) | O(n) | 新手最容易理解 |
| 状态压缩 | O(n) | **O(1)** | 最终最优解 |

## 和零钱兑换的对比

两篇都是 DP，但有一个重要区别：

| 对比 | 零钱兑换（第 12 篇） | 打家劫舍（本篇） |
|------|----------------------|-----------------|
| **转移方程** | dp[i] = min(dp[i-coin] + 1) | dp[i] = max(dp[i-1], dp[i-2] + nums[i]) |
| **依赖范围** | 所有 dp[i-coin]（可能很多） | **只依赖 dp[i-1] 和 dp[i-2]** |
| **状态压缩** | ⚠️ 只能压到 O(k)（coin 种类数） | ✅ 可以压到 O(1) |
| **循环结构** | 双层：for amount × for coins | 单层：for nums |

**状态压缩能压到什么程度，取决于转移方程依赖多少个历史状态。** 如果只依赖前 k 个，就能压到 O(k)。如果依赖全部历史状态（如零钱兑换、最长递增子序列），就压不到 O(1)。

## 进阶挑战

### 进阶 1：LeetCode 213 打家劫舍 II —— 环形数组

数组变成**环形** —— 第一家和最后一家相邻，不能同时偷。怎么办？

**核心思路**：把环形拆成两条直线 —— 偷 `[0, n-2]` 或者偷 `[1, n-1]`，取较大的那个。

```csharp
public int Rob(int[] nums) {
    int n = nums.Length;
    if (n == 1) return nums[0];
    return Math.Max(RobLinear(nums, 0, n - 2), RobLinear(nums, 1, n - 1));
}

private int RobLinear(int[] nums, int start, int end) {
    int prev2 = 0, prev1 = 0;
    for (int i = start; i <= end; i++) {
        int curr = Math.Max(prev1, prev2 + nums[i]);
        prev2 = prev1;
        prev1 = curr;
    }
    return prev1;
}
```

### 进阶 2：LeetCode 337 打家劫舍 III —— 树形数组

数组变成**二叉树** —— 不能同时偷父子节点。还是同样的思路，但要用 DFS + 状态压缩：每个节点返回两个值（偷它 / 不偷它）。

### 进阶 3：LeetCode 256 粉刷房子 / 1473 粉刷房子 III

更复杂的状态 —— 每个房子可以选 k 种颜色，相邻房子不能同色，求最小花费。转移方程变成二维，但状态压缩思想一样。

## 给你的一点启发

打家劫舍是理解 DP 最好的入门题 —— 因为它的状态转移**极其简单**（只依赖前两个），让你能聚焦在"状态压缩"这个进阶主题上。

### 状态压缩的本质

> **转移方程依赖几个历史状态，你就需要存几个变量。**

| 依赖 | 压缩后 | 例子 |
|------|--------|------|
| dp[i] 依赖 dp[i-1] + dp[i-2] | O(1) | 打家劫舍 |
| dp[i] 依赖 dp[i-1] + dp[i-2] + dp[i-3] | O(1) | 爬楼梯改版（一次爬 1/2/3 阶） |
| dp[i][j] 依赖 dp[i-1][j-1] + dp[i-1][j] | O(n) | 背包问题（一维化） |
| dp[i] 依赖所有 dp[i-k] | O(n) | 零钱兑换（压不到 O(1)） |

### 最后，DP 的"暴力本质"

你有没有发现？状态压缩后的代码和**贪心**代码很像 —— 都是"维护两个变量，遍历一遍"。

其实 DP 和贪心之间没有严格的边界 —— 当转移方程只依赖紧挨着的前几个状态时，你可以把它写成 DP，也可以写成贪心（每次做最优选择）。

**算法范式是相通的 —— 理解它们之间的关系，比记住每个范式更重要。**

## 行动建议

1. **亲手写一遍状态压缩版**：就 `prev2, prev1, curr` 三个变量，写完感受一下"O(1) 空间"的爽。
2. **试试双状态写法**：`rob / notRob` 版本，对比两个状态的更新逻辑。
3. **做 LeetCode 213 打家劫舍 II**：环形拆成两条直线，状态压缩 + 双调用。
4. **做 LeetCode 70 爬楼梯**：和打家劫舍**完全相同的 DP 模型** —— dp[n] = dp[n-1] + dp[n-2]。
5. **对比零钱兑换**：两篇都是 DP，零钱兑换的转移方程依赖所有 dp[i-coin] 所以压不到 O(1)，打家劫舍只依赖两个所以能压 —— 理解"依赖范围"决定了压缩极限。
6. **预习最后一篇**：第 14 篇跳跃游戏 —— 贪心算法。贪心是"每次做最优选择，局部最优→全局最优"，和 DP 的区别在"有没有重叠子问题"。
