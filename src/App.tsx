import { supabase } from "./lib/supabase";

function App() {
  console.log("Supabase client initialized:", !!supabase);

  return (
    <main className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center">
      <h1 className="text-5xl font-bold text-indigo-400">Music Quiz</h1>

      <p className="mt-4 text-slate-300">Welcome to Music Quiz!</p>
    </main>
  );
}

export default App;
