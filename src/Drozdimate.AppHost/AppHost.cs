var builder = DistributedApplication.CreateBuilder(args);

// MSSQL database, published from db/DrozdimateDb
var database = builder.AddConnectionString("Database");

var server = builder.AddDotnetProject("server", "../Drozdimate.Server/Drozdimate.Server.csproj")
    .WithEnvironment("App__Database__ConnectionString", database)
    .WithHttpHealthCheck("/health")
    .WithExternalHttpEndpoints();

var webfrontend = builder.AddViteApp("webfrontend", "../frontend")
    .WithReference(server)
    .WaitFor(server);

server.PublishWithContainerFiles(webfrontend, "wwwroot");

await builder.Build().RunAsync();
