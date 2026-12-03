using Microsoft.AspNetCore.Identity;
using SnackShop.Application.Interfaces;

namespace SnackShop.Infrastructure.Security;

public class PasswordHasher : IPasswordHasher
{
    private const string Prefix = "identity-v1:";
    private readonly PasswordHasher<string> _hasher = new();

    public string HashPassword(string password) => Prefix + _hasher.HashPassword(string.Empty, password);

    public bool VerifyPassword(string password, string passwordHash)
    {
        if (!passwordHash.StartsWith(Prefix, StringComparison.Ordinal))
            return password == passwordHash; // Accounts created before hashed storage.

        return _hasher.VerifyHashedPassword(string.Empty, passwordHash[Prefix.Length..], password)
            != PasswordVerificationResult.Failed;
    }
}
