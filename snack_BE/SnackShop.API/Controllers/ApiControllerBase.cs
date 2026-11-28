using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using SnackShop.Application.Common;
using SnackShop.Application.Interfaces;

namespace SnackShop.API.Controllers;

public abstract class ApiControllerBase : ControllerBase
{
    protected Guid GetCurrentUserId(ICurrentUser? currentUser = null)
    {
        if (currentUser?.Id is { } id && id != Guid.Empty)
        {
            return id;
        }

        var sub = User?.FindFirstValue(ClaimTypes.NameIdentifier)
               ?? User?.FindFirstValue("sub");

        if (Guid.TryParse(sub, out var userId) && userId != Guid.Empty)
        {
            return userId;
        }

        throw new AppException("Không tìm thấy danh tính người dùng trong token.", StatusCodes.Status401Unauthorized);
    }
}
