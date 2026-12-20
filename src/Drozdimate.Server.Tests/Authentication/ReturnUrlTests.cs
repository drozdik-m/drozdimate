using Drozdimate.Server.Authentication;

namespace Drozdimate.Server.Tests.Authentication;

public class ReturnUrlTests
{
    [Theory]
    [InlineData("/")]
    [InlineData("/a?b=1")]
    [InlineData("/admin#section")]
    public void Local_path_is_kept(string url)
    {
        // Act
        var result = ReturnUrl.OrDefault(url);

        // Assert
        Assert.True(ReturnUrl.IsLocal(url));
        Assert.Equal(url, result);
    }

    [Theory]
    [InlineData("//evil.example")]
    [InlineData("/\\evil.example")]
    [InlineData("https://evil.example")]
    [InlineData("evil")]
    [InlineData("/a\r\nLocation: https://evil.example")]
    [InlineData("")]
    [InlineData(null)]
    public void Anything_else_becomes_the_home_page(string? url)
    {
        // Act
        var result = ReturnUrl.OrDefault(url);

        // Assert
        Assert.False(ReturnUrl.IsLocal(url));
        Assert.Equal("/", result);
    }
}
