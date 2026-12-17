var builder = DistributedApplication.CreateBuilder(args);

var server = builder.AddDotnetProject("server", "../Drozdimate.Server/Drozdimate.Server.csproj")
    .WithHttpHealthCheck("/health")
    .WithExternalHttpEndpoints();

var webfrontend = builder.AddViteApp("webfrontend", "../frontend")
    .WithReference(server)
    .WaitFor(server);

server.PublishWithContainerFiles(webfrontend, "wwwroot");

await builder.Build().RunAsync();
