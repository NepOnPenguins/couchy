using Couchy.Api.Auth;
using Couchy.Api.Common;
using Couchy.Api.Enums;
using Microsoft.AspNetCore.Mvc;

namespace Couchy.Api.Controllers;

[ApiController]
public abstract class ApiControllerBase : ControllerBase
{
    /// <summary>Username of the logged-in user, read from the JWT subject.</summary>
    protected string CurrentUsername =>
        User.Identity?.Name ?? throw ApiException.Unauthorized("Not authenticated");

    /// <summary>Stops the request unless it is about the user's own account or comes from an admin.</summary>
    protected void RequireOwnAccountOrAdmin(long userId)
    {
        var isOwn = User.FindFirst(AuthenticationSetup.UserIdClaim)?.Value == userId.ToString();
        if (!isOwn && !User.IsInRole(nameof(Role.ROLE_ADMIN)))
            throw ApiException.Forbidden("You can only change your own account");
    }
}
