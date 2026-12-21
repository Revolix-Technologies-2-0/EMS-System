import { useState } from 'react'

const field = 'h-11 w-full rounded-lg border border-[#cbd4cf] bg-white px-3 text-base text-[#202b25] placeholder:text-[#5d6a63] focus:border-[#008060] focus:outline-none focus:ring-2 focus:ring-[#008060]/30'

export default function Login({ onLogin, loading, error }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const submit = (event) => {
    event.preventDefault()
    onLogin(email.trim(), password)
  }

  return <main className="flex min-h-screen items-center justify-center bg-[#f4f6f5] p-4">
    <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-5 rounded-xl border border-[#e0e6e2] bg-white p-6 shadow-sm sm:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#202b25]">Log in</h1>
        <p className="mt-1 text-sm text-[#5d6a63]">Use your work account to open the admin.</p>
      </div>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#34433b]">Email
        <input value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="username" type="email" className={field} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#34433b]">Password
        <input value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" type="password" className={field} />
      </label>
      <button disabled={loading} className="h-11 rounded-lg bg-[#008060] px-5 font-semibold text-white transition hover:bg-[#006e52] focus-visible:outline-[#008060] disabled:cursor-not-allowed disabled:opacity-60">{loading ? 'Logging in…' : 'Log in'}</button>
    </form>
  </main>
}
