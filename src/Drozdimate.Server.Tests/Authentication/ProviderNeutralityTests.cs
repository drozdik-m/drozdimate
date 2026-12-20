using System.Text;

namespace Drozdimate.Server.Tests.Authentication;

/// <summary>
/// The server and business code name no identity provider, so switching providers is configuration only (spec FR-021, SC-007).
/// </summary>
public sealed class ProviderNeutralityTests
{
    private static readonly string[] ProviderTerms = ["keycloak", "microsoftonline", "entra", "realm_access"];

    public static TheoryData<string> Projects => ["Drozdimate.Server", "Drozdimate.Business"];

    [Theory]
    [MemberData(nameof(Projects))]
    public void Code_names_no_identity_provider(string project)
    {
        // Arrange
        var directory = Path.Combine(FindSolutionDirectory(), project);
        var files = Directory.EnumerateFiles(directory, "*.cs", SearchOption.AllDirectories)
            .Where(file => !IsBuildOutput(directory, file))
            .ToList();

        // Act
        var findings = files
            .SelectMany(file => ProviderTerms
                .Where(term => WithoutComments(File.ReadAllText(file)).Contains(term, StringComparison.OrdinalIgnoreCase))
                .Select(term => $"{Path.GetRelativePath(directory, file)}: {term}"))
            .ToList();

        // Assert
        Assert.NotEmpty(files);
        Assert.Empty(findings);
    }

    [Theory]
    [InlineData("var authority = \"https://keycloak.local\";", true)]
    [InlineData("var claim = \"realm_access\"; // roles", true)]
    [InlineData("// Keycloak sends these roles", false)]
    [InlineData("/// <summary>Works with Microsoft Entra ID.</summary>", false)]
    [InlineData("/* entra */ var x = 1;", false)]
    [InlineData("var url = \"https://example.test\"; // keycloak", false)]
    public void Comments_are_ignored_but_code_and_strings_are_not(string source, bool flagged)
    {
        // Act
        var code = WithoutComments(source);

        // Assert
        Assert.Equal(flagged, ProviderTerms.Any(term => code.Contains(term, StringComparison.OrdinalIgnoreCase)));
    }

    private static bool IsBuildOutput(string projectDirectory, string file)
    {
        var relative = Path.GetRelativePath(projectDirectory, file);
        return relative.StartsWith("bin" + Path.DirectorySeparatorChar, StringComparison.Ordinal)
            || relative.StartsWith("obj" + Path.DirectorySeparatorChar, StringComparison.Ordinal);
    }

    // Comments may explain providers; code and string literals may not mention them
    private static string WithoutComments(string source)
    {
        var code = new StringBuilder(source.Length);
        var i = 0;
        while (i < source.Length)
        {
            if (source[i] == '/' && i + 1 < source.Length && source[i + 1] == '/')
            {
                while (i < source.Length && source[i] != '\n')
                {
                    i++;
                }
            }
            else if (source[i] == '/' && i + 1 < source.Length && source[i + 1] == '*')
            {
                var end = source.IndexOf("*/", i + 2, StringComparison.Ordinal);
                i = end < 0 ? source.Length : end + 2;
            }
            else if (source[i] == '"' || (source[i] == '@' && i + 1 < source.Length && source[i + 1] == '"'))
            {
                var verbatim = source[i] == '@';
                var start = i;
                i += verbatim ? 2 : 1;
                while (i < source.Length)
                {
                    if (!verbatim && source[i] == '\\')
                    {
                        i += 2;
                        continue;
                    }

                    if (source[i] == '"')
                    {
                        if (verbatim && i + 1 < source.Length && source[i + 1] == '"')
                        {
                            i += 2;
                            continue;
                        }

                        i++;
                        break;
                    }

                    i++;
                }

                code.Append(source, start, Math.Min(i, source.Length) - start);
            }
            else
            {
                code.Append(source[i]);
                i++;
            }
        }

        return code.ToString();
    }

    private static string FindSolutionDirectory()
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory != null; directory = directory.Parent)
        {
            if (File.Exists(Path.Combine(directory.FullName, "Drozdimate.slnx")))
            {
                return directory.FullName;
            }
        }

        throw new InvalidOperationException("Drozdimate.slnx was not found above the test output.");
    }
}
