using Couchy.Api.Dtos;
using Couchy.Api.Enums;
using Couchy.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Couchy.Api.Controllers;

// Members can change or delete their own account. Everything else is for admins.
[Route("api/v1/users")]
[Authorize]
public class UsersController : ApiControllerBase
{
    private readonly UserService _userService;

    public UsersController(UserService userService)
    {
        _userService = userService;
    }

    [HttpGet]
    [Authorize(Roles = nameof(Role.ROLE_ADMIN))]
    public async Task<ActionResult<List<UserResponse>>> GetUsers()
    {
        return Ok(await _userService.GetUsersAsync());
    }

    [HttpPost]
    [Authorize(Roles = nameof(Role.ROLE_ADMIN))]
    public async Task<ActionResult<UserResponse>> AddUser([FromBody] CreateUserRequest request)
    {
        var created = await _userService.AddUserAsync(request);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("{userId:long}")]
    public async Task<IActionResult> UpdateUser(
        long userId,
        [FromQuery] string? username,
        [FromQuery] string? email,
        [FromQuery] string? password)
    {
        RequireOwnAccountOrAdmin(userId);
        await _userService.UpdateUserAsync(userId, username, email, password);
        return NoContent();
    }

    [HttpDelete("{userId:long}")]
    public async Task<IActionResult> DeleteUser(long userId)
    {
        RequireOwnAccountOrAdmin(userId);
        await _userService.DeleteUserAsync(userId);
        return NoContent();
    }
}
