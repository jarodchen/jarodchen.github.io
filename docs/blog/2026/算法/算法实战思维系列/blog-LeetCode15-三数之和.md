---
title: LeetCode 15：三数之和 —— 双指针相向而行，加上"去重"才算真的会
date: 2026-11-20T18:00:00
banner: /images/algo-series1-banner.webp
description: 从两数之和哈希表解法到三数之和双指针解法，理解排序 + 相向指针 + 去重的三板斧，解锁一大类 N 数之和问题。
category: 算法
categories:
  - LeetCode
tags:
  - 刷题笔记
  - 双指针
  - 排序
  - 进阶
---

# LeetCode 15：三数之和 —— 双指针相向而行，加上"去重"才算真的会

> 上一篇滑动窗口是**同向双指针**（都只往右走）。这篇来看另一种 —— **相向双指针**（一个从左、一个从右往中间挤）。两种双指针，方向不同，但底层都是"利用单调性只走一遍"。

还记得第 3 篇两数之和的最优解吗？哈希表，时间 O(n)。

那把题目改成"找三个数和为 0"呢？能不能继续用哈希表？

**可以，但需要两层循环 + 一个哈希表，时间复杂度 O(n²)。而且去重很烦。**

三数之和的经典解法不是哈希表，而是 —— **排序 + 双指针**。排序是 O(n log n)，双指针扫描是 O(n²)，总 O(n²) 和哈希表一样，但代码更简洁，去重更自然。

## 题目速览

> 给你一个整数数组 `nums`，判断是否存在三元组 `[nums[i], nums[j], nums[k]]` 满足 `i != j`、`i != k` 且 `j != k`，同时还满足 `nums[i] + nums[j] + nums[k] == 0`。请你返回所有和为 `0` 且**不重复**的三元组。

**示例**：

```
输入：nums = [-1,0,1,2,-1,-4]
输出：[[-1,-1,2],[-1,0,1]]

解释：
nums[0] + nums[1] + nums[2] = (-1) + 0 + 1 = 0
nums[1] + nums[2] + nums[4] = 0 + 1 + (-1) = 0
nums[0] + nums[3] + nums[4] = (-1) + 2 + (-1) = 0
不同的三元组是 [-1,0,1] 和 [-1,-1,2]。
注意，返回的三元组不考虑顺序。
```

**约束**：`3 <= nums.length <= 3000`，`-10^5 <= nums[i] <= 10^5`

## 方法一：暴力三重循环 —— O(n³) 直接超时

直觉就是三层循环枚举所有三元组：

```csharp
public class Solution {
    public IList<IList<int>> ThreeSum(int[] nums) {
        IList<IList<int>> result = new List<IList<int>>();
        int n = nums.Length;
        HashSet<string> seen = new HashSet<string>(); // 去重用

        for (int i = 0; i < n - 2; i++)
            for (int j = i + 1; j < n - 1; j++)
                for (int k = j + 1; k < n; k++) {
                    if (nums[i] + nums[j] + nums[k] == 0) {
                        // 排序后用字符串去重，很麻烦
                        int[] triplet = { nums[i], nums[j], nums[k] };
                        Array.Sort(triplet);
                        string key = string.Join(",", triplet);
                        if (seen.Add(key))
                            result.Add(triplet);
                    }
                }
        return result;
    }
}
```

时间 O(n³)，空间 O(n)。而且去重特别麻烦 —— 你得排序三元组然后用 HashSet 存字符串。**这显然不是正确方向。**

## 方法二：固定一个数 + 两数之和哈希表 —— O(n²) 但去重烦

三层循环可以优化成"固定一个数，剩下两个数用两数之和哈希表"：

```csharp
public IList<IList<int>> ThreeSum(int[] nums) {
    // 先排序！排序不仅是为了哈希表找值，更是为了去重
    Array.Sort(nums);
    IList<IList<int>> result = new List<IList<int>>();
    int n = nums.Length;

    for (int i = 0; i < n - 2; i++) {
        // 用哈希表做两数之和
        Dictionary<int, int> map = new Dictionary<int, int>();
        int target = -nums[i];

        for (int j = i + 1; j < n; j++) {
            int complement = target - nums[j];
            if (map.ContainsKey(complement)) {
                // 找到一对！但还要去重...
                result.Add(new int[] { nums[i], complement, nums[j] });
            }
            map[nums[j]] = j;
        }
    }
    return result;
}
```

时间确实降到了 O(n²)，但去重还是烦 —— 你会得到大量重复的三元组。而且排序数组用哈希表有点"杀鸡用牛刀"的感觉。

## 方法三：排序 + 双指针 —— 最优解

### 核心思路

如果数组是排序的，对固定的 `nums[i]`，剩下两个数就在 **`[i+1, n-1]` 这个有序区间**里找。这时候可以用**双指针**：

- `left = i + 1`（从左往右，找较小的那个）
- `right = n - 1`（从右往左，找较大的那个）
- 三者之和 `sum = nums[i] + nums[left] + nums[right]`

然后根据 sum 调整：

```mermaid
graph TD
    subgraph Sorted["排序后的数组"]
        A["nums[0] nums[1] nums[2] ... nums[i] ... nums[left] ... nums[right] ..."]
    end

    subgraph Pointers["双指针在有序区间内移动"]
        B["固定 nums[i]<br/>left → 从左往右<br/>right ← 从右往左"]
    end

    subgraph Cases["三种情况"]
        C["sum < 0<br/>需要更大的数<br/>left++"]
        D["sum == 0<br/>找到了！<br/>left++, right--"]
        E["sum > 0<br/>需要更小的数<br/>right--"]
    end

    Sorted --> Pointers --> Cases
    style C fill:#e3f2fd,stroke:#0288d1
    style D fill:#e8f5e9,stroke:#2e7d32
    style E fill:#fff3e0,stroke:#f57c00
```

### 双指针搜索过程可视化

以 `nums = [-1,0,1,2,-1,-4]` 为例，排序后 `[-4, -1, -1, 0, 1, 2]`：

```mermaid
graph TB
    subgraph Step1["i=0, nums[i]=-4<br/>找两数之和 = 4"]
        P1["[-4]  -1  -1  0  1  [2]<br/>left=1, right=5<br/>sum = -4 + (-1) + 2 = -3 < 4<br/>→ left++"]
    end

    subgraph Step2["i=0, 继续"]
        P2["[-4]  -1  -1  0  1  [2]<br/>left=2, right=5<br/>sum = -4 + (-1) + 2 = -3 < 4<br/>→ left++"]
    end

    subgraph Step3["i=0, 继续"]
        P3["[-4]  -1  -1  0  1  [2]<br/>left=3, right=5<br/>sum = -4 + 0 + 2 = -2 < 4<br/>→ left++"]
    end

    subgraph Step4["i=0, 继续"]
        P4["[-4]  -1  -1  0  1  [2]<br/>left=4, right=5<br/>sum = -4 + 1 + 2 = -1 < 4<br/>→ left++<br/>left >= right, i=0 结束"]
    end

    subgraph Step5["i=1, nums[i]=-1<br/>找两数之和 = 1"]
        P5["[-4] [-1] -1  0  1  [2]<br/>left=2, right=5<br/>sum = -1 + (-1) + 2 = 0 == 0 ✅<br/>找到了! left++, right--"]
    end

    subgraph Step6["i=1, 继续<br/>同时去重！"]
        P6["[-4] [-1] -1  [0] [1]  2<br/>sum = -1 + 0 + 1 = 0 == 0 ✅<br/>又找到了!<br/>left++, right--"]
    end

    Step1 --> Step2 --> Step3 --> Step4 --> Step5 --> Step6
    style Step5 fill:#e8f5e9,stroke:#2e7d32
    style Step6 fill:#e8f5e9,stroke:#2e7d32
```

> 排序后 `nums[i] = -4` 没有任何配对能让 sum 回到 0 —— 因为剩下的数加起来最大才 `(-1)+2=1`。但 `nums[i] = -1` 时找到了两组答案：`[-1, -1, 2]` 和 `[-1, 0, 1]`。

### 代码示例（C#）

```csharp
public class Solution {
    public IList<IList<int>> ThreeSum(int[] nums) {
        IList<IList<int>> result = new List<IList<int>>();
        int n = nums.Length;

        // 第一步：排序
        Array.Sort(nums);

        for (int i = 0; i < n - 2; i++) {
            // 剪枝：如果当前数已经大于 0，后面所有数都 ≥ 它，不可能和为 0
            if (nums[i] > 0) break;

            // ⚠️ 去重 1：跳过重复的 i
            if (i > 0 && nums[i] == nums[i - 1]) continue;

            // 双指针
            int left = i + 1, right = n - 1;
            while (left < right) {
                int sum = nums[i] + nums[left] + nums[right];

                if (sum < 0) {
                    left++; // 和太小，需要更大的数
                } else if (sum > 0) {
                    right--; // 和太大，需要更小的数
                } else {
                    // sum == 0，找到一组！
                    result.Add(new int[] { nums[i], nums[left], nums[right] });

                    // ⚠️ 去重 2 和 3：跳过重复的 left 和 right
                    while (left < right && nums[left] == nums[left + 1]) left++;
                    while (left < right && nums[right] == nums[right - 1]) right--;

                    left++;
                    right--;
                }
            }
        }

        return result;
    }
}
```

### 代码示例（JavaScript）

```javascript
/**
 * @param {number[]} nums
 * @return {number[][]}
 */
var threeSum = function(nums) {
    const result = [];
    const n = nums.length;

    // 第一步：排序
    nums.sort((a, b) => a - b);

    for (let i = 0; i < n - 2; i++) {
        // 剪枝
        if (nums[i] > 0) break;

        // 去重 1：跳过重复的 i
        if (i > 0 && nums[i] === nums[i - 1]) continue;

        let left = i + 1;
        let right = n - 1;

        while (left < right) {
            const sum = nums[i] + nums[left] + nums[right];

            if (sum < 0) {
                left++;
            } else if (sum > 0) {
                right--;
            } else {
                result.push([nums[i], nums[left], nums[right]]);

                // 去重 2 和 3
                while (left < right && nums[left] === nums[left + 1]) left++;
                while (left < right && nums[right] === nums[right - 1]) right--;

                left++;
                right--;
            }
        }
    }

    return result;
};
```

### 复杂度分析

| 维度 | 复杂度 | 说明 |
|------|--------|------|
| **时间复杂度** | `O(n²)` | 排序 O(n log n)，外层循环 n 次，内层双指针最多扫 O(n) |
| **空间复杂度** | `O(log n)` | 排序的栈空间（快排/归并），不算输出结果 |

## 三大去重技巧 —— 这才是真正的难点

很多人双指针能写出来，但去重写得一塌糊涂。其实只要记住**三个"跳过"**：

```mermaid
graph TD
    Start["nums 排序后"] --> Loop_i["外层循环 i"]
    Loop_i --> Skip_i{"nums[i] == nums[i-1]?<br/>⚠️ 去重 1：跳过重复的 i"}
    Skip_i -->|"是"| Next_i["continue"]
    Skip_i -->|"否"| TwoPointer["进入双指针"]

    TwoPointer --> SumCheck{"sum == 0?"}
    SumCheck -->|"否"| Adjust["调整 left 或 right"]
    Adjust --> TwoPointer

    SumCheck -->|"是"| Found["找到一组答案"]
    Found --> Skip_left["while nums[left]==nums[left+1]<br/>⚠️ 去重 2：跳过重复的 left"]
    Skip_left --> Skip_right["while nums[right]==nums[right-1]<br/>⚠️ 去重 3：跳过重复的 right"]
    Skip_right --> Move["left++, right--"]
    Move --> TwoPointer

    style Skip_i fill:#ffc107,color:#333
    style Skip_left fill:#ffc107,color:#333
    style Skip_right fill:#ffc107,color:#333
```

### 去重 1：跳过重复的 `i`

```csharp
if (i > 0 && nums[i] == nums[i - 1]) continue;
```

**为什么**？排序后，相同的数会挨在一起。如果 `nums[i]` 和上一个 `nums[i-1]` 相同，那你用 `nums[i]` 找出来的所有三元组，和用 `nums[i-1]` 找出来的**完全一样**。直接跳过。

### 去重 2 和 3：跳过重复的 `left` / `right`

```csharp
while (left < right && nums[left] == nums[left + 1]) left++;
while (left < right && nums[right] == nums[right - 1]) right--;
left++;
right--;
```

**为什么在找到一组答案后才做**？因为你刚找到一个合法的三元组，此时左右指针旁边如果有重复值，再配一遍也会得到完全相同的答案。必须先跳过重复的，再推进指针。

### ⚠️ 去重的坑

- **去重 1 一定要在 `i > 0` 时才检查** —— 否则第一次迭代 `i=0` 就会越界
- **去重 2/3 一定要在 `left < right` 时才检查** —— 否则在只剩两个数时 `left+1 == right`，会漏掉合法答案
- **顺序不能错** —— 先跳过重复，再 `left++/right--`。反了就还能再找着重复答案

## 两种双指针：同向 vs 相向

到这里你已经见过三种双指针，来做个总对比：

```mermaid
graph LR
    subgraph SameDir["同向双指针"]
        L1["left →"] --> R1["right →"]
    end

    subgraph Opposite["相向双指针"]
        L2["left →"] <--> R2["← right"]
    end

    subgraph Fixed["固定窗口双指针"]
        L3["left"] --- R3["right"]
    end

    style SameDir fill:#e3f2fd,stroke:#0288d1
    style Opposite fill:#e8f5e9,stroke:#2e7d32
    style Fixed fill:#fff3e0,stroke:#f57c00
```

| 类型 | 本篇对应 | 第 9 篇对应 | 第 5 篇对应 |
|------|---------|------------|------------|
| **方向** | 相向（两头往中间） | 同向（都往右） | 固定（窗口大小不变） |
| **适用** | 有序数组 + 找配对/求和 | 子串/子数组窗口问题 | 固定窗口内极值 |
| **单调性** | sum 的变化有方向（小了增大 left，大了减小 right） | left 只增不减 | —— |
| **核心洞察** | `left` 右移使 sum 变大，`right` 左移使 sum 变小 | `left` 永远不回头 | —— |

**相向双指针能工作的前提：数组有序，并且调整指针能**单调地**改变 sum。**

## 从两数之和到 N 数之和：递归降维

三数之和的解法可以推广到四数之和、五数之和……通用思路是：

> **固定一个数，剩下的 N-1 个数用双指针。**

如果 N > 3，外层需要多层循环固定多个数，最后两个数用双指针。也可以写成递归：每次"减一维"，直到 N=2 时用双指针。

### N 数之和递归模板

```csharp
public IList<IList<int>> NSum(int[] nums, int target, int n) {
    IList<IList<int>> result = new List<IList<int>>();
    Array.Sort(nums);
    Helper(nums, target, n, 0, new List<int>(), result);
    return result;
}

private void Helper(int[] nums, int target, int n, int start,
                    List<int> current, IList<IList<int>> result) {
    // 递归终止：降到 2 个数，用双指针
    if (n == 2) {
        int left = start, right = nums.Length - 1;
        while (left < right) {
            int sum = nums[left] + nums[right];
            if (sum < target) left++;
            else if (sum > target) right--;
            else {
                var triplet = new List<int>(current) { nums[left], nums[right] };
                result.Add(triplet);
                while (left < right && nums[left] == nums[left + 1]) left++;
                while (left < right && nums[right] == nums[right - 1]) right--;
                left++; right--;
            }
        }
        return;
    }

    // 固定一个数，递归降维
    for (int i = start; i < nums.Length - n + 1; i++) {
        // 剪枝：当前数已经比 target 大（剩余都是正数）
        if (nums[i] > target && nums[i] > 0) break;
        // 去重
        if (i > start && nums[i] == nums[i - 1]) continue;

        current.Add(nums[i]);
        Helper(nums, target - nums[i], n - 1, i + 1, current, result);
        current.RemoveAt(current.Count - 1); // 回溯
    }
}
```

LeetCode 18 四数之和直接套这个模板就行。

## 延伸思考

### 进阶挑战

| 题目 | 和本篇的关系 |
|------|------------|
| **LeetCode 16** 最接近的三数之和 | 框架不变，把"找等于 0"改成"最接近 target" |
| **LeetCode 167** 两数之和 II —— 有序数组 | 就是双指针的原始形态（有序数组 + 两数） |
| **LeetCode 18** 四数之和 | 固定两个数，剩下两个双指针 |
| **LeetCode 259** 较小的三数之和 | 找 sum < target 的数量 |
| **LeetCode 923** 三数之和的多种可能 | 统计有多少种组合（含重复） |

### 再进阶：LeetCode 327 区间和的个数

这道题结合了**排序 + 双指针 + 归并排序**，难度高但很经典 —— 把双指针的思想用到了归并排序的合并阶段来统计区间和。

## 给你的一点启发

三数之和看起来是"再加一层循环"那么简单，但真正让它变成 O(n²) 的，是**排序**。而真正让它优雅、让去重变得自然的，是**双指针**。

### 这三件事值得记住

1. **排序是"武器化"的操作** —— 排序不仅让双指针能工作（单调性），也让去重能工作（相同值挨在一起）
2. **双指针能工作的前提是单调性** —— 调整指针能单调地改变 sum，而不是来回跳
3. **去重不是附加题，是主菜的一部分** —— 很多人只写对了 sum==0 的判断，去重写错

还有一个更底层的洞察：

> **两数之和可以用哈希表 O(n) 解决，三数之和不行 —— 因为"找三个数"需要同时考虑三个位置的依赖关系，降维后是 O(n²)。这在信息论上就是不可突破的下界。**

## 行动建议

1. **亲手写一遍完整解法**：包括三重去重。别只写双指针，去重才是真考验。
2. **跑一遍去重 1 的场景**：比如 `nums = [-1, -1, -1, 0, 1, 2]`，看看跳过重复 i 后能节省多少计算。
3. **试试 LeetCode 16 最接近的三数之和**：同样的框架，把"等于 0"改成"最接近"，练手最快。
4. **回忆第 9 篇**：同向滑动窗口 vs 相向双指针 —— 都是双指针，只是方向不同。
5. **预习第 11 篇**：回溯算法（全排列）—— 会用到和本篇 N 数之和递归模板类似的"固定一个 → 递归 → 回溯"思路。
