export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 bg-primary-50">
      <div className="max-w-2xl mx-auto text-center">
        <h1 className="text-4xl font-display font-bold text-primary-800 mb-4">
          JISMO Learning Platform
        </h1>
        <p className="text-lg text-neutral-600 mb-8">
          Mathematics and Science learning using JISMO past-paper questions
        </p>
        <div className="flex gap-4 justify-center">
          <a
            href="/login"
            className="px-6 py-3 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors"
          >
            Login
          </a>
          <a
            href="/register"
            className="px-6 py-3 bg-white text-primary-600 border border-primary-300 rounded-lg font-medium hover:bg-primary-50 transition-colors"
          >
            Register
          </a>
        </div>
      </div>
    </main>
  );
}
