using Couchy.Api.Auth;
using Couchy.Api.Common;
using Couchy.Api.Data;
using Couchy.Api.Dtos;
using Couchy.Api.Entities;
using Couchy.Api.Enums;
using Microsoft.EntityFrameworkCore;

namespace Couchy.Api.Services;

public class AuthService
{
    private readonly CouchyDbContext _db;
    private readonly JwtService _jwtService;

    public AuthService(CouchyDbContext db, JwtService jwtService)
    {
        _db = db;
        _jwtService = jwtService;
    }

    public async Task<AuthenticationResponse> RegisterAsync(RegisterRequest request)
    {
        var username = AccountRules.CheckUsername(request.Username);
        var email = AccountRules.CheckEmail(request.Email);
        var password = AccountRules.CheckPassword(request.Password);

        if (await _db.Users.AnyAsync(u => u.Username == username))
            throw ApiException.Conflict("username is taken");

        if (await _db.Users.AnyAsync(u => u.Email == email))
            throw ApiException.Conflict("email is taken");

        var user = new User
        {
            Username = username,
            Email = email,
            Password = PasswordHasher.Hash(password),
            Role = Role.ROLE_USER
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        return new AuthenticationResponse { Token = _jwtService.GenerateToken(user) };
    }

    public async Task<AuthenticationResponse> AuthenticateAsync(AuthenticationRequest request)
    {
        User? user = null;
        if (!string.IsNullOrEmpty(request.Username))
            user = await _db.Users.FirstOrDefaultAsync(u => u.Username == request.Username);

        // A deleted account gets the same answer as a wrong password.
        if (user == null
            || user.Status != UserStatus.ACTIVE
            || string.IsNullOrEmpty(request.Password)
            || !PasswordHasher.Verify(request.Password, user.Password))
        {
            throw ApiException.Unauthorized("Invalid username or password");
        }

        return new AuthenticationResponse { Token = _jwtService.GenerateToken(user) };
    }
}
