export default function ProductLoading() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="page-container py-6 sm:py-8"
      aria-label="Đang tải phân tích sản phẩm"
      aria-busy="true"
    >
      <div className="mb-4 h-11 w-44 animate-pulse rounded bg-border" />
      <div className="mb-6 h-28 max-w-md animate-pulse rounded bg-border" />
      <div className="research-card h-64 animate-pulse sm:h-52" />
      <div className="my-6 h-14 w-full animate-pulse rounded-lg bg-panel sm:ml-auto sm:w-96" />
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className={`research-card h-96 animate-pulse ${item === 0 ? "lg:col-span-2" : ""}`}
          />
        ))}
      </div>
    </main>
  );
}
