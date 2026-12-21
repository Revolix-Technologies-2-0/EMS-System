import { useState } from 'react'

export default function Login({ onLogin, loading, error }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const submit = (event) => {
    event.preventDefault()
    onLogin(email.trim(), password)
  }

  return <main className="flex min-h-screen items-center justify-center bg-[#1c1c1c] p-4 text-white">
    <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-4 rounded-xl border border-emerald-600 p-8 sm:p-12">
      <h1 className="text-3xl font-semibold">Employee Management System</h1>
      <p className="text-gray-300">Log in with your work account.</p>
      {error && <p role="alert" className="rounded bg-red-900/60 p-3 text-red-100">{error}</p>}
      <label className="flex flex-col gap-1">Email<input value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="username" type="email" className="rounded border border-gray-500 bg-transparent px-3 py-2" /></label>
      <label className="flex flex-col gap-1">Password<input value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" type="password" className="rounded border border-gray-500 bg-transparent px-3 py-2" /></label>
      <button disabled={loading} className="rounded bg-emerald-600 px-5 py-3 font-medium disabled:opacity-60">{loading ? 'Logging in…' : 'Log in'}</button>
    </form>
  </main>
}
