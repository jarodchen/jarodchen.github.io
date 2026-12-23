---
date: 2026-05-07T16:19:00
banner: /images/aspnetcore1.webp
title: ASP.NET Core  面试题 MVC 与 Razor Pages
description: 系统梳理 ASP.NET Core 中 MVC 和 Razor Pages 的核心知识点，涵盖路由、模型绑定、验证、过滤器、视图组件等，附带面试避坑清单。
category: .NET Core
categories:
  - 后端开发
  - 面试题
tags:
  - aspnetcore
  - 进阶
  - 梳理
---

# ASP.NET Core  面试题 MVC 与 Razor Pages 

最早做后台管理系统的时候，我习惯了 MVC 一套打天下：控制器、视图、ViewModel 层层拆开。直到有回赶一个内部报销系统，页面全是增删改查，结果每个页面都要配一堆控制器和 action，样板代码写得人犯困。后来换成 Razor Pages，一个页面对一对文件，立马清静了。这篇把两套模型捋一遍。

---

## MVC 是什么

MVC（Model-View-Controller）是个老架构模式，把应用拆成三块：

| 组件 | 职责 | 示例 |
|------|------|------|
| Model（模型） | 封装数据与业务逻辑 | `User`、`Order` 类，DbContext |
| View（视图） | 负责 UI 渲染 | `Index.cshtml`，生成 HTML |
| Controller（控制器） | 处理请求，协调 Model 和 View | `HomeController`，接收输入、返回输出 |

核心好处是关注点分离，维护、测试、团队分工都方便。

一次请求的流向：

```
用户请求 → 路由 → 控制器 → 模型绑定/验证 → Action 执行 → 视图渲染 → 响应
```

ASP.NET Core MVC 跟老版 ASP.NET MVC 差别很大：

| 特性 | ASP.NET MVC（旧版） | ASP.NET Core MVC |
|------|-------------------|------------------|
| 平台 | 仅限 Windows / .NET Framework | 跨平台 (.NET Core/.NET 5+) |
| 依赖注入 | 需第三方容器或手动实现 | 内置依赖注入（一等公民） |
| MVC & Web API | 两套独立框架（`Controller` vs `ApiController`） | 已统一为一个管道，控制器可同时服务于 UI 和 API |
| 请求处理 | 基于 `System.Web` / HttpHandler | 基于中间件管道（Middleware） |
| 性能 | 较重，依赖 IIS | 轻量级，高性能（Kestrel） |
| 配置 | `Web.config`（XML） | `appsettings.json` + 强类型配置 |
| 部署 | IIS 为主 | Kestrel，自托管，容器化（Docker），跨平台部署 |
| 视图引擎 | 支持 Razor、WebForms（ASPX）、第三方引擎 | 仅内置 Razor，但可通过 `IViewEngine` 扩展 |

> "ASP.NET Core MVC 是经典 MVC 模式的现代化实现，它统一了 MVC 和 Web API 的编程模型，基于中间件管道处理请求，并原生集成依赖注入，性能更优、更轻量、更跨平台。"

---

## Razor Pages 又是什么

Razor Pages 是 ASP.NET Core 2.0 引入的基于页面的编程模型。每个页面由一对文件组成：`Index.cshtml` 是视图模板，`Index.cshtml.cs` 是 `PageModel` 类。可以理解成控制器加视图的轻量合并版，但更聚焦单个页面。

什么时候用哪个：

| 场景类型 | 推荐选择 | 原因 |
|---------|---------|------|
| CRUD 后台管理系统 | Razor Pages | 每个页面独立，代码内聚，样板代码少 |
| 表单驱动的 UI | Razor Pages | 使用 `[BindProperty]` 简化表单绑定 |
| 中小型项目，快速开发 | Razor Pages | 结构简单，上手快 |
| 大型复杂应用 | MVC | 控制器/视图分离更彻底，便于分层和复用 |
| 需要同时提供 API 和 UI | MVC | `Controller` 可同时返回 `View` 和 `JsonResult` |
| 团队协作，严格分层 | MVC | 职责边界清晰 |
| 需要复用视图逻辑 | MVC | 部分视图、视图组件在 MVC 中更成熟 |

Razor Pages 不是来替代 MVC 的，它长在 MVC 框架之上：

```
ASP.NET Core 框架
    └── ASP.NET Core MVC 框架
            ├── Controllers + Views（MVC 模式）
            └── Razor Pages（基于 MVC 框架的轻量级封装）
```

路由、模型绑定、过滤器、Razor 引擎这些底层设施两边完全共用。我的经验是：页面逻辑独立、不需要复杂控制器分层的，选 Razor Pages，代码更内聚；应用规模大、要严格分层或者同时出 Web UI 和 API 的，选 MVC。

---

## 路由怎么写

MVC 有两种路由。传统约定路由在 `Program.cs` 里配：

```csharp
app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");
```

`{controller=Home}` 默认控制器是 `HomeController`，`{action=Index}` 默认 action 是 `Index`，`{id?}` 是可选参数。

属性路由更常用，直接在控制器和 action 上标：

```csharp
[Route("api/[controller]")]
[ApiController]
public class ProductsController : ControllerBase
{
    [HttpGet("{id}")]
    public IActionResult GetProduct(int id) { ... }
    
    [HttpGet("search/{keyword}")]
    public IActionResult Search(string keyword) { ... }
}
```

用了 `[Route]` 特性的控制器优先走属性路由；没用的 action 还会回落到传统路由。Web API 一般属性路由，MVC 页面传统路由或者混着用。

Razor Pages 的路由默认按文件夹结构来：

| 文件路径 | 对应 URL |
|---------|----------|
| `/Pages/Index.cshtml` | `/` |
| `/Pages/Products/Index.cshtml` | `/Products` |
| `/Pages/Products/Edit.cshtml` | `/Products/Edit` |

想覆盖默认路由，在 `@page` 指令里写模板：

```cshtml
@page "/products/{id:int}"
@model Products.EditModel
```

这样 `/products/5` 就映射到这个页面。路由参数进 `PageModel` 的方式：

```csharp
public class EditModel : PageModel
{
    [BindProperty(SupportsGet = true)]
    public int Id { get; set; }
    
    public void OnGet()
    {
        // Id 会从路由中自动绑定
    }
}
```

---

## 控制器、Action 和视图

控制器继承 `Controller`（MVC）或 `ControllerBase`（Web API），命名以 `Controller` 结尾。Action 就是控制器里的公共方法，一般返回 `IActionResult` 或 `ActionResult<T>`，支持同步和异步：

```csharp
public class HomeController : Controller
{
    // 同步 Action
    public IActionResult Index()
    {
        return View();
    }
    
    // 异步 Action
    public async Task<IActionResult> Details(int id)
    {
        var item = await _service.GetByIdAsync(id);
        return View(item);
    }
}
```

常见返回值：

| 返回类型 | 方法示例 | 说明 |
| ------- | ------- | ---- |
| `ViewResult` | `View()`、`View(model)` | 返回 Razor 视图 |
| `PartialViewResult` | `PartialView()` | 返回部分视图 |
| `JsonResult` | `Json(data)` | 返回 JSON 格式数据 |
| `RedirectResult` | `Redirect(url)` | 重定向到指定 URL |
| `RedirectToRouteResult` | `RedirectToAction("Index")` | 重定向到指定 Action |
| `StatusCodeResult` | `StatusCode(404)` | 返回 HTTP 状态码 |
| `NotFoundResult` | `NotFound()` | 返回 404 |
| `BadRequestResult` | `BadRequest()` | 返回 400 |
| `OkResult` | `Ok()`、`Ok(data)` | 返回 200 |
| `FileResult` | `File(bytes, "text/plain")` | 返回文件 |
| `ChallengeResult` | `Challenge()` | 触发认证质询 |
| `SignInResult` | `SignIn(principal)` | 登录 |
| `SignOutResult` | `SignOut()` | 登出 |

视图就是 `.cshtml` 文件，放在 `Views/{ControllerName}/` 或 `Views/Shared/` 下，用 `@model` 声明模型类型：

```cshtml
@model IEnumerable<Product>
<h1>产品列表</h1>
@foreach (var item in Model) {
    <div>@item.Name</div>
}
```

---

## 视图组件

视图组件是带逻辑的可复用 UI 组件，相当于"迷你控制器 + 部分视图"：

```csharp
public class CartViewComponent : ViewComponent
{
    private readonly ICartService _cartService;
    
    public CartViewComponent(ICartService cartService)
    {
        _cartService = cartService;
    }
    
    public async Task<IViewComponentResult> InvokeAsync(int userId)
    {
        var cart = await _cartService.GetCartAsync(userId);
        return View(cart); // 视图路径：Components/Cart/Default.cshtml
    }
}
```

视图里调用：

```cshtml
<!-- 方式一：使用 Component.InvokeAsync -->
@await Component.InvokeAsync("Cart", new { userId = 1 })

<!-- 方式二：使用 Tag Helper（需注册） -->
<vc:cart user-id="1"></vc:cart>
```

跟部分视图的区别：

| 对比 | 部分视图（Partial View） | 视图组件（ViewComponent） |
|------|-------------------------|--------------------------|
| 是否包含业务逻辑 | 仅包含 HTML 渲染逻辑 | 包含独立业务逻辑 |
| 依赖注入 | 不支持（通过 `@inject` 可以但通常不推荐） | 支持构造函数注入 |
| 异步支持 | 有限 | 原生支持异步 |
| 适用场景 | 纯 UI 片段复用 | 有逻辑的独立组件（购物车、侧边栏、导航菜单） |

---

## Tag Helper 和 HTML Helper

Tag Helper 是 HTML 风格的服务器端渲染辅助，在 Razor 里看着就像 HTML 标签：

```html
<form asp-controller="Home" asp-action="Login">
    <input asp-for="Email" class="form-control" />
    <span asp-validation-for="Email"></span>
</form>
```

HTML Helper 则是 Razor 里的 C# 方法：

```csharp
@Html.BeginForm("Login", "Home") {
    @Html.TextBoxFor(m => m.Email, new { @class = "form-control" })
    @Html.ValidationMessageFor(m => m.Email)
}
```

| 对比维度 | Tag Helper | HTML Helper |
|---------|-----------|-------------|
| 语法风格 | HTML 风格，贴近前端 | C# 方法风格 |
| 可读性 | 对前端开发者友好 | 混合 C#，学习曲线略陡 |
| 智能提示 | 支持属性级别的 IntelliSense | 支持方法级别的 IntelliSense |
| 扩展性 | 自定义 Tag Helper 灵活 | 自定义 Helper 方法也灵活 |
| 推荐度 | 现代 ASP.NET Core 官方推荐 | 存在但不再是主要推荐方式 |

新项目优先 Tag Helper，跟 Bootstrap 这类 CSS 框架配起来也自然。

---

## ViewData、ViewBag、TempData

| 类型 | 生命周期 | 是否动态 | 跨请求 | 类型安全 | 用途 |
|------|---------|---------|--------|---------|------|
| ViewData | 当前请求 | 否（字典） | 否 | 否 | 向当前视图传递键值对数据 |
| ViewBag | 当前请求 | 是（动态） | 否 | 否 | ViewData 的 `dynamic` 包装器，语法更简洁 |
| TempData | 跨请求（一次读取后清除） | 否（字典） | 是（依赖 Session/Cookie） | 否 | 重定向后传递临时数据（如提示消息） |

```csharp
// 控制器中
ViewData["Count"] = 5;
ViewBag.Message = "操作成功";
TempData["Success"] = "保存成功";
return RedirectToAction("Index");

// 视图中
<p>@ViewData["Count"]</p>
<p>@ViewBag.Message</p>
<p>@TempData["Success"]</p>
```

几个要点：`ViewBag` 是 `ViewData` 的 dynamic 包装，两者共享底层数据，作用域完全一样；`TempData` 默认读完就标记删除，第二次读就没了，想保留用 `Peek` 或 `Keep`；`TempData` 默认存在 Session 里，得先开 `app.UseSession()`，也可以换成 Cookie 存储。

```csharp
// 编译时不报错，运行时返回 null，藏着 bug
var value = ViewBag.NonExistent;

// ViewData 同理
var value2 = ViewData["NonExistent"];

// 强类型 Model 安全得多
@model UserViewModel
@Model.Name  // 编译时检查
```

---

## 模型绑定

模型绑定就是自动把 HTTP 请求里的数据映射到控制器参数或模型属性上：

```csharp
public IActionResult Submit(User user) { ... }  // user 自动从请求中绑定
```

数据来源用特性标：

| 属性 | 数据来源 | 示例 |
|------|---------|------|
| `[FromQuery]` | 查询字符串（URL 中的 `?key=value`） | `/user?id=5` |
| `[FromRoute]` | 路由参数 | `/user/5`（路由模板 `{id}`） |
| `[FromForm]` | 表单字段（`application/x-www-form-urlencoded`） | `<input name="Email" />` |
| `[FromBody]` | 请求体（JSON/XML） | `{"Email":"test@example.com"}` |
| `[FromHeader]` | 请求头 | `Authorization: Bearer xxx` |

没标 `[FromXxx]` 的时候，按这个顺序试：路由参数 → 查询字符串 → 请求体（仅复杂类型）→ 表单字段。

注意一个坑：复杂类型默认不会从 JSON 请求体绑定，想从 JSON body 拿必须显式标 `[FromBody]`。

```csharp
[HttpPost]
public IActionResult Submit(
    [FromForm] User user,                    // 从表单绑定
    [FromQuery] int? page,                  // 从查询字符串绑定
    [FromRoute] int id,                      // 从路由参数绑定
    [FromBody] UpdateRequest request,        // 从 JSON 请求体绑定
    [FromHeader] string userAgent)           // 从请求头绑定
{
    // ...
}
```

集合和数组也能绑。表单里多个同名输入框：

```html
<!-- 表单提交：选中多个项目 -->
<input name="selectedIds" value="1" />
<input name="selectedIds" value="2" />
<input name="selectedIds" value="3" />
```

```csharp
public IActionResult Submit(List<int> selectedIds) { ... } // 自动绑定为 [1, 2, 3]
```

字段名对不上的时候用前缀：

```csharp
public IActionResult Submit([Bind(Prefix = "User")] User user) { ... }
```

---

## 数据注解验证

在模型属性上挂验证特性：

```csharp
public class User
{
    [Required(ErrorMessage = "邮箱必填")]
    [EmailAddress(ErrorMessage = "邮箱格式不正确")]
    public string Email { get; set; }

    [Range(18, 60, ErrorMessage = "年龄必须在 18~60 岁之间")]
    public int Age { get; set; }

    [StringLength(50, MinimumLength = 3, ErrorMessage = "用户名长度 3~50 位")]
    public string UserName { get; set; }

    [RegularExpression(@"^[A-Z]+$", ErrorMessage = "仅允许大写字母")]
    public string Code { get; set; }
}
```

常用特性：

| 特性 | 说明 | 适用类型 |
|------|------|---------|
| `[Required]` | 必填字段（值不能为 null/空） | 任意类型 |
| `[StringLength(max, Min)]` | 字符串长度限制 | `string` |
| `[Range(min, max)]` | 数值范围限制 | 数值类型 |
| `[EmailAddress]` | 检查是否为合法邮箱格式 | `string` |
| `[Phone]` | 检查是否为合法电话号码格式 | `string` |
| `[Url]` | 检查是否为合法 URL 格式 | `string` |
| `[RegularExpression]` | 正则表达式匹配 | `string` |
| `[Compare("OtherProperty")]` | 比较两个属性的值是否相等 | 任意 |
| `[CreditCard]` | 检查是否为信用卡号格式 | `string` |

Action 里检查：

```csharp
public IActionResult Submit(User user)
{
    if (!ModelState.IsValid)
    {
        // 验证失败：返回视图，错误信息会自动显示在视图的验证摘要中
        return View(user);
    }
    
    // 验证通过：执行业务逻辑
    return RedirectToAction("Success");
}
```

`AddControllersWithViews()` 配好之后，页面会自动生成 `data-val-*` 属性：

```html
<input data-val="true" 
       data-val-required="邮箱必填" 
       data-val-email="邮箱格式不正确" 
       id="Email" name="Email" />
```

配上 `jquery-validation` 和 `jquery-validation-unobtrusive` 这两个前端库，即时验证就有了。

验证的执行顺序是：模型绑定 → 属性级验证（ValidationAttribute）→ `IValidatableObject.Validate()` → `ModelState.IsValid` 检查。

---

## 自定义验证

跨属性的验证用 `IValidatableObject`：

```csharp
public class OrderModel : IValidatableObject
{
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (EndDate <= StartDate)
        {
            yield return new ValidationResult(
                "结束日期必须大于开始日期",
                new[] { nameof(EndDate), nameof(StartDate) }
            );
        }
    }
}
```

单属性的自定义规则继承 `ValidationAttribute`：

```csharp
public class StartsWithAAttribute : ValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext context)
    {
        if (value is string str && !string.IsNullOrEmpty(str))
        {
            if (!str.StartsWith("A"))
            {
                return new ValidationResult("必须以字母 A 开头");
            }
        }
        return ValidationResult.Success;
    }
}

public class Product
{
    [StartsWithA]
    public string Code { get; set; }
}
```

两者怎么选：

| 对比 | IValidatableObject | ValidationAttribute |
|------|-------------------|--------------------|
| 适用层级 | 模型类级别 | 单个属性 |
| 能否访问其他属性 | 可以 | 只能访问当前属性值 |
| 复用性 | 逻辑绑定在模型类上 | 可应用到多个模型的不同属性 |
| 适用场景 | 跨属性验证（如日期比较） | 单属性格式验证（如自定义格式） |

---

## 过滤器的五种类型

ASP.NET Core MVC 有五大类过滤器，执行顺序是这样：

```
请求进入
    ↓
① Authorization Filter（授权过滤器）
    ↓ （授权通过后）
② Resource Filter（资源过滤器）—— OnResourceExecuting
    ↓
    ↓ 模型绑定
    ↓
③ Action Filter（操作过滤器）—— OnActionExecuting
    ↓
    ↓ Action 方法执行
    ↓
③ Action Filter（操作过滤器）—— OnActionExecuted
    ↓
    ↓ 执行 Result（如 View()）
    ↓
④ Result Filter（结果过滤器）—— OnResultExecuting
    ↓
    ↓ 结果输出（如渲染 HTML）
    ↓
④ Result Filter（结果过滤器）—— OnResultExecuted
    ↓
② Resource Filter（资源过滤器）—— OnResourceExecuted
    ↓
    ↓ （如果 Action 或 Result 中抛出异常）
    ↓
⑤ Exception Filter（异常过滤器）
    ↓
响应返回
```

| 过滤器类型 | 执行阶段 | 核心接口 | 典型用途 |
|-----------|---------|---------|----------|
| Authorization Filter | Action 执行之前（最早） | `IAuthorizationFilter` / `IAsyncAuthorizationFilter` | 身份认证、权限检查（如 `[Authorize]`） |
| Resource Filter | 授权之后，Model Binding 之前 / 之后 | `IResourceFilter` / `IAsyncResourceFilter` | 缓存、请求短路 |
| Action Filter | Action 方法执行前后 | `IActionFilter` / `IAsyncActionFilter` | 日志、参数校验、性能监控 |
| Result Filter | Result 执行前后 | `IResultFilter` / `IAsyncResultFilter` | 包装响应结果、修改输出 |
| Exception Filter | Action/Result 出现未捕获异常时 | `IExceptionFilter` / `IAsyncExceptionFilter` | 统一异常处理（MVC 管道内） |

两个容易踩的细节。

第一，Exception Filter 只管 MVC 管道内的异常（Action 方法里、ActionResult 执行期间抛的），中间件层的异常它管不到：

```
能捕获：Action 方法内、ActionResult 执行期间抛出的异常
不能捕获：中间件（如 UseAuthentication）中抛出的异常
```

要全局异常捕获（含中间件层），得用 `app.UseExceptionHandler()`。

第二，授权过滤器和资源过滤器里可以短路，比如设 `context.Result = new UnauthorizedResult()`，后面的过滤器和 action 就都不跑了。

注册方式：

| 注册方式 | 作用范围 | 是否支持 DI | 示例 |
|---------|---------|------------|------|
| 全局注册 | 所有 Controller/Action | 支持 | `options.Filters.Add<LogFilter>()` |
| 特性应用 | 特定 Controller/Action | 不支持（需继承 Attribute） | `[LogFilter]` |
| ServiceFilter | 特定 Controller/Action | 支持 | `[ServiceFilter(typeof(LogFilter))]` |
| TypeFilter | 特定 Controller/Action | 支持 | `[TypeFilter(typeof(LogFilter))]` |

```csharp
// 全局注册
services.AddControllers(options =>
{
    options.Filters.Add<LogActionFilter>(); // 或 options.Filters.Add(new LogActionFilter())
});

// 特性应用
[ServiceFilter(typeof(LogActionFilter))]
public IActionResult About() => View();

// TypeFilter（支持构造函数参数）
[TypeFilter(typeof(LogActionFilter), Arguments = new object[] { "参数值" })]
public IActionResult Contact() => View();
```

ServiceFilter 和 TypeFilter 的区别：

| 对比 | ServiceFilter | TypeFilter |
|------|--------------|-----------|
| 注册要求 | 过滤器必须在 DI 中注册 | 不需要预注册，由容器自动创建 |
| 性能 | 略快（已注册） | 略慢（需创建） |
| 参数支持 | 不支持 | 支持构造参数 |
| 使用场景 | 标准 DI 场景 | 需要传参或不想预注册 |

---

## Razor Pages 的处理器方法

Razor Pages 用处理器方法响应不同 HTTP 方法：

```csharp
public class IndexModel : PageModel
{
    // 同步处理器
    public void OnGet() { }
    public void OnPost() { }
    
    // 异步处理器（推荐）
    public async Task<IActionResult> OnGetAsync() { }
    public async Task<IActionResult> OnPostAsync() { }
}
```

| HTTP 方法 | 同步处理器 | 异步处理器 | 说明 |
|-----------|-----------|-----------|------|
| GET | `OnGet` | `OnGetAsync` | 加载页面 |
| POST | `OnPost` | `OnPostAsync` | 提交表单 |
| PUT | `OnPut` | `OnPutAsync` | 更新资源 |
| DELETE | `OnDelete` | `OnDeleteAsync` | 删除资源 |
| PATCH | `OnPatch` | `OnPatchAsync` | 部分更新 |

同一种 HTTP 方法要多个处理器（比如一个页面上多个提交按钮），就自定义 handler 名，用 `asp-page-handler` 区分：

```csharp
public class EditModel : PageModel
{
    public IActionResult OnPostUpdate() { ... }
    public IActionResult OnPostDelete() { ... }
    public IActionResult OnPostDraft() { ... }
}
```

```html
<form method="post" asp-page-handler="Update">
    <button type="submit">更新</button>
</form>

<form method="post" asp-page-handler="Delete">
    <button type="submit">删除</button>
</form>
```

URL 映射是 `OnPostUpdate` → `/Products/Edit?handler=Update`。

处理器返回值：`Page()` 返回当前页面；`RedirectToPage("Success")` 跳到别的页面；`RedirectToPage("./Edit")` 相对路径跳转；`RedirectToPage("/Index")` 绝对路径跳转。

---

## Razor Pages 里用 DI

构造函数注入最常用：

```csharp
public class IndexModel : PageModel
{
    private readonly IMyService _service;
    private readonly ILogger<IndexModel> _logger;
    
    public IndexModel(IMyService service, ILogger<IndexModel> logger)
    {
        _service = service;
        _logger = logger;
    }
}
```

或者在处理器方法参数里用 `[FromServices]`：

```csharp
public IActionResult OnGet([FromServices] IMyService service)
{
    service.DoSomething();
    return Page();
}
```

视图里用 `@inject`：

```cshtml
@inject IMyService MyService
@inject ILogger<IndexModel> Logger

<p>@MyService.GetData()</p>
```

`[BindProperty]` 有个经典坑：它默认只在 POST 时绑定，GET 请求不绑。想在 GET 时也绑（比如 `/Edit?id=5`），得加 `SupportsGet = true`：

```csharp
[BindProperty(SupportsGet = true)]
public int Id { get; set; }
```

| 场景 | 推荐方式 |
|------|---------|
| POST 表单回传 | `[BindProperty]`（默认） |
| GET 查询参数 + POST 回传 | `[BindProperty(SupportsGet = true)]` |
| 路由参数（如 `/Edit/5`） | `[BindProperty(SupportsGet = true)]` + `@page "{id:int}"` |
| 仅在方法中使用的参数 | 直接在 OnGet 方法参数中接收 |

---

## Razor 类库

RCL（Razor Class Library）是可复用类库，可以装 Razor 视图、Razor Pages、Blazor 组件和静态文件（放 `wwwroot` 下）。主要用途是在多个项目间共享 UI 组件、页面和静态资源。

```bash
# .NET 6/7/8 通用命令
dotnet new razorclasslib --support-pages-and-views -n MyRCL

# 或创建 Blazor 组件库（不包含 MVC/Razor Pages 支持）
dotnet new razorclasslib -n MyBlazorRCL
```

用法上：主项目里加对 RCL 的项目引用；静态文件路径是 `_content/{库名}/{文件路径}`；RCL 带页面/视图时主项目正常调 `AddRazorPages` 就能发现。RCL 的 .NET 版本要跟主项目一致，不然容易编译报错。

---

## Areas 区域

大型应用按功能模块分区域，比如 `Admin`、`Customer`、`Blog`：

```
Areas/
├── Admin/
│   ├── Controllers/
│   │   └── DashboardController.cs
│   ├── Models/
│   └── Views/
│       └── Dashboard/
│           └── Index.cshtml
└── Customer/
    └── ...
```

控制器上标 `[Area("Admin")]`：

```csharp
[Area("Admin")]
public class DashboardController : Controller
{
    public IActionResult Index() => View();
}
```

路由配置：

```csharp
app.MapControllerRoute(
    name: "areas",
    pattern: "{area:exists}/{controller=Home}/{action=Index}/{id?}");

// 默认路由（非 Area）
app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");
```

视图查找顺序：

```
/Areas/{AreaName}/Views/{Controller}/{Action}.cshtml
/Areas/{AreaName}/Views/Shared/{View}.cshtml
/Views/Shared/{View}.cshtml（回退）
```

---

## 静态资源和压缩

静态文件默认放 `wwwroot/`，开 `app.UseStaticFiles()` 就公开了。想自定义文件夹：

```csharp
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(
        Path.Combine(Directory.GetCurrentDirectory(), "MyStaticFiles")),
    RequestPath = "/static"  // 访问路径：/static/xxx
});
```

打包压缩这块，前端构建工具（Webpack、Vite、Gulp）负责打包，后端用 `UseResponseCompression` 在传输层压缩：

```csharp
builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = true;
    options.Providers.Add<GzipCompressionProvider>();
    options.Providers.Add<BrotliCompressionProvider>();
});

app.UseResponseCompression();
```

`UseResponseCompression` 要放在 `UseStaticFiles` 后面——静态文件一般已经被 IIS/Nginx 压过了，别重复压。

---

## 多视图引擎

ASP.NET Core 只内置 Razor，WebForms（ASPX）彻底没了。想接别的模板引擎，实现 `IViewEngine`：

```csharp
public class HandlebarsViewEngine : IViewEngine
{
    // 实现 FindView、GetView 等方法
    public ViewEngineResult FindView(ActionContext context, string viewName, bool isMainPage)
    {
        // 自定义查找逻辑：可从数据库、Redis 或自定义模板源获取视图
        return ViewEngineResult.NotFound(viewName, Array.Empty<string>());
    }
    // ... 其他方法
}
```

注册进去：

```csharp
services.Configure<MvcViewOptions>(options =>
{
    options.ViewEngines.Clear(); // 可选：移除默认 Razor
    options.ViewEngines.Add(new MyCustomViewEngine());
});
```

---

## 本地化

基础配置：

```csharp
// 1. 注册服务
services.AddLocalization(options => options.ResourcesPath = "Resources");
services.AddControllersWithViews()
    .AddViewLocalization()  // 支持视图本地化
    .AddDataAnnotationsLocalization(); // 支持验证消息本地化

// 2. 配置支持的语言
var supportedCultures = new[] { "zh-CN", "en-US", "ja-JP" };
app.UseRequestLocalization(new RequestLocalizationOptions
{
    DefaultRequestCulture = new RequestCulture("zh-CN"),
    SupportedCultures = supportedCultures,
    SupportedUICultures = supportedCultures
});
```

资源文件这么组织：

```
Resources/
├── Views/
│   └── Home/
│       ├── Index.zh-CN.resx
│       ├── Index.en-US.resx
│       └── Index.ja-JP.resx
├── Controllers/
│   └── HomeController.zh-CN.resx
└── Models/
    └── User.zh-CN.resx
```

代码里用：

```csharp
public class HomeController : Controller
{
    private readonly IStringLocalizer<HomeController> _localizer;
    
    public HomeController(IStringLocalizer<HomeController> localizer)
    {
        _localizer = localizer;
    }
    
    public IActionResult Index()
    {
        ViewData["Message"] = _localizer["WelcomeMessage"];
        return View();
    }
}
```

```cshtml
@using Microsoft.AspNetCore.Mvc.Localization
@inject IViewLocalizer Localizer

<h1>@Localizer["Title"]</h1>
<p>@Localizer["Description"]</p>
```

控制器和服务层用 `IStringLocalizer<T>`，视图层用 `IViewLocalizer`（按视图路径自动匹配 .resx）。

---

## 性能和选型

性能上两者没差别：

| 对比维度 | Razor Pages | MVC |
|---------|-------------|-----|
| 底层框架 | 基于 MVC 框架 | 底层框架本身 |
| 请求处理性能 | 基本相同 | 基本相同 |
| 内存占用 | 基本相当 | 基本相当 |
| 实际影响因素 | 数据访问、业务逻辑 | 数据访问、业务逻辑 |

性能差异可以忽略，选型看场景。选 Razor Pages 的信号：页面逻辑独立、耦合低；团队小要快速交付；习惯 WebForms 那种页面驱动模式；以 CRUD 为主。选 MVC 的信号：应用规模大要严格分层；同时出 Web UI 和 Web API；团队大要清晰边界；视图要跨控制器复用；路由结构复杂。

两者可以混着用：

```csharp
builder.Services.AddControllersWithViews();
builder.Services.AddRazorPages();  // 同时启用 Razor Pages

// 路由配置
app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");
app.MapRazorPages();  // 同时支持 Razor Pages
```

---

## 容易踩的坑

| 序号 | 常见错误 | 正确理解 |
|------|-----------|-----------|
| 1 | 认为 Razor Pages 会取代 MVC | 两者是互补关系，各有适用场景 |
| 2 | 把 ViewBag 用于跨请求数据传递 | ViewBag 仅限当前请求，跨请求用 TempData |
| 3 | 在 Razor Pages 中直接用 `[BindProperty]` 处理 GET | GET 请求需加 `SupportsGet = true` |
| 4 | 认为 Exception Filter 能捕获所有异常 | 仅捕获 MVC 管道内异常，中间件异常需用 `UseExceptionHandler` |
| 5 | 在 Action 中手动重新验证 | 不需要，`ModelState.IsValid` 已包含验证结果 |
| 6 | 忽略模型绑定中的 `[FromXxx]` 属性 | 不指定时，复杂类型默认不从 JSON 请求体绑定 |
| 7 | 忘记在 RCL 中配置 `--support-pages-and-views` | 默认 RCL 是 Blazor 组件库，需加此参数才支持 MVC/Razor Pages |
| 8 | 认为 `ViewData` 和 `ViewBag` 作用域不同 | 它们共享同一底层数据，作用域完全一致 |
| 9 | 在视图中直接调用 `@inject` 过度使用 | 视图层注入用于 UI 辅助逻辑，不应包含复杂的业务逻辑 |
| 10 | 过滤器注册时忘记考虑执行顺序 | 多个过滤器之间顺序非常重要，顺序错误可能导致逻辑异常 |

---

## 小结

MVC 和 Razor Pages 是同一套底层设施上的两种编程模型，路由、模型绑定、验证、过滤器全都共用。选型一句话：CRUD 和页面驱动的小项目用 Razor Pages，大型分层或 UI+API 混合的用 MVC。请求那一整条链路（路由 → 模型绑定 → 验证 → 业务 → 渲染）每一步都是考点，扩展点（Tag Helper、视图组件、自定义验证、过滤器、RCL）则是拉开差距的地方。
