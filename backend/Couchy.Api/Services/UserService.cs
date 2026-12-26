using Couchy.Api.Auth;
using Couchy.Api.Common;
using Couchy.Api.Data;
using Couchy.Api.Dtos;
using Couchy.Api.Entities;
using Couchy.Api.Enums;
using Couchy.Api.Mappers;
using Microsoft.EntityFrameworkCore;

namespace Couchy.Api.Services;

public class UserService
{
    private readonly CouchyDbContext _db;

    public UserService(CouchyDbContext db)
    {
        _db = db;
    }

    public async Task<List<UserResponse>> GetUsersAsync()
    {
        var users = await _db.Users.AsNoTracking().OrderBy(u => u.UserId).ToListAsync();
        return users.Select(u => u.ToResponse()).ToList();
    }

    public async Task<UserResponse> AddUserAsync(CreateUserRequest request)
    {
        var username = AccountRules.CheckUsername(request.Username);
        var email = AccountRules.CheckEmail(request.Email);
        var password = AccountRules.CheckPassword(request.Password);

        if (await _db.Users.AnyAsync(u => u.Email == email))
            throw ApiException.Conflict("email is taken");

        if (await _db.Users.AnyAsync(u => u.Username == username))
            throw ApiException.Conflict("username is taken");

        var user = new User
        {
            Username = username,
            Email = email,
            Password = PasswordHasher.Hash(password)
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        return user.ToResponse();
    }

    /// <summary>Changes only the values that were sent. Username and email must stay unique.</summary>
    public async Task UpdateUserAsync(long userId, UpdateUserRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.UserId == userId)
                   ?? throw ApiException.NotFound($"user with id: {userId} does not exist");

        if (request.Username != null)
        {
            var username = AccountRules.CheckUsername(request.Username);
            if (await _db.Users.AnyAsync(u => u.Username == username && u.UserId != userId))
                throw ApiException.Conflict("username is taken");
            user.Username = username;
        }

        if (request.Email != null)
        {
            var email = AccountRules.CheckEmail(request.Email);
            if (await _db.Users.AnyAsync(u => u.Email == email && u.UserId != userId))
                throw ApiException.Conflict("email is taken");
            user.Email = email;
        }

        if (request.Password != null)
            user.Password = PasswordHasher.Hash(AccountRules.CheckPassword(request.Password));

        await _db.SaveChangesAsync();
    }

    /// <summary>Soft delete: the user is marked DELETED and can no longer host or meet.</summary>
    public async Task DeleteUserAsync(long userId)
    {
        var user = await _db.Users
                       .Include(u => u.Profile)
                       .FirstOrDefaultAsync(u => u.UserId == userId)
                   ?? throw ApiException.NotFound($"User not found with id: {userId}");

        if (user.Status == UserStatus.DELETED)
            throw ApiException.Conflict("User already deleted");

        user.Status = UserStatus.DELETED;

        if (user.Profile != null)
        {
            user.Profile.HostingStatus = HostingStatus.CANT_HOST;
            user.Profile.MeetingStatus = MeetingStatus.CANT_MEET;
        }

        await _db.SaveChangesAsync();
    }
}
