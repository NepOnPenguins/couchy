using Couchy.Api.Common;
using Couchy.Api.Data;
using Couchy.Api.Dtos;
using Couchy.Api.Entities;
using Couchy.Api.Enums;
using Couchy.Api.Mappers;
using Microsoft.EntityFrameworkCore;

namespace Couchy.Api.Services;

public class ProfileService
{
    // About 100 km: how far outside the searched area the city's name still counts.
    private const double SameCityDegrees = 1;

    private readonly CouchyDbContext _db;
    private readonly LocationFuzzer _locationFuzzer;
    private readonly PhotoService _photoService;

    public ProfileService(CouchyDbContext db, LocationFuzzer locationFuzzer, PhotoService photoService)
    {
        _db = db;
        _locationFuzzer = locationFuzzer;
        _photoService = photoService;
    }

    public async Task<ProfileResponse> CreateProfileAsync(string username, CreateProfileRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Username == username)
                   ?? throw ApiException.NotFound("User not found");

        if (await _db.Profiles.AnyAsync(p => p.UserId == user.UserId))
            throw ApiException.Conflict("Profile already exists for that user");

        if (string.IsNullOrWhiteSpace(request.FirstName))
            throw ApiException.BadRequest("First name is required");
        if (string.IsNullOrWhiteSpace(request.LastName))
            throw ApiException.BadRequest("Last name is required");
        if (string.IsNullOrWhiteSpace(request.About))
            throw ApiException.BadRequest("About section is required");
        ValidateAbout(request.About);
        if (string.IsNullOrWhiteSpace(request.Languages))
            throw ApiException.BadRequest("Languages are required");
        if (request.HostingStatus == null)
            throw ApiException.BadRequest("Hosting status is required");
        if (request.MeetingStatus == null)
            throw ApiException.BadRequest("Meeting status is required");
        if (request.Location == null)
            throw ApiException.BadRequest("Location is required");

        // Home details are not part of creation; they come through the edit/home endpoint.
        // Photos neither: they are uploaded once the profile exists (PUT me/avatar and me/photos).
        var profile = new Profile
        {
            User = user,
            FirstName = request.FirstName,
            LastName = request.LastName,
            About = request.About,
            // optional: null means "prefer not to say"
            Gender = NullIfBlank(request.Gender),
            Pronouns = NullIfBlank(request.Pronouns),
            Languages = request.Languages.Trim(),
            HostingStatus = request.HostingStatus.Value,
            MeetingStatus = request.MeetingStatus.Value
        };
        ApplyLocation(profile, user.UserId, request.Location);

        _db.Profiles.Add(profile);
        await _db.SaveChangesAsync();

        return profile.ToResponse();
    }

    public async Task<ProfileResponse> GetMyProfileAsync(string username)
    {
        var profile = await GetProfileOrThrowAsync(username);
        return profile.ToResponse(await _photoService.GetPhotosOfAsync(profile.ProfileId));
    }

    public async Task<ProfileResponse> UpdateAboutMyProfileAsync(string username, UpdateAboutProfileRequest request)
    {
        var profile = await GetProfileOrThrowAsync(username);

        if (request.FirstName != null)
        {
            if (string.IsNullOrWhiteSpace(request.FirstName))
                throw ApiException.BadRequest("First name cannot be blank");
            profile.FirstName = request.FirstName;
        }

        if (request.LastName != null)
        {
            if (string.IsNullOrWhiteSpace(request.LastName))
                throw ApiException.BadRequest("Last name cannot be blank");
            profile.LastName = request.LastName;
        }

        if (request.About != null)
        {
            if (string.IsNullOrWhiteSpace(request.About))
                throw ApiException.BadRequest("About cannot be blank");
            ValidateAbout(request.About);

            profile.About = request.About;
        }

        // Gender and pronouns are optional: sending an empty string clears them ("prefer not to say").
        if (request.Gender != null) profile.Gender = NullIfBlank(request.Gender);
        if (request.Pronouns != null) profile.Pronouns = NullIfBlank(request.Pronouns);

        if (request.Languages != null)
        {
            if (string.IsNullOrWhiteSpace(request.Languages))
                throw ApiException.BadRequest("Languages cannot be blank");
            profile.Languages = request.Languages.Trim();
        }

        if (request.HostingStatus != null) profile.HostingStatus = request.HostingStatus.Value;
        if (request.MeetingStatus != null) profile.MeetingStatus = request.MeetingStatus.Value;

        await _db.SaveChangesAsync();
        return profile.ToResponse(await _photoService.GetPhotosOfAsync(profile.ProfileId));
    }

    public async Task<ProfileResponse> UpdateHomeMyProfileAsync(string username, UpdateHomeProfileRequest request)
    {
        var profile = await GetProfileOrThrowAsync(username);

        if (request.Location != null)
            ApplyLocation(profile, profile.UserId, request.Location);

        if (request.HomeDetails != null)
        {
            // Home details are merged: only the fields that were sent change.
            profile.HomeDetails ??= new HomeDetails();
            var home = profile.HomeDetails;
            var homeReq = request.HomeDetails;

            if (homeReq.MaxGuests is { } maxGuests)
            {
                if (maxGuests < 1 || maxGuests > HomeDetails.MaxGuestsLimit)
                    throw ApiException.BadRequest($"Max guests must be between 1 and {HomeDetails.MaxGuestsLimit}");
                home.MaxGuests = maxGuests;
            }
            if (homeReq.HasWifi != null) home.HasWifi = homeReq.HasWifi;
            if (homeReq.HasKitchen != null) home.HasKitchen = homeReq.HasKitchen;
            if (homeReq.HasWashingMachine != null) home.HasWashingMachine = homeReq.HasWashingMachine;
            if (homeReq.HasHeating != null) home.HasHeating = homeReq.HasHeating;
            if (homeReq.HasAirConditioning != null) home.HasAirConditioning = homeReq.HasAirConditioning;
            if (homeReq.HasBathroom != null) home.HasBathroom = homeReq.HasBathroom;
            if (homeReq.PetsAllowed != null) home.PetsAllowed = homeReq.PetsAllowed;
            if (homeReq.SmokingAllowed != null) home.SmokingAllowed = homeReq.SmokingAllowed;

            // Sending an empty string clears these two.
            if (homeReq.SleepingArrangement != null)
            {
                if (homeReq.SleepingArrangement.Trim().Length > HomeDetails.SleepingArrangementMaxLength)
                    throw ApiException.BadRequest($"Sleeping arrangement must be at most {HomeDetails.SleepingArrangementMaxLength} characters");
                home.SleepingArrangement = NullIfBlank(homeReq.SleepingArrangement);
            }
            if (homeReq.HouseRules != null)
            {
                if (homeReq.HouseRules.Trim().Length > HomeDetails.HouseRulesMaxLength)
                    throw ApiException.BadRequest($"House rules must be at most {HomeDetails.HouseRulesMaxLength} characters");
                home.HouseRules = NullIfBlank(homeReq.HouseRules);
            }
        }

        await _db.SaveChangesAsync();
        return profile.ToResponse(await _photoService.GetPhotosOfAsync(profile.ProfileId));
    }

    /// <summary>
    /// Lists the profiles of active members, optionally filtered by place (city or district
    /// name, ignoring case and accents, or an area on the map) and hosting status.
    /// An unknown hosting status is ignored instead of causing an error.
    /// </summary>
    public async Task<List<ProfileResponse>> GetAllProfilesAsync(string? city, SearchArea? area, string? hostingStatus)
    {
        IQueryable<Profile> query = _db.Profiles.AsNoTracking()
            .Include(p => p.User)
            .Where(p => p.User.Status == UserStatus.ACTIVE);

        var hasCity = !string.IsNullOrWhiteSpace(city);
        var key = PlaceKey.Of(city);
        if (area is { } inside)
        {
            // Everyone in the area, plus those who name the city but live just outside it. Farther
            // away it is another city with the same name (London in Ontario).
            var near = inside.Grow(SameCityDegrees);
            query = query.Where(p =>
                (p.Location!.Latitude >= inside.South && p.Location.Latitude <= inside.North
                 && p.Location.Longitude >= inside.West && p.Location.Longitude <= inside.East)
                || (key != null && (p.Location.CityKey == key || p.Location.DistrictKey == key)
                    && p.Location.Latitude >= near.South && p.Location.Latitude <= near.North
                    && p.Location.Longitude >= near.West && p.Location.Longitude <= near.East));
        }
        else if (hasCity)
        {
            // Matches the district too: people search for "Kadıköy" as well as for "İstanbul".
            if (key == null) return [];
            query = query.Where(p => p.Location!.CityKey == key || p.Location!.DistrictKey == key);
        }

        var status = ParseHostingStatus(hostingStatus);
        if (status != null)
        {
            var wanted = status.Value;
            query = query.Where(p => p.HostingStatus == wanted);
        }

        var profiles = await query.OrderBy(p => p.ProfileId).ToListAsync();
        var photos = await _photoService.GetPhotosOfAsync(profiles.Select(p => p.ProfileId).ToList());
        return profiles.Select(p => p.ToResponse(photos.GetValueOrDefault(p.ProfileId))).ToList();
    }

    public async Task<ProfileResponse> GetProfileByIdAsync(long profileId)
    {
        var profile = await _db.Profiles.AsNoTracking()
                          .Include(p => p.User)
                          .FirstOrDefaultAsync(p => p.ProfileId == profileId && p.User.Status == UserStatus.ACTIVE)
                      ?? throw ApiException.NotFound("Profile not found");

        return profile.ToResponse(await _photoService.GetPhotosOfAsync(profile.ProfileId));
    }

    /// <summary>Loads the profile of the given user (tracked, so it can be edited).</summary>
    public async Task<Profile> GetProfileOrThrowAsync(string username)
    {
        return await _db.Profiles
                   .Include(p => p.User)
                   .FirstOrDefaultAsync(p => p.User.Username == username)
               ?? throw ApiException.NotFound("Profile must be created first");
    }

    /// <summary>
    /// Validates the location and replaces the profile's location with it. Only an
    /// approximate point is stored; the coordinates that were sent are thrown away.
    /// </summary>
    private void ApplyLocation(Profile profile, long userId, LocationRequest loc)
    {
        if (string.IsNullOrWhiteSpace(loc.Country))
            throw ApiException.BadRequest("Country is required");
        if (string.IsNullOrWhiteSpace(loc.City))
            throw ApiException.BadRequest("City is required");

        // Written as "not inside the range" so that NaN is rejected too.
        if (loc.Latitude is not { } latitude || !(latitude >= -90 && latitude <= 90))
            throw ApiException.BadRequest("Latitude is required and must be between -90 and 90");
        if (loc.Longitude is not { } longitude || !(longitude >= -180 && longitude <= 180))
            throw ApiException.BadRequest("Longitude is required and must be between -180 and 180");

        var (approxLatitude, approxLongitude) = _locationFuzzer.Approximate(userId, latitude, longitude);

        profile.Location ??= new Location();
        profile.Location.Country = loc.Country.Trim();
        profile.Location.City = loc.City.Trim();
        profile.Location.District = NullIfBlank(loc.District);
        profile.Location.CityKey = PlaceKey.Of(profile.Location.City);
        profile.Location.DistrictKey = PlaceKey.Of(profile.Location.District);
        profile.Location.Latitude = approxLatitude;
        profile.Location.Longitude = approxLongitude;
    }

    private static string? NullIfBlank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    /// <summary>The about text must have 10 to 500 words and fit in 5000 characters, on create and on update.</summary>
    private static void ValidateAbout(string about)
    {
        var wordCount = about.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length;
        if (wordCount < Profile.AboutMinWords)
            throw ApiException.BadRequest($"About must contain at least {Profile.AboutMinWords} words");
        if (wordCount > Profile.AboutMaxWords)
            throw ApiException.BadRequest($"About must contain at most {Profile.AboutMaxWords} words");
        if (about.Length > Profile.AboutMaxLength)
            throw ApiException.BadRequest($"About must be at most {Profile.AboutMaxLength} characters");
    }

    private static HostingStatus? ParseHostingStatus(string? value)
    {
        // Exact name match only: "can_host" or "1" are not accepted.
        if (value != null && Enum.GetNames<HostingStatus>().Contains(value))
            return Enum.Parse<HostingStatus>(value);

        return null;
    }
}
