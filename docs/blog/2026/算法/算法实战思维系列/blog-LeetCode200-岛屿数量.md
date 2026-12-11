---
title: LeetCode 200：岛屿数量 —— 把 BFS/DFS 从树推广到图
date: 2026-11-18T16:00:00
banner: /images/algo-series1-banner.webp
description: 树的 BFS/DFS 玩腻了？那来看看图的遍历。标记已访问、四邻域搜索、Flood Fill 泛洪算法 —— 一篇搞定。
category: 算法
categories:
  - LeetCode
tags:
  - 刷题笔记
  - 图
  - BFS
  - DFS
  - 进阶
---

# LeetCode 200：岛屿数量 —— 把 BFS/DFS 从树推广到图

> 树和图的区别只有一个：树是没有环的图。所以上两篇学的 BFS/DFS，直接就能用。唯一多的那一步，就是**标记已访问**。

到这里你已经见过树的 BFS（第 6 篇层序遍历）和树的 DFS（第 7 篇翻转二叉树）。它们有一个共同特征：**遍历从根节点出发，沿着子节点的指针自然地向外扩展，不会走回头路。**

但这道题不一样了。它给你的不是一棵树，而是一张**网格地图**。每个格子可以往上下左右四个方向走 —— 这就有了"可能重复走到同一个格子"的问题。

这就是**图（Graph）**的典型模型。树是图的特例，图是树的泛化。

## 题目速览

> 给你一个由 `'1'`（陆地）和 `'0'`（水）组成的二维网格，计算网格中**岛屿**的数量。岛屿由相邻陆地（上下左右）连接而成，四周全是水。

**示例**：

```
输入：grid = [
  ["1","1","0","0","0"],
  ["1","1","0","0","0"],
  ["0","0","1","0","0"],
  ["0","0","0","1","1"]
]
输出：3

可视化：
┌───┬───┬───┬───┬───┐
│ 1 │ 1 │ 0 │ 0 │ 0 │  ← 岛 ①
├───┼───┼───┼───┼───┤
│ 1 │ 1 │ 0 │ 0 │ 0 │
├───┼───┼───┼───┼───┤
│ 0 │ 0 │ 1 │ 0 │ 0 │  ← 岛 ②
├───┼───┼───┼───┼───┤
│ 0 │ 0 │ 0 │ 1 │ 1 │  ← 岛 ③
└───┴───┴───┴───┴───┘
```

## 树和图的遍历：只差"标记已访问"这一步

```mermaid
graph TD
    subgraph Tree["树的遍历（第 6-7 篇）"]
        A1["从根出发"] --> A2["沿子节点指针走"]
        A2 --> A3["不会重复访问<br/>因为子节点指针天然不重复"]
    end

    subgraph Graph["图的遍历（本篇）"]
        B1["从任意点出发"] --> B2["沿四邻域走"]
        B2 --> B3["❌ 会重复走到同一个格子<br/>所以必须标记已访问！"]
    end

    Tree -->|"核心思维相同"| Graph

    style A3 fill:#28a745,color:#fff
    style B3 fill:#dc3545,color:#fff
```

### 遍历图的通用框架

```
for 每个节点 v:
    if v 是陆地 && v 未被访问过:
        计数器 +1
        从 v 出发，BFS/DFS 遍历整个连通分量
        遍历过程中把所有经过的陆地标记为"已访问"（直接改成 '0' 也算一种标记）
```

> **Flood Fill（泛洪算法）**：这就是这道题的核心方法 —— 从一个陆地出发，把整片连通的陆地"淹掉"（标记为已访问），然后继续找下一片。Photoshop 的油漆桶就是这个原理。

## 方法一：DFS 递归 —— "淹掉"每一座岛

### 核心思路

双重循环遍历每个格子。遇到 `'1'`（陆地且未被访问）时：
1. 岛屿计数 +1
2. 从这个格子出发 DFS，把整片连通陆地都改成 `'0'`（标记已访问，顺便"淹掉"）

### 淹岛过程可视化

```mermaid
graph TD
    subgraph Step1["遍历到 (0,0)=1，计数 +1<br/>开始 DFS 淹岛"]
        G1["1 1 0 0 0<br/>1 1 0 0 0<br/>0 0 1 0 0<br/>0 0 0 1 1"]
    end

    subgraph Step2["DFS 把岛①全淹为 0"]
        G2["0 0 0 0 0<br/>0 0 0 0 0<br/>0 0 1 0 0<br/>0 0 0 1 1"]
    end

    subgraph Step3["遍历到 (2,2)=1，计数 +1<br/>DFS 淹岛②"]
        G3["0 0 0 0 0<br/>0 0 0 0 0<br/>0 0 0 0 0<br/>0 0 0 1 1"]
    end

    subgraph Step4["遍历到 (3,3)=1，计数 +1<br/>DFS 淹岛③"]
        G4["0 0 0 0 0<br/>0 0 0 0 0<br/>0 0 0 0 0<br/>0 0 0 0 0"]
    end

    Step1 --> Step2 --> Step3 --> Step4
    G1 --> G2 --> G3 --> G4

    style Step1 fill:#ffebee,stroke:#c62828
    style Step2 fill:#e8f5e9,stroke:#2e7d32
    style Step3 fill:#ffebee,stroke:#c62828
    style Step4 fill:#e8f5e9,stroke:#2e7d32
```

### 代码示例（C#）

```csharp
public class Solution {
    public int NumIslands(char[][] grid) {
        int count = 0;
        int rows = grid.Length;
        int cols = grid[0].Length;

        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                if (grid[r][c] == '1') {
                    count++;
                    Dfs(grid, r, c);
                }
            }
        }
        return count;
    }

    private void Dfs(char[][] grid, int r, int c) {
        int rows = grid.Length;
        int cols = grid[0].Length;

        // 越界或不是陆地 → 返回（终止条件）
        if (r < 0 || r >= rows || c < 0 || c >= cols || grid[r][c] != '1') {
            return;
        }

        // 标记已访问（直接改成 '0'，相当于"淹掉"）
        grid[r][c] = '0';

        // 四个方向递归
        Dfs(grid, r - 1, c); // 上
        Dfs(grid, r + 1, c); // 下
        Dfs(grid, r, c - 1); // 左
        Dfs(grid, r, c + 1); // 右
    }
}
```

### 代码示例（JavaScript）

```javascript
/**
 * @param {character[][]} grid
 * @return {number}
 */
var numIslands = function(grid) {
    let count = 0;
    const rows = grid.length;
    const cols = grid[0].length;

    const dfs = (r, c) => {
        // 越界或不是陆地 → 终止
        if (r < 0 || r >= rows || c < 0 || c >= cols || grid[r][c] !== '1') {
            return;
        }

        // 标记已访问
        grid[r][c] = '0';

        // 四邻域递归
        dfs(r - 1, c); // 上
        dfs(r + 1, c); // 下
        dfs(r, c - 1); // 左
        dfs(r, c + 1); // 右
    };

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (grid[r][c] === '1') {
                count++;
                dfs(r, c);
            }
        }
    }

    return count;
};
```

### 复杂度分析

| 维度 | 复杂度 | 说明 |
|------|--------|------|
| **时间复杂度** | `O(m·n)` | m 行 n 列，每个格子最多访问一次（改成 '0' 后不会再进） |
| **空间复杂度** | `O(m·n)` | 最坏情况（全是陆地），递归深度 = m·n，会爆栈！ |

### ⚠️ 最坏情况的爆栈风险

如果整张网格全是 `'1'`（只有一座巨大的岛），DFS 递归深度会达到 `m·n`。当 m×n 达到几千 × 几千时，递归栈会爆。

**这时候 BFS 或迭代版 DFS 就安全了。**

## 方法二：BFS + 队列 —— 层序淹岛

把 DFS 递归换成 BFS 队列，其他逻辑完全一样：遇到 `'1'` 就计数 +1，然后用队列一层层地把整片岛淹掉。

### 代码示例（C#）

```csharp
public class Solution {
    public int NumIslands(char[][] grid) {
        int count = 0;
        int rows = grid.Length;
        int cols = grid[0].Length;

        // 四个方向的偏移量
        int[][] dirs = new int[][] {
            new int[] { -1, 0 }, new int[] { 1, 0 },
            new int[] { 0, -1 }, new int[] { 0, 1 }
        };

        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                if (grid[r][c] == '1') {
                    count++;
                    Bfs(grid, r, c, dirs);
                }
            }
        }
        return count;
    }

    private void Bfs(char[][] grid, int startR, int startC, int[][] dirs) {
        int rows = grid.Length;
        int cols = grid[0].Length;
        Queue<int[]> queue = new Queue<int[]>();
        queue.Enqueue(new int[] { startR, startC });
        grid[startR][startC] = '0'; // 入队即标记

        while (queue.Count > 0) {
            int[] curr = queue.Dequeue();
            int r = curr[0], c = curr[1];

            foreach (var dir in dirs) {
                int nr = r + dir[0];
                int nc = c + dir[1];
                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] == '1') {
                    grid[nr][nc] = '0';
                    queue.Enqueue(new int[] { nr, nc });
                }
            }
        }
    }
}
```

### 代码示例（JavaScript）

```javascript
/**
 * @param {character[][]} grid
 * @return {number}
 */
var numIslands = function(grid) {
    let count = 0;
    const rows = grid.length;
    const cols = grid[0].length;

    const dirs = [[-1,0], [1,0], [0,-1], [0,1]]; // 上下左右

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (grid[r][c] === '1') {
                count++;
                bfs(r, c);
            }
        }
    }

    function bfs(startR, startC) {
        const queue = [[startR, startC]];
        grid[startR][startC] = '0'; // 入队即标记

        while (queue.length > 0) {
            const [r, c] = queue.shift(); // ⚠️ shift 在 JS 中是 O(n)

            for (const [dr, dc] of dirs) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] === '1') {
                    grid[nr][nc] = '0';
                    queue.push([nr, nc]);
                }
            }
        }
    }

    return count;
};
```

### ⚠️ 标记时机：入队即标记

注意 BFS 中**入队时就标记已访问**，而不是出队时才标记。如果出队时才标记，同一个格子可能被多个邻居重复入队 —— 虽然不影响正确性，但会产生大量重复操作。

### 复杂度分析

| 维度 | DFS 递归 | BFS + 队列 |
|------|----------|-----------|
| **时间复杂度** | O(m·n) | O(m·n) |
| **空间复杂度** | O(m·n) 递归栈 | O(min(m·n)) 队列 |
| **爆栈风险** | ⚠️ 全陆地时会爆 | ✅ 无风险 |
| **写法简洁度** | ✅ 最简洁 | 中等 |

## 树 vs 图遍历：完整对照

```mermaid
graph TD
    subgraph Both["树 和 图 的共同思路"]
        Start["遍历每个节点"] --> Check["是否未访问且是目标?"]
        Check -->|"是"| Traverse["BFS 或 DFS 遍历整片"]
        Check -->|"否"| Next["跳过"]
        Traverse --> Mark["标记已访问"]
    end

    subgraph Diff["唯一区别"]
        TreeNote["🌳 树：子节点指针天然不会重复<br/>不需要显式标记（或靠 parent 指针避免回头）"]
        GraphNote["🗺️ 图：必须显式标记已访问<br/>否则会在环中无限循环"]
    end

    Both --> Diff
    style TreeNote fill:#e3f2fd,stroke:#0288d1
    style GraphNote fill:#fff3e0,stroke:#f57c00
```

## 关键技巧总结

### 技巧 1：把输入当 visited 数组

直接把 `grid[r][c] = '0'` —— 原地修改，不用额外开 `bool[][] visited` 数组。节省 O(m·n) 空间。

> 如果题目不允许修改原输入，就开一个 visited 数组，逻辑一样。

### 技巧 2：四方向偏移量统一写

```csharp
int[][] dirs = { new[]{-1,0}, new[]{1,0}, new[]{0,-1}, new[]{0,1} };
```

比写四个 `if` 或四个递归调用更清晰，也更容易改（比如八方向的问题只需要加四个方向）。

### 技巧 3：BFS 入队即标记

这个细节容易忘。出队时才标记会导致同一个节点被重复入队多次。

### 技巧 4：全陆地情况用 BFS

DFS 递归在全是陆地时会爆栈（递归深度 = m·n）。BFS 没有这个问题 —— 队列空间是 O(min(m, n))，远小于 O(m·n)。

## 延伸思考

### 泛洪算法（Flood Fill）

这道题用的就是 Flood Fill —— 从一个点出发，把连通的同色区域全部染色。应用场景远不止算法题：

| 应用 | 说明 |
|------|------|
| **Photoshop 油漆桶** | 点击一个像素，把整片同色区域换成目标色 |
| **棋类游戏的"提子"** | 判断一片棋子是否被围死（连通分量是否接触边界） |
| **图像分割** | 把图像中连通的相似像素分成一组 |
| **连通分量计数** | 就是这道题本身 —— 统计图中有多少个互不连通的区域 |

### 进阶挑战

| 题目 | 和本篇的关联 |
|------|------------|
| **LeetCode 695** 岛屿的最大面积 | 框架不变，把计数改成取最大值 |
| **LeetCode 463** 岛屿的周长 | DFS 时顺便数边 |
| **LeetCode 130** 被围绕的区域 | 从边界出发 DFS，标记所有与边界连通的 'O' |
| **LeetCode 79** 单词搜索 | DFS + 回溯，visited 状态在递归返回时要还原 |
| **LeetCode 1254** 统计封闭岛屿的数目 | 和被围绕的区域思路类似 |
| **LeetCode 773** 滑动谜题 | 图的最短路径（BFS），每个状态是一个节点 |

### 再进阶：并查集（Union-Find）

这道题还有第三种解法 —— 并查集。遍历每个格子，把相邻的 `'1'` 合并到同一个集合里。最后统计有多少个不同的集合根节点。并查集在处理"动态连通性"问题时非常强大，后面如果你有兴趣可以专门写一篇。

## 阶段二小结：核心数据结构实战

写完这第 8 篇，**阶段二「核心数据结构实战」就全部完成了**。让我们来回顾一下：

| # | 题目 | 核心收获 |
|---|------|----------|
| 3 | 两数之和 | **哈希表** —— 空间换时间，O(1) 查找 |
| 4 | 反转链表 | **链表 + 递归** —— O(1) 空间 vs O(n) 栈 |
| 5 | 滑动窗口最大值 | **单调队列** —— 滑动窗口 + 极值查询 |
| 6 | 层序遍历 | **普通队列 + BFS** —— 层序、最短路径 |
| 7 | 翻转二叉树 | **DFS 递归本质** —— 递到底、归回来 |
| 8 | 岛屿数量 | **图的 BFS/DFS** —— 标记已访问、Flood Fill |

### 这条线串起了什么？

```
哈希表 → 链表 → 队列（普通 → 双端 → 单调）→ 树（BFS → DFS）→ 图（BFS → DFS）
 ↓           ↓          ↓                              ↓
 空间换时间  迭代vs递归  FIFO/Flood Fill               标记已访问
```

你会发现，数据结构不是孤立的 —— 队列从 FIFO 到双端再到单调，树的遍历从 BFS 到 DFS 再推广到图的遍历，每一篇都在为下一篇铺垫。**这就是为什么我们要按系列顺序写 —— 因为它们是一条线上的珠子。**

### 接下来是什么？

阶段三，"经典算法思想"，会覆盖：

- **滑动窗口范式**（LeetCode 3 无重复字符的最长子串）
- **双指针进阶**（LeetCode 15 三数之和）
- **回溯算法**（LeetCode 46 全排列）
- **动态规划入门 + 进阶**（LeetCode 322 + 198）
- **贪心算法**（LeetCode 55 跳跃游戏）

准备好了吗？

## 行动建议

1. **亲手写一遍 DFS + BFS**：两种都写，对比哪种你更顺手。
2. **试试不修改输入的版本**：开一个 `bool[][] visited` 数组，加深"标记已访问"的理解。
3. **做 LeetCode 695 岛屿的最大面积**：同一框架，只是把计数改成取最大值，练手最快。
4. **回忆前两篇**：树的 BFS（层序）和 DFS（翻转）—— 那时候遍历从根出发，现在遍历从网格出发，核心都是"四邻域扩展 + 标记已访问"。
5. **预习阶段三**：接下来的滑动窗口、回溯、动态规划、贪心 —— 这些是算法面试的高频考点，也是解决业务问题的常用范式。
