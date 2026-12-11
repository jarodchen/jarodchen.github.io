---
title: LeetCode 322：零钱兑换 —— 从递归到 DP，搞懂"重复子问题"到底是什么
date: 2026-11-22T08:00:00
banner: /images/algo-series1-banner.webp
description: 从暴力递归 O(2ⁿ) 到记忆化 O(n×amount) 再到自底向上填表，一篇讲清动态规划的三要素：状态、转移、初始值。
category: 算法
categories:
  - LeetCode
tags:
  - 刷题笔记
  - 动态规划
  - 递归
  - 进阶
---

# LeetCode 322：零钱兑换 —— 从递归到 DP，搞懂"重复子问题"到底是什么

> 上一篇回溯是"遍历所有可能的解"，但很多时候解空间里有大量**重复计算**。DP 的核心就是：**把重复计算的结果存起来，以后直接查。**

## 先和回溯做个对照

回溯 = DFS 搜索 + 恢复现场 —— 遍历所有可能的解

DP = 重复子问题 + 最优子结构 —— 避免重复计算，直接取最优

**它们不是两套独立的武功，而是"暴力搜索"在不同条件下的两种优化方向：**

- 解空间大，但每个解只算一次 → 回溯（第 11 篇全排列）
- 解空间大，而且有大量**重叠的子问题** → DP（本篇零钱兑换）

## 题目速览

> 给你一个整数数组 `coins`，表示不同面额的硬币；以及一个整数 `amount`，表示总金额。计算并返回可以凑成总金额所需的**最少的硬币个数**。如果没有任何一种硬币组合能组成总金额，返回 `-1`。你可以认为每种硬币的数量是**无限的**。

**示例**：

```
输入：coins = [1, 2, 5], amount = 11
输出：3
解释：11 = 5 + 5 + 1，需要 3 枚硬币。

输入：coins = [2], amount = 3
输出：-1
解释：只有面额 2 的硬币，凑不出 3。

输入：coins = [1], amount = 0
输出：0
解释：凑出 0 元不需要任何硬币。
```

**约束**：`1 <= coins.length <= 12`，`1 <= coins[i] <= 2^31 - 1`，`0 <= amount <= 10^4`

## 方法一：暴力递归 —— O(2ⁿ)，必超时

### 直觉思路

对于总金额 `amount`，你可以选任意一枚硬币 `coin`，剩下的 `amount - coin` 元是一个**完全一样的子问题**。所以：

```
f(amount) = min(f(amount - coin) + 1)  对所有 coin
```

### 递归树可视化

以 `coins = [1,2,5], amount = 11` 为例，只展开前两层：

```mermaid
graph TD
    Root["f(11)"]
    Root --> C1["1 + f(10)"]
    Root --> C2["1 + f(9)"]
    Root --> C3["1 + f(6)"]

    C1 --> L1a["1 + f(9)"]
    C1 --> L1b["1 + f(8)"]
    C1 --> L1c["1 + f(5)"]

    C2 --> L2a["1 + f(8)"]
    C2 --> L2b["1 + f(7)"]
    C2 --> L2c["1 + f(4)"]

    C3 --> L3a["1 + f(5)"]
    C3 --> L3b["1 + f(4)"]
    C3 --> L3c["1 + f(1)"]

    style L1a fill:#ffebee,stroke:#c62828
    style L2a fill:#ffebee,stroke:#c62828
    style L1c fill:#ffc107,color:#333
    style L3a fill:#ffc107,color:#333
    style L2c fill:#ffc107,color:#333
    style L3b fill:#ffc107,color:#333
```

> 红色的 `f(9)` 和 `f(8)` 被计算了**两次**！橙色的 `f(5)` 和 `f(4)` 也被计算了**两次以上**。随着递归深度增加，重复计算会指数级爆炸。这就是"重叠子问题" —— DP 要解决的就是这个。

### 代码示例（C#）

```csharp
// ⚠️ 这个写法会超时，但能帮你理解 DP 的起点
public class Solution {
    public int CoinChange(int[] coins, int amount) {
        if (amount == 0) return 0;
        if (amount < 0) return -1; // 凑不出
        int minCoins = int.MaxValue;

        foreach (int coin in coins) {
            int sub = CoinChange(coins, amount - coin);
            if (sub != -1) {
                minCoins = Math.Min(minCoins, sub + 1);
            }
        }

        return minCoins == int.MaxValue ? -1 : minCoins;
    }
}
```

### 复杂度分析

| 维度 | 复杂度 | 说明 |
|------|--------|------|
| **时间复杂度** | `O(2^amount)` | 指数级！每个子问题展开三个分支，每层都有大量重复 |
| **空间复杂度** | `O(amount)` | 递归栈深度 = amount |

## 方法二：记忆化搜索（自顶向下 DP） —— O(n × amount)

### 核心优化

**把每个 `f(amount)` 的结果存起来！** 下次遇到直接查，不再重复计算。

```mermaid
graph LR
    A["暴力递归<br/>遇到 f(9) 就算一遍"] -->|"存起来"| B["记忆化<br/>第一次算 f(9) 时存下来<br/>第二次遇到直接查表"]

    style A fill:#ffc107,color:#333
    style B fill:#28a745,color:#fff
```

### 代码示例（C#）

```csharp
public class Solution {
    public int CoinChange(int[] coins, int amount) {
        int[] memo = new int[amount + 1];
        Array.Fill(memo, -2); // -2 表示"还没算过"，-1 表示"凑不出"
        return Dfs(coins, amount, memo);
    }

    private int Dfs(int[] coins, int amount, int[] memo) {
        if (amount == 0) return 0;
        if (amount < 0) return -1;
        if (memo[amount] != -2) return memo[amount]; // ✅ 查缓存

        int minCoins = int.MaxValue;
        foreach (int coin in coins) {
            int sub = Dfs(coins, amount - coin, memo);
            if (sub != -1) {
                minCoins = Math.Min(minCoins, sub + 1);
            }
        }

        memo[amount] = minCoins == int.MaxValue ? -1 : minCoins; // ✅ 存结果
        return memo[amount];
    }
}
```

### 代码示例（JavaScript）

```javascript
/**
 * @param {number[]} coins
 * @param {number} amount
 * @return {number}
 */
var coinChange = function(coins, amount) {
    const memo = new Array(amount + 1).fill(-2);

    const dfs = (amt) => {
        if (amt === 0) return 0;
        if (amt < 0) return -1;
        if (memo[amt] !== -2) return memo[amt]; // 查缓存

        let minCoins = Infinity;
        for (const coin of coins) {
            const sub = dfs(amt - coin);
            if (sub !== -1) {
                minCoins = Math.min(minCoins, sub + 1);
            }
        }

        memo[amt] = minCoins === Infinity ? -1 : minCoins; // 存结果
        return memo[amt];
    };

    return dfs(amount);
};
```

### 复杂度分析

| 维度 | 暴力递归 | 记忆化 |
|------|----------|--------|
| **时间复杂度** | O(2^amount) 爆炸 | **O(n × amount)** |
| **空间复杂度** | O(amount) 栈 | O(amount) 栈 + O(amount) 缓存 |
| **重复计算** | 大量 | ✅ 没有了 |

记忆化就是在递归的基础上**加了一行"存结果"和一行"查缓存"**。这两行就是 DP 的本质 —— **空间换时间**。

## 方法三：自底向上 DP（最经典的 DP 形式） —— O(n × amount)

### 核心思想

记忆化是"从 amount 往下算，算完存起来"。自底向上是反过来：**从 0 往上算，一直算到 amount。**

### 状态和状态转移方程

这一步是 DP 的核心 —— 你需要定义清楚：

1. **状态**：`dp[i]` 表示"凑出金额 `i` 的最少硬币数"
2. **状态转移方程**：`dp[i] = min(dp[i - coin] + 1)` 对所有 coin
3. **初始值**：`dp[0] = 0`（凑 0 元不需要硬币），`dp[i] = ∞`（表示暂时凑不出）

### 填表过程可视化

以 `coins = [1,2,5], amount = 11` 为例：

```mermaid
graph TD
    subgraph DPTable["dp 数组填表过程"]
        D0["dp[0] = 0<br/>凑 0 元需要 0 枚"]
        D1["dp[1] = min(dp[0]+1) = 1<br/>用 1 元币"]
        D2["dp[2] = min(dp[1]+1, dp[0]+1) = 1<br/>用 2 元币"]
        D3["dp[3] = min(dp[2]+1, dp[1]+1) = 2<br/>1+2=3"]
        D4["dp[4] = min(dp[3]+1, dp[2]+1) = 2<br/>2+2=4"]
        D5["dp[5] = min(dp[4]+1, dp[3]+1, dp[0]+1) = 1<br/>直接用 5 元币!"]
        D10["..."]
        D11["dp[11] = min(dp[10]+1, dp[9]+1, dp[6]+1) = 3<br/>5+5+1=11"]
    end

    D0 --> D1 --> D2 --> D3 --> D4 --> D5 --> D10 --> D11
    style D0 fill:#28a745,color:#fff
    style D11 fill:#28a745,color:#fff
```

> 关键：算 `dp[i]` 时，`dp[i - coin]` 一定已经算过了 —— 因为我们从 0 往上填表。

### 代码示例（C#）

```csharp
public class Solution {
    public int CoinChange(int[] coins, int amount) {
        int[] dp = new int[amount + 1];
        Array.Fill(dp, amount + 1); // 用一个不可能的大数当无穷大
        dp[0] = 0; // 初始值

        for (int i = 1; i <= amount; i++) {
            foreach (int coin in coins) {
                if (i >= coin) { // 金额够大，才能用这枚硬币
                    dp[i] = Math.Min(dp[i], dp[i - coin] + 1);
                }
            }
        }

        return dp[amount] == amount + 1 ? -1 : dp[amount];
    }
}
```

### 代码示例（JavaScript）

```javascript
/**
 * @param {number[]} coins
 * @param {number} amount
 * @return {number}
 */
var coinChange = function(coins, amount) {
    const dp = new Array(amount + 1).fill(amount + 1);
    dp[0] = 0;

    for (let i = 1; i <= amount; i++) {
        for (const coin of coins) {
            if (i >= coin) {
                dp[i] = Math.min(dp[i], dp[i - coin] + 1);
            }
        }
    }

    return dp[amount] === amount + 1 ? -1 : dp[amount];
};
```

### 复杂度分析

| 维度 | 记忆化（自顶向下） | 自底向上 DP |
|------|------------------|------------|
| **时间复杂度** | O(n × amount) | O(n × amount) |
| **空间复杂度** | O(amount) 栈 + 缓存 | **O(amount)** 只有 dp 数组 |
| **适用场景** | 只会递归思维的人，转一步记忆化 | 标准 DP 题首选 |
| **爆栈风险** | ⚠️ amount 很大时递归栈会爆 | ✅ 无风险 |

## DP 的三要素 —— 每道题都要想清楚

从这道题提炼出 DP 的**三要素分析法** —— 以后做任何 DP 题都按这个顺序想：

### 要素 1：状态（State）

> "我要用 dp[i] 表示什么？"

零钱兑换：`dp[i]` = 凑出金额 i 的最少硬币数
打家劫舍（下一篇）：`dp[i]` = 到第 i 个房子为止能偷到的最大金额
最长公共子序列：`dp[i][j]` = s1 前 i 个字符和 s2 前 j 个字符的 LCS 长度

**状态定义的本质：把大问题拆成子问题，子问题的答案就是 dp 的值。**

### 要素 2：状态转移方程（Transition）

> "dp[i] 怎么从 dp[i-1]、dp[i-2]... 算出来？"

零钱兑换：`dp[i] = min(dp[i-coin] + 1)` 对所有 coin
打家劫舍：`dp[i] = max(dp[i-1], dp[i-2] + nums[i])`

**转移方程的本质：当前状态和之前状态的关系。**

### 要素 3：初始值（Base Case）

> "最小的子问题是什么？答案是什么？"

零钱兑换：`dp[0] = 0`（凑 0 元需要 0 枚硬币）
打家劫舍：`dp[0] = nums[0]`（只有一个房子时就偷它）

**初始值决定了整个推导能不能跑通。错了初始值，后面全错。**

```mermaid
graph TD
    S1["状态定义<br/>dp[i] = ???"] --> S2["状态转移方程<br/>dp[i] = f(dp[i-1], dp[i-2]...)"]
    S2 --> S3["初始值<br/>dp[0] = ?"]

    S1 --> S3
    style S1 fill:#e3f2fd,stroke:#0288d1
    style S2 fill:#e8f5e9,stroke:#2e7d32
    style S3 fill:#fff3e0,stroke:#f57c00
```

## 三种方法完整对比

```mermaid
graph TD
    A["暴力递归<br/>f(amount) = min(f(amount-coin)+1)"] -->|"重复计算!"| B["记忆化<br/>加一行存 + 一行查"]
    B -->|"方向反过来"| C["自底向上 DP<br/>从 0 填表到 amount"]

    style A fill:#dc3545,color:#fff
    style B fill:#ffc107,color:#333
    style C fill:#28a745,color:#fff
```

| 方法 | 复杂度 | 思路 |
|------|--------|------|
| 暴力递归 | O(2^amount) | 最直观，但指数爆炸 |
| 记忆化搜索 | O(n×amount) | 递归 + 缓存，容易从递归改过来 |
| 自底向上 DP | O(n×amount) | 填表，标准 DP 解法 |

## DP 题的通用解题步骤

1. **定义状态**：dp 数组的每个元素表示什么
2. **写出转移方程**：当前状态如何从之前状态推出来
3. **确定初始值**：最小子问题的答案
4. **确定遍历顺序**：自顶向下（记忆化）还是自底向上（填表）
5. **确定返回值**：dp 数组的哪个位置是答案
6. **处理特殊情况**：无法凑出时返回什么

## 延伸思考

### 进阶挑战

| 题目 | 和本篇的关系 |
|------|------------|
| **LeetCode 518** 零钱兑换 II | 求组合数而不是最少硬币数 —— 换一个状态定义 |
| **LeetCode 377** 组合总和 IV | 求排列数 —— 循环顺序变了结果就不一样 |
| **LeetCode 70** 爬楼梯 | 和本篇**完全一样** —— dp[n] = dp[n-1] + dp[n-2]，coins = [1,2] |
| **LeetCode 279** 完全平方数 | coins 变成 1,4,9,16... 其他不变 |

### 这道题和爬楼梯的关系

爬楼梯可以爬 1 阶或 2 阶，爬到第 n 阶的方法数 —— 这和零钱兑换**完全是同一个模型**：

- 零钱兑换：coins = [1,2,5]，amount = 11，求最少硬币数
- 爬楼梯：choices = [1,2]，target = n，求方法数

唯一的区别是"最少硬币数"要取 min，"方法数"要累加。**状态定义和转移框架完全一样。**

### 再进阶：LeetCode 518 vs 377 —— 循环顺序的魔力

这两道题都在问"用 coins 能凑出 amount 的组合/排列数"，但一个求组合数（顺序无关），一个求排列数（顺序有关）。差别仅在于**两层循环的嵌套顺序**：

- 外层遍历 coins，内层遍历 amount → 组合数（LeetCode 518）
- 外层遍历 amount，内层遍历 coins → 排列数（LeetCode 377）

就这么点区别，结果完全不同。

## 给你的一点启发

动态规划看起来像魔法，但拆解开就是：

> **递归 → 发现重复计算 → 把重复计算的结果存起来 → 以后直接查**

这和哈希表是同一个思想 —— **空间换时间**。只不过哈希表存的是 key → value，DP 存的是子问题答案 → 更大子问题的答案。

### 还有一个更底层的关联

DP 和第 11 篇回溯的关系：

- **回溯**：搜索所有可能的解，然后取最优
- **DP**：直接取最优，不搜索所有可能

它们解的是**同一类问题**（最优解/计数），但策略不同 —— 当有重叠子问题时，DP 比回溯快得多。

**算法范式没有严格的边界 —— 回溯加个缓存就是 DP，DP 不去最优就是回溯的变种。**

## 行动建议

1. **亲手写一遍自底向上 DP**：就 30 行不到，填表过程比递归直观得多。
2. **自己跑一遍填表过程**：拿 `coins=[1,2,5], amount=11` 在纸上一格一格算 dp[i]，直到 dp[11] = 3。
3. **试试记忆化版本**：对比自底向上，感受一下"递归 → 加两行吗"的转变。
4. **做 LeetCode 70 爬楼梯**：完全相同的模型，不用看题解就能写。
5. **做 LeetCode 518 零钱兑换 II**：把"最少硬币数"改成"组合数"，状态定义从 min 变成 +。
6. **预习下一篇打家劫舍**：状态是 dp[i] = max(dp[i-1], dp[i-2] + nums[i]) —— 两个状态的转移，比零钱兑换更简单，是经典入门题。
