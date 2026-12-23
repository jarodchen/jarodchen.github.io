---
date: 2026-05-07T16:19:00
banner: /images/aspnetcore1.webp
title: ASP.NET Core 面试题 - 中间件管道
related:
  - "[[单例到底能不能依赖 Scoped 和 Transient？—— 构造函数注入的硬性限制与 IServiceProvider 的安全解法]]"
  - "[[aspnetcore-依赖注入三生命周期完全指南]]"
  - "[[为什么在约定型中间件中只有-InvokeAsync-的参数能注入-Scoped-服务-而构造函数却不能]]"
category: .NET Core
categories:
  - 后端开发
  - 面试题
tags:
  - aspnetcore
  - 进阶
  - 梳理
---

# ASP.NET Core 面试题 - 中间件管道

最早我在 `Program.cs` 里加日志中间件，随手写在 `app.UseAuthorization()` 后面。测的时候一切正常，上线后发现凡是未登录的请求，日志全都没打——授权中间件先把人拦了，我的日志根本没机会执行。管道顺序这个东西，写错了不报错，但行为就是不对，排查起来特别坑。

---

## 中间件是什么

中间件是构成 ASP.NET Core 请求管道的核心组件。整个管道就是一串中间件按顺序串起来，每个请求像过流水线一样依次穿过它们。

它的几个特征：能处理入站请求，也能处理出站响应；可以把请求传给下一个中间件，也可以直接短路终止管道；执行顺序严格按 `Program.cs` 里的注册顺序；每个中间件都能在 `next` 前后各干一件事。

管道常被画成洋葱：

```
        ┌─────────────────────────────────────────────┐
        │  中间件 A（最外层）                         │
        │  ┌─────────────────────────────────────┐    │
        │  │  中间件 B                           │    │
        │  │  ┌─────────────────────────────┐    │    │
        │  │  │  中间件 C                   │    │    │
        │  │  │  ┌─────────────────────┐    │    │    │
        │  │  │  │  终结点（核心）      │    │    │    │
        │  │  │  └─────────────────────┘    │    │    │
        │  │  └─────────────────────────────┘    │    │
        │  └─────────────────────────────────────┘    │
        └─────────────────────────────────────────────┘
             请求方向 →  →  →  →  →  →  →  →  →  
             响应方向 ←  ←  ←  ←  ←  ←  ←  ←  ←  
```

每个中间件有三个执行时机：

| 时机 | 代码位置 | 对应阶段 |
|------|---------|---------|
| 前置逻辑 | `await next()` 之前 | 请求进入阶段（可读请求、改请求头、日志、认证） |
| 核心逻辑 | `await next()` 的内部 | 请求流转到下一个中间件，直至终结点 |
| 后置逻辑 | `await next()` 之后 | 响应返回阶段（可改响应头、日志、异常处理） |

代码上就是这么体现的：

```csharp
app.Use(async (context, next) => 
{
    // 前置逻辑：请求刚进来
    Console.WriteLine("请求开始");
    
    await next(); // 核心逻辑：调用后续中间件，直至终结点
    
    // 后置逻辑：响应要出去了
    Console.WriteLine("响应结束");
});
```

三个关键特性：执行顺序等于 `app.UseXxx()` 的注册顺序；任何中间件不调 `next` 就能直接终止管道；中间件对入站请求和出站响应都可见。

> "中间件是 ASP.NET Core 请求管道的基本单元，所有中间件按注册顺序构成一条双向流转的链。请求从最外层流向最内层，响应反向返回。每个中间件都能在请求进/出时执行逻辑，也可随时中止整个管道。"

---

## 怎么配置管道

.NET 6 以后用最小主机模型：

```csharp
var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();

app.UseMiddleware<CustomMiddleware>();
app.UseRouting();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers(); // 推荐隐式路由

// 注意区分：app.Run() 这里是启动应用，不是注册终止中间件！
app.Run(); 
```

想注册一个兜底的终止中间件（比如处理 404），必须传委托：`app.Run(async context => { await context.Response.WriteAsync("404"); });`。`app.Run()` 的无参重载是用来启动应用的，不是注册中间件，这个概念别混。

.NET Core 3.1 那套 Startup 风格长这样：

```csharp
public void Configure(IApplicationBuilder app)
{
    app.UseRouting();
    app.UseEndpoints(endpoints => { endpoints.MapControllers(); });
    
    // 终止中间件必须带委托
    app.Run(async context => { context.Response.StatusCode = 404; });
}
```

---

## Use、UseMiddleware、Run、Map 的区别

| 方法 | 类型 | 说明 |
|------|------|------|
| `app.Use` | 非终止 | 可调用 `next` 的匿名中间件 |
| `app.UseMiddleware<T>` | 非终止 | 注册自定义中间件类（支持依赖注入） |
| `app.Run` | 终止 | 必须接收委托，不调用 `next`，终结管道 |
| `app.Map` | 分支 | 基于 URL 路径前缀创建分支子管道（如 `/api`） |

```csharp
app.Use(async (context, next) => {
    await next(); // 调用下一个
});

app.Run(async context => {
    await context.Response.WriteAsync("Terminal"); // 不调用 next
});
```

---

## 写自定义中间件的三种方式

类名一般以 `Middleware` 结尾，构造函数注入 `RequestDelegate` 以及单例/瞬态服务，核心方法是 `InvokeAsync`。

**内联匿名中间件**直接在 `Program.cs` 里写 Lambda，不用新建类。适合逻辑极简单（比如打一行日志）或者临时测试。注意它没法构造函数注入——委托不是 DI 容器实例化的，要拿服务只能闭包捕获，或者从 `context.RequestServices` 手动解析：

```csharp
app.Use(async (context, next) => 
{
    // 前置逻辑
    Console.WriteLine("请求进来了");
    
    // 手动解析 Scoped 服务（不推荐，但可行）
    var dbContext = context.RequestServices.GetRequiredService<MyDbContext>();
    
    await next(); // 调用下一个中间件
    
    // 后置逻辑
    Console.WriteLine("响应要出去了");
});
```

**基于约定的中间件类**是生产主流写法：写一个公开类，构造函数收 `RequestDelegate`，带个 `Invoke` 或 `InvokeAsync` 方法。关键在于这个类虽然由 DI 容器实例化，但生命周期是 Singleton，这是所有 DI 坑的根源：

```csharp
public class CustomMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<CustomMiddleware> _logger; // 瞬态/单例可构造注入

    public CustomMiddleware(RequestDelegate next, ILogger<CustomMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        // 核心逻辑
        await _next(context);
    }
}

// 注册：app.UseMiddleware<CustomMiddleware>();
```

**实现 `IMiddleware` 接口**是基于工厂的中间件。它最大的好处是解决了约定方式不能构造注入 Scoped 服务的痛点：

```csharp
// 1. 实现 IMiddleware 接口
public class FactoryActivatedMiddleware : IMiddleware
{
    private readonly MyDbContext _dbContext;  // Scoped 服务，直接构造注入！

    public FactoryActivatedMiddleware(MyDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task InvokeAsync(HttpContext context, RequestDelegate next)
    {
        // 业务逻辑，可直接使用 _dbContext
        await next(context);
    }
}
```

```csharp
// 2. 在 DI 容器中注册（必须！）
builder.Services.AddScoped<FactoryActivatedMiddleware>();

// 3. 在管道中使用（与之前完全一样）
app.UseMiddleware<FactoryActivatedMiddleware>();
```

原理上，`UseMiddleware<T>()` 会检查注册类型是否实现了 `IMiddleware`。如果是，就不走约定式激活，而是通过容器里的 `IMiddlewareFactory` 解析实例。中间件注册为 Scoped 或 Transient，按每个请求激活，Scoped 服务自然就能直接构造注入了。

不过它有个限制：工厂激活的中间件不支持在 `UseMiddleware<T>` 里传参数，这么写运行时会抛 `NotSupportedException`：

```csharp
// 这样写会报错！
app.UseMiddleware<FactoryActivatedMiddleware>(someOption);
```

要传配置，用 `IOptions<T>` 在构造函数里注入。

三种方式对比：

| 对比维度 | 内联匿名 (`app.Use`) | 约定类 (`UseMiddleware<T>`) | `IMiddleware` 接口 |
|---------|---------------------|----------------------------|----------------------|
| 实现方式 | Lambda 委托 | 鸭子类型（约定方法名） | 实现 `IMiddleware` 接口 |
| 是否由 DI 实例化 | 否 | 是（由 `ActivatorUtilities`） | 是（由 `IMiddlewareFactory`） |
| 实例生命周期 | 无 | Singleton（构造一次） | Scoped / Transient（每请求激活） |
| 构造函数能否注入 Scoped 服务 | N/A | 会报错 | 可以 |
| 能否传参给 `UseMiddleware<T>` | N/A | 支持 | 不支持，会抛异常 |
| 适用场景 | 极简临时逻辑 | 大部分生产场景 | 需要使用 Scoped 服务的中间件 |

我的经验是：需要注入 `DbContext`、`IOptionsSnapshot` 这种 Scoped 服务时就实现 `IMiddleware`，代码干净，也省得在 `InvokeAsync` 参数里塞一堆东西。记得先在 DI 里注册，也别想传参。

> "当我的自定义中间件需要注入 `DbContext`、`IOptionsSnapshot` 等 Scoped 服务时，我会选择实现 `IMiddleware` 接口。因为这种方式下中间件是按请求激活的，Scoped 服务可以直接在构造函数中注入，代码更简洁，也避免了在 `InvokeAsync` 方法中通过参数注入的写法。不过需要注意，这种方式必须先在 DI 容器中注册，而且不能通过 `UseMiddleware<T>` 传递参数。"

---

## 约定式中间件构造函数里注入 Scoped 会怎样

这是最经典的坑。这么写：

```csharp
public class BadMiddleware
{
    private readonly RequestDelegate _next;
    private readonly MyDbContext _dbContext; // 危险！

    public BadMiddleware(RequestDelegate next, MyDbContext dbContext)
    {
        _next = next;
        _dbContext = dbContext;
    }
}
```

应用启动后第一个请求进来，直接抛：

**`System.InvalidOperationException: Cannot resolve scoped service 'MyDbContext' from root provider.`**

原理是：`app.UseMiddleware<BadMiddleware>()` 内部通过 `ActivatorUtilities` 从 DI 容器解析构造函数参数。中间件在应用启动时就被注册了，由根服务提供者实例化，根作用域的生命周期等于应用生命周期。而 Scoped 服务被设计为每个请求一个实例，根作用域根本不拥有 Scoped 服务的实例。`ActivatorUtilities` 从根作用域里取 `MyDbContext` 时，容器发现这服务是 Scoped、当前作用域却是 Root，于是抛异常。

单例不能直接引用 Scoped，因为单例由根容器提供、生命周期和应用一样长，Scoped 每个请求新建、由请求子容器提供。强行注入根容器解析不了。正确做法是把 Scoped 服务放到 `InvokeAsync` 的参数里，框架会从当前请求作用域自动解析。

> "单例（Singleton）不能直接引用 Scoped 服务，因为单例由根容器提供，生命周期与应用同长；而 Scoped 服务每个请求新建一次，由请求子容器提供。若强行注入，根容器无法解析，会抛出 `InvalidOperationException`。正确做法是将 Scoped 服务注入到中间件的 `InvokeAsync` 方法参数中，由框架从当前请求作用域自动解析。"

---

## 扩展方法封装

`Program.cs` 想干净一点，就给中间件封个静态扩展方法：

```csharp
public static class CustomMiddlewareExtensions
{
    public static IApplicationBuilder UseCustomMiddleware(this IApplicationBuilder app)
    {
        return app.UseMiddleware<CustomMiddleware>();
    }
}

// Program.cs 中使用：app.UseCustomMiddleware();
```

---

## RequestDelegate 是什么

它是管道中下一个中间件的委托定义：`public delegate Task RequestDelegate(HttpContext context);`，负责把控制权从当前中间件传给下一个，是委托链的核心。

---

## 顺序为什么重要

管道按注册顺序执行，顺序错了不会编译报错，但功能会乱。标准推荐顺序（从外到内）：

```
UseExceptionHandler / UseDeveloperExceptionPage
→ UseHttpsRedirection
→ UseStaticFiles
→ UseRouting
→ UseCors
→ UseAuthentication
→ UseAuthorization
→ MapControllers / UseEndpoints
```

特别注意：`UseCors` 必须在 `UseRouting` 之后、`UseAuthorization` 之前，这样 CORS 预检请求才能精准匹配终结点。

---

## 洋葱模型和短路

请求按注册顺序正向穿过所有中间件到达终结点，响应按相反顺序流回来。代码体现就是 `await _next(context)` 之前处理请求，之后处理响应。

短路更简单——在中间件里不调 `await next()` 就行：

```csharp
if (!context.User.Identity.IsAuthenticated)
{
    context.Response.StatusCode = 401;
    return; // 短路
}
await _next(context);
```

---

## Build() 是分水岭

`builder.Build()` 之前用 `builder.Services` 注册服务；之后 ASP.NET Core 核心管道和 `IServiceProvider` 就固化了，再注册服务会抛异常。

---

## 中间件里 IOptionsSnapshot 为什么报错

`IOptionsSnapshot<T>` 是 Scoped 服务，中间件是 Singleton，构造函数里注入就冲突。解决办法是换成 `IOptionsMonitor<T>`（Singleton），或者把 `IOptionsSnapshot<T>` 放到 `InvokeAsync` 参数里。铁律：只有 `InvokeAsync` 的参数能注入 Scoped 服务，构造函数只允许 Singleton/Transient。

---

## 几个常用内置中间件

`UseStaticFiles` 提供 `wwwroot` 下的静态文件。它要放在 `UseRouting` 之前，最好放管道最前面——这样静态文件请求直接短路，跳过认证、日志这些没必要的中间件，性能好得多。

异常处理：`UseDeveloperExceptionPage()` 只在开发环境用，显示详细堆栈；`UseExceptionHandler("/Error")` 生产环境跳自定义错误页；也可以内联写 `app.UseExceptionHandler(errorApp => { ... })`。

认证授权：`UseAuthentication()` 验证身份（解析 Cookie/JWT），`UseAuthorization()` 应用策略和角色权限。必须在 `UseRouting` 之后、`MapControllers` 之前。

CORS 的位置：

```csharp
builder.Services.AddCors(options => { /* 配置策略 */ });
app.UseRouting();
app.UseCors("MyPolicy"); // 正确位置：Routing 之后，Auth 之前
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
```

HTTPS 和转发头：`UseHttpsRedirection()` 强制跳 HTTPS。反向代理（Nginx/IIS）场景必须用 `UseForwardedHeaders`，从 `X-Forwarded-For` 头还原真实客户端 IP，否则拿到的是代理内网 IP。

限流（.NET 7+）：内置 `UseRateLimiter()`，可以按 IP、用户或并发数限制请求频率。

---

## Map、MapWhen、UseWhen 的区别

`Map` 按路径前缀硬匹配：

```csharp
app.Map("/api", branch => {
    branch.UseMiddleware<ApiMiddleware>();
});
```

`MapWhen` 按条件动态匹配：

```csharp
app.MapWhen(ctx => ctx.Request.Query.ContainsKey("token"), branch => { ... });
```

注意分支里的中间件只对该分支生效，分支是独立子管道。

`MapWhen` 和 `UseWhen` 的区别容易混：`MapWhen` 会分支管道，分支里的中间件执行完不回主管道；`UseWhen` 只是有条件地执行一个中间件，执行完还回主管道继续走后面的中间件。

---

## Kestrel 在哪一层

Kestrel 是 ASP.NET Core 的跨平台 Web 服务器，请求进入应用的第一站。它监听端口，把 HTTP 请求封装成 `HttpContext`，然后交给中间件管道处理。

---

## 中间件和后台服务怎么协作

中间件和 `IHostedService`/`BackgroundService` 是独立互补的：中间件处理每个请求，后台服务跑长时任务（比如消费消息队列）。常见的协作模式是：中间件把耗时任务入队，后台服务异步消费；或者后台服务更新缓存，中间件读缓存响应请求。

---

## 中间件和过滤器的区别

| 对比维度 | 中间件 (Middleware) | 过滤器 (Filter) |
|---------|-------------------|----------------|
| 作用层级 | 全局管道（底层） | MVC 控制器层（上层） |
| 适用场景 | 跨领域横切关注点（日志、异常、跨域、限流） | 控制器逻辑（模型验证、Action 拦截、结果格式化） |
| 能否访问路由数据 | 只能操作 `HttpContext` | 可访问 `ActionContext`、`ModelState`、路由参数 |
| 执行时机 | 终结点执行前/后 | 更精细（Action 执行前/后、结果执行前/后） |

跟传统 ASP.NET 的 `HttpModule` 比：`HttpModule` 基于 IIS 生命周期的事件订阅，中间件基于 `RequestDelegate` 委托链；`HttpModule` 顺序受 IIS 事件机制影响很复杂，中间件顺序完全由代码注册顺序决定；`HttpModule` 绑死 IIS 和 Windows，中间件跨平台。

---

## 终止 vs 非终止中间件

| 类型 | 是否调用 `next` | 代表方法 |
|------|---------------|---------|
| 非终止 | 是 | `Use`, `UseMiddleware` |
| 终止 | 否 | `app.Run(委托)` |

---

## 容易踩的坑

| 序号 | 避坑点 | 正确理解 |
|------|--------|----------|
| 1 | `app.Run()` 无参当中间件用 | `app.Run` 必须传 `RequestDelegate` 委托；无参是 `WebApplication` 的启动方法，概念别混 |
| 2 | 中间件构造函数注入 Scoped 服务 | Scoped 服务（如 DbContext）必须在 `InvokeAsync` 参数中注入 |
| 3 | CORS 放在 `UseRouting` 之前 | 标准顺序：`UseRouting` → `UseCors` → `UseAuthentication` → `UseAuthorization` |
| 4 | `Map` 分支与主管道混淆 | `Map`/`MapWhen` 创建独立分支，分支内的中间件不影响主管道 |
| 5 | 把 `UseWhen` 当成 `MapWhen` | `UseWhen` 条件执行后回归主管道；`MapWhen` 分支执行后不回归 |

---

## 小结

中间件是 ASP.NET Core 请求管道的骨架，搞懂它就搞懂了整个框架的请求处理流程。记住三件事：注册顺序就是执行顺序，也是洋葱的外层到内层；单例中间件不能构造注入 Scoped 服务，要放 `InvokeAsync` 参数里；`return` 随时能短路管道，`Map` 和 `MapWhen` 能拆出独立子管道。
