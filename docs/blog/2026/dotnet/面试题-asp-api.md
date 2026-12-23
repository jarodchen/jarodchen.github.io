---
date: 2026-05-07T16:19:00
banner: /images/aspnetcore1.webp
title: ASP.NET Core 面试题 Web API
description: 系统梳理 ASP.NET Core 构建 RESTful API 的核心知识点，涵盖路由、模型绑定、版本管理、内容协商、安全、测试及性能优化等。
category: .NET Core
categories:
  - 后端开发
  - 面试题
tags:
  - aspnetcore
  - 进阶
  - 梳理
---

# ASP.NET Core 面试题 Web API

刚工作那会儿我写接口，URL 叫 `/api/GetUsers`，参数全塞在 query string 里，返回状态码永远是 200，错误信息也装在 200 的 body 里。前端同事骂了我半年，说这接口根本没法维护。后来才知道，这一套全是反着 REST 写的。

---

## REST 是个什么东西

REST（表述性状态转移）是 Roy Fielding 在 2000 年博士论文里提的一种架构风格。它不是协议，就是一组设计约束：

| 约束 | 说明 |
|------|------|
| 客户端-服务器 | 关注点分离，客户端负责 UI，服务器负责数据存储和业务逻辑 |
| 无状态 | 每个请求必须包含所有必要信息，服务器不保存客户端上下文 |
| 可缓存 | 响应应标明是否可缓存，以提高性能 |
| 分层系统 | 客户端不应关心它直接连接的是最终服务器还是中间代理 |
| 统一接口 | 统一的资源操作方式（URI + HTTP 方法 + 状态码） |
| 按需代码（可选） | 服务器可向客户端返回可执行代码（如 JavaScript） |

落到实践上，核心就几条。

第一，用 HTTP 方法表达操作：

| HTTP 方法 | 操作 | 幂等性 | 安全性 | 说明 |
|-----------|------|--------|--------|------|
| `GET` | 查询资源 | 是 | 是 | 不应修改服务器状态 |
| `POST` | 创建资源 | 否 | 否 | 非幂等，多次创建会产生多个资源 |
| `PUT` | 全量更新 | 是 | 否 | 幂等，相同请求多次执行结果一致 |
| `PATCH` | 部分更新 | 否 | 否 | 非幂等（取决于实现），RFC 5789 |
| `DELETE` | 删除资源 | 是 | 否 | 幂等，删除不存在的资源返回 404 |

所谓幂等，就是同一个请求重复执行多次，结果一样。`PUT` 不管调多少次，资源最终状态都一致。

第二，URI 用名词表示资源，别写 RPC 风格：

```
好的设计
GET    /api/users              → 查询用户列表
GET    /api/users/{id}         → 查询单个用户
POST   /api/users              → 创建用户
PUT    /api/users/{id}         → 更新用户
DELETE /api/users/{id}         → 删除用户

不好的设计（RPC 风格）
GET    /api/GetUsers
POST   /api/CreateUser
POST   /api/UpdateUser
```

第三，状态码要用对：

| 状态码 | 含义 | 使用场景 |
|--------|------|----------|
| `200 OK` | 成功 | GET、PUT、PATCH 成功 |
| `201 Created` | 资源已创建 | POST 成功创建资源，应返回 `Location` 头 |
| `204 No Content` | 成功但无返回体 | DELETE 成功 |
| `400 Bad Request` | 请求无效 | 参数验证失败 |
| `401 Unauthorized` | 未认证 | 缺少或无效的认证凭证 |
| `403 Forbidden` | 无权限 | 已认证但无权访问 |
| `404 Not Found` | 资源不存在 | URI 对应的资源不存在 |
| `409 Conflict` | 资源冲突 | 并发冲突、唯一键冲突 |
| `500 Internal Server Error` | 服务器错误 | 未预期的服务端异常 |

第四，每个请求自包含全部信息，认证令牌（比如 JWT）每个请求都得带。

第五，HATEOAS（超媒体驱动）是可选项，在响应里带上相关资源的链接，客户端顺着链接就能发现 API 的能力：

```json
{
    "id": 1,
    "name": "Product A",
    "links": [
        { "rel": "self", "href": "/api/products/1" },
        { "rel": "reviews", "href": "/api/products/1/reviews" }
    ]
}
```

> "REST 是一种架构风格而非协议，其核心是资源导向。我设计 RESTful API 时，会遵循：使用名词作为 URI、通过 HTTP 方法表达操作意图、合理使用状态码、保持无状态通信。在 ASP.NET Core 中，结合 `[ApiController]`、`[Route]` 特性和强类型 `ActionResult<T>` 可以很好地实现这些原则。"

---

## [ApiController] 帮你省了什么

`[ApiController]` 是 ASP.NET Core 2.1 引入的，专为 API 控制器设计，一堆默认行为都自动开了。API 控制器建议都挂上：

```csharp
[ApiController]
[Route("api/[controller]")]
public class UsersController : ControllerBase
{
    // ...
}
```

它帮你干的第一件事是自动模型验证。控制器执行前自动检查 `ModelState`，验证失败直接返回 400，不用再手写 `if (!ModelState.IsValid)`：

```csharp
// 以前要这么写
[HttpPost]
public IActionResult Create(User user)
{
    if (!ModelState.IsValid)  // [ApiController] 已自动处理
    {
        return BadRequest(ModelState);
    }
    // ...
}

// 现在验证失败，请求根本进不了这个方法
[HttpPost]
public IActionResult Create(User user)
{
    // 业务逻辑
}
```

第二件事是自动推断参数来源：

| 参数类型 | 默认绑定来源 | 示例 |
|---------|------------|------|
| 简单类型（int, string, bool 等） | `[FromQuery]` 或 `[FromRoute]` | `int id` |
| 复杂类型（自定义类） | `[FromBody]` | `User user` |
| `IFormFile` | `[FromForm]` | `IFormFile file` |
| 特殊类型（CancellationToken 等） | 框架自动注入 | `CancellationToken ct` |

```csharp
[ApiController]
[Route("api/[controller]")]
public class ProductsController : ControllerBase
{
    // id → 从路由或查询字符串自动绑定
    [HttpGet("{id}")]
    public IActionResult Get(int id) { ... }
    
    // product → 从请求体 JSON 自动绑定
    [HttpPost]
    public IActionResult Create(Product product) { ... }
}
```

不过自动推断也有坑：复杂类型同时从多个来源绑定时容易歧义。复杂场景下还是显式标 `[FromXxx]` 比较稳。

第三件事是标准化错误响应。验证失败返回 `ProblemDetails` 格式（RFC 7807），客户端可以统一解析：

```json
{
    "type": "https://tools.ietf.org/html/rfc7231#section-6.5.1",
    "title": "One or more validation errors occurred.",
    "status": 400,
    "traceId": "00-abc123...",
    "errors": {
        "Email": ["邮箱格式不正确"],
        "Age": ["年龄必须在 18~60 岁之间"]
    }
}
```

第四件事是限制 `[FromBody]` 参数最多一个，避免以前多个复杂参数从同一请求体绑定的混乱。

典型写法是 `[ApiController]` + `ControllerBase` + `ActionResult<T>` 三件套：

```csharp
[ApiController]
[Route("api/[controller]")]
public class UsersController : ControllerBase
{
    [HttpPost]
    public ActionResult<User> Create(User input)
    {
        // 验证失败会自动返回 400，代码更简洁
        return CreatedAtAction(nameof(GetUser), new { id = input.Id }, input);
    }

    [HttpGet("{id}")]
    public ActionResult<User> GetUser(int id)
    {
        var user = new User { Id = id, Name = "Alice" };
        return Ok(user);
    }
}
```

---

## 路由怎么写

Web API 推荐用属性路由，而不是传统的集中式路由：

```csharp
[ApiController]
[Route("api/[controller]")]  // [controller] 替换为控制器名（去掉 Controller 后缀）
public class ProductsController : ControllerBase
{
    [HttpGet]  // GET api/products
    public IActionResult GetAll() => Ok(new[] { new { Id = 1 } });
    
    [HttpGet("{id:int}")]  // GET api/products/5
    public IActionResult GetById(int id) => Ok(new { Id = id });
}
```

模板语法记这些就够：

| 语法 | 说明 | 示例 |
|------|------|------|
| `{参数}` | 基本占位符 | `/products/{id}` → `/products/5` |
| `{参数:类型}` | 类型约束 | `/products/{id:int}` → 仅匹配整数 |
| `{参数?}` | 可选参数 | `/products/{id?}` → 可省略 |
| `{参数=默认值}` | 默认值 | `/products/{page=1}` → 默认 1 |
| `{*参数}` | 捕获所有 | `/files/{*path}` → 匹配剩余路径 |
| `[controller]` | 控制器名占位符 | 自动替换为 `ProductsController` → `Products` |
| `[action]` | 操作名占位符 | 自动替换为方法名 `GetById` |

常用的类型约束：

| 约束 | 说明 | 示例 |
|------|------|------|
| `int` | 整数 | `{id:int}` |
| `bool` | 布尔值 | `{active:bool}` |
| `datetime` | 日期时间 | `{date:datetime}` |
| `decimal` | 小数 | `{price:decimal}` |
| `guid` | GUID | `{id:guid}` |
| `long` | 长整数 | `{id:long}` |
| `minlength(n)` | 最小长度 | `{name:minlength(3)}` |
| `maxlength(n)` | 最大长度 | `{name:maxlength(20)}` |
| `length(n,m)` | 长度范围 | `{name:length(3,20)}` |
| `regex(表达式)` | 正则匹配 | `{id:regex(^[a-zA-Z0-9]+$)}` |

集中式路由也还能用：

```csharp
app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");
```

对应的 URL 是 `/Products/Get/5`。Web API 用属性路由更灵活直观，传统 MVC 页面可以集中路由和属性路由混着用。路由匹配本身不区分大小写，但 REST 社区一般统一用小写 URI。

---

## API 版本管理

版本管理让接口演进时保持向后兼容，用 `Microsoft.AspNetCore.Mvc.Versioning` 包实现：

```bash
dotnet add package Microsoft.AspNetCore.Mvc.Versioning
```

```csharp
services.AddApiVersioning(options =>
{
    options.ReportApiVersions = true;  // 响应头返回支持的版本
    options.AssumeDefaultVersionWhenUnspecified = true;
    options.DefaultApiVersion = new ApiVersion(1, 0);
    
    // 支持多种版本读取方式
    options.ApiVersionReader = ApiVersionReader.Combine(
        new HeaderApiVersionReader("X-API-Version"),
        new QueryStringApiVersionReader("api-version")
    );
});
```

四种读法和详细配置在《API 版本控制》那篇里写过了，这里不重复。控制器里的用法大致是：

```csharp
[ApiController]
[Route("api/v{version:apiVersion}/[controller]")]
public class ProductsController : ControllerBase
{
    [HttpGet]
    public IActionResult Get(ApiVersion version) { ... }
}

// 或使用 [ApiVersion] 特性
[ApiVersion("1.0")]
[ApiVersion("2.0")]
[Route("api/[controller]")]
public class ProductsController : ControllerBase
{
    [HttpGet, MapToApiVersion("1.0")]
    public IActionResult GetV1() { ... }
    
    [HttpGet, MapToApiVersion("2.0")]
    public IActionResult GetV2() { ... }
}
```

---

## 内容协商

内容协商就是根据客户端的 `Accept` 头返回不同格式。默认只支持 JSON（基于 `System.Text.Json`），客户端要 XML 就不给，默认还是回 JSON。

```csharp
services.AddControllers()
    .AddXmlSerializerFormatters();  // 使用 XmlSerializer
    // 或 .AddXmlDataContractSerializerFormatters();  // 使用 DataContractSerializer
```

想严格一点，不支持的格式直接回 406：

```csharp
services.AddControllers(options =>
{
    options.ReturnHttpNotAcceptable = true;  // 不支持时返回 406
});
```

效果是：

```
GET /api/products/1
Accept: application/json    → 返回 JSON
Accept: application/xml     → 返回 XML
Accept: text/plain          → 返回 406（如果配置了严格模式）
```

序列化器怎么选：

| 序列化器 | 使用方式 | 特点 |
|---------|---------|------|
| `System.Text.Json` | 默认 | 性能好，.NET Core 3.0+ 默认 |
| `Newtonsoft.Json` | `AddNewtonsoftJson()` | 功能丰富，兼容性好 |
| `XmlSerializer` | `AddXmlSerializerFormatters()` | 传统 XML 序列化器 |
| `DataContractSerializer` | `AddXmlDataContractSerializerFormatters()` | 支持 `[DataContract]` 特性控制 |

---

## 参数从哪来

ASP.NET Core 支持从多种来源绑定参数，用特性显式指定：

```csharp
[ApiController]
[Route("api/[controller]")]
public class OrdersController : ControllerBase
{
    [HttpPost("{id}")]
    public IActionResult Update(
        [FromRoute] int id,                    // 路由：/api/orders/5
        [FromQuery] string status,             // 查询字符串：?status=paid
        [FromBody] OrderUpdateRequest request, // 请求体 JSON
        [FromHeader] string authorization,     // 请求头：Authorization: Bearer xxx
        [FromForm] IFormFile file)             // 表单文件
    {
        // ...
    }
}
```

默认推断规则：

| 参数类型 | 默认来源 | 说明 |
|---------|---------|------|
| 简单类型（int, string, bool, DateTime 等） | `[FromQuery]` / `[FromRoute]` | 优先从路由，其次查询字符串 |
| 复杂类型（自定义类） | `[FromBody]` | JSON 请求体 |
| `IFormFile` | `[FromForm]` | 表单文件上传 |
| `CancellationToken`, `HttpContext` | 框架自动注入 | 不需要指定来源 |

复杂场景显式标注来源，可读性更好，也避免歧义。

---

## 大文件上传下载

小文件（28MB 以下）直接用 `IFormFile`：

```csharp
[HttpPost("upload")]
public async Task<IActionResult> Upload(IFormFile file)
{
    // 文件已加载到内存/临时文件
    using var stream = file.OpenReadStream();
    // 处理...
}
```

GB 级大文件就得流式上传，不然内存直接爆：

```csharp
[HttpPost("large-upload")]
[DisableFormValueModelBinding]  // 禁用模型绑定缓冲
public async Task<IActionResult> LargeUpload(CancellationToken ct)
{
    var request = HttpContext.Request;
    if (!request.HasFormContentType)
        return BadRequest("仅支持表单上传");

    var boundary = request.GetMultipartBoundary();
    var reader = new MultipartReader(boundary, request.Body);
    
    while (await reader.ReadNextSectionAsync(ct) is MultipartSection section)
    {
        if (string.IsNullOrEmpty(section.ContentDisposition))
            continue;
        
        using var stream = section.Body;
        // 流式处理：每次读取一块写入磁盘/云存储
        await ProcessStreamAsync(stream, ct);
    }
    
    return Ok();
}
```

几个注意点：用 `FormOptions.MultipartBodyLengthLimit` 控制最大上传大小；禁用默认缓冲，别让整个文件进内存；生产环境最好做分块上传加断点续传。

下载也一样，大文件用流：

```csharp
[HttpGet("download/{id}")]
public async Task<IActionResult> Download(string id)
{
    var filePath = Path.Combine("files", id);
    if (!System.IO.File.Exists(filePath))
        return NotFound();
    
    // FileStreamResult 流式返回，不加载到内存
    var stream = System.IO.File.OpenRead(filePath);
    var contentType = "application/octet-stream";
    return File(stream, contentType, Path.GetFileName(filePath));
}
```

| 下载场景 | 推荐方式 | 说明 |
|---------|---------|------|
| 小文件（< 10MB） | `File(byte[], contentType, fileName)` | 一次性加载到内存 |
| 大文件（> 10MB） | `File(Stream, contentType, fileName)` | 流式写出 |
| 支持断点续传 | 实现 `Range` 请求 | 返回 `206 Partial Content` |

---

## 全局异常处理

开发和生产要区别对待：

```csharp
if (app.Environment.IsDevelopment())
{
    app.UseDeveloperExceptionPage();  // 开发环境：显示详细堆栈
}
else
{
    app.UseExceptionHandler("/error"); // 生产环境：返回友好错误
}
```

生产环境想统一返回 ProblemDetails（RFC 7807），可以这么写：

```csharp
app.UseExceptionHandler(errorApp =>
{
    errorApp.Run(async context =>
    {
        var feature = context.Features.Get<IExceptionHandlerFeature>();
        var ex = feature?.Error;

        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
        context.Response.ContentType = "application/problem+json";

        var problem = new ProblemDetails
        {
            Status = 500,
            Title = "An unexpected error occurred",
            Detail = "Please contact support with the trace ID",
            Instance = context.Request.Path
        };
        problem.Extensions["traceId"] = context.TraceIdentifier;

        await context.Response.WriteAsJsonAsync(problem);
    });
});
```

返回示例：

```json
{
    "type": "about:blank",
    "title": "An unexpected error occurred",
    "status": 500,
    "detail": "Please contact support with the trace ID",
    "instance": "/api/products",
    "traceId": "00-abc123def456-789"
}
```

异常处理中间件要放在管道前部（`UseRouting` 之前），才能兜住后面所有中间件的异常。

---

## 状态码怎么返回

| 状态码 | 方法 | 使用场景 |
|--------|------|----------|
| `200 OK` | `return Ok(data)` | GET 成功返回数据 |
| `201 Created` | `return CreatedAtAction(nameof(Get), new { id }, data)` | POST 创建成功，带 Location |
| `204 No Content` | `return NoContent()` | PUT/DELETE 成功但无返回体 |
| `400 Bad Request` | `return BadRequest(message)` | 参数验证失败 |
| `401 Unauthorized` | `[Authorize]` 自动触发 | 未认证（缺少/无效令牌） |
| `403 Forbidden` | `[Authorize(Roles="...")]` 自动触发 | 已认证但无权限 |
| `404 Not Found` | `return NotFound()` | 资源不存在 |
| `409 Conflict` | `return Conflict()` | 并发冲突、唯一键冲突 |
| `412 Precondition Failed` | `return StatusCode(412)` | ETag/If-Match 不满足 |

常用写法：

```csharp
// 200 OK
return Ok(result);

// 201 Created
return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);

// 204 No Content
return NoContent();

// 400 Bad Request（自动包含验证错误）
return ValidationProblem(ModelState);
// 或
return BadRequest("参数无效");

// 404 Not Found
return NotFound();

// 409 Conflict
return Conflict(new { message = "资源名称已存在" });

// 412 Precondition Failed
return StatusCode(StatusCodes.Status412PreconditionFailed);
```

---

## `ActionResult<T>` 还是 `IActionResult`

| 对比维度 | `ActionResult<T>` | `IActionResult` |
|---------|-------------------|-----------------|
| 类型安全性 | 强类型，返回类型明确 | 弱类型，可返回任意内容 |
| Swagger/OpenAPI | 自动推断返回类型 | 需要 `[Produces]` 特性辅助 |
| 灵活性 | 中等，适合单一类型 | 高，适合多类型混合 |
| 可读性 | 返回类型清晰 | 类型不够明确 |
| 适用场景 | 简单 CRUD API | 复杂逻辑、多种返回类型 |

```csharp
// ActionResult<T>：类型明确，Swagger 自动生成 200 和 404
[HttpGet("{id}")]
public ActionResult<Product> Get(int id)
{
    var product = _service.Find(id);
    if (product == null) return NotFound();
    return Ok(product);
}

// IActionResult：需要额外特性标注返回类型
[HttpGet("{id}")]
[ProducesResponseType(typeof(Product), 200)]
[ProducesResponseType(404)]
public IActionResult Get(int id)
{
    var product = _service.Find(id);
    if (product == null) return NotFound();
    return Ok(product);
}
```

简单 CRUD 用 `ActionResult<T>`，文档自动生成更省事；可能返回多种类型的复杂场景用 `IActionResult`。

---

## 异步 API

ASP.NET Core 对异步 I/O 是一等支持。`async/await` 等待 I/O 的时候，线程释放回线程池，并发吞吐就上去了：

```csharp
[HttpGet("{id:int}")]
public async Task<ActionResult<Product>> GetAsync(int id, CancellationToken ct)
{
    // 数据库/HTTP/文件 I/O → 使用异步 API
    var product = await _repo.GetAsync(id, ct);
    if (product == null) return NotFound();
    return Ok(product);
}
```

原则就几条：

| 原则 | 说明 |
|------|------|
| I/O 场景用异步 | 数据库查询、HTTP 调用、文件读写 → 使用 `async/await` |
| CPU 场景用同步 | 纯计算操作 → 使用同步方法 |
| 避免阻塞 | 不要用 `.Result`、`.Wait()`、`Task.Run()` 包装 I/O |
| 传递取消令牌 | 将 `CancellationToken` 传递给所有可取消的操作 |

两个常见反模式别踩：

```csharp
// 反模式：同步阻塞异步方法
[HttpGet]
public IActionResult Get()
{
    var data = _repo.GetAsync().Result;  // 阻塞线程
    return Ok(data);
}

// 反模式：异步无 I/O（无意义）
[HttpGet]
public async Task<IActionResult> Get()
{
    var data = await Task.FromResult(ComputeData());  // CPU 计算包了异步壳
    return Ok(data);
}
```

---

## CORS

CORS 是浏览器的安全策略，服务器声明哪些来源能访问自己：

```csharp
// 1. 注册 CORS 服务
services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", builder =>
        builder.WithOrigins("https://frontend.com")  // 只允许指定域
               .AllowAnyHeader()
               .AllowAnyMethod()
               .AllowCredentials());  // 允许携带 Cookie
});

// 2. 启用 CORS
app.UseCors("AllowFrontend");
```

安全上记住几条：只开放必要的域名、方法和头；`.AllowAnyOrigin()` 和 `.AllowCredentials()` 不能同时用，运行时会报错；开发用宽松策略，生产用严格策略。

---

## 限流

.NET 8 之前 ASP.NET Core 没有内置限流，一般用 AspNetCoreRateLimit 这种第三方库，或者在 YARP、Azure API Management 网关层做。

.NET 8 开始内置了：

```csharp
// 配置限流
services.AddRateLimiter(options =>
{
    options.AddFixedWindowLimiter("fixed", opt =>
    {
        opt.PermitLimit = 5;               // 每窗口最多 5 次请求
        opt.Window = TimeSpan.FromSeconds(10);
        opt.QueueProcessingOrder = QueueProcessingOrder.OldestFirst;
        opt.QueueLimit = 2;                // 排队等待的请求数
    });
    
    options.AddSlidingWindowLimiter("sliding", opt =>
    {
        opt.PermitLimit = 10;
        opt.Window = TimeSpan.FromSeconds(30);
        opt.SegmentsPerWindow = 3;         // 滑动窗口段数
    });
});

// 启用限流中间件
app.UseRateLimiter();
```

四种策略：

| 策略 | 说明 | 适用场景 |
|------|------|----------|
| `FixedWindowLimiter` | 固定窗口，窗口期结束后重置 | 简单限流，每 10 秒 5 次 |
| `SlidingWindowLimiter` | 滑动窗口，更平滑 | 需要更均匀的限流 |
| `TokenBucketLimiter` | 令牌桶，允许突发 | 允许短时间突发流量 |
| `ConcurrencyLimiter` | 并发限制 | 限制同时处理的请求数 |

---

## Swagger 文档

用 Swashbuckle.AspNetCore 或 NSwag 自动生成 OpenAPI 文档：

```csharp
// 1. 安装：dotnet add package Swashbuckle.AspNetCore

// 2. 配置
services.AddEndpointsApiExplorer();
services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "My API",
        Version = "v1",
        Description = "示例 API 文档"
    });
    
    // 添加 JWT 认证支持
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "JWT Authorization header using the Bearer scheme.",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.Http,
        Scheme = "bearer"
    });
});

// 3. 启用
app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "My API v1");
});
```

---

## 怎么测

单元测试验证控制器逻辑，依赖用 Mock 替代：

```csharp
[Fact]
public void Get_ValidId_ReturnsOk()
{
    // Arrange
    var mockRepo = new Mock<IProductRepository>();
    mockRepo.Setup(r => r.Get(1)).Returns(new Product { Id = 1, Name = "Book" });
    var controller = new ProductsController(mockRepo.Object);
    
    // Act
    var result = controller.Get(1) as OkObjectResult;
    
    // Assert
    Assert.NotNull(result);
    Assert.Equal(200, result.StatusCode);
    var product = result.Value as Product;
    Assert.Equal("Book", product?.Name);
}
```

集成测试用 `WebApplicationFactory` 验证端到端行为：

```csharp
public class ProductsApiTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;

    public ProductsApiTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task GetProducts_ReturnsOk()
    {
        var response = await _client.GetAsync("/api/products");
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("Book", body);
    }
}
```

| 测试类型 | 目标 | 工具 | 特点 |
|---------|------|------|------|
| 单元测试 | 验证业务逻辑 | xUnit + Moq | 快、隔离、无外部依赖 |
| 集成测试 | 验证整体流程 | WebApplicationFactory | 接近真实环境，内存运行 |
| 端到端测试 | 验证完整系统 | Testcontainers + 真实数据库 | 最全面，耗时最长 |

命名一般用 `{MethodName}_{Scenario}_{ExpectedResult}`，比如 `GetUser_InvalidId_ReturnsNotFound`。

---

## 认证与授权

先分清两个词：认证（你是谁）和授权（你能干什么）。

| 术语 | 含义 | 关键问题 |
|------|------|----------|
| Authentication（认证） | 验证"你是谁" | 提供凭证（用户名/密码、令牌、证书） |
| Authorization（授权） | 决定"你能做什么" | 基于身份或角色的访问控制 |

JWT Bearer 的配置：

```csharp
services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = "your-issuer",
            ValidAudience = "your-audience",
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes("your-secret-key"))
        };
    });

app.UseAuthentication();
app.UseAuthorization();
```

端点上挂特性：

```csharp
// 要求登录
[Authorize]
public IActionResult Profile() { ... }

// 要求特定角色
[Authorize(Roles = "Admin")]
public IActionResult AdminPanel() { ... }

// 要求特定策略
[Authorize(Policy = "Scope.Read")]
public IActionResult GetData() { ... }
```

OAuth2/OIDC 的主流玩法：

| 授权方式 | 适用场景 | 说明 |
|---------|---------|------|
| 授权码流 + PKCE | SPA / 移动应用 | 最安全，推荐 |
| Client Credentials | 服务间调用 | 适用于后台 API 通信 |
| 隐式流 | 传统 SPA | 已被授权码流替代 |

常见身份提供方：IdentityServer4/Duende、Azure AD（Entra ID）、Auth0、Okta。

---

## 安全检查清单

生产环境强制 HTTPS + HSTS：

```csharp
app.UseHttpsRedirection();
app.UseHsts();  // 仅生产环境启用
```

CORS 按最小授权配：

```csharp
services.AddCors(o => o.AddPolicy("api", b =>
    b.WithOrigins("https://example.com")
     .WithMethods("GET", "POST", "PUT", "DELETE")
     .WithHeaders("Content-Type", "Authorization")
     .AllowCredentials()));  // 不能和 AllowAnyOrigin 同时使用
```

CSRF 这块：JWT/Bearer 认证一般不用（令牌放在 Header，不受 Cookie 自动发送影响）；Cookie 认证要开：

```csharp
[ValidateAntiForgeryToken]  // 用于 Cookie 认证的 Action
public IActionResult Submit() { ... }
```

整体过一遍：

| 项目 | 建议 |
|------|------|
| 传输安全 | 生产环境强制 HTTPS + HSTS |
| 认证 | 使用 JWT Bearer 或 OAuth2/OIDC |
| 授权 | 基于角色/策略，最小权限原则 |
| CORS | 只允许受信任来源，禁止 `AllowAnyOrigin` + `AllowCredentials` 组合 |
| 敏感数据 | 不在日志、响应或 URL 中暴露敏感信息 |
| 输入验证 | 使用数据注解验证，防止注入攻击 |

---

## DTO 和对象映射

为什么要 DTO？直接把数据库实体吐出去会有一堆问题：

| 问题 | DTO 的解决方案 |
|------|---------------|
| 暴露数据库实体 | 隐藏敏感字段（密码、内部 ID 等） |
| 传输过多数据 | 只返回客户端需要的字段 |
| API 变更影响大 | 实体变更不影响 API 合约 |
| 循环引用 | 扁平化结构，避免循环引用问题 |

AutoMapper 的用法：

```csharp
// 1. 配置映射（通常在 Profile 中）
public class ProductProfile : Profile
{
    public ProductProfile()
    {
        CreateMap<Product, ProductDto>()
            .ForMember(dest => dest.FullName, 
                       opt => opt.MapFrom(src => src.Name + " (" + src.Code + ")"));
        CreateMap<CreateProductDto, Product>();
    }
}

// 2. 注册
services.AddAutoMapper(typeof(Program));

// 3. 使用
public class ProductsController : ControllerBase
{
    private readonly IMapper _mapper;
    
    [HttpGet]
    public ActionResult<IEnumerable<ProductDto>> Get()
    {
        var products = _productService.GetAll();
        return Ok(_mapper.Map<IEnumerable<ProductDto>>(products));
    }
}
```

替代方案：

| 方案 | 适用场景 | 说明 |
|------|---------|------|
| AutoMapper | 复杂映射、大量对象 | 配置灵活，社区成熟 |
| 手动映射 | 简单场景 | 性能最好，最可控 |
| Mapster | 高性能需求 | 性能优于 AutoMapper，配置方式简洁 |
| 表达式树映射 | 动态映射 | 灵活但实现复杂 |

---

## 版本兼容的坑

| 陷阱 | 后果 | 解决方案 |
|------|------|----------|
| 破坏性变更 | 客户端报错 | 新增版本而非修改 |
| 立即下线旧版本 | 客户端无法升级 | 提供过渡期，标记弃用 |
| 文档未更新 | 客户端使用错误 | 同步更新 Swagger/OpenAPI |
| 客户端未升级 | 调用失败 | 提供迁移指南和版本通知 |

```csharp
// 标记弃用
[ApiVersion("1.0")]
[ApiVersion("2.0", Deprecated = true)]  // 标记为弃用
public class ProductsController : ControllerBase
{
    // 响应头会返回 api-deprecated-versions: 2.0
}
```

记住四条：不改已有字段的名称、类型或语义；合约变更开新版本；旧版本标记弃用并给出下线时间；Swagger 文档跟版本同步更新。

---

## 乐观并发控制

乐观并发的思路是：假设冲突少，用版本号或时间戳检测数据有没有被别人改过。

EF Core + RowVersion：

```csharp
public class Product
{
    public int Id { get; set; }
    public string Name { get; set; }
    public decimal Price { get; set; }
    public byte[] RowVersion { get; set; }  // 必须为 byte[]
}

protected override void OnModelCreating(ModelBuilder modelBuilder)
{
    modelBuilder.Entity<Product>()
        .Property(p => p.RowVersion)
        .IsRowVersion();  // 标记为并发令牌
}

// 更新时，EF Core 会在 WHERE 子句中包含 RowVersion
// 如果 RowVersion 不匹配，抛出 DbUpdateConcurrencyException
try
{
    await _context.SaveChangesAsync();
}
catch (DbUpdateConcurrencyException ex)
{
    // 处理并发冲突
    return Conflict("数据已被其他用户修改，请刷新后重试");
}
```

Web API 层用 ETag 配合：

```csharp
[HttpGet("{id}")]
public IActionResult Get(int id)
{
    var product = _service.Get(id);
    if (product == null) return NotFound();
    
    // 生成 ETag
    var etag = $"\"v1-{product.RowVersion}\"";
    Response.Headers.ETag = etag;
    return Ok(product);
}

[HttpPut("{id}")]
public IActionResult Update(int id, [FromBody] Product input)
{
    // 客户端发送 If-Match: "v1-xxx"
    var ifMatch = Request.Headers.IfMatch.ToString();
    // 验证 ETag 是否匹配
    if (!VerifyETag(id, ifMatch))
        return StatusCode(StatusCodes.Status412PreconditionFailed);
    
    // 执行更新...
}
```

并发冲突相关的状态码：

| 状态码 | 场景 |
|--------|------|
| `409 Conflict` | RowVersion 不匹配，并发冲突 |
| `412 Precondition Failed` | ETag/If-Match 条件不满足 |
| `428 Precondition Required` | 客户端必须提供条件头（RFC 6585） |

---

## 容易踩的坑

| 序号 | 常见错误 | 正确理解 |
|------|-----------|-----------|
| 1 | 认为 REST 是协议 | REST 是一种架构风格，不是协议 |
| 2 | `GET` 请求修改数据 | GET 应只读，不应产生副作用 |
| 3 | 所有 API 返回 200 OK | 使用合适的 HTTP 状态码表达结果语义 |
| 4 | 忘记加 `[ApiController]` | API 控制器应始终使用此特性以获得默认行为 |
| 5 | 忽略内容协商 | 根据 `Accept` 头返回不同格式 |
| 6 | 大文件上传到内存 | 使用流式处理，避免 OOM |
| 7 | 不处理并发冲突 | 使用 RowVersion/ETag 检测并发修改 |
| 8 | 版本管理中直接修改旧版本 | 旧版本应保留，新版本新增 |
| 9 | 生产环境使用 `UseDeveloperExceptionPage` | 用 `UseExceptionHandler` 避免泄露敏感信息 |
| 10 | CORS 配置过于宽松 | 遵循最小授权原则 |

---

## 小结

Web API 这摊事，说到底就是三条：URI 用名词、HTTP 方法表达操作意图；状态码别偷懒全返 200；安全和性能一起抓（CORS 收紧、限流放好、并发控制做上）。剩下的 `[ApiController]` 和异步写法都是肌肉记忆，写多了自然就对了。
