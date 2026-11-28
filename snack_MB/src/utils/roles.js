export const normalizeRole = (userOrRole) => {
  const raw =
    typeof userOrRole === 'string'
      ? userOrRole
      : userOrRole?.vaiTro ||
        userOrRole?.vai_tro ||
        userOrRole?.role ||
        userOrRole?.Role ||
        userOrRole?.VaiTro ||
        '';
  return raw.toString().toLowerCase().trim().replace(/[\s-]/g, '_');
};

export const getRoleFlags = (userOrRole) => {
  const role = normalizeRole(userOrRole);
  return {
    role,
    isAdmin: role === 'admin' || role === 'administrator',
    isManager: role === 'quan_ly' || role === 'quanly' || role === 'manager',
  };
};
