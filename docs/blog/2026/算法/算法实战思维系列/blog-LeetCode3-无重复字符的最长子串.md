---
title: LeetCode 3：无重复字符的最长子串 —— 滑动窗口，不只是"窗口"那么简单
date: 2026-11-19T17:00:00
banner: /images/algo-series1-banner.webp
description: 从暴力 O(n²) 到滑动窗口 O(n)，拆解"窗口扩张 → 收缩"的通用范式，和第 5 篇单调队列形成对照。
category: 算法
categories:
  - LeetCode
tags:
  - 刷题笔记
  - 滑动窗口
  - 双指针
  - 进阶
---

# LeetCode 3：无重复字符的最长子串 —— 滑动窗口，不只是"窗口"那么简单

> 上一篇单调队列是滑动窗口的一个**特例**（窗口内维护单调性）。这一篇来讲滑动窗口的**通式** —— "窗口扩张 → 遇到问题 → 窗口收缩 → 再扩张"的通用范式。

## 先和第 5 篇做个对照

第 5 篇滑动窗口最大值，核心是**单调队列维护窗口内的极值** —— 窗口大小固定为 `k`，我们关心的是"窗口里的最大值"。

这道题不一样 —— 窗口大小**不固定**，我们关心的是"窗口内不能有重复字符"，并且要找**最长的**满足条件的窗口。

但它们的底层思想是一样的：

> **维护一个动态窗口，窗口的左边界只会向右移动，从来不会向左退。这就是滑动窗口名字的由来 —— 窗口像一只虫子一样只会往前爬，不会回头。**

## 题目速览

> 给定一个字符串 `s`，请你找出其中不含有重复字符的**最长子串**的长度。

**示例**：

```
输入：s = "abcabcbb"
输出：3
解释：因为无重复字符的最长子串是 "abc"，所以其长度为 3。

输入：s = "bbbbb"
输出：1
解释：因为无重复字符的最长子串是 "b"，所以其长度为 1。

输入：s = "pwwkew"
输出：3
解释：因为无重复字符的最长子串是 "wke"，所以其长度为 3。
      请注意，你的答案必须是子串的长度，"pwke" 是一个子序列，不是子串。
```

## 方法一：暴力枚举 —— O(n²) 的直觉起点

最直接的思路：枚举每个子串，检查有没有重复字符。

### 代码示例（C#）

```csharp
public class Solution {
    public int LengthOfLongestSubstring(string s) {
        int n = s.Length;
        int maxLen = 0;

        for (int i = 0; i < n; i++) {
            HashSet<char> set = new HashSet<char>();
            for (int j = i; j < n; j++) {
                if (set.Contains(s[j])) break; // 出现重复，停
                set.Add(s[j]);
                maxLen = Math.Max(maxLen, j - i + 1);
            }
        }
        return maxLen;
    }
}
```

### 复杂度分析

- **时间复杂度**：`O(n²)` —— 外层 n 次，内层最多 n 次，虽然有 `break` 但最坏情况还是 O(n²)。
- **空间复杂度**：`O(min(m, n))` —— HashSet 存不重复的字符数（m 是字符集大小）。

暴力法的问题在于：**每次遇到重复字符时，内层循环只是 `break` 了，但下一轮又从 `i+1` 从头开始 —— 做了大量重复工作。**

比如 `s = "abcabcbb"`，`i=0` 时你已经检查了 `"abca"` 发现 `'a'` 重复了，`break`。但 `i=1` 时，你又从 `"bc"` 开始重新检查 —— 其实 `"ab"` 肯定是不重复的，根本不需要重新验证。

**这就是滑动窗口优化的切入点 —— 不要每次都从头开始，保留已经验证过的窗口状态。**

## 方法二：滑动窗口 + HashSet —— 先走到 O(2n)

### 核心思路

维护一个窗口 `[left, right]`，窗口内**始终保证没有重复字符**：

1. `right` 向右扩张：把 `s[right]` 加入窗口
2. 如果加入后出现重复，说明 `s[right]` 已经在窗口里了
3. `left` 向右收缩：不断移出 `s[left]`，直到重复消失
4. 每次扩张后更新 `maxLen`

### 扩张和收缩过程可视化

以 `s = "pwwkew"` 为例：

```mermaid
graph TB
    subgraph Init["初始: left=0, set 空"]
        S1["p w w k e w"]
    end

    subgraph Expand1["right 扩张到 'p','w'"]
        S2["[p w] w k e w<br/>set={p,w}, maxLen=2"]
    end

    subgraph Shrink1["right 碰到 'w'，重复！<br/>left 收缩直到 set 里没有 'w'"]
        S3["p [w] w k e w<br/>left 移到 2, set={w}, 然后 right 继续"]
    end

    subgraph Expand2["right 扩张到 'k','e'"]
        S4["p w [w k e] w<br/>set={w,k,e}, maxLen=3"]
    end

    subgraph Shrink2["right 碰到 'w'，重复！<br/>收缩直到 set 没有 'w'"]
        S5["p w w [k e] w<br/>left 移到 5, set={k,e}"]
    end

    subgraph Expand3["right 继续到末尾"]
        S6["p w w [k e w]<br/>set={k,e,w}, maxLen=3"]
    end

    Init --> Expand1 --> Shrink1 --> Expand2 --> Shrink2 --> Expand3

    style Shrink1 fill:#ffebee,stroke:#c62828
    style Shrink2 fill:#ffebee,stroke:#c62828
    style Expand1 fill:#e8f5e9,stroke:#2e7d32
    style Expand2 fill:#e8f5e9,stroke:#2e7d32
    style Expand3 fill:#e8f5e9,stroke:#2e7d32
```

> 解读：🟢 扩张阶段（right 右移），🔴 收缩阶段（left 右移）。注意 `left` 永远只向右走 —— 这就是"滑动"的含义。

### 代码示例（C#）

```csharp
public class Solution {
    public int LengthOfLongestSubstring(string s) {
        HashSet<char> set = new HashSet<char>();
        int left = 0, maxLen = 0;

        for (int right = 0; right < s.Length; right++) {
            // 扩张：s[right] 加入
            // 如果出现重复，收缩直到不重复
            while (set.Contains(s[right])) {
                set.Remove(s[left]);
                left++;
            }

            set.Add(s[right]);
            maxLen = Math.Max(maxLen, right - left + 1);
        }

        return maxLen;
    }
}
```

### 代码示例（JavaScript）

```javascript
/**
 * @param {string} s
 * @return {number}
 */
var lengthOfLongestSubstring = function(s) {
    const set = new Set();
    let left = 0;
    let maxLen = 0;

    for (let right = 0; right < s.length; right++) {
        // 收缩直到 s[right] 不再重复
        while (set.has(s[right])) {
            set.delete(s[left]);
            left++;
        }

        set.add(s[right]);
        maxLen = Math.max(maxLen, right - left + 1);
    }

    return maxLen;
};
```

### 复杂度分析

| 维度 | 复杂度 | 说明 |
|------|--------|------|
| **时间复杂度** | `O(n)` | `right` 走一遍 n 次，`left` 最多也走一遍 n 次，总计 O(2n) = O(n) |
| **空间复杂度** | `O(min(m, n))` | HashSet 大小不超过字符集大小 m（ASCII 是 128） |

### 为什么是 O(n) 而不是 O(n²)？

内层 `while` 会不会让复杂度变成 O(n²)？不会 —— 关键洞察是 **`left` 和 `right` 各自最多移动 n 次**，不会像暴力法那样内层循环跟着重置。总操作次数 ≤ 2n。

## 方法三：滑动窗口 + 哈希表（优化版） —— 直接跳 left

上面用的是 HashSet，遇到重复时要 `left++` 一步一步收缩。有没有办法**直接跳过所有肯定安全的位置**？

### 核心优化

把 HashSet 换成 `Dictionary<char, int>` —— 记录**每个字符最后一次出现的下标**。当 `s[right]` 重复时，`left` 可以**直接跳到 `上一次 s[right] 的位置 + 1`**，不用一步步挪。

### 跳步过程对比

以 `s = "abba"` 为例：

```mermaid
graph TD
    subgraph Slow["HashSet: 一步步收缩"]
        S1["right=2 遇到第二个 'b'<br/>left 要从 0 跳到 2<br/>执行 2 次 left++"]
    end

    subgraph Fast["HashMap: 直接跳"]
        F1["right=2 遇到第二个 'b'<br/>查 lastSeen['b']=1<br/>left = max(0, 1+1) = 2<br/>一步到位!"]
    end

    Slow -->|"同结果，少走步数"| Fast

    style Slow fill:#fff3e0,stroke:#f57c00
    style Fast fill:#e8f5e9,stroke:#2e7d32
```

### 代码示例（C#）

```csharp
public class Solution {
    public int LengthOfLongestSubstring(string s) {
        Dictionary<char, int> lastSeen = new Dictionary<char, int>();
        int left = 0, maxLen = 0;

        for (int right = 0; right < s.Length; right++) {
            char c = s[right];

            // 如果这个字符出现过，并且它上次出现的位置 >= left（在当前窗口内）
            if (lastSeen.ContainsKey(c) && lastSeen[c] >= left) {
                // left 直接跳到上次出现位置的右边
                left = lastSeen[c] + 1;
            }

            // 更新这个字符最后出现的位置
            lastSeen[c] = right;
            maxLen = Math.Max(maxLen, right - left + 1);
        }

        return maxLen;
    }
}
```

### 代码示例（JavaScript）

```javascript
/**
 * @param {string} s
 * @return {number}
 */
var lengthOfLongestSubstring = function(s) {
    const lastSeen = new Map(); // char → 最后出现的下标
    let left = 0;
    let maxLen = 0;

    for (let right = 0; right < s.length; right++) {
        const c = s[right];

        // lastSeen.get(c) >= left —— 这个判断不能少！
        // 否则像 "abba" 这种会出错
        if (lastSeen.has(c) && lastSeen.get(c) >= left) {
            left = lastSeen.get(c) + 1;
        }

        lastSeen.set(c, right);
        maxLen = Math.max(maxLen, right - left + 1);
    }

    return maxLen;
};
```

### ⚠️ 关键坑：为什么要判断 `>= left`？

以 `s = "abba"` 为例，走一遍：

| right | s[right] | lastSeen 之前 | 判断 | 操作 |
|-------|----------|---------------|------|------|
| 0 | 'a' | {} | 不存在 | `lastSeen['a']=0`, left=0 |
| 1 | 'b' | {a:0} | 不存在 | `lastSeen['b']=1`, left=0 |
| 2 | 'b' | {a:0, b:1} | lastSeen['b']=1 >= left=0 ✅ | left = 1+1 = 2, `lastSeen['b']=2` |
| 3 | 'a' | {a:0, b:2} | lastSeen['a']=0 **<** left=2 ❌ | **不触发收缩！** `lastSeen['a']=3` |

**如果没有 `>= left` 这个判断**，right=3 时你会错误地把 left 跳到 1（0+1），窗口就乱了。

> 这个判断的含义是："只有这个重复字符在**当前窗口内**时才需要收缩。如果它上次出现的位置已经在窗口左边界之外了，那它不算当前窗口的重复。"

### 复杂度分析

| 维度 | HashSet 版 | HashMap 优化版 |
|------|-----------|---------------|
| **时间复杂度** | O(n) 最坏 2n | **O(n)** 严格一遍 |
| **空间复杂度** | O(min(m,n)) | O(min(m,n)) |
| **left 移动** | 一步步挪 | 直接跳 |
| **坑点** | while 循环条件别写错 | `>= left` 判断别漏 |

## 三种解法对比

```mermaid
graph TD
    A["暴力双重循环<br/>枚举每个子串 + HashSet 检查"] --> B["O(n²) 时间<br/>✅ 最直观<br/>❌ 太慢"]
    C["滑动窗口 + HashSet<br/>right 扩张 → while 收缩"] --> D["O(n) 时间<br/>✅ 自然的范式<br/>⚠️ left 一步步挪"]
    E["滑动窗口 + HashMap<br/>直接记录字符最后位置"] --> F["O(n) 时间<br/>✅ 最优解<br/>⚠️ 需要 >= left 判断"]

    style B fill:#dc3545,color:#fff
    style D fill:#ffc107,color:#333
    style F fill:#28a745,color:#fff
```

## 滑动窗口的通用范式

从这道题可以提炼出**滑动窗口的通用模板** —— 以后遇到类似题可以直接套：

### 模板 1：窗口内字符不重复类（本题）

```
right 从 0 到 n-1:
    把 s[right] 加入窗口

    while 窗口不合法（出现重复）:
        移出 s[left]
        left++

    更新 maxLen
```

### 模板 2：窗口内满足条件类（很多其他题）

```
right 从 0 到 n-1:
    把 s[right] 加入窗口

    while 窗口满足条件 / 窗口大小超过限制:
        更新答案（找最小窗口时）
        移出 s[left]
        left++

    更新答案（找最大窗口时）
```

### 什么时候能想到滑动窗口？

**关键词："子串/子数组" + "最长/最短/某种条件"**

| 关键词 | 滑动窗口？ |
|--------|-----------|
| 最长无重复子串 | ✅ 本题 |
| 最短覆写子串 | ✅ LeetCode 76 |
| 最小覆盖子数组 | ✅ LeetCode 209 |
| 长度为 k 的子数组最大值 | ✅ 第 5 篇单调队列 |
| 最大连续 1 的个数 | ✅ LeetCode 487 |
| 寻找所有字母异位词 | ✅ LeetCode 438 |

### 和第 5 篇单调队列的关系

| 对比 | 第 5 篇：单调队列（固定窗口） | 本篇：通式滑动窗口（可变窗口） |
|------|------------------------------|------------------------------|
| **窗口大小** | 固定为 k | 动态变化 |
| **收缩触发** | 队头滑出窗口范围 | 出现重复 / 不满足条件 |
| **数据结构** | 双端队列 + 维护单调性 | HashSet / HashMap / 普通变量 |
| **本质** | 都是"窗口只前进不后退" | 同左 |

**单调队列是滑动窗口的一个特化版本 —— 固定窗口大小 + 窗口内需要维护某种单调性。**

## 延伸思考

### 进阶挑战

| 题目 | 核心变化 |
|------|----------|
| **LeetCode 76** 最小覆盖子串 | 模板 2：找最短满足条件的窗口 |
| **LeetCode 209** 长度最小的子数组 | 模板 2：窗口和 ≥ target，找最短 |
| **LeetCode 487** 最大连续 1 的个数 II | 窗口内 0 的数量 ≤ 1 时扩张 |
| **LeetCode 159** 至多包含两个不同字符的最长子串 | 窗口内字符种类 ≤ 2 |
| **LeetCode 340** 至多包含 K 个不同字符的最长子串 | 上面的泛化版本 |

### 滑动窗口 vs 双指针

很多人把它们混为一谈。简单区分：

- **双指针** 更泛化 —— 两个指针可以同向、相向、甚至一个快一个慢
- **滑动窗口** 是双指针的**一个子类** —— 特指同向、窗口维护某种条件的场景

### 再进阶：LeetCode 727 最小覆盖子序列

这道题在 LeetCode 上比较难，综合了**滑动窗口 + 动态规划**，是高频面试题。窗口内不仅要覆盖，还要保证子序列的顺序。

## 给你的一点启发

滑动窗口的核心洞察只有一句话：

> **窗口的左边界只会向右移动，永远不会后退。**

这句话的威力在于：它保证了 `left` 最多走 n 次，`right` 最多走 n 次，总操作就是 O(n)。你一旦意识到"左边的窗口永远不需要回头看"，很多看似 O(n²) 的问题就能直接降到 O(n)。

### 还有一个更底层的视角

滑动窗口本质上是**双指针**的一个应用。而双指针又属于**"利用单调性优化"**这一大类：

> "左边这个指针走了以后就不用再看了" —— 这就是单调性。
> 单调队列利用了"窗口内最大值一定在最左边"的单调性。
> 滑动窗口利用了"窗口左边界单调递增"的单调性。

这三篇（第 5、9、10 篇）其实在讲同一件事。

## 行动建议

1. **亲手写一遍 HashMap 优化版**：别用 HashSet 的 while 循环，直接跳 left。写完你会感受到"用空间换时间"的又一种形式。
2. **自己跑一遍 "abba"**：在纸上模拟 HashMap 版的每一步，看看 `>= left` 判断在 right=3 时怎么生效。
3. **试试 LeetCode 209 或 487**：套滑动窗口模板，找最短窗口或最多允许 K 次替换。
4. **回忆第 5 篇**：单调队列（固定窗口）和本篇（可变窗口）的区别 —— 滑动窗口是通式，单调队列是特化。
5. **预习第 10 篇**：双指针 + 排序（LeetCode 15 三数之和）—— 双指针相向而行，和本篇的"同向滑动"形成对照。
