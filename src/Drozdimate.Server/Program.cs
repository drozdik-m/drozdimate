using Drozdimate.Business;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Web;
using MartinDrozdik.DDD.Web.Databases;
using MartinDrozdik.DDD.Web.Environments;
using MartinDrozdik.DDD.Web.Proxy;
using Microsoft.EntityFrameworkCore;
using AppServicesOptions = MartinDrozdik.DDD.Web.WebApplicationOptions;

var builder = WebApplication.CreateBuilder(args);

// Logging, error handling, OpenAPI, health checks, OpenTelemetry and HTTP client resilience
// The frontend references its assets by Vite-hashed file names, so no query-string cache busting is needed
builder.AddAppServices(AppServicesOptions.Default with
{
    UseStaticFilePathProvider = false,
});

// TLS ends at the reverse proxy, so redirects go to its port rather than to a Kestrel endpoint
builder.Services.AddHttpsRedirection(options => options.HttpsPort = 443);

// Business
builder.Services.AddBusinessRequests();

// Contexts (the schema is published from db/DrozdimateDb, never created or migrated from here)
builder.AddAppDbContext<AppDomainContext>((options, dbBuilder) => dbBuilder.UseSqlServer(options.ConnectionString));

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

// Request logging, error handling and health checks
app.UseAppMiddlewares();

// The frontend generates its API types from this document
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

// Unknown API routes answer 404
app.MapFallback("/api/{**path}", () => TypedResults.Problem(statusCode: StatusCodes.Status404NotFound))
   .ExcludeFromDescription();

// Frontend
app.UseFileServer();
app.MapFallbackToFile("index.html");

await app.RunAsync();
