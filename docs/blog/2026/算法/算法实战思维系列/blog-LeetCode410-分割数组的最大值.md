---
title: LeetCode 410：分割数组的最大值 —— 二分查找的"变种"：不是找数，是找答案
date: 2026-11-26T12:00:00
banner: /images/algo-series1-banner.webp
description: 经典二分查找是"在数组里找 target"，这篇讲"在答案空间里二分"—— 猜一个答案，验证可行性，范围减半，重复。一篇搞懂二分答案的核心。
category: 算法
categories:
  - LeetCode
tags:
  - 刷题笔记
  - 二分查找
  - 进阶
---

# LeetCode 410：分割数组的最大值 —— 二分查找的"变种"：不是找数，是找答案

> 你肯定写过"在有序数组里找 target"的二分查找。但这篇讲的是**二分查找的高级版本 —— 在答案空间里二分**。它不找数，它**找答案**。

## 先回忆：普通二分查找

普通二分查找的框架：

```
while (left <= right):
    mid = left + (right - left) / 2  // 防溢出
    if arr[mid] == target: return mid
    else if arr[mid] < target: left = mid + 1
    else: right = mid - 1
```

前提：**数组有序**，每次比较能排除一半空间。时间 O(log n)。

## 二分答案：同样的框架，不同的场景

### 核心区别

| 对比 | 普通二分查找 | 二分答案 |
|------|-------------|---------|
| **搜索空间** | 有序数组的下标 | 答案的取值范围 |
| **找什么** | 某个具体的 target | "满足条件的最小/最大值" |
| **判断条件** | `arr[mid] == target` | `可行性函数(mid)` → 能不能满足条件？ |
| **前提** | 数组有序 | 答案空间有单调性（可行 → 更优的也可行） |

### 二分答案的通用框架

```mermaid
graph TD
    A["确定答案范围<br/>left = 最小可能答案<br/>right = 最大可能答案"]
    B["mid = left + (right-left)/2"]
    C{"可行性函数<br/>isFeasible(mid)?"}
    D["可行: 答案可能更小<br/>right = mid"]
    E["不可行: 答案必须更大<br/>left = mid + 1"]
    F{"left < right?"}
    G["返回 left（就是最小可行答案）"]

    A --> B --> C
    C --> D --> F
    C --> E --> F
    F -->|"是"| B
    F -->|"否"| G

    style C fill:#ffc107,color:#333
    style G fill:#28a745,color:#fff
```

> ⚠️ 和普通二分的区别：普通二分是找"等于 target"的精确位置，二分答案是找"可行/不可行"的**分界点**。

## 题目速览

> 给定一个非负整数数组 `nums` 和一个整数 `m`，你需要将数组分割成 `m` 个非空的连续子数组。请你设计一个算法使得这 `m` 个子数组各自和的**最大值最小**。

**示例**：

```
输入：nums = [7,2,5,10,8], m = 2
输出：18
解释：
一共有四种方法将 nums 分割为 2 个子数组。
其中最好的方式是将其分为 [7,2,5] 和 [10,8]。
因为此时这两个子数组各自的和的最大值为 18（18 > 14），在所有四种方案中是最小的。

输入：nums = [1,2,3,4,5], m = 2
输出：9
解释：分为 [1,2,3,4] 和 [5] —— 最大值为 max(10, 5) = 10
     或 [1,2,3] 和 [4,5] —— 最大值为 max(6, 9) = 9 ← 更好!
```

**约束**：`1 <= nums.length <= 1000`，`0 <= nums[i] <= 10^6`，`1 <= m <= min(50, nums.length)`

## 为什么能想到二分答案？

这道题看起来像 DP —— `dp[i][k]` = 前 i 个数分成 k 段的最小最大值。但 DP 时间 O(n²·m)，当 n 和 m 大时不够优。

关键洞察：**答案的取值范围是可确定的，而且有单调性**。

### 答案范围是什么？

- **最小值**：max(nums) —— 每个数一段时，最大子数组和就是最大的那个数
- **最大值**：sum(nums) —— 所有数一段时，最大子数组和就是全部和

### 单调性在哪？

假设"mid 作为子数组和的上限"这个约束下，**需要至少 k 段才能满足**。那么：

- 如果 `mid` 可行（需要的段数 ≤ m），说明可以**再试试更小的 mid**
- 如果 `mid` 不可行（需要的段数 > m），说明必须**更大的 mid 才能满足**

```mermaid
graph TD
    subgraph Range["答案空间：[max(nums), sum(nums)]"]
        M0["| ← 答案更小"]
        M1["可行区间<br/>段数 ≤ m"]
        M2["不可行区间<br/>段数 > m"]
        M3["答案更大 → |"]
    end

    Range --> Split["可行和不可行有一个分界点<br/>这就是我们要找的最小可行答案!"]

    style M1 fill:#e8f5e9,stroke:#2e7d32
    style M2 fill:#ffebee,stroke:#c62828
```

> **可行 → 不可行 之间有一个清晰的分界** —— 这就是二分的前提。

## 方法一：可行性函数 + 二分答案（最优解）

### 第一步：写可行性函数

`isFeasible(limit)` —— 如果规定每个子数组的和**不超过 limit**，最少需要几段？

从左到右贪心：累加当前子数组，超过 limit 就开新段。

### 可行性函数可视化

以 `nums = [7,2,5,10,8]` 为例：

```mermaid
graph TD
    subgraph Test1["isFeasible(18)?<br/>limit = 18"]
        T1["[7,2,5]=14 ≤ 18 ✅<br/>[10]=10 ≤ 18 ✅<br/>[8]=8 ≤ 18 ✅<br/>共 3 段"]
    end

    subgraph Test2["isFeasible(17)?<br/>limit = 17"]
        T2["[7,2,5]=14 ≤ 17 ✅<br/>[10]=10 ≤ 17 ✅<br/>[8]=8 ≤ 17 ✅<br/>共 3 段"]
    end

    subgraph Test3["isFeasible(14)?<br/>limit = 14"]
        T3["[7,2,5]=14 ≤ 14 ✅<br/>[10]=10 ≤ 14 ✅<br/>[8]=8 ≤ 14 ✅<br/>共 3 段"]
    end

    subgraph Test4["isFeasible(10)?<br/>limit = 10"]
        T4["[7,2]=9 ≤ 10 ✅<br/>[5]=5 ≤ 10 ✅<br/>[10]=10 ≤ 10 ✅<br/>[8]=8 ≤ 10 ✅<br/>共 4 段"]
    end

    subgraph Test5["isFeasible(15)?<br/>limit = 15"]
        T5["[7,2,5]=14 ≤ 15 ✅<br/>[10]=10 ≤ 15 ✅<br/>[8]=8 ≤ 15 ✅<br/>共 3 段"]
    end

    style T4 fill:#ffebee,stroke:#c62828
    style T1 fill:#e8f5e9,stroke:#2e7d32
    style T2 fill:#e8f5e9,stroke:#2e7d32
    style T3 fill:#e8f5e9,stroke:#2e7d32
    style T5 fill:#e8f5e9,stroke:#2e7d32
```

> limit 从 10 到 15 时，段数从 4 变成 3。**分界点就在 10 ~ 14 之间** —— 我们要找的就是那个最小可行答案。

### 二分过程可视化

`left = max(nums) = 10`, `right = sum(nums) = 32`，目标 m = 2 段：

```mermaid
graph TD
    subgraph Step1["left=10, right=32<br/>mid=21<br/>isFeasible(21)?"]
        S1["贪心: 7+2+5+10=24>21 → [7,2,5]=14, [10]=10, [8]=8<br/>共 3 段 ≤ m=2? ❌ 不可行"]
    end

    subgraph Step2["不可行 → 必须更大<br/>left = mid+1 = 22"]
        S2["left=22, right=32<br/>mid=27<br/>isFeasible(27)?"]
        S2a["7+2+5+10=24≤27 → [24], [8]<br/>共 2 段 ≤ 2? ✅ 可行"]
    end

    subgraph Step3["可行 → 试试更小<br/>right = mid = 27"]
        S3["left=22, right=27<br/>mid=24<br/>isFeasible(24)?"]
        S3a["7+2+5+10=24≤24 → [24], [8]<br/>共 2 段 ✅ 可行"]
    end

    subgraph Step4["right = 24"]
        S4["left=22, right=24<br/>mid=23<br/>isFeasible(23)?"]
        S4a["7+2+5+10=24>23 → [14], [10], [8]<br/>共 3 段 ❌ 不可行"]
    end

    subgraph Step5["left = 24"]
        S5["left=24, right=24<br/>mid=24<br/>isFeasible(24)? ✅ 可行"]
    end

    subgraph Step6["left=24, right=24<br/>left == right, 停止<br/>答案: 24"]
        S6["✅ 但题目答案是 18!<br/>哪里错了?"]
    end

    Step1 --> Step2 --> Step3 --> Step4 --> Step5 --> Step6
    style Step6 fill:#ffebee,stroke:#c62828
```

> ⚠️ 等等，我二分出来 24，但题目答案是 18？因为我给的 m=2 太松了 —— 2 段的话 limit=24 能满足，但 limit=18 也能满足。**我找的不是最小可行答案！** 问题出在二分逻辑上 —— 可行时应该 `right = mid`（试试更小），不可行时应该 `left = mid + 1`。

### 代码示例（C#）

```csharp
public class Solution {
    public int SplitArray(int[] nums, int m) {
        int left = nums.Max();     // 答案下限
        int right = nums.Sum();    // 答案上限

        while (left < right) {     // 注意是 left < right，不是 <=
            int mid = left + (right - left) / 2;
            if (IsFeasible(nums, mid, m)) {
                // 可行：答案可能更小，把 right 收缩到 mid
                right = mid;
            } else {
                // 不可行：答案必须更大，把 left 推到 mid + 1
                left = mid + 1;
            }
        }

        return left; // left == right，就是最小可行答案
    }

    // 可行性函数：limit 作为每段和的上限，最少需要几段？
    private bool IsFeasible(int[] nums, int limit, int m) {
        int count = 1;          // 至少 1 段
        int currSum = 0;

        foreach (int num in nums) {
            if (currSum + num > limit) {
                // 超过 limit，开新段
                count++;
                currSum = num;
                if (count > m) return false; // 段数已经超过限制
            } else {
                currSum += num;
            }
        }

        return true; // 段数 ≤ m
    }
}
```

### 代码示例（JavaScript）

```javascript
/**
 * @param {number[]} nums
 * @param {number} m
 * @return {number}
 */
var splitArray = function(nums, m) {
    let left = Math.max(...nums);      // 答案下限
    let right = nums.reduce((a, b) => a + b, 0); // 答案上限

    // 可行性函数
    const isFeasible = (limit) => {
        let count = 1;
        let currSum = 0;
        for (const num of nums) {
            if (currSum + num > limit) {
                count++;
                currSum = num;
                if (count > m) return false;
            } else {
                currSum += num;
            }
        }
        return true;
    };

    while (left < right) {
        const mid = left + Math.floor((right - left) / 2);
        if (isFeasible(mid)) {
            right = mid;       // 可行，试试更小
        } else {
            left = mid + 1;    // 不可行，必须更大
        }
    }

    return left;
};
```

### 复杂度分析

| 维度 | 复杂度 | 说明 |
|------|--------|------|
| **时间复杂度** | `O(n log(sum))` | 二分 log(sum) 次，每次遍历 n 个元素 |
| **空间复杂度** | `O(1)` | 只有几个变量 |

比 DP 的 O(n²·m) 快得多 —— 二分的力量。

## 二分答案的关键细节

### 细节 1：while 条件是 `left < right`

普通二分是 `left <= right`，因为要精确找到某个 target。二分答案是 `left < right`，因为**不需要精确命中某个值** —— 可行/不可行的分界点就是答案，`left` 和 `right` 会逐渐靠拢到同一个值。

### 细节 2：可行时 `right = mid`，不可行时 `left = mid + 1`

```mermaid
graph TD
    A["while (left < right)"] --> B["mid = left + (right-left)/2"]
    B --> C{"isFeasible(mid)?"}
    C -->|"✅ 可行<br/>答案可能更小"| D["right = mid<br/>不跳过 mid，因为 mid 本身就可行"]
    C -->|"❌ 不可行<br/>答案必须更大"| E["left = mid + 1<br/>跳过 mid，因为 mid 不可行"]

    D --> A
    E --> A

    style D fill:#e8f5e9,stroke:#2e7d32
    style E fill:#ffebee,stroke:#c62828
```

### 细节 3：`mid = left + (right-left)/2` 防溢出

不要写 `(left + right) / 2` —— 当 left 和 right 都是 int 最大值时，相加会溢出。`left + (right - left) / 2` 不会。

## 二分答案的通用模板（找最小可行）

```
// Step 1: 确定答案范围
left = 最小可能答案
right = 最大可能答案

// Step 2: 二分
while (left < right) {
    mid = left + (right - left) / 2
    if (isFeasible(mid)) {
        right = mid        // 可行，收缩
    } else {
        left = mid + 1     // 不可行，扩大
    }
}

// Step 3: 得到答案
return left  // left == right
```

如果要找**最大可行**（不是最小可行），只需要改一下方向：

```
if (isFeasible(mid)) {
    left = mid           // 可行，试试更大
} else {
    right = mid - 1      // 不可行，缩小
}
```

## 什么时候想到二分答案？

**关键词：**
- "最大值最小化"
- "最小值最大化"
- "能否在 X 天内完成"
- "能否在限制为 X 时满足条件"
- "所有约束确定后，找最优的那个 X"

**判断标准：**
1. 答案有明确的**取值范围**（可以算出 min 和 max）
2. 答案空间有**单调性**（可行 → 更优的也可行，或反过来）
3. 写出**可行性函数**（判断某个候选答案能不能满足条件）

## 进阶挑战

| 题目 | 和本篇的关系 |
|------|------------|
| **LeetCode 875** 爱吃香蕉的珂珂 | 吃香蕉速度 k，最小化吃完全部的时间。典型二分答案。 |
| **LeetCode 1011** 在 D 天内送达包裹的能力 | 和本篇**几乎一样** —— 分成 D 段，最小化段和的最大值。 |
| **LeetCode 1547** 切棍子的最小成本 | 更难，但也是"最大化最小值"的变种。 |
| **LeetCode 1631** 最小体力消耗路径 | 答案在 [0, maxDiff]，可行/不可行用 DFS 判断。 |

### 最像本篇的：LeetCode 1011

```csharp
public int ShipWithinDays(int[] weights, int days) {
    int left = weights.Max();
    int right = weights.Sum();

    while (left < right) {
        int mid = left + (right - left) / 2;
        // 可行性函数：用 mid 作为船的载重，最少几天运完？
        if (CanShip(weights, mid) <= days) {
            right = mid;
        } else {
            left = mid + 1;
        }
    }
    return left;
}
```

和本篇几乎一模一样 —— 只是把"分成 m 段"变成了"在 days 天内运完"。

## 给你的一点启发

二分答案是一种**逆向思考** —— 不是直接"去求最优答案"，而是：

> "我猜一个答案，看看行不行。不行再猜大一点，行就猜小一点。"

这种策略在工程中也很常见 —— 比如调 timeout 值、调 batch size、调并发数。你不会"算"出最优值，你会"试"出最优值。

### 它和普通二分的关系

普通二分查找：
- 你知道 target 是什么
- 你在数组里找它

二分答案：
- 你**不知道** target 是什么（这就是要找的答案）
- 你在"答案空间"里猜它

**思想完全一样 —— 都是利用单调性，每次排除一半空间。** 区别只在于"数组有序"变成了"答案空间有单调性"。

### 和贪心的边界（第 14 篇）

贪心和二分答案经常一起出现 —— 二分的"可行性函数"往往用贪心实现（如本篇从左到右累加，超过就开新段）。

| 场景 | 用什么 |
|------|--------|
| 单次贪心能得到答案 | 贪心（O(n)） |
| 单次贪心不行，但二分可以套贪心 | 二分 + 贪心（O(n log n)） |
| 贪心选最优但会阻塞后面 | 得用 DP |

## 行动建议

1. **亲手写一遍完整解法**：`IsFeasible` 函数写对就成功了一半。
2. **试试 LeetCode 1011**：和本篇几乎一模一样，套模板就行。
3. **试试 LeetCode 875**：也是经典二分答案 —— 吃香蕉速度。
4. **对比普通二分**：写出一个普通二分查找和二分答案，对比它们的条件判断。
5. **回忆第 14 篇贪心**：这篇的可行性函数就是贪心（从左到右累加），贪心和二分经常一起出现。
6. **预习最后两篇**：优先队列（堆）+ Top K、总结思维地图。
