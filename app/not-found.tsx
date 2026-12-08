import Link from 'next/link';

export default function NotFound() {
  return (
    <main
      dir="rtl"
      className="min-h-screen flex items-center justify-center bg-[#FFF9EE] dark:bg-[#1B1009] text-[#3B1E0E] dark:text-[#FFF9EE] px-4 py-12"
    >
      <div className="max-w-lg w-full text-center rounded-[2rem] border border-[#E6D1B6] dark:border-white/10 bg-white/80 dark:bg-[#292019]/90 p-8 sm:p-10 shadow-xl">
        <img
          src="/mascot/empty-search.webp"
          alt="عم وه"
          className="w-32 h-32 mx-auto mb-5 object-contain"
        />
        <p
          data-western-digits="true"
          dir="ltr"
          className="text-sm font-black tracking-widest text-[#C99444] mb-2"
        >
          404
        </p>
        <h1 className="text-2xl sm:text-3xl font-black mb-3">
          الصفحة دي مش موجودة يا غالي
        </h1>
        <p className="text-sm leading-relaxed text-[#6E5440] dark:text-[#D8C6B2] mb-7">
          الرابط اللي فتحته ممكن يكون اتغير أو اتكتب غلط. تقدر ترجع للصفحة الرئيسية أو تتصفح سوق وه مباشرة.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-xl bg-[#3B1E0E] dark:bg-[#C99444] text-white dark:text-[#1B1009] px-6 py-3 text-sm font-black hover:opacity-90 transition"
          >
            العودة للرئيسية
          </Link>
          <Link
            href="/products"
            className="inline-flex items-center justify-center rounded-xl border border-[#C99444]/40 bg-[#C99444]/10 text-[#3B1E0E] dark:text-[#FFF9EE] px-6 py-3 text-sm font-bold hover:bg-[#C99444]/20 transition"
          >
            تصفح سوق وه
          </Link>
        </div>
      </div>
    </main>
  );
}
