using System.Text.Json;
using System.Text.RegularExpressions;

namespace Drozdimate.Server.Tests.Keycloak;

/// <summary>
/// Checks the committed local Keycloak configuration (spec FR-042, contracts/keycloak-realm.md "Automated checks").
/// </summary>
/// <remarks>
/// Keycloak imports the realm only into an empty volume, so a broken file would surface late. These tests read the files directly.
/// </remarks>
public sealed partial class KeycloakRealmTests : IDisposable
{
    private const string ClientId = "drozdimate-web";

    private static readonly string AppHostDirectory = Path.Combine(FindSolutionDirectory(), "Drozdimate.AppHost");

    private readonly JsonDocument _realm = JsonDocument.Parse(File.ReadAllText(Path.Combine(AppHostDirectory, "keycloak", "realms", "drozdimate-realm.json")));

    private JsonElement Realm => _realm.RootElement;

    [Fact]
    public void Realm_file_parses_and_names_the_drozdimate_realm()
    {
        // Assert
        Assert.Equal("drozdimate", Realm.GetProperty("realm").GetString());
        Assert.True(Realm.GetProperty("enabled").GetBoolean());
    }

    [Fact]
    public void Client_is_confidential_uses_code_flow_with_pkce_and_lists_the_return_addresses()
    {
        // Arrange
        var client = GetClient();

        // Assert
        Assert.False(client.GetProperty("publicClient").GetBoolean());
        Assert.True(client.GetProperty("standardFlowEnabled").GetBoolean());
        Assert.False(client.GetProperty("implicitFlowEnabled").GetBoolean());
        Assert.False(client.GetProperty("directAccessGrantsEnabled").GetBoolean());
        Assert.False(client.GetProperty("serviceAccountsEnabled").GetBoolean());

        var attributes = client.GetProperty("attributes");
        Assert.Equal("S256", attributes.GetProperty("pkce.code.challenge.method").GetString());

        var redirectUris = client.GetProperty("redirectUris").EnumerateArray().Select(e => e.GetString()).ToList();
        Assert.Equivalent(new[] { "http://localhost:5173/api/auth/signin-oidc", "https://localhost:7504/api/auth/signin-oidc" }, redirectUris, strict: true);

        var postLogoutUris = attributes.GetProperty("post.logout.redirect.uris").GetString()!.Split("##");
        Assert.Equivalent(new[] { "http://localhost:5173/api/auth/signout-callback-oidc", "https://localhost:7504/api/auth/signout-callback-oidc" }, postLogoutUris, strict: true);
    }

    [Fact]
    public void Realm_defines_user_and_admin_and_new_accounts_get_user()
    {
        // Arrange
        var roles = Realm.GetProperty("roles").GetProperty("realm").EnumerateArray().ToList();
        var defaultRoleName = Realm.GetProperty("defaultRole").GetProperty("name").GetString();

        // Assert
        Assert.Contains(roles, e => e.GetProperty("name").GetString() == "user");
        Assert.Contains(roles, e => e.GetProperty("name").GetString() == "admin");
        Assert.Equal("default-roles-drozdimate", defaultRoleName);

        var defaultRole = Assert.Single(roles, e => e.GetProperty("name").GetString() == defaultRoleName);
        var composites = defaultRole.GetProperty("composites").GetProperty("realm").EnumerateArray().Select(e => e.GetString());
        Assert.Contains("user", composites);
        Assert.DoesNotContain("admin", composites);
    }

    [Fact]
    public void Client_sends_realm_roles_as_a_flat_roles_claim_in_the_id_token()
    {
        // Arrange
        var mappers = GetClient().GetProperty("protocolMappers").EnumerateArray();

        // Act
        var mapper = Assert.Single(mappers, e => e.GetProperty("protocolMapper").GetString() == "oidc-usermodel-realm-role-mapper");

        // Assert
        var config = mapper.GetProperty("config");
        Assert.Equal("roles", config.GetProperty("claim.name").GetString());
        Assert.Equal("true", config.GetProperty("multivalued").GetString());
        Assert.Equal("true", config.GetProperty("id.token.claim").GetString());
    }

    [Fact]
    public void Realm_uses_the_drozdimate_sign_in_theme_extending_keycloak_v2()
    {
        // Arrange
        var themeDirectory = Path.Combine(AppHostDirectory, "keycloak", "themes", "drozdimate", "login");
        var properties = File.ReadAllLines(Path.Combine(themeDirectory, "theme.properties"))
            .Where(line => !line.StartsWith('#') && line.Contains('='))
            .Select(line => line.Split('=', 2))
            .ToDictionary(e => e[0].Trim(), e => e[1].Trim());

        // Assert
        Assert.Equal("drozdimate", Realm.GetProperty("loginTheme").GetString());
        Assert.Equal("keycloak.v2", properties["parent"]);
        Assert.Contains("css/drozdimate.css", properties["styles"].Split(' '));
        Assert.True(File.Exists(Path.Combine(themeDirectory, "resources", "css", "drozdimate.css")));
    }

    [Theory]
    [InlineData("admin", "admin@drozdimate.test", new[] { "user", "admin" })]
    [InlineData("user", "user@drozdimate.test", new[] { "user" })]
    [InlineData("noaccess", "noaccess@drozdimate.test", new string[0])]
    public void Seeded_account_has_its_documented_email_and_roles(string username, string email, string[] roles)
    {
        // Arrange
        var users = Realm.GetProperty("users").EnumerateArray();

        // Act
        var user = Assert.Single(users, e => e.GetProperty("username").GetString() == username);

        // Assert
        Assert.Equal(email, user.GetProperty("email").GetString());
        Assert.True(user.GetProperty("enabled").GetBoolean());
        Assert.True(user.GetProperty("emailVerified").GetBoolean());
        Assert.Equivalent(roles, user.GetProperty("realmRoles").EnumerateArray().Select(e => e.GetString()).ToArray(), strict: true);
        Assert.All(user.GetProperty("credentials").EnumerateArray(), e => Assert.False(e.GetProperty("temporary").GetBoolean()));
    }

    [Fact]
    public void Self_registration_is_off()
    {
        // Assert
        Assert.False(Realm.GetProperty("registrationAllowed").GetBoolean());
    }

    [Fact]
    public void Client_secret_matches_the_apphost_default_which_is_its_only_other_copy()
    {
        // Arrange
        var secret = GetClient().GetProperty("secret").GetString()!;
        var appHost = File.ReadAllText(Path.Combine(AppHostDirectory, "AppHost.cs"));

        // Act
        var occurrences = Regex.Matches(appHost, Regex.Escape($"\"{secret}\"")).Count;

        // Assert
        Assert.Equal(1, occurrences);
        Assert.Matches(OidcSecretParameter(), appHost);
    }

    /// <inheritdoc />
    public void Dispose() => _realm.Dispose();

    // The AppHost's secret parameter, whose default value is the realm's dev secret
    [GeneratedRegex("AddParameter\\(\\s*\"oidc-client-secret\"")]
    private static partial Regex OidcSecretParameter();

    private static string FindSolutionDirectory()
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory != null; directory = directory.Parent)
        {
            if (File.Exists(Path.Combine(directory.FullName, "Drozdimate.slnx")))
            {
                return directory.FullName;
            }
        }

        throw new InvalidOperationException("Drozdimate.slnx was not found above the test output directory.");
    }

    private JsonElement GetClient()
        => Realm.GetProperty("clients").EnumerateArray().Single(e => e.GetProperty("clientId").GetString() == ClientId);
}
