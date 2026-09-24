import Link from "next/link";
import { ArrowLeft, BellRing, Check, Clock3, TrendingDown } from "lucide-react";
import { AlertSubscribeForm } from "../../features/alerts/alert-subscribe-form";
import { createPageMetadata } from "../../lib/seo";

export const metadata = createPageMetadata({
  title: "Đăng ký nhận cảnh báo vàng",
  description:
    "Nhận email khi VangScore phát hiện vùng mua hợp lý hoặc premium DOJI vượt percentile 99% lịch sử để cân nhắc bán, chốt lời.",
  path: "/alerts"
});

const signalItems = [
  {
    icon: TrendingDown,
    title: "Premium hạ nhiệt",
    description: "Theo dõi chênh lệch giá vàng trong nước với giá thế giới."
  },
  {
    icon: Clock3,
    title: "Tín hiệu đúng thời điểm",
    description: "Ưu tiên gửi khi dữ liệu đủ rõ thay vì spam theo lịch cố định."
  },
  {
    icon: Check,
    title: "Gọn và riêng tư",
    description: "Chỉ dùng email của bạn để gửi cảnh báo, không gửi nội dung quảng cáo."
  }
];

export default function AlertsPage() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="page-container min-h-[calc(100dvh-12rem)] py-6 sm:py-10"
    >
      <Link
        href="/"
        className="mb-6 inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Quay lại bảng giá
      </Link>
      <section className="grid gap-6 lg:grid-cols-2 lg:gap-x-16 lg:gap-y-8 lg:py-8">
        <div>
          <BellRing className="mb-4 h-7 w-7 text-gold" aria-hidden />
          <h1 className="max-w-lg text-[28px] font-semibold leading-tight tracking-tight sm:text-4xl">
            Nhận cảnh báo vàng qua email
          </h1>
          <p className="mt-4 max-w-lg text-base leading-7 text-muted">
            Theo dõi tín hiệu VangScore để cân nhắc thời điểm tích lũy vàng. Nhận thông báo ngay
            trong hộp thư của bạn.
          </p>
        </div>
        <aside className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <AlertSubscribeForm />
          <p className="mt-4 text-[13px] leading-6 text-muted">
            Tần suất phụ thuộc vào tín hiệu thị trường; có thể không có email nếu dữ liệu chưa đủ
            rõ.
          </p>
        </aside>
        <div className="divide-y divide-border border-t border-border lg:col-start-1">
          {signalItems.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex gap-3 py-5">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden />
                <div>
                  <h2 className="text-sm font-semibold">{item.title}</h2>
                  <p className="mt-1 text-sm leading-6 text-muted">{item.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
