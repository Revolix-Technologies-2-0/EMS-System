import React from 'react'

const Header = ({ Data, onLogout }) => (
  <header className="flex items-end justify-between gap-4">
    <div>
      <p className="text-sm text-gray-400">Welcome back,</p>
      <h1 className="text-3xl font-semibold">{Data?.firstName || 'Admin'}</h1>
    </div>
    <button type="button" onClick={onLogout} className="rounded-lg bg-red-600 px-5 py-3 font-medium text-white transition hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-300">
      Log out
    </button>
  </header>
)

export default Header
