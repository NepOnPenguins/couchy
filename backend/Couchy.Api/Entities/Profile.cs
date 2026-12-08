using Couchy.Api.Enums;

namespace Couchy.Api.Entities;

public class Profile
{
    // The about text: 10 to 500 words, and never more than 5000 characters (the column size).
    public const int AboutMinWords = 10;
    public const int AboutMaxWords = 500;
    public const int AboutMaxLength = 5000;

    public long ProfileId { get; set; }

    public long UserId { get; set; }
    public User User { get; set; } = null!;

    public string? FirstName { get; set; }
    public string? LastName { get; set; }
    public string? Gender { get; set; }
    public string? Pronouns { get; set; }
    public string? Languages { get; set; }

    // MAY_HOST and MAY_MEET by default
    public HostingStatus HostingStatus { get; set; } = HostingStatus.MAY_HOST;
    public MeetingStatus MeetingStatus { get; set; } = MeetingStatus.MAY_MEET;

    public string? About { get; set; }

    // Stored as extra columns of the profiles table (EF Core owned types), not separate tables.
    public Location? Location { get; set; }
    public HomeDetails? HomeDetails { get; set; }
}
