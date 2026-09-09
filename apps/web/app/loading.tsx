export default function Loading() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="page-container space-y-6 py-6 sm:py-10"
      aria-label="Đang tải dữ liệu thị trường"
      aria-busy="true"
    >
      <div className="h-9 w-64 animate-pulse rounded bg-border" />
      <section className="research-card h-[280px] animate-pulse sm:h-[240px]" />
      <div className="h-7 w-48 animate-pulse rounded bg-border" />
      <section className="space-y-3">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="research-card h-64 animate-pulse md:h-24" />
        ))}
      </section>
    </main>
  );
}
