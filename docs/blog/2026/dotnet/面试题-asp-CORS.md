---
date: 2026-05-07T16:19:00
banner: /images/aspnetcore1.webp
title: ASP.NET Core 面试题  CORS 跨域资源共享
description: 系统梳理 ASP.NET Core 中跨域资源共享（CORS）的核心知识点，涵盖同源策略、简单请求与预检请求、CORS 配置、凭据处理及安全最佳实践。
category: .NET Core
categories:
  - 后端开发
  - 面试题
tags:
  - aspnetcore
  - 进阶
  - 梳理
---

# ASP.NET Core 面试题  CORS 跨域资源共享

有次前端用 fetch 调我本地的接口，报了个红字 CORS error，我以为是接口挂了，翻了半天后端日志啥都没有。后来才反应过来：请求其实到了，是浏览器把响应拦了。CORS 这东西坑就坑在，报错在浏览器、锅却在服务端，而且 Postman 里测一切正常。

---

## 什么是跨域资源共享

CORS（跨域资源共享）是浏览器的安全机制，在遵守同源策略的前提下，受控地放行跨域访问。

同源策略规定：协议、域名、端口完全相同的页面才能互访资源。

| URL A | URL B | 是否同源 | 原因 |
|-------|-------|---------|------|
| `https://example.com` | `https://example.com/page` | 同源 | 协议、域名、端口相同 |
| `https://example.com` | `https://api.example.com` | 跨域 | 子域名不同 |
| `https://example.com` | `http://example.com` | 跨域 | 协议不同（HTTPS vs HTTP） |
| `https://example.com:443` | `https://example.com:8080` | 跨域 | 端口不同 |

CORS 的作用就是让服务器声明哪些来源能访问自己：

```
前端（https://frontend.com）
    ↓ 发起跨域请求
API（https://api.example.com）
    ↓ 返回 CORS 响应头
Access-Control-Allow-Origin: https://frontend.com
    ↓
浏览器放行响应
```

一个重要的认知：CORS 是浏览器层面的安全机制，不是服务器防火墙。Postman、服务间调用这些非浏览器客户端根本不受它影响。

---

## 简单请求和预检请求

满足以下所有条件的是简单请求：方法是 `GET`、`HEAD`、`POST` 之一；请求头只包含 `Accept`、`Accept-Language`、`Content-Language`、`Content-Type`（且值是 `application/x-www-form-urlencoded`、`multipart/form-data`、`text/plain` 之一）。

简单请求直接发，服务器回响应带 CORS 头，浏览器检查完放行或拦截：

```
浏览器 → 直接发送请求 → 服务器返回响应 + CORS 头 → 浏览器检查 CORS 头 → 放行/拦截
```

满足任一条件就得预检：方法用了 `PUT`、`DELETE`、`PATCH`、`OPTIONS`；带了自定义请求头（比如 `Authorization`、`X-Requested-With`）；`Content-Type` 是 `application/json`、`application/xml` 等。

预检就是先发一个 OPTIONS 探路：

```
浏览器 → 发送 OPTIONS 预检请求 → 服务器返回 CORS 允许策略 →
浏览器检查 → 发送实际请求 → 服务器返回响应
```

两者对比：

| 对比 | 简单请求 | 预检请求 |
|------|---------|----------|
| 预检阶段 | 无 | 先发 OPTIONS |
| 请求头 | 仅标准请求头 | 可携带自定义请求头 |
| HTTP 方法 | GET/HEAD/POST | 所有方法 |
| Content-Type | 表单格式 | JSON 等格式 |
| 性能 | 较快 | 较慢（多一次往返） |

---

## 怎么配置 CORS

```csharp
// 1. 注册 CORS 服务
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowSpecificOrigin", policy =>
    {
        policy.WithOrigins("https://frontend.com")  // 允许的源
              .AllowAnyHeader()                      // 允许所有头
              .AllowAnyMethod();                     // 允许所有方法
    });

    options.AddPolicy("AllowAll", policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

// 2. 启用 CORS 中间件
app.UseCors("AllowSpecificOrigin");

// 3. 必须在 UseRouting 之后、UseAuthorization 之前
app.UseRouting();
app.UseCors();  // 重要：在 UseAuthorization 之前
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
```

策略选项一览：

| 方法 | 说明 | 示例 |
|------|------|------|
| `WithOrigins(params string[])` | 允许的来源（白名单） | `WithOrigins("https://a.com", "https://b.com")` |
| `AllowAnyOrigin()` | 允许所有来源 | 生产环境慎用 |
| `WithMethods(params string[])` | 允许的 HTTP 方法 | `WithMethods("GET", "POST", "PUT")` |
| `AllowAnyMethod()` | 允许所有 HTTP 方法 | |
| `WithHeaders(params string[])` | 允许的请求头 | `WithHeaders("Content-Type", "Authorization")` |
| `AllowAnyHeader()` | 允许所有请求头 | |
| `WithExposedHeaders(params string[])` | 暴露给客户端的响应头 | `WithExposedHeaders("X-Total-Count")` |
| `AllowCredentials()` | 允许携带凭据（Cookie/Authorization） | 不能与 `AllowAnyOrigin()` 同时使用 |
| `SetPreflightMaxAge(TimeSpan)` | 预检结果缓存时长 | `SetPreflightMaxAge(TimeSpan.FromMinutes(10))` |

一个生产可用的完整策略：

```csharp
services.AddCors(options =>
{
    options.AddPolicy("ProductionCors", policy =>
    {
        policy.WithOrigins(
                "https://frontend.com",
                "https://admin.frontend.com")
              .WithMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
              .WithHeaders("Content-Type", "Authorization", "X-Requested-With")
              .WithExposedHeaders("X-Total-Count", "X-Pagination")
              .SetPreflightMaxAge(TimeSpan.FromMinutes(10))
              .AllowCredentials();  // 允许 Cookie
    });
});
```

---

## 中间件顺序错了就全白配

CORS 中间件必须放在 `UseAuthorization` 之前：

```csharp
// 正确顺序
app.UseRouting();
app.UseCors();           // CORS 必须在 UseAuthorization 之前
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

// 错误顺序（CORS 在授权之后）
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();
app.UseCors();           // 此时可能已太晚
```

原因有两个：CORS 要处理 OPTIONS 预检请求，而预检请求一般不携带认证信息；如果 CORS 排在 `UseAuthorization` 后面，预检会因为未认证被拒掉。

---

## 全局配置还是按端点配置

全局生效，一行 `app.UseCors("AllowSpecificOrigin")` 就行。

想给个别接口单独配，用特性：

```csharp
// 启用 CORS
[EnableCors("PolicyName")]
[Route("api/[controller]")]
public class PublicController : ControllerBase
{
    [HttpGet]
    public IActionResult Get() => Ok();
}

// 禁用 CORS（覆盖全局配置）
[DisableCors]
[Route("api/internal/[controller]")]
public class InternalController : ControllerBase
{
    [HttpGet]
    public IActionResult Get() => Ok();
}
```

优先级是：端点级 `[EnableCors]` / `[DisableCors]` > 控制器级 > 全局配置。

---

## 跨域带 Cookie 是另一个坑

跨域请求要带 Cookie 或 Authorization 头，服务端得显式开凭据：

```csharp
options.AddPolicy("AllowCredentials", policy =>
{
    policy.WithOrigins("https://frontend.com")  // 不能用 AllowAnyOrigin()
          .AllowCredentials()                    // 允许凭据
          .AllowAnyHeader()
          .AllowAnyMethod();
});
```

这里有个硬性限制：

```
这种组合浏览器直接拦：
.AllowAnyOrigin() + .AllowCredentials()

必须写明确来源：
.WithOrigins("https://frontend.com") + .AllowCredentials()
```

客户端也要配合：

```javascript
// Fetch API
fetch('https://api.example.com/data', {
    credentials: 'include',  // 携带 Cookie
    headers: {
        'Authorization': 'Bearer token'
    }
});

// Axios
axios.get('https://api.example.com/data', {
    withCredentials: true
});
```

服务端照旧用 `[Authorize]` 验证：

```csharp
[Authorize]
[HttpPost("secure-data")]
public IActionResult GetSecureData()
{
    // 只有携带 Cookie 或 Authorization 头的请求才能访问
    var user = User.Identity?.Name;
    return Ok($"Hello, {user}");
}
```

---

## CORS 配宽了就是安全漏洞

| 风险 | 说明 | 后果 |
|------|------|------|
| 过宽的来源策略 | `AllowAnyOrigin()` | 任意网站可访问 API |
| 凭据 + 任意来源 | `AllowAnyOrigin()` + `AllowCredentials()` | 严重：凭证可被任意网站窃取 |
| 过宽的方法/头 | `AllowAnyMethod()` + `AllowAnyHeader()` | 允许恶意方法或注入头 |
| 缺乏 HTTPS | 不使用 HTTPS | 跨域通信可被中间人攻击 |
| 不校验 Origin 头 | 信任所有来源 | 可被伪造的 Origin 头攻击 |

过一遍清单：

| 检查项 | 推荐配置 | 说明 |
|--------|---------|------|
| 来源白名单 | `WithOrigins("https://trusted.com")` | 使用明确的来源，而非通配符 |
| 凭据配置 | `WithOrigins()` + `AllowCredentials()` | 永远不要和 `AllowAnyOrigin()` 组合 |
| HTTP 方法 | `WithMethods("GET", "POST")` | 只允许必要的方法 |
| 请求头 | `WithHeaders("Content-Type", "Authorization")` | 只允许必要的头 |
| 预检缓存 | `SetPreflightMaxAge(TimeSpan.FromMinutes(10))` | 减少预检请求次数 |
| HTTPS | 生产环境强制 HTTPS | 使用 `UseHttpsRedirection()` |
| Origin 头校验 | 服务器应校验 Origin 头 | 防止伪造来源 |

对比一下宽松和最小授权两种写法：

```csharp
// 生产环境应避免
options.AddPolicy("TooPermissive", policy =>
{
    policy.AllowAnyOrigin()
          .AllowAnyMethod()
          .AllowAnyHeader();
});

// 生产环境推荐
options.AddPolicy("Production", policy =>
{
    policy.WithOrigins("https://frontend.com", "https://admin.frontend.com")
          .WithMethods("GET", "POST", "PUT", "DELETE")
          .WithHeaders("Content-Type", "Authorization", "X-Requested-With")
          .WithExposedHeaders("X-Total-Count")
          .SetPreflightMaxAge(TimeSpan.FromMinutes(10));
});
```

---

## 按环境动态配置

开发环境图省事放宽，生产环境严格一点：

```csharp
builder.Services.AddCors(options =>
{
    options.AddPolicy("DynamicCors", policy =>
    {
        var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>();
        if (builder.Environment.IsDevelopment())
        {
            policy.AllowAnyOrigin()
                  .AllowAnyMethod()
                  .AllowAnyHeader();
        }
        else
        {
            policy.WithOrigins(allowedOrigins ?? Array.Empty<string>())
                  .WithMethods("GET", "POST", "PUT", "DELETE")
                  .WithHeaders("Content-Type", "Authorization")
                  .AllowCredentials();
        }
    });
});
```

来源列表要存在数据库里、按租户动态判的话，可以自己实现 `ICorsPolicyProvider`：

```csharp
public class DynamicCorsPolicyProvider : ICorsPolicyProvider
{
    private readonly IConfiguration _config;

    public DynamicCorsPolicyProvider(IConfiguration config)
    {
        _config = config;
    }

    public async Task<CorsPolicy?> GetPolicyAsync(HttpContext context, string? policyName)
    {
        var origin = context.Request.Headers.Origin.ToString();
        if (string.IsNullOrEmpty(origin))
            return null;

        // 动态决定是否允许该来源
        var allowedOrigins = _config.GetSection("Cors:AllowedOrigins").Get<string[]>();
        if (allowedOrigins?.Contains(origin) == true)
        {
            return new CorsPolicyBuilder()
                .WithOrigins(origin)
                .AllowAnyMethod()
                .AllowAnyHeader()
                .AllowCredentials()
                .Build();
        }

        return null;  // 不允许跨域
    }
}
```

---

## 常见报错怎么修

**OPTIONS 预检返回 404 或 405**：CORS 中间件没配好或者顺序错了。检查顺序，确认 `builder.Services.AddCors()` 注册过了：

```csharp
// 检查中间件顺序
app.UseRouting();
app.UseCors();  // 必须在此位置
app.UseAuthorization();
app.MapControllers();

// 检查是否注册了 CORS 服务
builder.Services.AddCors();
```

**预检返回 401**：CORS 排在了 `UseAuthentication` 后面。把顺序调成 `UseRouting` → `UseCors` → `UseAuthentication`。

**响应头里没有 `Access-Control-Allow-Origin`**：策略没配对，或者忘了 `UseCors()`：

```csharp
builder.Services.AddCors();  // 注册
app.UseCors("PolicyName");   // 启用
```

**跨域带不上 Cookie**：服务端没开 `AllowCredentials()`，或者客户端没设 `credentials`：

```csharp
// 服务器
policy.WithOrigins("https://frontend.com")
      .AllowCredentials();

// 客户端
fetch(url, { credentials: 'include' });
```

---

## 容易踩的坑

| 序号 | 常见错误 | 正确理解 |
|------|-----------|-----------|
| 1 | 认为 CORS 能阻止恶意请求攻击服务器 | CORS 是浏览器安全机制，不能替代服务器端防护 |
| 2 | `AllowAnyOrigin()` + `AllowCredentials()` 同时使用 | 浏览器会阻止，必须用明确的来源 |
| 3 | 忘记处理 OPTIONS 预检请求 | `AddCors` + `UseCors` 自动处理 |
| 4 | CORS 中间件放在 `UseAuthorization` 之后 | 必须在 `UseAuthorization` 之前 |
| 5 | 生产环境使用过于宽松的 CORS 策略 | 遵循最小授权原则 |
| 6 | 在非浏览器客户端（如服务间调用）配置 CORS | CORS 仅对浏览器生效 |
| 7 | 忽略预检请求缓存 | 使用 `SetPreflightMaxAge` 减少不必要的预检请求 |
| 8 | 不使用 HTTPS | 跨域通信必须使用 HTTPS |

---

## 小结

CORS 记住一句话：它是浏览器的安全机制，不是服务端的防火墙。配置上就三件事——来源写白名单、方法和头只放开必要的、`AllowCredentials()` 永远别跟 `AllowAnyOrigin()` 搭着用。中间件顺序摆在 `UseRouting` 之后、`UseAuthorization` 之前，预检的坑基本就避完了。
