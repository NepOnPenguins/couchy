using Couchy.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Couchy.Api.Controllers;

[Route("api/v1/photos")]
public class PhotosController : ApiControllerBase
{
    private readonly PhotoService _photoService;

    public PhotosController(PhotoService photoService)
    {
        _photoService = photoService;
    }

    // public, like profiles: <img src> cannot send the token
    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetPhoto(Guid id)
    {
        var (data, contentType) = await _photoService.GetImageAsync(id);

        // A photo never changes (a new photo gets a new id), so browsers may keep it.
        Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        Response.Headers.XContentTypeOptions = "nosniff";
        return File(data, contentType);
    }
}
