using Couchy.Api.Dtos;
using Couchy.Api.Entities;
using Couchy.Api.Services;

namespace Couchy.Api.Mappers;

public static class ProfileMapper
{
    /// <param name="photos">The profile's photo ids (see PhotoService.GetPhotosOfAsync); none if left out.</param>
    public static ProfileResponse ToResponse(this Profile profile, ProfilePhotos? photos = null)
    {
        photos ??= ProfilePhotos.None;
        return new ProfileResponse
        {
            Username = profile.User?.Username,
            ProfileId = profile.ProfileId,
            FirstName = profile.FirstName,
            LastName = profile.LastName,
            About = profile.About,
            Gender = profile.Gender,
            Pronouns = profile.Pronouns,
            Languages = profile.Languages,
            HostingStatus = profile.HostingStatus,
            MeetingStatus = profile.MeetingStatus,
            AvatarUrl = photos.AvatarId is { } avatarId ? PhotoService.UrlOf(avatarId) : null,
            Photos = photos.GalleryIds.Select(id => new PhotoResponse { Id = id, Url = PhotoService.UrlOf(id) }).ToList(),
            Location = profile.Location == null
                ? null
                : new LocationResponse
                {
                    City = profile.Location.City,
                    District = profile.Location.District,
                    Country = profile.Location.Country,
                    Latitude = profile.Location.Latitude,
                    Longitude = profile.Location.Longitude,
                    ApproxRadiusMeters = LocationFuzzer.DisplayRadiusMeters
                },
            HomeDetails = profile.HomeDetails == null
                ? null
                : new HomeDetailsResponse
                {
                    MaxGuests = profile.HomeDetails.MaxGuests,
                    HasWifi = profile.HomeDetails.HasWifi,
                    HasKitchen = profile.HomeDetails.HasKitchen,
                    HasWashingMachine = profile.HomeDetails.HasWashingMachine,
                    HasHeating = profile.HomeDetails.HasHeating,
                    HasAirConditioning = profile.HomeDetails.HasAirConditioning,
                    HasBathroom = profile.HomeDetails.HasBathroom,
                    PetsAllowed = profile.HomeDetails.PetsAllowed,
                    SmokingAllowed = profile.HomeDetails.SmokingAllowed,
                    SleepingArrangement = profile.HomeDetails.SleepingArrangement,
                    HouseRules = profile.HomeDetails.HouseRules
                }
        };
    }
}
