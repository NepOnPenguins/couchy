using Couchy.Api.Dtos;
using Couchy.Api.Entities;
using Couchy.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Couchy.Api.Controllers;

[Route("api/v1/profiles")]
[Authorize]
public class ProfilesController : ApiControllerBase
{
    // The photo limit plus room for the rest of the form.
    private const long OnePhotoRequestLimit = ProfilePhoto.MaxBytes + 1024 * 1024;
    private const long GalleryRequestLimit = ProfilePhoto.MaxGalleryPhotos * (long)ProfilePhoto.MaxBytes + 1024 * 1024;

    private readonly ProfileService _profileService;
    private readonly PhotoService _photoService;

    public ProfilesController(ProfileService profileService, PhotoService photoService)
    {
        _profileService = profileService;
        _photoService = photoService;
    }

    // create (AUTH)
    [HttpPost("me/create")]
    public async Task<ActionResult<ProfileResponse>> CreateMyProfile([FromBody] CreateProfileRequest request)
    {
        return Ok(await _profileService.CreateProfileAsync(CurrentUsername, request));
    }

    // get my profile (AUTH)
    [HttpGet("me")]
    public async Task<ActionResult<ProfileResponse>> GetMyProfile()
    {
        return Ok(await _profileService.GetMyProfileAsync(CurrentUsername));
    }

    // list / search profiles (public)
    [HttpGet("search")]
    [AllowAnonymous]
    public async Task<ActionResult<List<ProfileResponse>>> GetAllProfiles(
        [FromQuery] string? city,
        [FromQuery] string? area,
        [FromQuery] string? hostingStatus)
    {
        return Ok(await _profileService.GetAllProfilesAsync(city, SearchArea.Parse(area), hostingStatus));
    }

    // (AUTH)
    [HttpPatch("edit/about")]
    public async Task<IActionResult> UpdateAboutMyProfile([FromBody] UpdateAboutProfileRequest request)
    {
        await _profileService.UpdateAboutMyProfileAsync(CurrentUsername, request);
        return Ok(new { message = "profile updated successfully" });
    }

    // (AUTH)
    [HttpPatch("edit/home")]
    public async Task<IActionResult> UpdateHomeMyProfile([FromBody] UpdateHomeProfileRequest request)
    {
        await _profileService.UpdateHomeMyProfileAsync(CurrentUsername, request);
        return Ok(new { message = "profile updated successfully" });
    }

    // profile picture, replaces the old one (AUTH). multipart/form-data with one "file".
    [HttpPut("me/avatar")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(OnePhotoRequestLimit)]
    [RequestFormLimits(MultipartBodyLengthLimit = OnePhotoRequestLimit)]
    public async Task<ActionResult<PhotoResponse>> SetMyAvatar(IFormFile? file)
    {
        return Ok(await _photoService.SetAvatarAsync(CurrentUsername, file));
    }

    // (AUTH)
    [HttpDelete("me/avatar")]
    public async Task<IActionResult> DeleteMyAvatar()
    {
        await _photoService.DeleteAvatarAsync(CurrentUsername);
        return NoContent();
    }

    // gallery, replaced as a whole (AUTH). multipart/form-data: "keep" = ids of the photos to keep,
    // in order; "files" = new photos, added after them. The result must have 3 to 6 photos.
    [HttpPut("me/photos")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(GalleryRequestLimit)]
    [RequestFormLimits(MultipartBodyLengthLimit = GalleryRequestLimit)]
    public async Task<ActionResult<List<PhotoResponse>>> ReplaceMyPhotos([FromForm] List<Guid>? keep, [FromForm] List<IFormFile>? files)
    {
        return Ok(await _photoService.ReplaceGalleryAsync(CurrentUsername, keep ?? new(), files ?? new()));
    }

    // public, numeric ids only
    [HttpGet("{id:long}")]
    [AllowAnonymous]
    public async Task<ActionResult<ProfileResponse>> GetProfileById(long id)
    {
        return Ok(await _profileService.GetProfileByIdAsync(id));
    }
}
