---
date: 2026-05-07T16:19:00
banner: /images/aspnetcore1.webp
title: ASP.NET Core 面试题 -  依赖注入
description: 系统梳理 ASP.NET Core 依赖注入的核心知识点，从生命周期到高级用法，涵盖常见陷阱、Options 模式、后台任务及单元测试。
category: .NET Core
categories:
  - 后端开发
  - 面试题
tags:
  - aspnetcore
  - 进阶
  - 梳理
---

# ASP.NET Core 面试题 -  依赖注入

最早我写 ASP.NET Core 的时候，依赖注入就是 `builder.Services.AddScoped<T>()` 一把梭，根本不知道三种生命周期有什么区别。直到一次线上内存泄漏，查了半天才发现是 Singleton 里注入了 Scoped 的 DbContext。

这一篇把 DI 从头到尾捋一遍，面试常问的几个点都在里面。

---

## 什么是依赖注入

依赖注入（DI）说白了就是：类需要的东西不在自己 `new`，而是从外面传进来。

```csharp
public class OrderService
{
    private readonly IEmailSender _emailSender;

    public OrderService(IEmailSender emailSender) // 依赖从外部传入
    {
        _emailSender = emailSender;
    }
}
```

类不再自己造 `EmailSender`，而是接收一个已经建好的实例。依赖从外面进来，所以叫"注入"。

> "DI 让我的类依赖于抽象而非具体实现，从而实现了松耦合。在单元测试中，我可以轻松注入 Mock 对象来隔离测试，同时对象的生命周期由容器统一管理，避免了手动管理依赖的混乱。"

---

## 不用 DI 是什么样

不注入的话，类自己 new 依赖：

```csharp
public class OrderService
{
    private readonly EmailSender _emailSender = new EmailSender(); // 直接 new

    public void ProcessOrder()
    {
        _emailSender.Send("订单已处理");
    }
}
```

问题是 `OrderService` 和 `EmailSender` 绑死了。想换个邮件实现（比如改成发短信），得改 `OrderService` 的代码。想单元测试，也没法把 `EmailSender` 换成假的。

---

## 用了 DI 是什么样

```csharp
public class OrderService
{
    private readonly IEmailSender _emailSender; // 依赖接口

    public OrderService(IEmailSender emailSender)
    {
        _emailSender = emailSender;
    }
}
```

依赖接口而不是具体实现。换实现只要改注册那一行，`OrderService` 一行不动。测试的时候塞个 Mock 进去就行。

用 DI 主要就这三个好处：

| 好处 | 说明 |
| ---- | ---- |
| 松耦合 | 依赖接口不依赖具体实现，换实现不用改类 |
| 可测试 | 测试时注入 Mock，隔离被测逻辑 |
| 关注点分离 | 对象创建交给容器，业务类只管业务 |

---

## 三种生命周期

ASP.NET Core 内置容器就三种生命周期，面试必问：

| 生命周期 | 生命周期长度 | 实例创建时机 | 适用场景 |
| ------- | ---------- | ---------- | ------- |
| Transient（瞬态） | 最短，每次用完就扔 | 每次解析都新建 | 轻量、无状态 |
| Scoped（作用域） | 每个请求一个 | 每个请求一个 | DbContext、工作单元 |
| Singleton（单例） | 跟应用同长 | 首次创建，之后复用 | 配置、日志、缓存 |

```csharp
builder.Services.AddTransient<ITransientService, TransientService>();
builder.Services.AddScoped<IScopedService, ScopedService>();
builder.Services.AddSingleton<ISingletonService, SingletonService>();
```

---

## Singleton 引用 Scoped 会爆炸

这是最常见的坑。Singleton 里直接注入 Scoped 服务：

```csharp
public class BadService
{
    private readonly MyDbContext _dbContext;

    public BadService(MyDbContext dbContext) // Singleton 注入 Scoped
    {
        _dbContext = dbContext;
    }
}
```

启动就抛 `System.InvalidOperationException: Cannot resolve scoped service 'MyDbContext' from root provider.`

原因是 Singleton 由根容器创建，根容器里没有 Scoped 服务的实例——Scoped 是每个请求的子容器提供的，根容器拿不到。

几种解决办法：

1. 通过 `IServiceProvider` 或工厂在方法调用时再拿 Scoped 服务
2. 用 `IServiceScopeFactory` 自己建子作用域（后台任务常用）
3. 把服务注册改成 Scoped（业务允许的话）

---

## 怎么注册服务

在 `Program.cs` 里：

```csharp
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddTransient<IMyService, MyService>();
builder.Services.AddScoped<IRepository, Repository>();
builder.Services.AddSingleton<ILoggerService, LoggerService>();

// 注册泛型
builder.Services.AddScoped(typeof(IRepository<>), typeof(Repository<>));

var app = builder.Build();
```

几种注册方式：

| 注册方式 | 代码示例 | 说明 |
| ------- | ------- | --- |
| 接口 + 实现 | `services.AddScoped<IUserService, UserService>()` | 最常用 |
| 仅实现类 | `services.AddScoped<UserService>()` | 没接口时用 |
| 工厂 | `services.AddScoped(provider => new UserService(config))` | 创建时需要额外逻辑 |
| 开放泛型 | `services.AddScoped(typeof(IRepository<>), typeof(Repository<>))` | 泛型映射 |

---

## 在哪解析依赖

| 组件 | 注入方式 | 注意 |
| ---- | ------- | --- |
| 控制器 | 构造函数注入 | 最常用 |
| Razor Pages | PageModel 构造函数 | 跟控制器一样 |
| 视图 | `@inject` | 视图层用，尽量少 |
| 中间件（约定类） | 构造函数（Singleton/Transient）+ `InvokeAsync` 参数（Scoped） | Scoped 必须放方法参数 |
| 中间件（IMiddleware） | 构造函数，所有生命周期 | 需先注册为 Scoped/Transient |

中间件这个点容易踩坑。约定式中间件是 Singleton，但 Scoped 服务不能在构造函数注入，得放 `InvokeAsync` 参数里：

```csharp
public class CustomMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<CustomMiddleware> _logger;

    public CustomMiddleware(RequestDelegate next, ILogger<CustomMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context, MyDbContext dbContext) // Scoped 放这里
    {
        _logger.LogInformation("请求开始");
        await _next(context);
    }
}
```

---

## 构造函数注入 vs 属性注入

| 维度 | 构造函数注入 | 属性注入 |
| --- | ---------- | ------- |
| 原生支持 | 是 | 不直接支持 |
| 依赖是否明确 | 一目了然 | 藏在属性里，不好发现 |
| 不可变性 | readonly，不可变 | 能被外部改 |
| 可测试 | 创建时必须传全依赖 | 要额外设属性 |
| 适用场景 | 绝大多数情况 | 可选依赖等特定场景 |

优先构造函数注入，官方推荐。

---

## 手动从容器解析

极少数情况下要自己从容器拿：

```csharp
public class MyService
{
    private readonly IServiceProvider _serviceProvider;

    public MyService(IServiceProvider serviceProvider)
    {
        _serviceProvider = serviceProvider;
    }

    public void DoWork()
    {
        var service = _serviceProvider.GetRequiredService<IMyService>();
        // 不存在时返回 null
        var optional = _serviceProvider.GetService<IOptionalService>();
    }
}
```

这是反模式，能构造函数注入就别这么干。只在动态解析、运行时选实现这种没法构造注入的场景用。

---

## 后台任务怎么拿 Scoped 服务

后台任务（`BackgroundService`）没有 HTTP 请求上下文，直接注入 Scoped 服务会出问题。

```csharp
public class MyBackgroundService : BackgroundService
{
    private readonly MyDbContext _dbContext; // 编译能过，运行时不对

    public MyBackgroundService(MyDbContext dbContext)
    {
        _dbContext = dbContext;
    }
}
```

正确做法是用 `IServiceScopeFactory` 自己建作用域：

```csharp
public class BackgroundTask : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;

    public BackgroundTask(IServiceScopeFactory scopeFactory)
    {
        _scopeFactory = scopeFactory;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            using (var scope = _scopeFactory.CreateScope())
            {
                var dbContext = scope.ServiceProvider.GetRequiredService<MyDbContext>();
                // 用 dbContext 干活
            }

            await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);
        }
    }
}
```

`IHostedService` 也一样：

| 场景 | 注入方式 | 注意 |
| --- | ------- | --- |
| Singleton/Transient 服务 | 构造函数直接注入 | 安全 |
| Scoped 服务 | `IServiceScopeFactory` 建作用域 | 必须手动管作用域 |
| `IOptionsSnapshot` | 不适用 | 无请求上下文，用 `IOptionsMonitor` |

```csharp
public class MyHostedService : IHostedService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IOptionsMonitor<MyOptions> _options;

    public MyHostedService(IServiceScopeFactory scopeFactory, IOptionsMonitor<MyOptions> options)
    {
        _scopeFactory = scopeFactory;
        _options = options;
    }
}
```

---

## Options 模式

Options 把配置绑成强类型对象。三个接口生命周期不一样：

| 接口 | 生命周期 | 配置读取 | 热更新 | 适用 |
| --- | ------- | ------- | ----- | ---- |
| `IOptions<T>` | Singleton | 启动时读一次 | 不支持 | 配置不变 |
| `IOptionsSnapshot<T>` | Scoped | 每个请求重读 | 支持（按请求） | Web 应用按请求拿最新 |
| `IOptionsMonitor<T>` | Singleton | 首次访问读，可监听变更 | 支持（回调） | 后台服务、长生命周期 |

```csharp
builder.Services.Configure<MySettings>(builder.Configuration.GetSection("MySettings"));

public class MyService
{
    private readonly IOptions<MySettings> _options;
    private readonly IOptionsSnapshot<MySettings> _snapshot;
    private readonly IOptionsMonitor<MySettings> _monitor;

    public MyService(
        IOptions<MySettings> options,
        IOptionsSnapshot<MySettings> snapshot,
        IOptionsMonitor<MySettings> monitor)
    {
        _options = options;
        _snapshot = snapshot;
        _monitor = monitor;

        _monitor.OnChange(newSettings =>
        {
            Console.WriteLine($"配置已更新：{newSettings.Key}");
        });
    }
}
```

> "我会根据服务的生命周期选择 Options 接口：Singleton 服务用 `IOptionsMonitor<T>` 支持热更新；Scoped 服务用 `IOptionsSnapshot<T>` 按请求获取最新值；如果配置在应用启动后不再变化，直接用 `IOptions<T>` 即可。"

容易踩的坑：

| 错误做法 | 正确做法 | 原因 |
| ------- | ------- | --- |
| Singleton 里用 `IOptionsSnapshot<T>` | 用 `IOptions<T>` 或 `IOptionsMonitor<T>` | Snapshot 是 Scoped，Singleton 构造时解析不了 |
| 指望 `IOptions<T>` 热更新 | 用 Snapshot 或 Monitor | IOptions 启动读一次就完了 |
| 后台任务用 `IOptionsSnapshot` | 用 `IOptionsMonitor` | 后台无请求上下文 |

---

## IConfiguration 和 ILogger

`IConfiguration` 框架自动注册了，直接注入就行：

```csharp
public class MyService
{
    private readonly IConfiguration _config;
    private readonly string _apiKey;

    public MyService(IConfiguration config)
    {
        _config = config;
        _apiKey = config["ApiKey"];
        var dbConfig = config.GetSection("Database").Get<DatabaseOptions>();
    }
}
```

`ILogger<T>` 也是自动注册的，支持结构化日志：

```csharp
public class OrderService
{
    private readonly ILogger<OrderService> _logger;

    public OrderService(ILogger<OrderService> logger)
    {
        _logger = logger;
    }

    public void ProcessOrder(Order order)
    {
        _logger.LogInformation("处理订单 {OrderId}，金额 {Amount}", order.Id, order.Amount);
    }
}
```

---

## 循环依赖

两个或多个服务互相引用就循环了：

```
ServiceA → ServiceB
ServiceB → ServiceA  （直接循环）

或

ServiceA → ServiceB → ServiceC → ServiceA（间接循环）
```

ASP.NET Core 内置容器检测到循环依赖会直接抛 `InvalidOperationException`，不会无限递归。

几种处理办法：

**重构（推荐）**：把互相依赖的逻辑抽到第三个服务里。

```csharp
// 重构前
public class OrderService { public OrderService(IUserService userService) {} }
public class UserService { public UserService(IOrderService orderService) {} }

// 重构后：引入协调层
public interface IOrderCoordinator { }
public class OrderCoordinator : IOrderCoordinator { }
```

**用 `Lazy<T>` 延迟注入**：

```csharp
public class ServiceA
{
    private readonly Lazy<IServiceB> _serviceB;

    public ServiceA(Lazy<IServiceB> serviceB)
    {
        _serviceB = serviceB;
    }

    public void DoWork()
    {
        _serviceB.Value.Process(); // 用到时才解析
    }
}
```

**用工厂**：

```csharp
public interface IServiceBFactory
{
    IServiceB Create();
}

public class ServiceA
{
    private readonly IServiceBFactory _factory;

    public ServiceA(IServiceBFactory factory)
    {
        _factory = factory;
    }

    public void DoWork()
    {
        var serviceB = _factory.Create();
        serviceB.Process();
    }
}
```

优先重构。`Lazy<T>` 和工厂是临时方案，别当常规做法。

---

## 替换已注册的服务

```csharp
var descriptor = services.FirstOrDefault(x => x.ServiceType == typeof(IMyService));
if (descriptor != null)
{
    services.Remove(descriptor);
}
services.AddSingleton<IMyService, NewImplementation>();
```

或者直接用 `Replace`：

```csharp
services.Replace(ServiceDescriptor.Singleton<IMyService, NewImplementation>());
```

要把某个类型的所有实现清掉：

```csharp
var descriptors = services.Where(x => x.ServiceType == typeof(IMyService)).ToList();
foreach (var descriptor in descriptors)
{
    services.Remove(descriptor);
}
```

---

## 单元测试里模拟依赖

用 Moq 之类的框架把依赖替换成假的：

```csharp
[Test]
public void ProcessOrder_Should_SendEmail()
{
    var mockSender = new Mock<IEmailSender>();
    mockSender.Setup(s => s.Send(It.IsAny<string>())).Returns(true);

    var mockLogger = new Mock<ILogger<OrderService>>();

    var service = new OrderService(mockSender.Object, mockLogger.Object);
    var result = service.ProcessOrder(new Order { Id = 1 });

    mockSender.Verify(s => s.Send(It.IsAny<string>()), Times.Once);
    Assert.IsTrue(result);
}
```

好处是测试不依赖真实外部服务，跑得快，还能验证方法有没有被调用、参数对不对。

---

## .NET 8 的 Keyed Services

.NET 8 之前，内置容器不支持按名字区分不同实现，想搞"同名接口多个实现"得用 Autofac 之类的第三方容器，或者自己写工厂。

.NET 8 加了 Keyed Services，原生支持了：

```csharp
builder.Services.AddKeyedScoped<IPaymentService, AlipayService>("alipay");
builder.Services.AddKeyedScoped<IPaymentService, WechatPayService>("wechat");
builder.Services.AddKeyedScoped<IPaymentService, CreditCardService>("creditcard");
```

构造函数里拿：

```csharp
public class PaymentController : ControllerBase
{
    private readonly IServiceProvider _serviceProvider;

    public PaymentController(IServiceProvider serviceProvider)
    {
        _serviceProvider = serviceProvider;
    }

    [HttpPost("{type}")]
    public IActionResult Pay(string type, decimal amount)
    {
        var paymentService = _serviceProvider.GetRequiredKeyedService<IPaymentService>(type);
        var result = paymentService.Pay(amount);
        return Ok(result);
    }
}
```

更简洁的写法是用 `[FromKeyedServices]`：

```csharp
public class PaymentController : ControllerBase
{
    [HttpPost("{type}")]
    public IActionResult Pay(
        [FromKeyedServices("alipay")] IPaymentService alipay,
        [FromKeyedServices("wechat")] IPaymentService wechat,
        string type,
        decimal amount)
    {
        var service = type switch
        {
            "alipay" => alipay,
            "wechat" => wechat,
            _ => throw new ArgumentException("不支持的支付方式")
        };

        return Ok(service.Pay(amount));
    }
}
```

> "在 .NET 8 之前，如果需要根据名称区分不同实现，我通常会用工厂模式或第三方容器（如 Autofac）。.NET 8 引入 Keyed Services 后，内置 DI 容器已能原生支持这个场景，不再需要引入额外的依赖。"

---

## 常见误区清单

| 序号 | 错误理解 | 正确理解 |
| --- | ------- | ------- |
| 1 | 中间件构造函数能直接注入 DbContext | Scoped 服务必须放 `InvokeAsync` 参数 |
| 2 | `IOptionsSnapshot` 是 Singleton | 它是 Scoped，每个请求重算 |
| 3 | 所有服务都推荐 Singleton | 按状态和场景选生命周期 |
| 4 | 哪都能 `new` 创建服务 | 统一交给容器，避免生命周期乱 |
| 5 | 属性注入是原生支持 | 内置容器不直接支持 |
| 6 | Singleton 可以引用 Scoped | 不能，根容器解析不了 |
| 7 | 后台任务能直接注入 Scoped | 要 `IServiceScopeFactory` 建作用域 |
| 8 | `IConfiguration` 要手动注册 | 自动注册，直接注入 |
| 9 | 内置 DI 支持命名注册 | .NET 8 之前不支持，之后 Keyed Services 支持 |
| 10 | 循环依赖运行时自动解决 | 容器会抛 `InvalidOperationException` |

---

## 小结

DI 是 ASP.NET Core 的地基。记住三条就够：生命周期匹配是底线（Singleton 别碰 Scoped），构造函数注入优先，Options 按场景选（`IOptions` 固定、`IOptionsSnapshot` 按请求、`IOptionsMonitor` 监听变更）。
