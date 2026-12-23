---
date: 2026-05-07T16:19:00
banner: /images/aspnetcore1.webp
title: ASP.NET Core 面试题 认证与授权
description: 系统梳理 ASP.NET Core 中身份验证和授权的核心知识点，涵盖 Identity、JWT、Cookie 认证、角色/策略授权、Claims、自定义授权处理器、2FA 及安全最佳实践。
category: .NET Core
categories:
  - 后端开发
  - 面试题
tags:
  - aspnetcore
  - 进阶
  - 梳理
---

# ASP.NET Core 面试题 认证与授权

第一次独立给项目做登录的时候，我把"认证"和"授权"混成了一个东西，以为 `[Authorize]` 就是验证密码。结果密码验过了，一个普通用户直接把管理员的接口调通了——我根本没做权限检查。后来才把这俩词掰开：认证是验明正身，授权才是查你的权限。

---

## 认证和授权是两回事

| 概念 | 英文 | 核心问题 | 通俗解释 |
|------|------|---------|----------|
| 身份验证 | Authentication | 你是谁？ | 验证用户身份，确认其真实存在 |
| 授权 | Authorization | 你能做什么？ | 根据身份判断其是否有权执行操作 |

打个比方：进机场安检出示身份证加机票，那是认证；登机牌上印着"商务舱"所以你能进商务舱休息室，那是授权。

在 ASP.NET Core 里：

```csharp
// Authentication：中间件负责验证身份
app.UseAuthentication();

// Authorization：中间件负责检查权限
app.UseAuthorization();

// 控制器中使用特性控制访问
[Authorize]                           // 要求登录（身份验证通过）
[Authorize(Roles = "Admin")]          // 要求角色为 Admin（授权检查）
[Authorize(Policy = "CanEdit")]       // 要求满足自定义策略（授权检查）
[AllowAnonymous]                      // 允许匿名访问（跳过认证）
```

一次请求的流程：

```
客户端请求
    ↓
① Authentication 中间件执行
    ↓
    解析请求中的凭证（Cookie / JWT / API Key）
    ↓
    验证凭证有效性 → 创建 ClaimsPrincipal（用户身份）
    ↓
② Authorization 中间件执行
    ↓
    [Authorize] 检查用户是否已认证
    ↓
    [Authorize(Roles)] / [Authorize(Policy)] 检查权限
    ↓
③ 进入 Controller / Action
```

---

## ASP.NET Core Identity 是什么

Identity 是微软官方的用户管理框架，开箱即用：

| 功能模块 | 说明 |
|---------|------|
| 用户注册/登录 | 支持用户名/密码、外部登录 |
| 角色管理 | 创建/分配角色 |
| 声明管理 | 为用户附加 Claims |
| 密码管理 | 哈希存储、重置密码、强制修改 |
| 双因素认证（2FA） | 支持 TOTP、短信、邮件 |
| 令牌生成 | 密码重置令牌、邮箱确认令牌 |
| 外部登录 | Google、Facebook、Microsoft、Twitter、OIDC 等 |

安装：

```bash
dotnet add package Microsoft.AspNetCore.Identity.EntityFrameworkCore
dotnet add package Microsoft.EntityFrameworkCore.SqlServer
```

配置起来：

```csharp
// 1. 定义 ApplicationUser（可扩展 IdentityUser）
public class ApplicationUser : IdentityUser
{
    public string? FullName { get; set; }  // 添加自定义属性
    public DateTime? DateOfBirth { get; set; }
}

// 2. DbContext
public class ApplicationDbContext : IdentityDbContext<ApplicationUser>
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
        : base(options) { }
}

// 3. Program.cs 注册服务
builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddIdentity<ApplicationUser, IdentityRole>()
    .AddEntityFrameworkStores<ApplicationDbContext>()
    .AddDefaultTokenProviders()
    .AddRoles<IdentityRole>();  // 启用角色管理

// 4. 配置 Identity 选项（可选）
builder.Services.Configure<IdentityOptions>(options =>
{
    // 密码策略
    options.Password.RequireDigit = true;
    options.Password.RequireLowercase = true;
    options.Password.RequireUppercase = true;
    options.Password.RequireNonAlphanumeric = true;
    options.Password.RequiredLength = 8;
    
    // 锁死策略
    options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
    options.Lockout.MaxFailedAccessAttempts = 5;
    
    // 用户选项
    options.User.RequireUniqueEmail = true;
});

// 5. 启用认证中间件
app.UseAuthentication();
app.UseAuthorization();
```

默认生成的表：

| 表名 | 用途 |
|------|------|
| `AspNetUsers` | 用户信息 |
| `AspNetRoles` | 角色信息 |
| `AspNetUserRoles` | 用户-角色关联（多对多） |
| `AspNetUserClaims` | 用户声明 |
| `AspNetRoleClaims` | 角色声明 |
| `AspNetUserLogins` | 外部登录关联 |
| `AspNetUserTokens` | 用户令牌（如 2FA、重置密码） |

常用 API：

```csharp
// UserManager<T>：用户管理
var userManager = serviceProvider.GetRequiredService<UserManager<ApplicationUser>>();

// 创建用户
var result = await userManager.CreateAsync(user, password);

// 添加角色
await userManager.AddToRoleAsync(user, "Admin");

// 添加声明
await userManager.AddClaimAsync(user, new Claim("Permission", "Edit"));

// SignInManager<T>：登录管理
var signInManager = serviceProvider.GetRequiredService<SignInManager<ApplicationUser>>();

// 登录
await signInManager.SignInAsync(user, isPersistent: false);

// 外部登录
await signInManager.ExternalLoginSignInAsync(loginInfo, isPersistent: false);

// RoleManager<T>：角色管理
var roleManager = serviceProvider.GetRequiredService<RoleManager<IdentityRole>>();

// 创建角色
await roleManager.CreateAsync(new IdentityRole("Admin"));
```

注意 `SignInManager` 依赖 Cookie 认证。无状态 API（JWT）场景推荐用 `UserManager` 签发 JWT，别用 `SignInManager`。

---

## Cookie 认证

传统 MVC 应用默认用 Cookie 维持登录状态：

```csharp
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.LoginPath = "/Account/Login";           // 未登录时跳转的路径
        options.LogoutPath = "/Account/Logout";
        options.AccessDeniedPath = "/Account/AccessDenied";
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.SlidingExpiration = true;               // 滑动过期
        options.Cookie.HttpOnly = true;                 // 防止 XSS 读取 Cookie
        options.Cookie.SecurePolicy = CookieSecurePolicy.Always; // 仅 HTTPS
        options.Cookie.SameSite = SameSiteMode.Strict;  // 防止 CSRF
    });
```

登录登出：

```csharp
public class AccountController : Controller
{
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly UserManager<ApplicationUser> _userManager;

    [HttpPost]
    public async Task<IActionResult> Login(LoginViewModel model)
    {
        if (!ModelState.IsValid) return View(model);
        
        var result = await _signInManager.PasswordSignInAsync(
            model.Email, model.Password, 
            model.RememberMe, lockoutOnFailure: true);
        
        if (result.Succeeded)
        {
            return RedirectToAction("Index", "Home");
        }
        
        ModelState.AddModelError(string.Empty, "登录失败");
        return View(model);
    }

    [HttpPost]
    public async Task<IActionResult> Logout()
    {
        await _signInManager.SignOutAsync();
        return RedirectToAction("Index", "Home");
    }
}
```

Cookie 和 JWT 的对比：

| 对比维度 | Cookie 认证 | JWT 认证 |
|---------|-----------|----------|
| 状态 | 有状态（服务器需维护 Session） | 无状态（令牌自包含） |
| 存储位置 | Cookie（浏览器自动发送） | 通常存储在 localStorage / HTTP-only Cookie |
| 适用场景 | 传统 MVC / Razor Pages | Web API / SPA / 微服务 |
| 跨域 | 需要 CORS 配置 | 天然支持跨域 |
| 安全性 | 受 Cookie 安全策略保护 | 需注意 XSS 和 CSRF 防护 |

---

## JWT 认证

JWT 是轻量级的 URL 安全令牌格式，三段组成：`Header.Payload.Signature`。Header 是令牌类型和签名算法，Payload 是用户身份信息（Claims），Signature 是验签防篡改。

配置：

```csharp
// 1. 定义 JWT 配置
public class JwtSettings
{
    public string Secret { get; set; } = string.Empty;
    public string Issuer { get; set; } = string.Empty;
    public string Audience { get; set; } = string.Empty;
    public int ExpirationMinutes { get; set; } = 30;
}

// 2. 注册 JWT 认证
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        var jwtSettings = builder.Configuration.GetSection("JwtSettings").Get<JwtSettings>();
        var key = Encoding.UTF8.GetBytes(jwtSettings.Secret);
        
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtSettings.Issuer,
            ValidAudience = jwtSettings.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(key),
            
            // 可选：容错
            ClockSkew = TimeSpan.FromSeconds(30)  // 允许 30 秒时间偏差
        };
        
        // 可选：从请求头以外的来源读取令牌
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                // 从查询字符串读取令牌（如 SignalR）
                var token = context.Request.Query["access_token"];
                if (!string.IsNullOrEmpty(token))
                {
                    context.Token = token;
                }
                return Task.CompletedTask;
            }
        };
    });

// 3. 启用
app.UseAuthentication();
app.UseAuthorization();
```

签发：

```csharp
public class TokenService
{
    private readonly JwtSettings _settings;

    public TokenService(IOptions<JwtSettings> settings)
    {
        _settings = settings.Value;
    }

    public string GenerateToken(ApplicationUser user, IList<string> roles)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_settings.Secret));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id),
            new Claim(JwtRegisteredClaimNames.Email, user.Email),
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            new Claim(ClaimTypes.Name, user.UserName ?? user.Email)
        };

        // 添加角色作为 Claims
        foreach (var role in roles)
        {
            claims.Add(new Claim(ClaimTypes.Role, role));
        }

        var token = new JwtSecurityToken(
            issuer: _settings.Issuer,
            audience: _settings.Audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(_settings.ExpirationMinutes),
            signingCredentials: credentials
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
```

使用：

```csharp
// 客户端请求时在 Authorization 头中携带
// Authorization: Bearer eyJhbGciOiJIUzI1NiIs...

// 控制器中通过 [Authorize] 保护
[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ProductsController : ControllerBase
{
    // 获取当前用户信息
    [HttpGet("me")]
    public IActionResult GetCurrentUser()
    {
        var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        var email = User.FindFirst(ClaimTypes.Email)?.Value;
        return Ok(new { UserId = userId, Email = email });
    }
}
```

---

## 刷新令牌

JWT 有效期短（5-30 分钟），过期了不想让用户重新登录，就用刷新令牌：

```
客户端
    ↓
① 登录：获得 Access Token（短效）+ Refresh Token（长效，如 7 天）
    ↓
② 请求 API：携带 Access Token
    ↓
③ Access Token 过期 → 返回 401
    ↓
④ 客户端用 Refresh Token 请求 /api/auth/refresh
    ↓
⑤ 服务端验证 Refresh Token → 颁发新的 Access Token
    ↓
⑥ 客户端继续请求
```

实现：

```csharp
// 用户表扩展 Refresh Token 字段
public class ApplicationUser : IdentityUser
{
    public string? RefreshToken { get; set; }
    public DateTime? RefreshTokenExpiry { get; set; }
}

// 刷新端点
[HttpPost("refresh")]
public async Task<IActionResult> Refresh([FromBody] RefreshTokenRequest request)
{
    // 1. 验证 Refresh Token
    var user = await _userManager.Users
        .FirstOrDefaultAsync(u => u.RefreshToken == request.RefreshToken);
    
    if (user == null || user.RefreshTokenExpiry < DateTime.UtcNow)
    {
        return Unauthorized("无效或过期的刷新令牌");
    }
    
    // 2. 生成新的 Access Token
    var roles = await _userManager.GetRolesAsync(user);
    var newToken = _tokenService.GenerateToken(user, roles);
    
    // 3. 可选：轮换刷新令牌
    var newRefreshToken = Guid.NewGuid().ToString();
    user.RefreshToken = newRefreshToken;
    user.RefreshTokenExpiry = DateTime.UtcNow.AddDays(7);
    await _userManager.UpdateAsync(user);
    
    return Ok(new
    {
        AccessToken = newToken,
        RefreshToken = newRefreshToken,
        ExpiresIn = _jwtSettings.ExpirationMinutes * 60
    });
}
```

安全上几条：刷新令牌存数据库，支持吊销；每次刷新轮换，旧令牌作废；别暴露给前端，放 HTTP-only Cookie；有效期 7-30 天；一次性使用。

---

## 角色授权

最简单的授权方式，`[Authorize(Roles = "...")]` 控制：

```csharp
// 单个角色
[Authorize(Roles = "Admin")]
public IActionResult AdminPanel() => View();

// 多个角色（或关系）
[Authorize(Roles = "Admin, Manager")]
public IActionResult Management() => View();

// 多个角色（与关系）— 需要同时拥有两个角色
[Authorize(Roles = "Admin")]
[Authorize(Roles = "Manager")]
public IActionResult SuperAdmin() => View();

// 控制器级别 + Action 级别组合
[Authorize(Roles = "Admin")]
public class AdminController : Controller
{
    [Authorize(Roles = "SuperAdmin")]  // 需要 Admin AND SuperAdmin
    public IActionResult SuperOnly() => View();
}
```

---

## 策略授权

角色粒度不够的时候用策略：

```csharp
// 1. 注册策略
builder.Services.AddAuthorization(options =>
{
    // 单一声明
    options.AddPolicy("CanEdit", policy =>
        policy.RequireClaim("Permission", "Edit"));
    
    // 多条件组合
    options.AddPolicy("EditOrAdmin", policy =>
        policy.RequireAssertion(ctx =>
            ctx.User.IsInRole("Admin") ||
            ctx.User.HasClaim("Permission", "Edit")));
    
    // 复杂策略
    options.AddPolicy("StrictPolicy", policy =>
    {
        policy.RequireAuthenticatedUser();
        policy.RequireClaim("Tenant");
        policy.RequireRole("Admin");
    });
});

// 2. 使用策略
[Authorize(Policy = "CanEdit")]
public IActionResult Edit() => View();

[Authorize(Policy = "EditOrAdmin")]
public IActionResult Manage() => View();
```

---

## 声明（Claims）

声明是用户属性的键值对，可以做细粒度授权。

加声明：

```csharp
// 创建用户时添加声明
await userManager.AddClaimAsync(user, new Claim("Permission", "Edit"));
await userManager.AddClaimAsync(user, new Claim("Department", "Sales"));
await userManager.AddClaimAsync(user, new Claim("DateOfBirth", "1990-01-01"));
```

代码里读：

```csharp
[HttpGet]
public IActionResult Profile()
{
    var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    var email = User.FindFirst(ClaimTypes.Email)?.Value;
    var permission = User.FindFirst("Permission")?.Value;
    var department = User.FindFirst("Department")?.Value;
    
    return Ok(new { userId, email, permission, department });
}
```

基于声明的策略：

```csharp
// 基于声明值
options.AddPolicy("SalesOnly", policy =>
    policy.RequireClaim("Department", "Sales"));

// 基于声明存在性
options.AddPolicy("HasEditPermission", policy =>
    policy.RequireClaim("Permission"));
```

---

## 自定义授权处理器

内置方式满足不了的（比如"年满 18 岁"），就自己写。以年龄限制为例，分四步。

第一步定义 Requirement：

```csharp
public class MinimumAgeRequirement : IAuthorizationRequirement
{
    public int MinimumAge { get; }
    
    public MinimumAgeRequirement(int minimumAge)
    {
        MinimumAge = minimumAge;
    }
}
```

第二步实现 Handler：

```csharp
public class MinimumAgeHandler : AuthorizationHandler<MinimumAgeRequirement>
{
    protected override Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        MinimumAgeRequirement requirement)
    {
        // 从声明中获取出生日期
        var dobClaim = context.User.FindFirst("DateOfBirth")?.Value;
        
        if (string.IsNullOrEmpty(dobClaim))
        {
            return Task.CompletedTask;  // 无声明 → 验证失败（无 Success）
        }
        
        if (DateTime.TryParse(dobClaim, out var dateOfBirth))
        {
            var age = DateTime.UtcNow.Year - dateOfBirth.Year;
            if (dateOfBirth.Date > DateTime.UtcNow.AddYears(-age))
            {
                age--;
            }
            
            if (age >= requirement.MinimumAge)
            {
                context.Succeed(requirement);  // 满足条件
            }
        }
        
        return Task.CompletedTask;
    }
}
```

第三步注册策略和 Handler：

```csharp
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("Age18Policy", policy =>
        policy.Requirements.Add(new MinimumAgeRequirement(18)));
});

builder.Services.AddSingleton<IAuthorizationHandler, MinimumAgeHandler>();
```

第四步用：

```csharp
[Authorize(Policy = "Age18Policy")]
[HttpGet("adult-content")]
public IActionResult GetAdultContent()
{
    return Ok("您已年满 18 岁，可访问此内容");
}
```

多个 Requirement 是与的关系，全部满足才通过：

```csharp
// 所有 Requirement 必须全部满足
options.AddPolicy("Strict", policy =>
{
    policy.RequireAuthenticatedUser();
    policy.RequireClaim("Tenant");
    policy.Requirements.Add(new MinimumAgeRequirement(21));
});
```

---

## [Authorize] 和 [AllowAnonymous]

| 特性 | 作用 | 使用场景 |
|------|------|----------|
| `[Authorize]` | 要求用户已登录 | 所有需要登录的页面/API |
| `[Authorize(Roles = "Admin")]` | 仅允许特定角色 | 管理后台 |
| `[Authorize(Policy = "CanEdit")]` | 满足自定义策略 | 精细化权限控制 |
| `[AllowAnonymous]` | 允许匿名访问 | 登录页面、注册页面、公开 API |

```csharp
[Authorize]  // 整个控制器需要登录
public class DashboardController : Controller
{
    public IActionResult Index() => View();
    
    [AllowAnonymous]  // 此 Action 允许匿名访问
    public IActionResult PublicInfo() => View();
}
```

---

## 外部登录

ASP.NET Core 支持 Google、微软、Facebook、OIDC 这些提供方：

```csharp
builder.Services.AddAuthentication()
    .AddGoogle(options =>
    {
        options.ClientId = builder.Configuration["Authentication:Google:ClientId"];
        options.ClientSecret = builder.Configuration["Authentication:Google:ClientSecret"];
    })
    .AddMicrosoftAccount(options =>
    {
        options.ClientId = builder.Configuration["Authentication:Microsoft:ClientId"];
        options.ClientSecret = builder.Configuration["Authentication:Microsoft:ClientSecret"];
    })
    .AddFacebook(options =>
    {
        options.AppId = builder.Configuration["Authentication:Facebook:AppId"];
        options.AppSecret = builder.Configuration["Authentication:Facebook:AppSecret"];
    })
    .AddOpenIdConnect(options =>
    {
        options.Authority = "https://your-identity-server";
        options.ClientId = "your-client-id";
        options.ClientSecret = "your-client-secret";
        options.ResponseType = "code";
        options.Scope.Add("openid");
        options.Scope.Add("profile");
        options.Scope.Add("email");
    });
```

跟 Identity 集成时，外部登录可以自动关联到本地账户：

```csharp
// 1. 配置外部登录
builder.Services.AddAuthentication()
    .AddGoogle(options => { /* ... */ });

// 2. 在登录页面中添加外部登录按钮
<a asp-action="ExternalLogin" asp-route-provider="Google">登录 Google</a>

// 3. 外部登录回调处理
[HttpGet("ExternalLoginCallback")]
public async Task<IActionResult> ExternalLoginCallback(string returnUrl = null)
{
    var info = await _signInManager.GetExternalLoginInfoAsync();
    if (info == null)
    {
        return RedirectToAction(nameof(Login));
    }
    
    // 尝试使用外部登录信息登录
    var result = await _signInManager.ExternalLoginSignInAsync(
        info.LoginProvider, info.ProviderKey, isPersistent: false);
    
    if (result.Succeeded)
    {
        return RedirectToLocal(returnUrl);
    }
    
    // 如果用户不存在，跳转到注册页面关联
    ViewData["ReturnUrl"] = returnUrl;
    ViewData["LoginProvider"] = info.LoginProvider;
    return View("ExternalLoginConfirmation", new ExternalLoginConfirmationViewModel());
}
```

---

## 双因素认证

Identity 原生支持 2FA，三种方式：

| 方式 | 说明 | 适用场景 |
|------|------|----------|
| TOTP（身份验证器） | 使用 Google Authenticator / Microsoft Authenticator | 最安全，推荐 |
| 短信（SMS） | 发送验证码到手机 | 用户接受度较高 |
| 邮件（Email） | 发送验证码到邮箱 | 备用方式 |

启用和验证的完整流程：

```csharp
// 1. 配置 Identity 支持 2FA
builder.Services.Configure<IdentityOptions>(options =>
{
    options.SignIn.RequireConfirmedAccount = true;
});

// 2. 为用户启用 2FA
[HttpPost("enable-2fa")]
public async Task<IActionResult> EnableTwoFactorAuthentication()
{
    var user = await _userManager.GetUserAsync(User);
    var isEnabled = await _userManager.SetTwoFactorEnabledAsync(user, true);
    return Ok(new { Enabled = isEnabled });
}

// 3. 生成验证码（TOTP）
[HttpGet("2fa-qr")]
public async Task<IActionResult> GetTwoFactorQrCode()
{
    var user = await _userManager.GetUserAsync(User);
    var key = await _userManager.GetAuthenticatorKeyAsync(user);
    if (string.IsNullOrEmpty(key))
    {
        await _userManager.ResetAuthenticatorKeyAsync(user);
        key = await _userManager.GetAuthenticatorKeyAsync(user);
    }
    
    var qrUrl = $"otpauth://totp/{Uri.EscapeDataString("MyApp")}:{user.Email}?secret={key}&issuer=MyApp";
    return Ok(new { QrUrl = qrUrl, Key = key });
}

// 4. 验证 2FA 码
[HttpPost("verify-2fa")]
public async Task<IActionResult> VerifyTwoFactor([FromBody] TwoFactorCodeDto dto)
{
    var user = await _userManager.GetUserAsync(User);
    var isValid = await _userManager.VerifyTwoFactorTokenAsync(
        user, _userManager.Options.Tokens.AuthenticatorTokenProvider, dto.Code);
    
    if (isValid)
    {
        await _userManager.SetTwoFactorEnabledAsync(user, true);
        return Ok(new { Success = true });
    }
    
    return BadRequest("验证码无效");
}
```

登录时走到 2FA 分支：

```csharp
[HttpPost("login")]
public async Task<IActionResult> Login(LoginViewModel model)
{
    var user = await _userManager.FindByEmailAsync(model.Email);
    if (user == null)
    {
        return Unauthorized("用户不存在");
    }
    
    // 检查密码
    var isPasswordValid = await _userManager.CheckPasswordAsync(user, model.Password);
    if (!isPasswordValid)
    {
        return Unauthorized("密码错误");
    }
    
    // 检查是否启用了 2FA
    if (await _userManager.GetTwoFactorEnabledAsync(user))
    {
        // 要求用户提供 2FA 验证码
        var code = await _userManager.GenerateTwoFactorTokenAsync(
            user, _userManager.Options.Tokens.AuthenticatorTokenProvider);
        // 通过邮件/短信发送 code
        return Ok(new { RequiresTwoFactor = true, UserId = user.Id });
    }
    
    // 正常登录
    await _signInManager.SignInAsync(user, isPersistent: false);
    return Ok(new { Success = true });
}

[HttpPost("verify-2fa-login")]
public async Task<IActionResult> VerifyTwoFactorLogin(VerifyTwoFactorDto dto)
{
    var user = await _userManager.FindByIdAsync(dto.UserId);
    var isValid = await _userManager.VerifyTwoFactorTokenAsync(
        user, _userManager.Options.Tokens.AuthenticatorTokenProvider, dto.Code);
    
    if (!isValid)
    {
        return Unauthorized("验证码无效");
    }
    
    await _signInManager.SignInAsync(user, isPersistent: false);
    return Ok(new { Success = true });
}
```

---

## 令牌过期和吊销

JWT 的过期时间由签发时的 `Expires` 字段控制。但 JWT 无状态，吊销要额外机制。

黑名单方案：

```csharp
// 1. 维护一个 Redis/数据库黑名单
public class TokenBlacklistService
{
    private readonly IMemoryCache _cache;

    public TokenBlacklistService(IMemoryCache cache)
    {
        _cache = cache;
    }

    public void AddToBlacklist(string token, TimeSpan expiry)
    {
        _cache.Set($"blacklist:{token}", true, expiry);
    }

    public bool IsBlacklisted(string token)
    {
        return _cache.TryGetValue($"blacklist:{token}", out _);
    }
}

// 2. JWT 中间件中检查黑名单
services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = context =>
            {
                var token = context.SecurityToken as JwtSecurityToken;
                var blacklist = context.HttpContext.RequestServices
                    .GetRequiredService<TokenBlacklistService>();
                
                if (blacklist.IsBlacklisted(token?.RawData ?? string.Empty))
                {
                    context.Fail("Token has been revoked");
                }
                return Task.CompletedTask;
            }
        };
    });
```

版本号方案：用户表里存 `TokenVersion`，签发时塞进 Claims，吊销就递增：

```csharp
public class ApplicationUser : IdentityUser
{
    public int TokenVersion { get; set; }
}

// 签发 JWT 时包含版本号
var claims = new List<Claim>
{
    new Claim("TokenVersion", user.TokenVersion.ToString())
};

// 吊销用户的所有令牌
user.TokenVersion++;
await _userManager.UpdateAsync(user);
```

---

## Data Protection

ASP.NET Core 内置的 Data Protection API 用来加密敏感数据：认证 Cookie、密码重置令牌、邮箱确认令牌、防伪令牌都靠它。

```csharp
services.AddDataProtection()
    .PersistKeysToFileSystem(new DirectoryInfo(@"\\server\keys\"))  // 密钥存储位置
    .SetApplicationName("MyApp")                                    // 应用隔离
    .SetDefaultKeyLifetime(TimeSpan.FromDays(90))                  // 密钥生命周期
    .ProtectKeysWithCertificate("path/to/certificate.pfx");        // 密钥加密
```

多实例部署时所有服务器必须共享密钥存储路径，不然 Cookie 和令牌跨实例解不开。

---

## 多租户身份验证

多租户的常见做法：Tenant ID 存 Claims，中间件解析当前租户，数据按租户过滤：

```csharp
// 1. 在 Claims 中存储 Tenant ID
public class TenantClaimHandler : AuthorizationHandler<IAuthorizationRequirement>
{
    protected override Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        IAuthorizationRequirement requirement)
    {
        var tenantId = context.User.FindFirst("TenantId")?.Value;
        // 基于 TenantId 进行授权判断
        return Task.CompletedTask;
    }
}

// 2. 中间件解析当前租户
app.Use(async (context, next) =>
{
    var tenantId = context.Request.Headers["X-Tenant-Id"].FirstOrDefault();
    if (!string.IsNullOrEmpty(tenantId))
    {
        // 将租户信息存储到 HttpContext 中
        context.Items["TenantId"] = tenantId;
    }
    await next();
});

// 3. 按租户过滤数据
public class ProductService
{
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly AppDbContext _context;

    public async Task<List<Product>> GetProductsAsync()
    {
        var tenantId = _httpContextAccessor.HttpContext?.Items["TenantId"] as string;
        return await _context.Products
            .Where(p => p.TenantId == tenantId)
            .ToListAsync();
    }
}
```

---

## 密码存储安全

Identity 默认用 PBKDF2 哈希密码：

```
用户密码 → 生成随机盐 → PBKDF2 迭代 → 存储 {盐 + 哈希结果}
```

想换算法（比如 Argon2id 或 bcrypt）就自己实现 `IPasswordHasher`：

```csharp
public class CustomPasswordHasher<TUser> : IPasswordHasher<TUser>
    where TUser : class
{
    public string HashPassword(TUser user, string password)
    {
        // 使用 Argon2id 或 bcrypt
        return BCrypt.HashPassword(password, BCrypt.GenerateSalt());
    }

    public PasswordVerificationResult VerifyHashedPassword(
        TUser user, string hashedPassword, string providedPassword)
    {
        var isValid = BCrypt.Verify(providedPassword, hashedPassword);
        return isValid 
            ? PasswordVerificationResult.Success 
            : PasswordVerificationResult.Failed;
    }
}

// 注册自定义 PasswordHasher
services.AddScoped<IPasswordHasher<ApplicationUser>, CustomPasswordHasher<ApplicationUser>>();
```

原则：不存明文；每用户独立随机盐；PBKDF2 / bcrypt / Argon2id 这种强哈希；迭代次数随硬件提升适当加；密码至少 8 位含大小写数字特殊字符。

---

## 容易踩的坑

| 序号 | 常见错误 | 正确理解 |
|------|-----------|-----------|
| 1 | 混淆 Authentication 和 Authorization | Authentication = 你是谁，Authorization = 你能做什么 |
| 2 | 忘记调用 `app.UseAuthentication()` | 认证中间件必须显式添加到管道 |
| 3 | 在无状态 API 中使用 Cookie 认证 | API 推荐使用 JWT Bearer 认证 |
| 4 | JWT Secret 硬编码在代码中 | 应存储在环境变量 / Key Vault / 配置中 |
| 5 | 刷新令牌与访问令牌存放在同一处 | 刷新令牌应安全存储（如 HTTP-only Cookie） |
| 6 | 忘记设置 JWT 过期时间 | 无过期时间 = 永久有效，存在安全风险 |
| 7 | 所有 Action 都加 `[Authorize]` | 登录/注册等公开端点加 `[AllowAnonymous]` |
| 8 | 角色授权过细或过粗 | 复杂权限用策略授权（Policy），简单用角色授权 |
| 9 | 不配置 Cookie 安全选项 | 生产环境设置 `HttpOnly`、`Secure`、`SameSite` |
| 10 | 多服务器不共享 Data Protection 密钥 | 多实例需共享密钥存储，否则 Cookie/令牌解密失败 |

---

## 小结

认证和授权就一句话：认证先行，授权随后，中间件顺序不能反（`UseAuthentication` 在 `UseAuthorization` 前）。密码用强哈希、密钥放环境变量或 Key Vault、Cookie 配好 `HttpOnly` 和 `Secure`。权限给最小的，别图省事全放开。
