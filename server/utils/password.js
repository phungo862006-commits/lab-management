// Chỉ cho phép ký tự ASCII in được, không dấu, không khoảng trắng, dài 8–64 ký tự
const PASSWORD_REGEX = /^[\x21-\x7E]{8,64}$/;

function validatePassword(password) {
  if (typeof password !== 'string') {
    return 'Mật khẩu không hợp lệ.';
  }
  if (password.length < 8 || password.length > 64) {
    return 'Mật khẩu phải từ 8 đến 64 ký tự.';
  }
  if (!PASSWORD_REGEX.test(password)) {
    return 'Mật khẩu chỉ được dùng ký tự không dấu và không chứa khoảng trắng.';
  }
  return null;
}

module.exports = { validatePassword };