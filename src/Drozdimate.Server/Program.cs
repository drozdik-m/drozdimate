using Drozdimate.Business;
using Drozdimate.Business.Idempotency;
using Drozdimate.Infrastructure;
using Drozdimate.Infrastructure.Databases;
using Drozdimate.Server.ApiDocument;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Idempotency;
using MartinDrozdik.DDD.Web;
using MartinDrozdik.DDD.Web.Databases;
using MartinDrozdik.DDD.Web.Environments;
using MartinDrozdik.DDD.Web.Middlewares;
using MartinDrozdik.DDD.Web.OpenApi;
using MartinDrozdik.DDD.Web.Proxy;
using MartinDrozdik.DDD.Web.RecurringTasks;
using Microsoft.EntityFrameworkCore;
using AppServicesOptions = MartinDrozdik.DDD.Web.WebApplicationOptions;

var builder = WebApplication.CreateBuilder(args);

// The build starts the app to write the OpenAPI document; required settings get placeholders then
if (OpenApiBuild.IsRunning)
{
    builder.Configuration.AddInMemoryCollection(OpenApiBuild.PlaceholderSettings);
}

// Logging, error handling, OpenAPI, health checks, OpenTelemetry and HTTP client resilience
// The frontend references its assets by Vite-hashed file names, so no query-string cache busting is needed
builder.AddAppServices(AppServicesOptions.Default with
{
    UseStaticFilePathProvider = false,
});

// TLS ends at the reverse proxy, so redirects go to its port rather than to a Kestrel endpoint
builder.Services.AddHttpsRedirection(options => options.HttpsPort = 443);

// Sign-in (OpenID Connect), the session cookie and the authorization policies
builder.AddAppAuthentication();

// Business
builder.Services.AddBusinessRequests();

// The API: AuthController, and the module controllers, which derive from ApiControllerBase
builder.Services.AddControllers();
builder.Services.AddAppOpenApi(options => options.AddOperationTransformer<IdempotencyKeyTransformer>());

// Contexts (the schema is published from db/DrozdimateDb, never created or migrated from here)
builder.AddAppDbContext<AppDomainContext>((options, dbBuilder) => dbBuilder.UseSqlServer(options.ConnectionString));

// SQL Server connection failures answer 503 with Retry-After through the library's handler, instead of 500
builder.Services.AddDatabaseUnavailableDetector<SqlServerUnavailableDetector>();

// Stored answers of repeated requests are needed for about a day
builder.AddRecurringTask<IdempotencyCleanupTask>(options =>
{
    options.InitialDelay = TimeSpan.FromMinutes(1);
    options.Period = TimeSpan.FromHours(1);
    options.Timeout = TimeSpan.FromMinutes(5);
});

// Create the app
var app = builder.Build();

// --- Request pipeline ---
// Forwarded headers come first, so everything after sees the public scheme, host and client address
app.IsBehindProxy();

if (!app.Environment.IsDevelopment() && !app.Environment.IsTesting())
{
    app.UseHsts();
    app.UseHttpsRedirection();
}

// Every /api error answer is problem details (contracts/http-api.md), including the library's bodiless 404 for
// BusinessNotFoundException: registered ahead of the exception handler, so it sees what the handler writes.
// Other paths keep the library's behaviour, which its ErrorHandlingTests check.
app.UseWhen(context => context.Request.Path.StartsWithSegments("/api"), api => api.UseStatusCodePages());

// Request logging, the exception handler (problem details, 503 for an unreachable database) and anonymous health checks
app.UseAppMiddlewares();

// Frontend files hold no user data, so they are served before authentication
app.UseFileServer();

// Authentication answers the OIDC callbacks before the CSRF check, which they could not pass
app.UseAuthentication();
app.UseAuthorization();
app.UseMiddleware<CsrfHeaderMiddleware>();

// The frontend generates its API types from this document
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi().AllowAnonymous();
}

// Sign-in, sign-out and the current person (reachable without the user role), and the modules under /api (which require it)
app.MapControllers();

// Unknown API routes answer 404, but only to someone allowed to use the API
app.MapFallback("/api/{**path}", () => TypedResults.Problem(statusCode: StatusCodes.Status404NotFound))
   .RequireAuthorization(Policies.AppUser)
   .ExcludeFromDescription();

// Frontend shell  sends the visitor to sign-in if they have no session
app.MapFallbackToFile("index.html").AllowAnonymous();

await app.RunAsync();
