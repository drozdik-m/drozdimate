var builder = DistributedApplication.CreateBuilder(args);

// MSSQL database, published from db/DrozdimateDb
var database = builder.AddConnectionString("Database");

// --- Identity provider (Keycloak) ---
// Development credentials only (keycloak/README.md). Override them with user secrets on the AppHost.
var keycloakAdminPassword = builder.AddParameter("keycloak-admin-password", "admin", secret: true);
var oidcClientSecret = builder.AddParameter("oidc-client-secret", "drozdimate-dev-secret", secret: true);

// The port is pinned because it is part of the issuer
// A port that changed between runs would give every person a new identity (research R-03).
// The container and its volume persist; the realm file is imported only into an empty volume.
var keycloak = builder.AddKeycloak("keycloak", port: 8180, adminPassword: keycloakAdminPassword)
    .WithLifetime(ContainerLifetime.Persistent)
    .WithDataVolume()
    .WithRealmImport("./keycloak/realms")
    .WithBindMount("./keycloak/themes/drozdimate", "/opt/keycloak/themes/drozdimate", isReadOnly: true);

var server = builder.AddDotnetProject("server", "../Drozdimate.Server/Drozdimate.Server.csproj")
    .WithEnvironment("App__Database__ConnectionString", database)
    .WithReference(keycloak)
    .WaitFor(keycloak)
    .WithEnvironment("App__Authentication__Oidc__Authority", ReferenceExpression.Create($"{keycloak.GetEndpoint("http").Property(EndpointProperty.Url)}/realms/drozdimate"))
    .WithEnvironment("App__Authentication__Oidc__ClientId", "drozdimate-web")
    .WithEnvironment("App__Authentication__Oidc__ClientSecret", oidcClientSecret)
    .WithEnvironment("App__Authentication__Oidc__RequireHttpsMetadata", "false")
    .WithHttpHealthCheck("/health")
    .WithExternalHttpEndpoints();

// The port is pinned because the identity provider only returns the browser to registered addresses, and http://localhost:5173 is the one registered for the frontend (research R-12)
var webfrontend = builder.AddViteApp("webfrontend", "../frontend")
    .WithEndpoint("http", endpoint =>
    {
        endpoint.Port = 5173;
        endpoint.IsProxied = false;
    })
    .WithReference(server)
    .WaitFor(server);

// Component workshop, started on demand from the Aspire dashboard.
// The port matches the "storybook" script in package.json. Packages come from the webfrontend's install, so two installs never run in the same folder.
builder.AddJavaScriptApp("storybook", "../frontend", "storybook")
    .WithNpm(install: false)
    .WithHttpEndpoint(port: 6006, isProxied: false)
    .WithExplicitStart()
    .ExcludeFromManifest();

server.PublishWithContainerFiles(webfrontend, "wwwroot");

await builder.Build().RunAsync();
