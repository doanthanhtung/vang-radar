const timeZone = "Asia/Ho_Chi_Minh";

export function formatDataTime(value: string, now = new Date()): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Chưa có thời gian cập nhật";
  const day = (input: Date) => input.toLocaleDateString("sv-SE", { timeZone });
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone,
    ...(day(date) !== day(now)
      ? ({ day: "2-digit", month: "2-digit", year: "numeric" } as const)
      : {})
  }).format(date);
}
