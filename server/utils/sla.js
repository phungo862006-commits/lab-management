// Cộng thêm `hours` giờ hành chính (bỏ qua Thứ 7, Chủ nhật)
function addBusinessHours(startDate, hours = 24) {
  const result = new Date(startDate.getTime());
  let remaining = hours;

  while (remaining > 0) {
    result.setHours(result.getHours() + 1);
    const day = result.getDay(); // 0 = Chủ nhật, 6 = Thứ 7
    if (day !== 0 && day !== 6) {
      remaining--;
    }
  }
  return result;
}

module.exports = { addBusinessHours };

function subtractBusinessHours(fromDate, hours = 48) {
  const result = new Date(fromDate.getTime());
  let remaining = hours;

  while (remaining > 0) {
    result.setHours(result.getHours() - 1);
    const day = result.getDay();
    if (day !== 0 && day !== 6) {
      remaining--;
    }
  }
  return result;
}

module.exports = { addBusinessHours, subtractBusinessHours };