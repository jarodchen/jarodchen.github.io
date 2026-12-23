---
date: 2026-05-07T16:19:00
banner: /images/aspnetcore1.webp
title: ASP.NET Core 面试题 API 版本控制
description: 系统梳理 ASP.NET Core 中 API 版本控制的核心知识点，涵盖版本标识方式、语义化版本、弃用策略及最佳实践。
category: .NET Core
categories:
  - 后端开发
  - 面试题
tags:
  - aspnetcore
  - 进阶
  - 梳理
---

# ASP.NET Core 面试题 API 版本控制

最早我做一个对外开放的商品接口时，直接在原来的 URL 上加了个字段，第二天三个第三方集成方的 App 就崩了——他们根本没读新字段。从那以后我才明白，接口是给别人用的，改之前就得想好怎么让人家平滑换。

---

## 为什么要版本控制

API 版本控制说白了就是：同一个接口同时对外提供多个版本，演进的时候保持向后兼容，让客户端慢慢迁。

| 场景 | 说明 |
|------|------|
| 破坏性变更 | 修改请求/响应结构、重命名属性、删除字段 |
| 新增功能 | 在新版本中增加功能，但不影响旧版本用户 |
| 技术升级 | 更换底层实现、序列化方式或第三方服务 |
| 客户端差异 | 不同客户端（Web App、移动 App、第三方集成）需要不同版本 |
| 灰度发布 | 新版本逐步放量，降低上线风险 |

一条铁律：永远不要直接改已发布的接口契约，要加变更就开新版本。

---

## 怎么实现

ASP.NET Core 里用 `Microsoft.AspNetCore.Mvc.Versioning` 这个包：

```bash
dotnet add package Microsoft.AspNetCore.Mvc.Versioning
```

基础配置：

```csharp
builder.Services.AddApiVersioning(options =>
{
    // 未指定版本时使用默认版本
    options.AssumeDefaultVersionWhenUnspecified = true;
    options.DefaultApiVersion = new ApiVersion(1, 0);

    // 在响应头中返回支持的版本信息
    options.ReportApiVersions = true;
});
```

版本号有四种读法：

| 方式 | 示例 | 特点 |
|------|------|------|
| URL 路径 | `/api/v1/products` | 最直观，REST 风格，易于调试，强烈推荐 |
| 查询字符串 | `/api/products?api-version=1.0` | 实现简单，URL 结构不变 |
| 请求头 | `api-version: 1.0` | 隐藏版本信息，URI 干净 |
| 媒体类型 | `Accept: application/vnd.company.v1+json` | 符合 REST 理念，但实现复杂，特定场景才用 |

可以几种同时开着读：

```csharp
builder.Services.AddApiVersioning(options =>
{
    options.ApiVersionReader = ApiVersionReader.Combine(
        new UrlSegmentApiVersionReader(),               // URL 路径：/api/v1/products
        new QueryStringApiVersionReader("api-version"), // 查询字符串：?api-version=1.0
        new HeaderApiVersionReader("X-API-Version"),    // 请求头：X-API-Version: 1.0
        new MediaTypeApiVersionReader("v")              // 媒体类型：application/json;v=1.0
    );
});
```

---

## 控制器里怎么标版本

最常用的是 URL 路径里带版本号：

```csharp
[ApiController]
[Route("api/v{version:apiVersion}/[controller]")]
public class ProductsController : ControllerBase
{
    [HttpGet]
    public IActionResult Get(ApiVersion version)
    {
        return Ok($"当前 API 版本：{version}");
    }
}

// 请求示例：
// GET /api/v1/products  → 版本 1.0
// GET /api/v2/products  → 版本 2.0
```

也可以在一个控制器里用 `[ApiVersion]` 同时声明多个版本，再用 `[MapToApiVersion]` 把 action 归到对应版本：

```csharp
[ApiController]
[Route("api/[controller]")]
[ApiVersion("1.0")]
[ApiVersion("2.0")]
public class ProductsController : ControllerBase
{
    // 版本 1.0
    [HttpGet]
    [MapToApiVersion("1.0")]
    public IActionResult GetV1() => Ok("V1");

    // 版本 2.0
    [HttpGet]
    [MapToApiVersion("2.0")]
    public IActionResult GetV2() => Ok("V2");

    // 所有版本共享
    [HttpGet("health")]
    public IActionResult Health() => Ok("OK");
}
```

版本差异大的时候，干脆拆成两个控制器：

```csharp
// ProductsV1Controller.cs
[ApiController]
[Route("api/v1/[controller]")]
[ApiVersion("1.0")]
public class ProductsV1Controller : ControllerBase
{
    [HttpGet]
    public IActionResult Get() => Ok(new { Version = "1.0", Products = new[] { "Product A" } });
}

// ProductsV2Controller.cs
[ApiController]
[Route("api/v2/[controller]")]
[ApiVersion("2.0")]
public class ProductsV2Controller : ControllerBase
{
    [HttpGet]
    public IActionResult Get() => Ok(new { Version = "2.0", Products = new[] { "Product A", "Product B" } });
}
```

---

## 语义化版本

语义化版本（SemVer）就是 `MAJOR.MINOR.PATCH` 三段：

| 版本号部分 | 含义 | 示例 | 升级影响 |
|-----------|------|------|----------|
| MAJOR（主版本） | 破坏性变更，不兼容旧版本 | `2.0.0` | 客户端需修改代码 |
| MINOR（次版本） | 新增功能，保持向后兼容 | `1.2.0` | 客户端无需修改 |
| PATCH（修订版） | 缺陷修复，完全向后兼容 | `1.1.1` | 客户端完全不受影响 |

对应到 API 上，主版本号就映射 MAJOR：

```csharp
// 主版本号对应 API Major 版本
[ApiVersion("2.0")]  // 对应 MAJOR = 2

// 可同时支持主版本和次版本
[ApiVersion("1.0")]
[ApiVersion("1.1")]  // 小版本更新（新增可选字段）
[ApiVersion("2.0")]  // 大版本更新（破坏性变更）
```

版本协商的过程就是：客户端请求 `?api-version=1.5`，服务端解析后查有没有 1.5，有就用，没有就按配置落到最近的匹配版本上。

---

## 旧版本怎么下线

版本下线最忌讳突然断掉，客户端会"猝死"。我一般分四步走：

先用 `Deprecated` 标记出来：

```csharp
[ApiVersion("1.0", Deprecated = true)]  // 标记为已弃用
[ApiVersion("2.0")]
[Route("api/v{version:apiVersion}/[controller]")]
public class ProductsController : ControllerBase
{
    // ...
}
```

开了 `ReportApiVersions = true` 之后，响应头会自动带出版本信息：

```
api-supported-versions: 2.0
api-deprecated-versions: 1.0
```

想更明确一点，可以自己往响应头里塞弃用提示：

```csharp
[ApiController]
[Route("api/v1/[controller]")]
[ApiVersion("1.0", Deprecated = true)]
public class ProductsV1Controller : ControllerBase
{
    [HttpGet]
    public IActionResult Get()
    {
        Response.Headers.Add("Warning", "299 - API version 1.0 is deprecated. Please migrate to v2.0.");
        Response.Headers.Add("Sunset", "Fri, 31 Dec 2026 23:59:59 GMT");

        return Ok(new { Message = "此版本即将下线，请迁移到 v2.0" });
    }
}
```

节奏大致是这样：

| 阶段 | 行动 | 时间建议 |
|------|------|----------|
| 通知阶段 | 发布公告，更新文档，添加弃用警告头 | 下线前 3-6 个月 |
| 过渡阶段 | 新版本发布，保留旧版本，引导迁移 | 下线前 1-3 个月 |
| 下线阶段 | 旧版本返回 `410 Gone`，明确告知客户端 | 正式下线时 |
| 清理阶段 | 移除旧版本代码 | 下线后 1-3 个月 |

```csharp
// 旧版本下线时返回 410 Gone
[HttpGet]
public IActionResult Get()
{
    return StatusCode(StatusCodes.Status410Gone, new
    {
        Title = "API 版本 1.0 已下线",
        Detail = "请迁移至 v2.0，迁移指南：https://docs.example.com/migration",
        MigrationDeadline = "2026-12-31"
    });
}
```

---

## 容易踩的坑

| 序号 | 常见错误 | 正确做法 |
|------|-----------|-----------|
| 1 | 直接修改已发布的 API 接口 | 通过新增版本引入变更 |
| 2 | 忘记在响应头中返回支持的版本信息 | 启用 `ReportApiVersions = true` |
| 3 | 旧版本立即下线，不给客户端过渡期 | 提供 3-6 个月过渡期，标记弃用 |
| 4 | 所有版本挤在同一个控制器里 | 不同版本可分离到不同控制器 |
| 5 | 忽略版本协商配置 | 配置 `AssumeDefaultVersionWhenUnspecified` |

---

## 小结

版本控制记住核心一句话：演进不破坏兼容，用新版本引入变更，旧版本留够过渡期。剩下的就是四种读法按场景挑一个，弃用的时候把 `Deprecated` 和 `410` 配上，客户端那边就能平滑换过来。
